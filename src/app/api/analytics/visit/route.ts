import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => ({}));
        const visitorId = typeof body.visitorId === "string" ? body.visitorId.trim().slice(0, 128) : "";
        const rawPath = typeof body.path === "string" ? body.path.trim().slice(0, 256) : "/";
        const path = rawPath.startsWith("/") ? rawPath.split("?")[0] : "/";

        if (!visitorId || path.startsWith("/admin") || path.startsWith("/api")) {
            return NextResponse.json({ ok: false }, { status: 200 });
        }

        const userAgent = request.headers.get("user-agent")?.slice(0, 300) || null;

        await prisma.siteVisit.create({
            data: {
                visitorId,
                path,
                userAgent,
            },
        });

        return NextResponse.json({ ok: true });
    } catch {
        // Never fail page loads due to analytics
        return NextResponse.json({ ok: false }, { status: 200 });
    }
}
