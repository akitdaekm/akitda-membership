import { prisma } from "@/lib/prisma";
import { getFinancialYear } from "@/lib/financial-year";

/**
 * Next receipt number for the current financial year, e.g. EKM/2627/016.
 * Uses max existing sequence + 1, so reversals / gaps can never cause duplicates.
 */
export async function nextReceiptNumber(): Promise<string> {
    const { startYear, endYear } = getFinancialYear();
    const prefix = `EKM/${String(startYear).slice(-2)}${String(endYear).slice(-2)}/`;
    const rows = await prisma.payment.findMany({
        where: { receiptNumber: { startsWith: prefix } },
        select: { receiptNumber: true },
    });
    let max = 0;
    for (const r of rows) {
        const n = parseInt((r.receiptNumber || "").slice(prefix.length), 10);
        if (!isNaN(n) && n > max) max = n;
    }
    return `${prefix}${String(max + 1).padStart(3, "0")}`;
}
