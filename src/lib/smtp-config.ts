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

let cachedSmtp: { config: SmtpConfig | null; expiresAt: number } | null = null;

/**
 * Resolves active SMTP configuration with 60s caching to avoid redundant DB lookups.
 */
export async function resolveSmtpConfig(): Promise<SmtpConfig | null> {
    if (cachedSmtp && cachedSmtp.expiresAt > Date.now()) {
        return cachedSmtp.config;
    }

    try {
        const record = await prisma.setting.findUnique({
            where: { key: SMTP_SETTING_KEY },
        });
        if (record?.value) {
            const parsed = JSON.parse(record.value);
            if (parsed.host && parsed.user && parsed.pass) {
                const port = Number(parsed.port) || 465;
                const cfg: SmtpConfig = {
                    host: String(parsed.host).trim(),
                    port,
                    secure: parsed.secure !== undefined ? Boolean(parsed.secure) : port === 465,
                    user: String(parsed.user).trim(),
                    pass: String(parsed.pass),
                    from: parsed.from
                        ? String(parsed.from).trim()
                        : `"AKITDA Support" <${String(parsed.user).trim()}>`,
                };
                cachedSmtp = { config: cfg, expiresAt: Date.now() + 60_000 };
                return cfg;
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
        cachedSmtp = { config: null, expiresAt: Date.now() + 30_000 };
        return null;
    }

    const cfg: SmtpConfig = {
        host,
        port,
        secure: process.env.SMTP_SECURE === "true" || port === 465,
        user,
        pass,
        from,
    };
    cachedSmtp = { config: cfg, expiresAt: Date.now() + 60_000 };
    return cfg;
}
