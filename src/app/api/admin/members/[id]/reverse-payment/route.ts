import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthedAdmin } from "@/lib/admin-auth";

/**
 * Reverses a mistakenly-approved payment: PAID -> PENDING, member ACTIVE -> PAYMENT_PENDING.
 * The receipt number is released. The membership ID (if any) is kept so re-verification reuses it.
 */
export async function PUT(
    request: Request,
    props: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await props.params;

        const admin = await getAuthedAdmin(request);
        if (!admin) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        if (!admin.permissions.verifyPayments) {
            return NextResponse.json({ message: "You do not have permission to reverse payments." }, { status: 403 });
        }

        let reason = "";
        try {
            const body = await request.json();
            if (typeof body?.reason === "string") reason = body.reason.trim();
        } catch { /* no body */ }
        if (!reason) {
            return NextResponse.json({ message: "A reason is required to reverse a payment." }, { status: 400 });
        }

        const payment = await prisma.payment.findFirst({
            where: { memberId: id, status: "PAID" },
            orderBy: { paymentDate: "desc" },
        });
        if (!payment) {
            return NextResponse.json({ message: "No approved payment found to reverse." }, { status: 404 });
        }

        let prev: Record<string, unknown> = {};
        try { prev = payment.breakdown ? JSON.parse(payment.breakdown) : {}; } catch { /* ignore */ }

        const otherPaid = await prisma.payment.count({
            where: { memberId: id, status: "PAID", id: { not: payment.id } },
        });
        const member = await prisma.member.findUnique({ where: { id } });

        let validUntil: Date | null = null;
        if (otherPaid > 0 && member?.validUntil) {
            validUntil = new Date(member.validUntil);
            validUntil.setFullYear(validUntil.getFullYear() - 1);
        }

        await prisma.$transaction([
            prisma.payment.update({
                where: { id: payment.id },
                data: {
                    status: "PENDING",
                    receiptNumber: null,
                    receiptUrl: null,
                    breakdown: JSON.stringify({
                        ...prev,
                        reversal: {
                            reason,
                            by: admin.email ?? admin.id ?? "admin",
                            at: new Date().toISOString(),
                            previousReceipt: payment.receiptNumber,
                        },
                    }),
                },
            }),
            prisma.member.update({
                where: { id },
                data: { status: "PAYMENT_PENDING", validUntil },
            }),
        ]);

        return NextResponse.json({ message: "Payment reversed to Pending Verification" });
    } catch (error) {
        console.error("Error reversing payment:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
