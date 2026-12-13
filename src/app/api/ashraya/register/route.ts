import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";

function generateReferenceId(): string {
    return `ASH-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

function normalizePhoneKey(raw: string): string {
    const digits = raw.replace(/\D/g, "");
    return digits.length >= 10 ? digits.slice(-10) : digits;
}

function normalizeAadhaar(raw: string): string | null {
    const digits = raw.replace(/\D/g, "");
    if (!digits) return null;
    return digits;
}

function normalizePan(raw: string): string | null {
    const cleaned = raw.replace(/\s+/g, "").toUpperCase();
    if (!cleaned) return null;
    return cleaned;
}

function maskAadhaar(val: string | null): string | null {
    if (!val || val.length < 4) return val ? "****" : null;
    return `XXXX XXXX ${val.slice(-4)}`;
}

function maskPan(val: string | null): string | null {
    if (!val || val.length < 4) return val ? "****" : null;
    return `${val.slice(0, 2)}XXXXX${val.slice(-3)}`;
}

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const phone = searchParams.get("phone") || "";
        const phoneKey = normalizePhoneKey(phone);

        if (phoneKey.length < 10) {
            return NextResponse.json(
                { status: "error", message: "Please enter a valid 10-digit mobile number." },
                { status: 400 }
            );
        }

        const existing = await prisma.ashrayaRegistration.findUnique({
            where: { phoneKey },
        });

        if (!existing) {
            return NextResponse.json(
                { status: "not_found", message: "No registration found for this mobile number." },
                { status: 404 }
            );
        }

        return NextResponse.json({
            status: "found",
            registration: {
                referenceId: existing.referenceId,
                fullName: existing.fullName,
                companyName: existing.companyName,
                phone: existing.phone,
                email: existing.email,
                district: existing.district,
                unit: existing.unit,
                membershipId: existing.membershipId,
                nomineeName: existing.nomineeName,
                nomineeRelation: existing.nomineeRelation,
                aadhaarMasked: maskAadhaar(existing.aadhaarNumber),
                panMasked: maskPan(existing.panNumber),
                hasAadhaar: Boolean(existing.aadhaarNumber),
                hasPan: Boolean(existing.panNumber),
                status: existing.status,
                createdAt: existing.createdAt,
                updatedAt: existing.updatedAt,
            },
        });
    } catch (error) {
        console.error("[ashraya/register GET]", error);
        return NextResponse.json(
            { status: "error", message: "Failed to look up registration." },
            { status: 500 }
        );
    }
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const fullName = String(body.fullName || "").trim();
        const companyName = String(body.companyName || "").trim();
        const phone = String(body.phone || "").trim();
        const email = String(body.email || "").trim().toLowerCase() || null;
        const district = String(body.district || "Ernakulam").trim() || "Ernakulam";
        const unit = String(body.unit || "").trim() || null;
        const membershipId = String(body.membershipId || "").trim().toUpperCase() || null;
        const nomineeName = String(body.nomineeName || "").trim() || null;
        const nomineeRelation = String(body.nomineeRelation || "").trim() || null;
        const aadhaarNumber = normalizeAadhaar(String(body.aadhaarNumber || ""));
        const panNumber = normalizePan(String(body.panNumber || ""));
        const notes = String(body.notes || "").trim() || null;

        if (!fullName || !companyName || !phone) {
            return NextResponse.json(
                {
                    status: "error",
                    message: "Full Name, Business/Company Name, and Mobile Number are required.",
                },
                { status: 400 }
            );
        }

        const phoneKey = normalizePhoneKey(phone);
        if (phoneKey.length < 10) {
            return NextResponse.json(
                { status: "error", message: "Please enter a valid 10-digit mobile number." },
                { status: 400 }
            );
        }

        if (aadhaarNumber && aadhaarNumber.length !== 12) {
            return NextResponse.json(
                { status: "error", message: "Aadhaar number must be 12 digits." },
                { status: 400 }
            );
        }

        if (panNumber && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panNumber)) {
            return NextResponse.json(
                { status: "error", message: "PAN number must be in valid 10-character format (e.g., ABCDE1234F)." },
                { status: 400 }
            );
        }

        const existing = await prisma.ashrayaRegistration.findUnique({
            where: { phoneKey },
        });

        if (existing) {
            const updated = await prisma.ashrayaRegistration.update({
                where: { phoneKey },
                data: {
                    fullName,
                    companyName,
                    phone,
                    email: email ?? existing.email,
                    district,
                    unit: unit ?? existing.unit,
                    membershipId: membershipId ?? existing.membershipId,
                    nomineeName: nomineeName ?? existing.nomineeName,
                    nomineeRelation: nomineeRelation ?? existing.nomineeRelation,
                    aadhaarNumber: aadhaarNumber ?? existing.aadhaarNumber,
                    panNumber: panNumber ?? existing.panNumber,
                    notes: notes ?? existing.notes,
                    docsCollected:
                        existing.docsCollected ||
                        Boolean((aadhaarNumber ?? existing.aadhaarNumber) && (panNumber ?? existing.panNumber)),
                },
            });

            return NextResponse.json({
                status: "updated",
                message: "Your AKITDA Ashraya details have been updated.",
                registration: {
                    referenceId: updated.referenceId,
                    fullName: updated.fullName,
                    companyName: updated.companyName,
                    phone: updated.phone,
                    district: updated.district,
                    unit: updated.unit,
                    status: updated.status,
                    hasAadhaar: Boolean(updated.aadhaarNumber),
                    hasPan: Boolean(updated.panNumber),
                },
            });
        }

        let referenceId = generateReferenceId();
        for (let i = 0; i < 5; i++) {
            const clash = await prisma.ashrayaRegistration.findUnique({ where: { referenceId } });
            if (!clash) break;
            referenceId = generateReferenceId();
        }

        const created = await prisma.ashrayaRegistration.create({
            data: {
                referenceId,
                fullName,
                companyName,
                phone,
                phoneKey,
                email,
                district,
                unit,
                membershipId,
                nomineeName,
                nomineeRelation,
                aadhaarNumber,
                panNumber,
                notes,
                docsCollected: Boolean(aadhaarNumber && panNumber),
                status: aadhaarNumber && panNumber ? "DOCS_COLLECTED" : "PENDING_CALL",
            },
        });

        return NextResponse.json(
            {
                status: "created",
                message: "Registered for AKITDA Ashraya Family Protection Scheme.",
                registration: {
                    referenceId: created.referenceId,
                    fullName: created.fullName,
                    companyName: created.companyName,
                    phone: created.phone,
                    district: created.district,
                    unit: created.unit,
                    status: created.status,
                    hasAadhaar: Boolean(created.aadhaarNumber),
                    hasPan: Boolean(created.panNumber),
                },
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("[ashraya/register POST]", error);
        return NextResponse.json(
            { status: "error", message: "Failed to save registration. Please try again." },
            { status: 500 }
        );
    }
}
