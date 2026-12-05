import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { getAuthedAdmin } from "@/lib/admin-auth";
import { NotificationService, formatMemberGreeting } from "@/lib/notifications";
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
            include: {
                partners: { orderBy: { id: "asc" }, take: 1 },
                payments: { orderBy: { createdAt: "desc" }, take: 5 },
            },
        });

        if (!member) {
            return NextResponse.json({ message: "Member not found" }, { status: 404 });
        }

        if (member.status === "ACTIVE") {
            return NextResponse.json({ message: "Member is already Active." }, { status: 400 });
        }

        const assigned = member.payments?.find(
            (p) => (p.status === "AWAITING_PAYMENT" || p.status === "DECLINED") && p.amount > 0
        );
        if (!assigned) {
            return NextResponse.json(
                {
                    message:
                        "Please click 'Set Fee & Send Msg' first to choose New (₹3,776) or Renewal (₹1,416) for this member.",
                },
                { status: 400 }
            );
        }

        const amount = assigned.amount;
        const paySettings = await getPaymentSettings();
        const upiRemark = buildUpiRemark(member.primaryMobile, member.companyName);
        const upiLink = buildUpiUri({
            upiId: paySettings.upiId,
            payeeName: paySettings.payeeName,
            amount,
            remark: upiRemark,
        });
        const qrBuffer = await QRCode.toBuffer(upiLink, { width: 420, margin: 2 });
        const qrBase64 = qrBuffer.toString("base64");

        const appBase =
            process.env.APP_URL && !process.env.APP_URL.includes("localhost")
                ? process.env.APP_URL.replace(/\/$/, "")
                : "https://akitdaekm.com";
        const directPayUrl = `${appBase}/pay/${id}?open=1`;

        const bankBlock = formatBankDetailsBlock(paySettings);
        const bankSection = bankBlock ? `\n${bankBlock}\n` : "";
        const name = formatMemberGreeting(member.partners?.[0]?.name, member.companyName);

        const message =
            `Dear ${name},\n\n` +
            `Gentle reminder from AKITDA Ernakulam: Your membership application is APPROVED.\n` +
            `💰 *Payable Amount:* Rs. ${amount.toLocaleString("en-IN")}\n\n` +
            `👉 *Tap Here to Pay Directly & Upload Screenshot:*\n` +
            `${directPayUrl}\n\n` +
            `📱 *UPI ID:* ${paySettings.upiId}\n` +
            `📝 *Reference:* ${upiRemark}\n` +
            `${bankSection}\n` +
            `If you have already paid, tap the link above to update your UTR / Bank Reference No. & Payer Account Name and upload your Payment Screenshot so we can verify and activate your membership.`;

        const htmlEmail = `
            <div style="font-family: Arial, sans-serif; max-width: 580px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
                <h2 style="color: #1e3a8a; margin-top: 0;">AKITDA Payment &amp; Screenshot Reminder</h2>
                <p style="color: #334155; font-size: 14px; line-height: 1.6;">Dear <strong>${name}</strong>,</p>
                <p style="color: #334155; font-size: 14px; line-height: 1.6;">
                    Gentle reminder: Your AKITDA membership application is approved. Please complete your payment of <strong>₹${amount.toLocaleString("en-IN")}</strong> (or upload your payment screenshot if already paid):
                </p>
                <div style="text-align: center; margin: 20px 0;">
                    <a href="${directPayUrl}" style="display: inline-block; background: #16a34a; color: #ffffff; text-decoration: none; font-weight: bold; font-size: 15px; padding: 12px 26px; border-radius: 8px;">
                        Pay ₹${amount.toLocaleString("en-IN")} Now / Upload Screenshot
                    </a>
                </div>
                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; font-size: 13px; color: #334155; line-height: 1.7;">
                    <div><strong>UPI ID:</strong> <span style="font-family: monospace;">${paySettings.upiId}</span></div>
                    <div><strong>Reference Note:</strong> <span style="font-family: monospace;">${upiRemark}</span></div>
                    ${
                        paySettings.accountNumber
                            ? `<hr style="border: none; border-top: 1px solid #e2e8f0; margin: 10px 0;" />
                               <div><strong>Bank Transfer:</strong> ${paySettings.accountName} | A/C: <strong>${paySettings.accountNumber}</strong> | IFSC: <strong>${paySettings.ifscCode}</strong> (${paySettings.bankName})</div>`
                            : ""
                    }
                </div>
            </div>
        `;

        await Promise.all([
            NotificationService.send("WHATSAPP", {
                to: member.primaryMobile,
                message,
                imageBase64: qrBase64,
            }),
            NotificationService.send("EMAIL", {
                to: member.primaryEmail,
                subject: `AKITDA Reminder - Pay Rs. ${amount.toLocaleString("en-IN")} & Upload Screenshot`,
                message: message.replace(/\*/g, ""),
                html: htmlEmail,
                attachments: [
                    {
                        filename: `AKITDA_Payment_QR_${amount}.png`,
                        content: qrBuffer,
                        contentType: "image/png",
                    },
                ],
            }),
        ]);

        return NextResponse.json({
            message: `Payment QR & direct link reminder (₹${amount.toLocaleString("en-IN")}) sent to ${member.companyName}.`,
        });
    } catch (error) {
        console.error("Payment reminder error:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
