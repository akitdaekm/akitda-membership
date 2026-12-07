import { NextResponse } from "next/server";
import QRCode from "qrcode";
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
            customLink && customLink.startsWith("upi://")
                ? customLink
                : buildUpiUri({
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

        await prisma.payment.updateMany({
            where: { memberId: id, status: "AWAITING_PAYMENT" },
            data: { status: "CANCELLED" },
        });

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

        const appBase =
            process.env.APP_URL && !process.env.APP_URL.includes("localhost")
                ? process.env.APP_URL.replace(/\/$/, "")
                : "https://akitdaekm.com";
        const directPayUrl =
            customLink && customLink.startsWith("http")
                ? customLink
                : `${appBase}/pay/${id}?open=1`;

        const qrBuffer = await QRCode.toBuffer(upiLink, { width: 280, margin: 1 });
        const qrBase64 = qrBuffer.toString("base64");

        const recipientName = formatMemberGreeting(member.partners?.[0]?.name, member.companyName);
        const bankBlock = formatBankDetailsBlock(paySettings);
        const bankSection = bankBlock ? `\n${bankBlock}\n` : "";

        const message =
            `Congratulations ${recipientName}!\n\n` +
            `Your AKITDA membership application has been APPROVED by the Committee.\n` +
            `💰 *Payable Fee:* Rs. ${amount.toLocaleString("en-IN")} (${feeLabel})\n\n` +
            `👉 *Tap Here to Pay Directly & Upload Screenshot:*\n` +
            `${directPayUrl}\n\n` +
            `📱 *UPI ID:* ${paySettings.upiId}\n` +
            `📝 *Reference:* ${upiRemark}\n` +
            `${bankSection}\n` +
            `You can either tap the link above to open your UPI app directly, scan the attached QR code, or transfer to our SBI account — then upload your UTR & Payment Screenshot on the same link.`;

        const htmlEmail = `
            <div style="font-family: Arial, sans-serif; max-width: 580px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
                <h2 style="color: #1e3a8a; margin-top: 0;">AKITDA Application Approved</h2>
                <p style="color: #334155; font-size: 14px; line-height: 1.6;">Dear <strong>${recipientName}</strong>,</p>
                <p style="color: #334155; font-size: 14px; line-height: 1.6;">
                    Your AKITDA membership application has been <strong>APPROVED</strong> by the Committee.
                </p>
                <div style="background: #f0fdf4; border: 1px solid #86efac; border-radius: 10px; padding: 16px; margin: 18px 0; text-align: center;">
                    <div style="font-size: 12px; color: #166534; text-transform: uppercase; font-weight: bold;">${feeLabel}</div>
                    <div style="font-size: 28px; font-weight: 800; color: #14532d; margin: 6px 0;">₹${amount.toLocaleString("en-IN")}</div>
                    <a href="${directPayUrl}" style="display: inline-block; margin-top: 10px; background: #16a34a; color: #ffffff; text-decoration: none; font-weight: bold; font-size: 15px; padding: 12px 26px; border-radius: 8px;">
                        Tap Here to Pay Now (UPI App / QR) &amp; Upload Screenshot
                    </a>
                </div>
                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; font-size: 13px; color: #334155; line-height: 1.7;">
                    <div><strong>UPI ID:</strong> <span style="font-family: monospace;">${paySettings.upiId}</span></div>
                    <div><strong>Reference Note:</strong> <span style="font-family: monospace;">${upiRemark}</span></div>
                    ${
                        paySettings.accountNumber
                            ? `<hr style="border: none; border-top: 1px solid #e2e8f0; margin: 10px 0;" />
                               <div><strong>Bank Transfer (NEFT / IMPS / RTGS):</strong></div>
                               <div>Account Name: <strong>${paySettings.accountName}</strong></div>
                               <div>Bank: ${paySettings.bankName}${paySettings.branchName ? ` (${paySettings.branchName})` : ""}</div>
                               <div>Account No: <strong style="font-family: monospace;">${paySettings.accountNumber}</strong></div>
                               <div>IFSC Code: <strong style="font-family: monospace;">${paySettings.ifscCode}</strong></div>`
                            : ""
                    }
                </div>
                <p style="color: #475569; font-size: 13px; line-height: 1.6; margin-top: 16px;">
                    A scannable UPI QR code is also attached to this email. After completing your payment, click the green button above to submit your <strong>UTR / Reference No.</strong>, <strong>Payer Account Name</strong>, and <strong>Payment Screenshot</strong> for committee verification.
                </p>
                <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
                <p style="color: #64748b; font-size: 12px; margin: 0;">All Kerala IT Dealers Association — Ernakulam District Committee</p>
            </div>
        `;

        // Await fast local WhatsApp delivery; dispatch SMTP Email in the background so UI responds in <1s
        const waSent = await NotificationService.send("WHATSAPP", {
            to: member.primaryMobile,
            message,
            imageBase64: qrBase64,
        });

        void NotificationService.send("EMAIL", {
            to: member.primaryEmail,
            subject: `AKITDA Application Approved - Pay Rs. ${amount.toLocaleString("en-IN")}`,
            message: message.replace(/\*/g, ""),
            html: htmlEmail,
            attachments: [
                {
                    filename: `AKITDA_Payment_QR_${amount}.png`,
                    content: qrBuffer,
                    contentType: "image/png",
                },
            ],
        }).catch((e) => console.warn("Background payment email error:", e));

        return NextResponse.json({
            message: waSent
                ? `Payment QR & direct link for Rs. ${amount.toLocaleString("en-IN")} sent via WhatsApp (Email queued).`
                : `Email queued for Rs. ${amount.toLocaleString("en-IN")}, but WhatsApp gateway reported disconnected — check Settings -> WhatsApp Status.`,
        });
    } catch (error) {
        console.error("Send payment link error:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
