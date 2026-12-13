import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthedAdmin } from "@/lib/admin-auth";

export async function PATCH(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const admin = await getAuthedAdmin(request);
        if (!admin) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }

        const { id } = await context.params;
        const body = await request.json();

        const existing = await prisma.ashrayaRegistration.findUnique({ where: { id } });
        if (!existing) {
            return NextResponse.json({ message: "Registration not found" }, { status: 404 });
        }

        const aadhaarNumber =
            body.aadhaarNumber !== undefined
                ? String(body.aadhaarNumber || "").replace(/\D/g, "") || null
                : existing.aadhaarNumber;
        const panNumber =
            body.panNumber !== undefined
                ? String(body.panNumber || "").replace(/\s+/g, "").toUpperCase() || null
                : existing.panNumber;

        if (aadhaarNumber && aadhaarNumber.length !== 12) {
            return NextResponse.json({ message: "Aadhaar number must be 12 digits." }, { status: 400 });
        }
        if (panNumber && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panNumber)) {
            return NextResponse.json({ message: "Invalid PAN number format." }, { status: 400 });
        }

        const updated = await prisma.ashrayaRegistration.update({
            where: { id },
            data: {
                fullName: body.fullName !== undefined ? String(body.fullName).trim() : existing.fullName,
                companyName: body.companyName !== undefined ? String(body.companyName).trim() : existing.companyName,
                phone: body.phone !== undefined ? String(body.phone).trim() : existing.phone,
                email: body.email !== undefined ? String(body.email || "").trim().toLowerCase() || null : existing.email,
                district: body.district !== undefined ? String(body.district).trim() : existing.district,
                unit: body.unit !== undefined ? String(body.unit || "").trim() || null : existing.unit,
                membershipId:
                    body.membershipId !== undefined
                        ? String(body.membershipId || "").trim().toUpperCase() || null
                        : existing.membershipId,
                nomineeName:
                    body.nomineeName !== undefined ? String(body.nomineeName || "").trim() || null : existing.nomineeName,
                nomineeRelation:
                    body.nomineeRelation !== undefined
                        ? String(body.nomineeRelation || "").trim() || null
                        : existing.nomineeRelation,
                aadhaarNumber,
                panNumber,
                status: body.status !== undefined ? String(body.status) : existing.status,
                assignedExecutive:
                    body.assignedExecutive !== undefined
                        ? String(body.assignedExecutive || "").trim() || null
                        : existing.assignedExecutive,
                executiveNotes:
                    body.executiveNotes !== undefined
                        ? String(body.executiveNotes || "").trim() || null
                        : existing.executiveNotes,
                docsCollected:
                    body.docsCollected !== undefined
                        ? Boolean(body.docsCollected)
                        : existing.docsCollected || Boolean(aadhaarNumber && panNumber),
                feePaid: body.feePaid !== undefined ? Boolean(body.feePaid) : existing.feePaid,
            },
        });

        return NextResponse.json({ registration: updated });
    } catch (error) {
        console.error("[admin/ashraya/[id] PATCH]", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}

export async function DELETE(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const admin = await getAuthedAdmin(request);
        if (!admin) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }

        const { id } = await context.params;
        await prisma.ashrayaRegistration.delete({ where: { id } });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("[admin/ashraya/[id] DELETE]", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
