import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { saveUploadedFile } from "@/lib/upload";
import { getFinancialYear } from "@/lib/financial-year";
import { buildUpiRemark, buildUpiUri, getPaymentSettings } from "@/lib/payment-settings";
import { NotificationService, formatMemberGreeting } from "@/lib/notifications";

const ALLOWED_PROOF_TYPES = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "application/pdf",
];

function validateBankOrUpiRef(ref: string, memberMobile?: string | null): string | null {
    if (!/^[A-Z0-9]{10,24}$/.test(ref)) {
        return "Please enter a valid 12-digit UPI UTR or 10–24 character Bank NEFT/RTGS/IMPS Reference Number.";
    }
    const digitCount = (ref.match(/\d/g) || []).length;
    if (digitCount < 4) {
        return "Invalid reference number. UTR / Bank Reference must include transaction digits.";
    }
    if (/^([A-Z0-9])\1{9,}$/.test(ref)) {
        return "Invalid UTR / Reference number. Repeated characters are not allowed.";
    }
    if (ref === "123456789012" || ref === "987654321098" || ref === "012345678901") {
        return "Invalid UTR number. Please enter the actual UTR / Bank Reference from your receipt.";
    }
    const cleanPhone = (memberMobile || "").replace(/\D/g, "").slice(-10);
    if (cleanPhone.length === 10 && (ref === cleanPhone || ref === `91${cleanPhone}` || ref === `00${cleanPhone}`)) {
        return "It looks like you entered your phone number instead of the Bank / UPI UTR Reference ID.";
    }
    return null;
}

export async function GET(
    _request: Request,
    props: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await props.params;
        const member = await prisma.member.findUnique({
            where: { id },
            select: {
                id: true,
                companyName: true,
                district: true,
                unit: true,
                status: true,
                memberType: true,
                primaryMobile: true,
                payments: {
                    orderBy: { createdAt: "desc" },
                    take: 5,
                    select: {
                        id: true,
                        amount: true,
                        status: true,
                        transactionId: true,
                        breakdown: true,
                        createdAt: true,
                    },
                },
            },
        });

        if (!member) {
            return NextResponse.json({ message: "Payment link not found." }, { status: 404 });
        }

        const paySettings = await getPaymentSettings();
        const assigned = member.payments.find(
            (p) => (p.status === "AWAITING_PAYMENT" || p.status === "DECLINED") && p.amount > 0
        );
        const pendingPay = member.payments.find((p) => p.status === "PENDING");
        const latestDeclined = member.payments[0]?.status === "DECLINED" ? member.payments[0] : null;

        let declineReason = "";
        if (latestDeclined?.breakdown) {
            try {
                declineReason = JSON.parse(latestDeclined.breakdown)?.declineReason || "";
            } catch {
                /* ignore */
            }
        }

        let feeLabel = "AKITDA Membership Fee";
        if (assigned?.breakdown) {
            try {
                feeLabel = JSON.parse(assigned.breakdown)?.feeLabel || feeLabel;
            } catch {
                /* ignore */
            }
        } else if (assigned?.amount === 1416) {
            feeLabel = "Annual Renewal Fee (including GST)";
        } else if (assigned?.amount === 3776) {
            feeLabel = "New Membership Fee (Admission + Annual + GST)";
        }

        const payableAmount = assigned
            ? Number(assigned.amount)
            : member.memberType === "EXISTING"
            ? 1416
            : 3776;
        if (!assigned) {
            feeLabel =
                member.memberType === "EXISTING"
                    ? "Annual Renewal Fee (including GST)"
                    : "New Membership Fee (Admission + Annual + GST)";
        }
        const upiRemark = buildUpiRemark(member.primaryMobile, member.companyName);
        const upiUri = buildUpiUri({
            upiId: paySettings.upiId,
            payeeName: paySettings.payeeName,
            amount: payableAmount,
            remark: upiRemark,
        });

        let proofRequested = false;
        for (const p of member.payments) {
            if (p.status === "AWAITING_PAYMENT" && p.breakdown) {
                try {
                    if (JSON.parse(p.breakdown)?.proofRequested) {
                        proofRequested = true;
                        break;
                    }
                } catch {
                    /* ignore */
                }
            }
        }

        return NextResponse.json({
            id: member.id,
            companyName: member.companyName,
            district: member.district,
            unit: member.unit,
            status: member.status,
            hasAssignedFee: true,
            proofRequested,
            payableAmount,
            feeLabel,
            upiRemark,
            upiUri,
            declineReason,
            pendingSummary: pendingPay
                ? {
                      amount: pendingPay.amount,
                      utr: pendingPay.transactionId,
                  }
                : null,
            paySettings,
        });
    } catch (error) {
        console.error("Public payment info error:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}

export async function POST(
    request: Request,
    props: { params: Promise<{ id: string }> }
) {
    try {
        const { id: memberId } = await props.params;
        const member = await prisma.member.findUnique({
            where: { id: memberId },
            include: { partners: { orderBy: { id: "asc" }, take: 1 } },
        });
        if (!member) {
            return NextResponse.json({ message: "Member not found" }, { status: 404 });
        }

        const awaitingRequest = await prisma.payment.findFirst({
            where: { memberId, status: { in: ["AWAITING_PAYMENT", "DECLINED"] }, amount: { gt: 0 } },
            orderBy: { createdAt: "desc" },
        });

        let isProofRequested = false;
        if (awaitingRequest?.breakdown) {
            try {
                isProofRequested = Boolean(JSON.parse(awaitingRequest.breakdown)?.proofRequested);
            } catch {
                /* ignore */
            }
        }

        const existingPending = await prisma.payment.findFirst({
            where: { memberId, status: "PENDING" },
            orderBy: { createdAt: "desc" },
        });
        let pendingHasFullProof = false;
        if (existingPending) {
            const utrVal = existingPending.transactionId || "";
            const validPendingUtr =
                /^[A-Z0-9]{10,24}$/i.test(utrVal) &&
                !utrVal.startsWith("PST_LINK_") &&
                !utrVal.startsWith("EXISTING_PAID_");
            let hasShot = false;
            if (existingPending.breakdown) {
                try {
                    hasShot = Boolean(JSON.parse(existingPending.breakdown)?.screenshotUrl);
                } catch {
                    /* ignore */
                }
            }
            pendingHasFullProof = validPendingUtr && hasShot;
        }

        const canSubmitProof =
            member.status === "APPROVED" ||
            (member.status !== "ACTIVE" && member.status !== "REJECTED" && isProofRequested) ||
            (member.status === "PAYMENT_PENDING" && !pendingHasFullProof);

        if (!canSubmitProof) {
            return NextResponse.json(
                {
                    message:
                        member.status === "PAYMENT_PENDING"
                            ? "Your payment proof is already submitted and awaiting committee verification."
                            : member.status === "ACTIVE"
                            ? "Your membership is already Active!"
                            : "Payment submission is not currently open for this account.",
                },
                { status: 400 }
            );
        }

        const contentType = request.headers.get("content-type") || "";
        if (!contentType.includes("multipart/form-data")) {
            return NextResponse.json(
                { message: "Please submit UTR/Ref No., Payer Name, and Payment Screenshot." },
                { status: 400 }
            );
        }

        const formData = await request.formData();
        const cleanUtr = String(formData.get("transactionId") || "")
            .replace(/[^A-Za-z0-9]/g, "")
            .toUpperCase()
            .trim();
        const payerName = String(formData.get("payerName") || "").trim();
        const payerPhone = String(formData.get("payerPhone") || "").trim();
        const confirmedDebit = String(formData.get("confirmedDebit") || "");
        const screenshot = formData.get("screenshot") as File | null;

        const utrError = validateBankOrUpiRef(cleanUtr, member.primaryMobile);
        if (utrError) {
            return NextResponse.json({ message: utrError }, { status: 400 });
        }

        if (payerName.length < 2) {
            return NextResponse.json(
                { message: "Please enter the Payer Name (name of the Bank / UPI account holder who sent the payment)." },
                { status: 400 }
            );
        }

        if (confirmedDebit !== "true") {
            return NextResponse.json(
                { message: "Please tick the confirmation checkbox confirming the payment succeeded." },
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
            return NextResponse.json({ message: "Payment screenshot must be under 8 MB." }, { status: 400 });
        }

        if (screenshot.type && !ALLOWED_PROOF_TYPES.includes(screenshot.type.toLowerCase())) {
            return NextResponse.json(
                { message: "Please upload a valid image (JPG, PNG, WEBP) or PDF receipt." },
                { status: 400 }
            );
        }

        const existingUtr = await prisma.payment.findFirst({
            where: {
                transactionId: cleanUtr,
                OR: [
                    { status: "PAID" },
                    { status: "PENDING", memberId: { not: memberId } },
                ],
            },
        });
        if (existingUtr) {
            return NextResponse.json(
                { message: "This UTR / Bank Reference ID has already been submitted." },
                { status: 400 }
            );
        }

        const payableAmount = awaitingRequest
            ? awaitingRequest.amount
            : member.memberType === "EXISTING"
            ? 1416
            : 3776;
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
            where: { memberId, status: { in: ["AWAITING_PAYMENT", "PENDING"] } },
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
            message: "Payment proof submitted successfully! Our committee has been notified and will activate your membership after verification.",
            paymentId: payment.id,
        });
    } catch (error) {
        console.error("Public payment submit error:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
