import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthedAdmin } from "@/lib/admin-auth";
import { NotificationService, formatMemberGreeting } from "@/lib/notifications";
import { buildUpiRemark, formatBankDetailsBlock, getPaymentSettings } from "@/lib/payment-settings";

export async function POST(request: Request) {
    try {
        const admin = await getAuthedAdmin(request);
        if (!admin) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }

        const paySettings = await getPaymentSettings();
        if (!paySettings.accountNumber || !paySettings.ifscCode) {
            return NextResponse.json(
                {
                    message:
                        "SBI Account Number and IFSC Code are not configured yet. Please save them in Settings -> Payment & Bank Settings first.",
                },
                { status: 400 }
            );
        }

        const body = await request.json().catch(() => ({}));
        const memberId = typeof body.memberId === "string" ? body.memberId.trim() : "";

        let recipientName = typeof body.name === "string" && body.name.trim() ? body.name.trim() : "Member";
        let phone = typeof body.phone === "string" ? body.phone.trim() : "";
        let email = typeof body.email === "string" ? body.email.trim() : "";
        let amount: number | undefined = body.amount ? Number(body.amount) : undefined;
        let remark = "";

        if (memberId) {
            const member = await prisma.member.findUnique({
                where: { id: memberId },
                include: {
                    partners: { orderBy: { id: "asc" }, take: 1 },
                    payments: { orderBy: { createdAt: "desc" }, take: 5 },
                },
            });
            if (!member) {
                return NextResponse.json({ message: "Member not found" }, { status: 404 });
            }
            const assigned = member.payments?.find(
                (p) => (p.status === "AWAITING_PAYMENT" || p.status === "DECLINED" || p.status === "PENDING") && p.amount > 0
            );
            if (!assigned) {
                return NextResponse.json(
                    {
                        message:
                            "Please click 'Set Fee & Send Payment Msg' first to select New (₹3,776) or Renewal (₹1,416) for this member.",
                    },
                    { status: 400 }
                );
            }
            recipientName = formatMemberGreeting(member.partners?.[0]?.name, member.companyName);
            phone = member.primaryMobile;
            email = member.primaryEmail;
            amount = assigned.amount;
            remark = buildUpiRemark(member.primaryMobile, member.companyName);
        } else {
            remark = buildUpiRemark(phone, recipientName);
        }

        const cleanDigits = phone.replace(/\D/g, "");
        if (cleanDigits.length < 10 && !email.includes("@")) {
            return NextResponse.json(
                { message: "Please provide a valid WhatsApp mobile number or Email address." },
                { status: 400 }
            );
        }

        const bankBlock = formatBankDetailsBlock(paySettings);
        const amountLine =
            amount && !isNaN(amount) && amount > 0
                ? `\n💰 Payable Amount: Rs. ${amount.toLocaleString("en-IN")}\n`
                : "\n";

        const message =
            `Dear ${recipientName},\n\n` +
            `Here are the official AKITDA Ernakulam Bank Transfer & UPI details for membership payment:${amountLine}\n` +
            `${bankBlock}\n\n` +
            `📱 UPI Payment Option:\n` +
            `• UPI ID: ${paySettings.upiId}\n` +
            `• Reference / Remarks: ${remark}\n\n` +
            `IMPORTANT: After completing the Bank Transfer (NEFT/IMPS/RTGS) or UPI payment, please log in at https://akitdaekm.com/login and submit your UTR / Reference Number, Payer Account Name, and Payment Screenshot on your dashboard for verification.`;

        const tasks: Promise<boolean>[] = [];
        const sentChannels: string[] = [];

        if (cleanDigits.length >= 10) {
            sentChannels.push(`WhatsApp (${phone})`);
            tasks.push(NotificationService.send("WHATSAPP", { to: phone, message }));
        }
        if (email && email.includes("@")) {
            sentChannels.push(`Email (${email})`);
            tasks.push(
                NotificationService.send("EMAIL", {
                    to: email,
                    subject: "AKITDA Ernakulam - Official Bank Account & UPI Details",
                    message,
                })
            );
        }

        await Promise.all(tasks);

        return NextResponse.json({
            message: `Bank & UPI details sent via ${sentChannels.join(" & ")}.`,
        });
    } catch (error) {
        console.error("Share bank details error:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
