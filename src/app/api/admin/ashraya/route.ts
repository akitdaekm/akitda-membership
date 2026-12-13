import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getAuthedAdmin } from "@/lib/admin-auth";

function normalizePhoneKey(raw: string): string {
    const digits = raw.replace(/\D/g, "");
    return digits.length >= 10 ? digits.slice(-10) : digits;
}

export async function GET(request: Request) {
    try {
        const admin = await getAuthedAdmin(request);
        if (!admin) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }

        const registrations = await prisma.ashrayaRegistration.findMany({
            orderBy: { createdAt: "desc" },
        });

        return NextResponse.json({ registrations });
    } catch (error) {
        console.error("[admin/ashraya GET]", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const admin = await getAuthedAdmin(request);
        if (!admin) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }

        const body = await request.json();
        const fullName = String(body.fullName || "").trim();
        const companyName = String(body.companyName || "").trim();
        const phone = String(body.phone || "").trim();

        if (!fullName || !companyName || !phone) {
            return NextResponse.json(
                { message: "Full Name, Company Name, and Phone are required." },
                { status: 400 }
            );
        }

        const phoneKey = normalizePhoneKey(phone);
        if (phoneKey.length < 10) {
            return NextResponse.json({ message: "Valid 10-digit phone number is required." }, { status: 400 });
        }

        const existing = await prisma.ashrayaRegistration.findUnique({ where: { phoneKey } });
        if (existing) {
            return NextResponse.json(
                { message: `Phone number already registered under ${existing.referenceId}.` },
                { status: 409 }
            );
        }

        const aadhaarNumber = String(body.aadhaarNumber || "").replace(/\D/g, "") || null;
        const panNumber = String(body.panNumber || "").replace(/\s+/g, "").toUpperCase() || null;

        if (aadhaarNumber && aadhaarNumber.length !== 12) {
            return NextResponse.json({ message: "Aadhaar number must be 12 digits." }, { status: 400 });
        }
        if (panNumber && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panNumber)) {
            return NextResponse.json({ message: "Invalid PAN number format." }, { status: 400 });
        }

        const referenceId = `ASH-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
        const created = await prisma.ashrayaRegistration.create({
            data: {
                referenceId,
                fullName,
                companyName,
                phone,
                phoneKey,
                email: String(body.email || "").trim().toLowerCase() || null,
                district: String(body.district || "Ernakulam").trim() || "Ernakulam",
                unit: String(body.unit || "").trim() || null,
                membershipId: String(body.membershipId || "").trim().toUpperCase() || null,
                nomineeName: String(body.nomineeName || "").trim() || null,
                nomineeRelation: String(body.nomineeRelation || "").trim() || null,
                aadhaarNumber,
                panNumber,
                notes: String(body.notes || "").trim() || null,
                status: String(body.status || "PENDING_CALL"),
                assignedExecutive: String(body.assignedExecutive || "").trim() || admin.name || admin.email,
                executiveNotes: String(body.executiveNotes || "").trim() || null,
                docsCollected: Boolean(body.docsCollected || (aadhaarNumber && panNumber)),
                feePaid: Boolean(body.feePaid),
            },
        });

        return NextResponse.json({ registration: created }, { status: 201 });
    } catch (error) {
        console.error("[admin/ashraya POST]", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
