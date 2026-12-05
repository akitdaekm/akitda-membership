import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthedAdmin } from "@/lib/admin-auth";
import { NotificationService, formatMemberGreeting } from "@/lib/notifications";
import { buildUpiRemark, formatBankDetailsBlock, getPaymentSettings } from "@/lib/payment-settings";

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
                payments: { orderBy: { createdAt: "desc" }, take: 3 },
            },
        });

        if (!member) {
            return NextResponse.json({ message: "Member not found" }, { status: 404 });
        }

        if (member.status === "ACTIVE") {
            return NextResponse.json({ message: "Member is already Active." }, { status: 400 });
        }

        const awaiting = member.payments?.find((p) => p.status === "AWAITING_PAYMENT");
        const amount =
            awaiting && awaiting.amount > 0
                ? awaiting.amount
                : member.memberType === "NEW"
                ? 3776
                : 1416;

        const paySettings = await getPaymentSettings();
        const upiRemark = buildUpiRemark(member.primaryMobile, member.companyName);
        const bankBlock = formatBankDetailsBlock(paySettings);
        const name = formatMemberGreeting(member.partners?.[0]?.name, member.companyName);

        await NotificationService.sendPaymentUpdateReminder({
            name,
            phone: member.primaryMobile,
            email: member.primaryEmail,
            amount,
            upiId: paySettings.upiId,
            upiRemark,
            bankBlock: bankBlock || undefined,
        });

        return NextResponse.json({
            message: `Payment & screenshot reminder sent to ${member.companyName} (${member.primaryMobile}).`,
        });
    } catch (error) {
        console.error("Payment reminder error:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
