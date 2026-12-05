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
                { message: "At least 2 Committee approvals (President, Secretary, Treasurer) are required before sending a payment link." },
                { status: 400 }
            );
        }

        const body = await request.json();
        const feeType: "NEW" | "RENEWAL" | "CUSTOM" = body.feeType || "NEW";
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

        // Record the requested amount as AWAITING_PAYMENT (NOT PENDING!), so the
        // Admin Panel does NOT show "Verify Payment" until the member actually pays
        // and uploads their 12-digit UTR, Payer Name, and Payment Screenshot.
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
        const message = `Dear ${recipientName},\n\nYour AKITDA application is approved! Please complete your ${feeLabel} payment of Rs. ${amount.toFixed(2)}:\n\nUPI ID: ${paySettings.upiId}\nReference Note: ${upiRemark}\nUPI Link: ${upiLink}\n${bankSection}\nIMPORTANT: After completing the payment, please log in at https://akitdaekm.com/login and submit your UTR / Bank Reference No., Payer Account Name, and Payment Screenshot on your dashboard so our committee can verify and activate your membership.`;

        await Promise.all([
            NotificationService.send("WHATSAPP", {
                to: member.primaryMobile,
                message,
            }),
            NotificationService.send("EMAIL", {
                to: member.primaryEmail,
                subject: `AKITDA Payment Request - Rs. ${amount.toFixed(2)}`,
                message,
            }),
        ]);

        return NextResponse.json({
            message: `Payment instructions for Rs. ${amount.toFixed(2)} sent to WhatsApp & Email.`,
        });
    } catch (error) {
        console.error("Send payment link error:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
