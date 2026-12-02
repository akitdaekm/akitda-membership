import { prisma } from "@/lib/prisma";

export interface SmtpConfig {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
    from: string;
}

const SMTP_SETTING_KEY = "smtp_settings";

/**
 * Resolves active SMTP configuration.
 * Checks the database `Setting` table (`smtp_settings`) first so live sender updates
 * override stale server `.env` values, then falls back to environment variables.
 */
export async function resolveSmtpConfig(): Promise<SmtpConfig | null> {
    try {
        const record = await prisma.setting.findUnique({
            where: { key: SMTP_SETTING_KEY },
        });
        if (record?.value) {
            const parsed = JSON.parse(record.value);
            if (parsed.host && parsed.user && parsed.pass) {
                const port = Number(parsed.port) || 465;
                return {
                    host: String(parsed.host).trim(),
                    port,
                    secure: parsed.secure !== undefined ? Boolean(parsed.secure) : port === 465,
                    user: String(parsed.user).trim(),
                    pass: String(parsed.pass),
                    from: parsed.from ? String(parsed.from).trim() : `"AKITDA Support" <${String(parsed.user).trim()}>`,
                };
            }
        }
    } catch (err) {
        console.warn("[SMTP Config] Failed to read smtp_settings from Setting table:", err);
    }

    const host = (process.env.OTP_SMTP_HOST || process.env.SMTP_HOST || "").trim();
    const port = parseInt(process.env.OTP_SMTP_PORT || process.env.SMTP_PORT || "587", 10);
    const user = (process.env.OTP_SMTP_USER || process.env.SMTP_USER || "").trim();
    const pass = process.env.OTP_SMTP_PASS || process.env.SMTP_PASS || "";
    const from =
        process.env.OTP_SMTP_FROM ||
        process.env.SMTP_FROM ||
        process.env.SMTP_FROM_EMAIL ||
        (user ? `"AKITDA Support" <${user}>` : "");

    if (!host || !user || !pass) {
        return null;
    }

    return {
        host,
        port,
        secure: process.env.SMTP_SECURE === "true" || port === 465,
        user,
        pass,
        from,
    };
}
