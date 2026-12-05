import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { saveUploadedFile } from "@/lib/upload";
import { getFinancialYear } from "@/lib/financial-year";
import { buildUpiRemark } from "@/lib/payment-settings";
import { NotificationService, formatMemberGreeting } from "@/lib/notifications";

const ALLOWED_PROOF_TYPES = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "application/pdf",
];

function isFakeUtr(utr: string, memberMobile?: string | null): string | null {
    if (!/^\d{12}$/.test(utr)) {
        return "Please enter a valid 12-digit numeric UPI Transaction ID / UTR.";
    }
    if (/^(\d)\1{11}$/.test(utr)) {
        return "Invalid UTR number. Repeated digits are not a valid bank/UPI reference.";
    }
    if (utr === "123456789012" || utr === "987654321098" || utr === "012345678901") {
        return "Invalid UTR number. Please enter the actual 12-digit UTR from your UPI receipt.";
    }
    const cleanPhone = (memberMobile || "").replace(/\D/g, "").slice(-10);
    if (cleanPhone.length === 10 && (utr === `91${cleanPhone}` || utr === `00${cleanPhone}`)) {
        return "It looks like you entered a phone number instead of the 12-digit UPI UTR / Reference ID.";
    }
    return null;
}

export async function POST(request: Request) {
    try {
        const authHeader = request.headers.get("Authorization");
        let tokenValue = "";
        if (authHeader && authHeader.startsWith("Bearer ")) {
            tokenValue = authHeader.split(" ")[1];
        } else {
            const cookieStore = await cookies();
            tokenValue = cookieStore.get("member_token")?.value || "";
        }

        if (!tokenValue) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }

        const secret = new TextEncoder().encode(
            process.env.JWT_SECRET || "default_secret_dev_only"
        );

        const { payload } = await jwtVerify(tokenValue, secret);
        const memberId = payload.id as string;

        const member = await prisma.member.findUnique({
            where: { id: memberId },
            include: { partners: { orderBy: { id: "asc" }, take: 1 } },
        });
        if (!member) {
            return NextResponse.json({ message: "Member not found" }, { status: 404 });
        }

        if (member.status !== "APPROVED") {
            return NextResponse.json(
                { message: "Payment submission is only available once your application is in Approved state." },
                { status: 400 }
            );
        }

        const contentType = request.headers.get("content-type") || "";
        if (!contentType.includes("multipart/form-data")) {
            return NextResponse.json(
                { message: "Please submit the payment form with UTR, Payer Name, and Payment Screenshot." },
                { status: 400 }
            );
        }

        const formData = await request.formData();
        const cleanUtr = String(formData.get("transactionId") || "").replace(/\s+/g, "").trim();
        const payerName = String(formData.get("payerName") || "").trim();
        const payerPhone = String(formData.get("payerPhone") || "").trim();
        const confirmedDebit = String(formData.get("confirmedDebit") || "");
        const screenshot = formData.get("screenshot") as File | null;

        const utrError = isFakeUtr(cleanUtr, member.primaryMobile);
        if (utrError) {
            return NextResponse.json({ message: utrError }, { status: 400 });
        }

        if (payerName.length < 2) {
            return NextResponse.json(
                { message: "Please enter the Payer Name (name of the UPI / Bank account holder who made the payment)." },
                { status: 400 }
            );
        }

        if (confirmedDebit !== "true") {
            return NextResponse.json(
                { message: "Please confirm that the payment succeeded and the amount was debited from your bank account." },
                { status: 400 }
            );
        }

        if (!screenshot || screenshot.size < 500 || screenshot.name === "undefined") {
            return NextResponse.json(
                { message: "Please upload the Payment Success Screenshot (JPG, PNG, WEBP, or PDF)." },
                { status: 400 }
            );
        }

        if (screenshot.size > 8 * 1024 * 1024) {
            return NextResponse.json(
                { message: "Payment screenshot must be under 8 MB." },
                { status: 400 }
            );
        }

        if (screenshot.type && !ALLOWED_PROOF_TYPES.includes(screenshot.type.toLowerCase())) {
            return NextResponse.json(
                { message: "Please upload a valid image (JPG, PNG, WEBP) or PDF screenshot." },
                { status: 400 }
            );
        }

        const existingUtr = await prisma.payment.findFirst({
            where: {
                transactionId: cleanUtr,
                status: { in: ["PENDING", "PAID"] },
            },
        });
        if (existingUtr) {
            return NextResponse.json(
                { message: "This 12-digit UTR / Transaction ID has already been submitted." },
                { status: 400 }
            );
        }

        const awaitingRequest = await prisma.payment.findFirst({
            where: { memberId, status: "AWAITING_PAYMENT" },
            orderBy: { createdAt: "desc" },
        });

        const payableAmount =
            awaitingRequest && awaitingRequest.amount > 0
                ? awaitingRequest.amount
                : member.memberType === "NEW"
                ? 3776
                : 1416;

        const screenshotBuffer = Buffer.from(await screenshot.arrayBuffer());
        const screenshotUrl = await saveUploadedFile(
            screenshot,
            "uploads/payments",
            `proof-${memberId.slice(-6)}`
        );

        const { startYear } = getFinancialYear();
        const upiRemark = buildUpiRemark(member.primaryMobile, member.companyName);

        let priorMeta: Record<string, unknown> = {};
        if (awaitingRequest?.breakdown) {
            try {
                priorMeta = JSON.parse(awaitingRequest.breakdown);
            } catch {
                /* ignore */
            }
        }

        const breakdownJson = JSON.stringify({
            ...priorMeta,
            payerName,
            payerPhone: payerPhone || undefined,
            screenshotUrl,
            upiRemark,
            submittedAt: new Date().toISOString(),
        });

        await prisma.payment.updateMany({
            where: { memberId, status: "AWAITING_PAYMENT" },
            data: { status: "CANCELLED" },
        });

        const payment = await prisma.payment.create({
            data: {
                memberId,
                amount: payableAmount,
                year: startYear,
                status: "PENDING",
                transactionId: cleanUtr,
                paymentDate: new Date(),
                breakdown: breakdownJson,
            },
        });

        await prisma.member.update({
            where: { id: memberId },
            data: { status: "PAYMENT_PENDING" },
        });

        // Notify President, Secretary, Treasurer & support@akitdaekm.com with payment details + screenshot
        try {
            const memberGreeting = formatMemberGreeting(member.partners?.[0]?.name, member.companyName);
            await NotificationService.sendCommitteePaymentSubmittedAlert({
                companyName: member.companyName,
                memberGreeting,
                memberMobile: member.primaryMobile,
                memberEmail: member.primaryEmail,
                amount: payableAmount,
                memberType: member.memberType,
                utr: cleanUtr,
                payerName,
                payerPhone: payerPhone || undefined,
                screenshotUrl,
                screenshotBuffer,
                screenshotMimeType: screenshot.type || "image/jpeg",
                screenshotFilename: screenshot.name || `payment-proof-${cleanUtr}.jpg`,
            });
        } catch (notifyErr) {
            console.warn("Committee payment alert failed:", notifyErr);
        }

        return NextResponse.json({
            message: "Payment proof submitted successfully! Our committee has been notified and will verify it against the bank statement.",
            paymentId: payment.id,
        });
    } catch (error) {
        console.error("Payment submission error:", error);
        return NextResponse.json(
            { message: "Internal server error" },
            { status: 500 }
        );
    }
}
