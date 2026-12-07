import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import * as XLSX from "xlsx";
import { prisma } from "@/lib/prisma";
import { getAuthedAdmin } from "@/lib/admin-auth";
import { getPaymentSettings } from "@/lib/payment-settings";
import { getScannerUsers } from "@/lib/agm-auth";

async function buildWorkbookBuffer(newlySetPasswords: Record<string, string> = {}): Promise<Buffer> {
    const [admins, members, bearers, paySettings, scannerUsers] = await Promise.all([
        prisma.admin.findMany({
            orderBy: [{ role: "asc" }, { email: "asc" }],
            select: { id: true, email: true, role: true, name: true, phone: true, whatsapp: true },
        }),
        prisma.member.findMany({
            orderBy: { joinedAt: "desc" },
            include: { partners: true },
        }),
        prisma.officeBearer.findMany({
            orderBy: [{ level: "asc" }, { order: "asc" }],
        }),
        getPaymentSettings(),
        getScannerUsers(),
    ]);

    const ekmAdmins = admins.filter((a) => a.email.toLowerCase().includes("akitdaekm.com"));
    const bearerPhoneByRole: Record<string, { name: string; phone: string }> = {};
    for (const b of bearers) {
        const pos = (b.position || "").trim().toUpperCase();
        if (pos === "PRESIDENT" || pos === "SECRETARY" || pos === "TREASURER") {
            bearerPhoneByRole[pos] = { name: b.name, phone: b.phone || "" };
        }
    }

    const ekmSheetRows = [
        ...ekmAdmins.map((a) => {
            const emailLower = a.email.toLowerCase();
            const fallbackBearer = bearerPhoneByRole[a.role];
            return {
                "Account Type": "Admin Portal",
                "Role": a.role,
                "Name": a.name || fallbackBearer?.name || (a.role === "SUPER_ADMIN" ? "AKITDA Ernakulam Super Admin" : a.role),
                "Login Email / Username": a.email,
                "Phone / WhatsApp": a.phone || a.whatsapp || fallbackBearer?.phone || (a.role === "SUPER_ADMIN" ? "8547026604" : ""),
                "Password": newlySetPasswords[emailLower] || "(Encrypted in DB — set new password in Settings to include here)",
                "Login URL": "https://akitdaekm.com/admin/login",
                "Password Reset Info":
                    a.role === "SUPER_ADMIN"
                        ? "Forgot Password OTP goes to support@akitdaekm.com"
                        : "Super Admin can reset from Settings",
            };
        }),
        ...scannerUsers.map((s) => ({
            "Account Type": "AGM Scanner",
            "Role": "AGM_SCANNER",
            "Name": s.label || "AGM Registration Desk",
            "Login Email / Username": s.username,
            "Phone / WhatsApp": "",
            "Password": "(Encrypted in DB — manage in AGM Admin -> Scanner Users)",
            "Login URL": "https://akitdaekm.com/agm/scanner",
            "Password Reset Info": "Managed in https://akitdaekm.com/agm/admin",
        })),
    ];

    const allAdminsRows = admins.map((a) => {
        const emailLower = a.email.toLowerCase();
        return {
            "Role": a.role,
            "Name": a.name || "",
            "Login Email": a.email,
            "Phone": a.phone || "",
            "WhatsApp": a.whatsapp || "",
            "Password": newlySetPasswords[emailLower] || "(Encrypted in DB)",
            "Login URL": "https://akitdaekm.com/admin/login",
        };
    });

    const memberRows = members.map((m) => ({
        "Membership ID": m.membershipId || "Pending",
        "Company Name": m.companyName,
        "Membership Category": m.memberType === "EXISTING" ? "Existing (Rs. 1,416)" : "New (Rs. 3,776)",
        "Company Type": m.companyType || "",
        "Key Partners / Proprietor": m.partners.map((p) => p.name).join(", "),
        "Login Mobile (OTP)": m.primaryMobile,
        "Login Email (OTP)": m.primaryEmail,
        "Login Method": "6-Digit OTP (No Password Needed)",
        "Member Login URL": "https://akitdaekm.com/login",
        "Unit": m.unit || "",
        "District": m.district || "Ernakulam",
        "GST Number": m.gstNumber || "",
        "Status": m.status,
        "Valid Until": m.validUntil ? new Date(m.validUntil).toLocaleDateString("en-IN") : "",
    }));

    const infoRows = [
        { "Category": "Portal URL", "Item": "Main Website", "Value": "https://akitdaekm.com" },
        { "Category": "Portal URL", "Item": "Admin Login", "Value": "https://akitdaekm.com/admin/login" },
        { "Category": "Portal URL", "Item": "Member Login (OTP)", "Value": "https://akitdaekm.com/login" },
        { "Category": "Portal URL", "Item": "Member Registration", "Value": "https://akitdaekm.com/register" },
        { "Category": "Portal URL", "Item": "AGM Registration", "Value": "https://akitdaekm.com/agm" },
        { "Category": "Portal URL", "Item": "AGM Admin & Scanner", "Value": "https://akitdaekm.com/agm/admin" },
        { "Category": "Bank & UPI", "Item": "UPI ID", "Value": paySettings.upiId },
        { "Category": "Bank & UPI", "Item": "Bank Name", "Value": paySettings.bankName },
        { "Category": "Bank & UPI", "Item": "Account Holder", "Value": paySettings.accountName },
        { "Category": "Bank & UPI", "Item": "Account Number", "Value": paySettings.accountNumber },
        { "Category": "Bank & UPI", "Item": "IFSC Code", "Value": paySettings.ifscCode },
        ...bearers.map((b) => ({
            "Category": `Office Bearer (${b.level})`,
            "Item": `${b.position} — ${b.name}`,
            "Value": b.phone || "",
        })),
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ekmSheetRows), "Ernakulam Admin Logins");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(memberRows), "Members (OTP Login)");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(infoRows), "Office Bearers & Bank");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(allAdminsRows), "All Admin Accounts");

    return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}

export async function GET(request: Request) {
    try {
        const admin = await getAuthedAdmin(request);
        if (!admin) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        if (admin.role !== "SUPER_ADMIN") {
            return NextResponse.json({ message: "Only Super Admin can export master account records." }, { status: 403 });
        }

        const buf = await buildWorkbookBuffer();
        const dateTag = new Date().toISOString().slice(0, 10);

        return new NextResponse(new Uint8Array(buf), {
            status: 200,
            headers: {
                "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                "Content-Disposition": `attachment; filename="AKITDA_Master_Accounts_${dateTag}.xlsx"`,
                "Cache-Control": "no-store",
            },
        });
    } catch (error) {
        console.error("Accounts export error:", error);
        return NextResponse.json({ message: "Failed to generate accounts export." }, { status: 500 });
    }
}

/**
 * Allows Super Admin to optionally set new passwords for selected Admin emails
 * (storing ONLY bcrypt hashes in PostgreSQL) and immediately download the local
 * Excel sheet containing those newly set passwords so nothing is ever stored in
 * plaintext on the server.
 */
export async function POST(request: Request) {
    try {
        const admin = await getAuthedAdmin(request);
        if (!admin) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        if (admin.role !== "SUPER_ADMIN") {
            return NextResponse.json({ message: "Only Super Admin can update passwords and export records." }, { status: 403 });
        }

        const body = await request.json().catch(() => ({}));
        const updates: Record<string, string> = body?.passwords && typeof body.passwords === "object" ? body.passwords : {};
        const newlySet: Record<string, string> = {};

        for (const [rawEmail, rawPass] of Object.entries(updates)) {
            const email = String(rawEmail || "").trim().toLowerCase();
            const pass = String(rawPass || "");
            if (!email || !pass) continue;
            if (pass.length < 6) {
                return NextResponse.json(
                    { message: `Password for ${email} must be at least 6 characters.` },
                    { status: 400 }
                );
            }
            const target = await prisma.admin.findFirst({
                where: { email: { equals: email, mode: "insensitive" } },
            });
            if (target) {
                await prisma.admin.update({
                    where: { id: target.id },
                    data: { password: await bcrypt.hash(pass, 10) },
                });
                newlySet[target.email.toLowerCase()] = pass;
            }
        }

        const buf = await buildWorkbookBuffer(newlySet);
        const dateTag = new Date().toISOString().slice(0, 10);

        return new NextResponse(new Uint8Array(buf), {
            status: 200,
            headers: {
                "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                "Content-Disposition": `attachment; filename="AKITDA_Master_Accounts_${dateTag}.xlsx"`,
                "Cache-Control": "no-store",
            },
        });
    } catch (error) {
        console.error("Accounts password update + export error:", error);
        return NextResponse.json({ message: "Failed to update and export accounts." }, { status: 500 });
    }
}
