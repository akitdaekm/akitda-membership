import { prisma } from "@/lib/prisma";

export const PAYMENT_SETTINGS_KEY = "payment_settings";

export interface PaymentSettings {
    upiId: string;
    payeeName: string;
    bankName: string;
    accountName: string;
    accountNumber: string;
    ifscCode: string;
}

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
    upiId: "8547026604@okbizaxis",
    payeeName: "AKITDA",
    bankName: "State Bank of India (SBI)",
    accountName: "ALL KERALA IT DEALERS ASSOCIATION",
    accountNumber: "",
    ifscCode: "",
};

export async function getPaymentSettings(): Promise<PaymentSettings> {
    try {
        const record = await prisma.setting.findUnique({
            where: { key: PAYMENT_SETTINGS_KEY },
        });
        if (!record?.value) return { ...DEFAULT_PAYMENT_SETTINGS };
        const parsed = JSON.parse(record.value);
        return {
            upiId: typeof parsed.upiId === "string" && parsed.upiId.trim() ? parsed.upiId.trim() : DEFAULT_PAYMENT_SETTINGS.upiId,
            payeeName: typeof parsed.payeeName === "string" && parsed.payeeName.trim() ? parsed.payeeName.trim() : DEFAULT_PAYMENT_SETTINGS.payeeName,
            bankName: typeof parsed.bankName === "string" ? parsed.bankName.trim() : DEFAULT_PAYMENT_SETTINGS.bankName,
            accountName: typeof parsed.accountName === "string" ? parsed.accountName.trim() : DEFAULT_PAYMENT_SETTINGS.accountName,
            accountNumber: typeof parsed.accountNumber === "string" ? parsed.accountNumber.trim() : "",
            ifscCode: typeof parsed.ifscCode === "string" ? parsed.ifscCode.trim().toUpperCase() : "",
        };
    } catch {
        return { ...DEFAULT_PAYMENT_SETTINGS };
    }
}

/**
 * Builds an identifiable UPI transaction note (<= 35 ASCII chars) so the
 * member's mobile and company name appear directly in the SBI bank statement.
 */
export function buildUpiRemark(mobile?: string | null, companyName?: string | null): string {
    const cleanPhone = (mobile || "").replace(/\D/g, "").slice(-10);
    const cleanCompany = (companyName || "MEMBER")
        .replace(/[^A-Za-z0-9 ]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .toUpperCase();
    const raw = `AK ${cleanPhone} ${cleanCompany}`.trim();
    return raw.slice(0, 35);
}

export function buildUpiUri(opts: {
    upiId: string;
    payeeName: string;
    amount: number;
    remark: string;
}): string {
    const am = opts.amount.toFixed(2);
    return `upi://pay?pa=${encodeURIComponent(opts.upiId.trim())}&pn=${encodeURIComponent(opts.payeeName.trim() || "AKITDA")}&am=${am}&cu=INR&tn=${encodeURIComponent(opts.remark)}`;
}
