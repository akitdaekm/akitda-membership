"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const VISITOR_ID_KEY = "akitda_visitor_id";
const DEDUPE_MS = 15 * 60 * 1000;

function getOrCreateVisitorId(): string {
    try {
        const existing = localStorage.getItem(VISITOR_ID_KEY);
        if (existing) return existing;
        const generated =
            typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
                ? crypto.randomUUID()
                : `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
        localStorage.setItem(VISITOR_ID_KEY, generated);
        return generated;
    } catch {
        return `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    }
}

export function VisitorTracker() {
    const pathname = usePathname();

    useEffect(() => {
        if (!pathname || pathname.startsWith("/admin")) return;

        try {
            const dedupeKey = `akitda_visit_last:${pathname}`;
            const lastRaw = sessionStorage.getItem(dedupeKey);
            const now = Date.now();
            if (lastRaw && now - Number(lastRaw) < DEDUPE_MS) {
                return;
            }
            sessionStorage.setItem(dedupeKey, String(now));
        } catch {
            /* ignore storage errors */
        }

        const visitorId = getOrCreateVisitorId();
        const payload = JSON.stringify({ visitorId, path: pathname });

        if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
            const blob = new Blob([payload], { type: "application/json" });
            if (navigator.sendBeacon("/api/analytics/visit", blob)) {
                return;
            }
        }

        fetch("/api/analytics/visit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: payload,
            keepalive: true,
        }).catch(() => {});
    }, [pathname]);

    return null;
}
