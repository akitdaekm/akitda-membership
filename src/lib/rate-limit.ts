/**
 * Lightweight in-memory sliding-window rate limiter to protect login & OTP
 * verification endpoints against brute-force guessing.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
    key: string,
    maxAttempts: number = 8,
    windowMs: number = 10 * 60 * 1000
): { allowed: boolean; retryAfterSec: number } {
    const now = Date.now();
    // Periodic cleanup when map grows
    if (buckets.size > 2000) {
        for (const [k, v] of buckets) {
            if (v.resetAt <= now) buckets.delete(k);
        }
    }

    const entry = buckets.get(key);
    if (!entry || entry.resetAt <= now) {
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return { allowed: true, retryAfterSec: 0 };
    }

    if (entry.count >= maxAttempts) {
        return {
            allowed: false,
            retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
        };
    }

    entry.count += 1;
    return { allowed: true, retryAfterSec: 0 };
}

export function clearRateLimit(key: string): void {
    buckets.delete(key);
}

export function getClientIp(request: Request): string {
    const xff = request.headers.get("x-forwarded-for");
    if (xff) return xff.split(",")[0].trim();
    return request.headers.get("x-real-ip")?.trim() || "unknown";
}
