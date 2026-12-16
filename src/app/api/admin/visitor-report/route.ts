import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthedAdmin } from "@/lib/admin-auth";

const IST_TIMEZONE = "Asia/Kolkata";

function toIstDateKey(date: Date): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: IST_TIMEZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(date);
}

export async function GET(request: Request) {
    try {
        const admin = await getAuthedAdmin(request);
        if (!admin) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }

        const { searchParams } = new URL(request.url);
        const daysParam = Number(searchParams.get("days") || "30");
        const days = Number.isFinite(daysParam) ? Math.min(Math.max(Math.trunc(daysParam), 1), 90) : 30;

        const now = new Date();
        const todayIst = toIstDateKey(now);
        const cutoff7 = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        const cutoff30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        const cutoffRange = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

        const [allVisits, totalPageViews, uniqueVisitorGroups] = await Promise.all([
            prisma.siteVisit.findMany({
                where: { visitedAt: { gte: cutoff30 < cutoffRange ? cutoff30 : cutoffRange } },
                select: { visitorId: true, path: true, visitedAt: true },
                orderBy: { visitedAt: "desc" },
            }),
            prisma.siteVisit.count(),
            prisma.siteVisit.groupBy({ by: ["visitorId"] }),
        ]);

        const todayVisitors = new Set<string>();
        let todayViews = 0;
        const last7Visitors = new Set<string>();
        let last7Views = 0;
        const last30Visitors = new Set<string>();
        let last30Views = 0;

        const dailyMap = new Map<string, { visitors: Set<string>; views: number }>();
        const pageMap = new Map<string, { visitors: Set<string>; views: number }>();

        for (const v of allVisits) {
            const istKey = toIstDateKey(v.visitedAt);

            if (istKey === todayIst) {
                todayVisitors.add(v.visitorId);
                todayViews += 1;
            }
            if (v.visitedAt >= cutoff7) {
                last7Visitors.add(v.visitorId);
                last7Views += 1;
            }
            if (v.visitedAt >= cutoff30) {
                last30Visitors.add(v.visitorId);
                last30Views += 1;
            }

            if (v.visitedAt >= cutoffRange) {
                let dEntry = dailyMap.get(istKey);
                if (!dEntry) {
                    dEntry = { visitors: new Set<string>(), views: 0 };
                    dailyMap.set(istKey, dEntry);
                }
                dEntry.visitors.add(v.visitorId);
                dEntry.views += 1;

                let pEntry = pageMap.get(v.path);
                if (!pEntry) {
                    pEntry = { visitors: new Set<string>(), views: 0 };
                    pageMap.set(v.path, pEntry);
                }
                pEntry.visitors.add(v.visitorId);
                pEntry.views += 1;
            }
        }

        const daily = Array.from(dailyMap.entries())
            .map(([date, info]) => ({
                date,
                uniqueVisitors: info.visitors.size,
                pageViews: info.views,
            }))
            .sort((a, b) => b.date.localeCompare(a.date));

        const topPages = Array.from(pageMap.entries())
            .map(([path, info]) => ({
                path,
                uniqueVisitors: info.visitors.size,
                pageViews: info.views,
            }))
            .sort((a, b) => b.uniqueVisitors - a.uniqueVisitors || b.pageViews - a.pageViews);

        return NextResponse.json({
            days,
            summary: {
                today: { uniqueVisitors: todayVisitors.size, pageViews: todayViews },
                last7Days: { uniqueVisitors: last7Visitors.size, pageViews: last7Views },
                last30Days: { uniqueVisitors: last30Visitors.size, pageViews: last30Views },
                allTime: { uniqueVisitors: uniqueVisitorGroups.length, pageViews: totalPageViews },
            },
            daily,
            topPages,
        });
    } catch (error) {
        console.error("Visitor report error:", error);
        return NextResponse.json({ message: "Failed to load visitor report" }, { status: 500 });
    }
}
