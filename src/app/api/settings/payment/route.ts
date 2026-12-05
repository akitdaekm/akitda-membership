import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthedAdmin } from "@/lib/admin-auth";
import {
    DEFAULT_PAYMENT_SETTINGS,
    getPaymentSettings,
    PAYMENT_SETTINGS_KEY,
    PaymentSettings,
} from "@/lib/payment-settings";

export async function GET() {
    const settings = await getPaymentSettings();
    return NextResponse.json(settings);
}

export async function PUT(request: Request) {
    try {
        const admin = await getAuthedAdmin(request);
        if (!admin) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }
        if (admin.role !== "SUPER_ADMIN" && admin.role !== "TREASURER" && admin.role !== "SECRETARY" && admin.role !== "PRESIDENT") {
            return NextResponse.json(
                { message: "You do not have permission to update payment settings." },
                { status: 403 }
            );
        }

        const body = await request.json().catch(() => ({}));
        const upiId = typeof body.upiId === "string" ? body.upiId.trim() : "";
        if (!upiId || !upiId.includes("@")) {
            return NextResponse.json(
                { message: "Please enter a valid UPI ID (e.g., 8547026604@okbizaxis)." },
                { status: 400 }
            );
        }

        const settings: PaymentSettings = {
            upiId,
            payeeName:
                typeof body.payeeName === "string" && body.payeeName.trim()
                    ? body.payeeName.trim()
                    : DEFAULT_PAYMENT_SETTINGS.payeeName,
            bankName:
                typeof body.bankName === "string" && body.bankName.trim()
                    ? body.bankName.trim()
                    : DEFAULT_PAYMENT_SETTINGS.bankName,
            branchName: typeof body.branchName === "string" ? body.branchName.trim() : "",
            accountName:
                typeof body.accountName === "string" && body.accountName.trim()
                    ? body.accountName.trim()
                    : DEFAULT_PAYMENT_SETTINGS.accountName,
            accountNumber: typeof body.accountNumber === "string" ? body.accountNumber.trim() : "",
            ifscCode: typeof body.ifscCode === "string" ? body.ifscCode.trim().toUpperCase() : "",
            accountType:
                typeof body.accountType === "string" && body.accountType.trim()
                    ? body.accountType.trim()
                    : DEFAULT_PAYMENT_SETTINGS.accountType,
        };

        await prisma.setting.upsert({
            where: { key: PAYMENT_SETTINGS_KEY },
            update: { value: JSON.stringify(settings) },
            create: { key: PAYMENT_SETTINGS_KEY, value: JSON.stringify(settings) },
        });

        return NextResponse.json({ message: "Payment & bank settings saved successfully.", settings });
    } catch (error) {
        console.error("Failed to update payment settings:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
