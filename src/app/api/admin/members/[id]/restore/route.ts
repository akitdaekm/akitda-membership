import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthedAdmin } from "@/lib/admin-auth";

/**
 * Restores a mistakenly REJECTED member to the correct prior state:
 * - ACTIVE if they have a PAID payment
 * - PAYMENT_PENDING if they have a PENDING payment proof
 * - APPROVED if 2+ committee approvals
 * - otherwise PENDING
 */
export async function PUT(
    request: Request,
    props: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await props.params;
        const admin = await getAuthedAdmin(request);
        if (!admin) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        if (!admin.permissions.approveMembers) {
            return NextResponse.json({ message: "You do not have permission to restore members." }, { status: 403 });
        }

        const member = await prisma.member.findUnique({
            where: { id },
            include: { payments: { orderBy: { createdAt: "desc" } } },
        });
        if (!member) return NextResponse.json({ message: "Member not found" }, { status: 404 });
        if (member.status !== "REJECTED") {
            return NextResponse.json({ message: "Member is not in Rejected state." }, { status: 400 });
        }

        const approvals =
            (member.approvalPresident ? 1 : 0) +
            (member.approvalSecretary ? 1 : 0) +
            (member.approvalTreasurer ? 1 : 0);

        let newStatus = "PENDING";
        if (member.payments.some((p) => p.status === "PAID")) newStatus = "ACTIVE";
        else if (member.payments.some((p) => p.status === "PENDING")) newStatus = "PAYMENT_PENDING";
        else if (approvals >= 2) newStatus = "APPROVED";

        await prisma.member.update({ where: { id }, data: { status: newStatus } });

        return NextResponse.json({ message: `${member.companyName} restored to ${newStatus}.`, status: newStatus });
    } catch (error) {
        console.error("Restore member error:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
