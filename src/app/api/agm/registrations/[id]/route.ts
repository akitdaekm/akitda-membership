import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthedAdmin } from "@/lib/admin-auth";

export async function PATCH(
    request: Request,
    props: { params: Promise<{ id: string }> }
) {
    const admin = await getAuthedAdmin(request);
    if (!admin) {
        return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    try {
        const { id } = await props.params;
        const body = await request.json();
        const name = String(body.name ?? "").trim();
        const company = String(body.company ?? "").trim();

        if (!name || !company) {
            return NextResponse.json(
                { status: "error", message: "Delegate name and company are required." },
                { status: 400 }
            );
        }

        const existing = await prisma.agmRegistration.findUnique({ where: { id } });
        if (!existing) {
            return NextResponse.json(
                { status: "error", message: "Registration not found." },
                { status: 404 }
            );
        }

        const qrPayload = `${name}|${company}|${existing.designation}|${existing.district}|${existing.phone}`;

        const updated = await prisma.$transaction(async (tx) => {
            const reg = await tx.agmRegistration.update({
                where: { id },
                data: { name, company, qrPayload },
            });
            await tx.agmScan.updateMany({
                where: { registrationId: id },
                data: { name, company },
            });
            return reg;
        });

        return NextResponse.json({ status: "success", registration: updated });
    } catch (error) {
        console.error("Update AGM registration error:", error);
        return NextResponse.json(
            { status: "error", message: "Failed to update registration" },
            { status: 500 }
        );
    }
}

export async function DELETE(
    request: Request,
    props: { params: Promise<{ id: string }> }
) {
    const admin = await getAuthedAdmin(request);
    if (!admin) {
        return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    try {
        const { id } = await props.params;
        await prisma.agmRegistration.delete({ where: { id } });
        return NextResponse.json({ status: "success" });
    } catch (error) {
        console.error("Delete AGM registration error:", error);
        return NextResponse.json({ status: "error", message: "Failed to delete registration" }, { status: 500 });
    }
}
