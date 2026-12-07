import { prisma } from "@/lib/prisma";

const DEFAULT_LOCAL_GATEWAY = "http://127.0.0.1:8085";

let cachedGateway: { url: string; expiresAt: number } | null = null;

function normalizeLoopback(url: string): string {
    // Replace localhost with 127.0.0.1 to avoid IPv6 (::1) connect delays on Ubuntu Linux
    return url.trim().replace(/\/+$/, "").replace("://localhost:", "://127.0.0.1:");
}

/**
 * Resolves the active Baileys WhatsApp gateway URL with 60s in-memory caching
 * so consecutive notifications do not pay repeated /health probe roundtrips.
 */
export async function resolveWhatsAppGatewayUrl(forceRefresh = false): Promise<string> {
    if (!forceRefresh && cachedGateway && cachedGateway.expiresAt > Date.now()) {
        return cachedGateway.url;
    }

    const envUrl = process.env.WHATSAPP_API_URL?.trim();
    if (envUrl && !envUrl.includes("trycloudflare.com")) {
        const clean = normalizeLoopback(envUrl);
        cachedGateway = { url: clean, expiresAt: Date.now() + 60_000 };
        return clean;
    }

    // Probe local PM2 wa-server (akitda-wa) on the same VPS
    try {
        const healthRes = await fetch(`${DEFAULT_LOCAL_GATEWAY}/health`, {
            method: "GET",
            signal: AbortSignal.timeout(1200),
        });
        if (healthRes.ok) {
            cachedGateway = { url: DEFAULT_LOCAL_GATEWAY, expiresAt: Date.now() + 60_000 };
            return DEFAULT_LOCAL_GATEWAY;
        }
    } catch {
        // Local wa-server not reachable; fall back to non-stale DB setting
    }

    try {
        const dbSetting = await prisma.setting.findUnique({
            where: { key: "WHATSAPP_API_URL" },
        });
        if (
            dbSetting?.value &&
            dbSetting.value.startsWith("http") &&
            !dbSetting.value.includes("trycloudflare.com")
        ) {
            const clean = normalizeLoopback(dbSetting.value);
            cachedGateway = { url: clean, expiresAt: Date.now() + 30_000 };
            return clean;
        }
    } catch (dbErr) {
        console.warn("[WhatsApp Gateway] Could not fetch WHATSAPP_API_URL from Setting table:", dbErr);
    }

    return DEFAULT_LOCAL_GATEWAY;
}
