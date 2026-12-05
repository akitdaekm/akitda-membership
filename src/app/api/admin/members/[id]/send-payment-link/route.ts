import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthedAdmin } from "@/lib/admin-auth";
import { NotificationService, formatMemberGreeting } from "@/lib/notifications";
import { getFinancialYear } from "@/lib/financial-year";
import { buildUpiRemark, buildUpiUri, formatBankDetailsBlock, getPaymentSettings } from "@/lib/payment-settings";

export async function POST(
    request: Request,
    props: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await props.params;

        const admin = await getAuthedAdmin(request);
        if (!admin) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }

        const member = await prisma.member.findUnique({
            where: { id },
            include: { partners: { orderBy: { id: "asc" }, take: 1 } },
        });
        if (!member) {
            return NextResponse.json({ message: "Member not found" }, { status: 404 });
        }

        const approvalCount =
            (member.approvalPresident ? 1 : 0) +
            (member.approvalSecretary ? 1 : 0) +
            (member.approvalTreasurer ? 1 : 0);

        if (approvalCount < 2) {
            return NextResponse.json(
                { message: "At least 2 Committee approvals (President, Secretary, Treasurer) are required before sending payment details." },
                { status: 400 }
            );
        }

        const body = await request.json();
        const feeType: "NEW" | "RENEWAL" | "CUSTOM" = body.feeType || "RENEWAL";
        const amount = Number(body.amount);
        const customLink = typeof body.paymentLink === "string" ? body.paymentLink.trim() : "";

        if (!amount || isNaN(amount) || amount <= 0) {
            return NextResponse.json({ message: "Valid payment amount is required." }, { status: 400 });
        }

        const paySettings = await getPaymentSettings();
        const upiRemark = buildUpiRemark(member.primaryMobile, member.companyName);
        const upiLink =
            customLink ||
            buildUpiUri({
                upiId: paySettings.upiId,
                payeeName: paySettings.payeeName,
                amount,
                remark: upiRemark,
            });

        const feeLabel =
            feeType === "NEW"
                ? "New Membership Fee (Admission + Annual + GST)"
                : feeType === "RENEWAL"
                ? "Annual Renewal Fee (including GST)"
                : "AKITDA Membership Fee";

        const { startYear } = getFinancialYear();

        // Cancel previous unsubmitted payment link placeholders
        await prisma.payment.updateMany({
            where: { memberId: id, status: "AWAITING_PAYMENT" },
            data: { status: "CANCELLED" },
        });

        // Store the PST-assigned fee as AWAITING_PAYMENT so the Member Dashboard unlocks
        // payment for this exact amount, while keeping Admin "Verify Payment" hidden
        // until the member actually submits UTR + Payer Name + Screenshot.
        await prisma.payment.create({
            data: {
                memberId: id,
                amount,
                year: startYear,
                status: "AWAITING_PAYMENT",
                breakdown: JSON.stringify({ feeType, feeLabel, paymentLink: upiLink, upiRemark }),
            },
        });

        await prisma.member.update({
            where: { id },
            data: {
                status: member.status === "PAYMENT_PENDING" ? "PAYMENT_PENDING" : "APPROVED",
                memberType: feeType === "RENEWAL" ? "EXISTING" : feeType === "NEW" ? "NEW" : member.memberType,
            },
        });

        const recipientName = formatMemberGreeting(member.partners?.[0]?.name, member.companyName);
        const bankBlock = formatBankDetailsBlock(paySettings);
        const bankSection = bankBlock ? `\n${bankBlock}\n` : "";

        const message =
            `Congratulations ${recipientName}!\n\n` +
            `Your AKITDA membership application has been APPROVED by the Committee.\n` +
            `Payable Fee: Rs. ${amount.toLocaleString("en-IN")} (${feeLabel})\n` +
            `UPI ID: ${paySettings.upiId}\n` +
            `Reference Note: ${upiRemark}\n` +
            `UPI Link: ${upiLink}\n` +
            `${bankSection}\n` +
            `Please follow these steps to activate your membership:\n` +
            `1. Log in at https://akitdaekm.com/login using OTP.\n` +
            `2. Pay Rs. ${amount.toLocaleString("en-IN")} via UPI QR/App or Bank Transfer (NEFT/IMPS/RTGS).\n` +
            `3. Update your UTR / Bank Reference No., Payer Account Name, and upload your Payment Screenshot on the dashboard.\n\n` +
            `Once verified by the Committee, your membership will be activated and you can download your Official Receipt and Membership Certificate.`;

        await Promise.all([
            NotificationService.send("WHATSAPP", {
                to: member.primaryMobile,
                message,
            }),
            NotificationService.send("EMAIL", {
                to: member.primaryEmail,
                subject: `AKITDA Application Approved - Payable Fee Rs. ${amount.toLocaleString("en-IN")}`,
                message,
            }),
        ]);

        return NextResponse.json({
            message: `Approval & payment message for Rs. ${amount.toLocaleString("en-IN")} sent to WhatsApp & Email.`,
        });
    } catch (error) {
        console.error("Send payment link error:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
