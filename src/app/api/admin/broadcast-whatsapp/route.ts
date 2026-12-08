import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthedAdmin } from "@/lib/admin-auth";
import { NotificationService, formatMemberGreeting } from "@/lib/notifications";

type AudienceKey =
    | "ACTIVE"
    | "ALL_NON_REJECTED"
    | "APPROVED"
    | "PAYMENT_PENDING"
    | "PENDING"
    | "EXISTING"
    | "NEW"
    | "TEST";

interface BroadcastState {
    inProgress: boolean;
    total: number;
    sent: number;
    failed: number;
    audience: string;
    startedAt: string | null;
    finishedAt: string | null;
    startedBy: string | null;
}

const broadcastState: BroadcastState = {
    inProgress: false,
    total: 0,
    sent: 0,
    failed: 0,
    audience: "",
    startedAt: null,
    finishedAt: null,
    startedBy: null,
};

function buildWhereForAudience(audience: AudienceKey) {
    switch (audience) {
        case "ACTIVE":
            return { status: "ACTIVE" };
        case "APPROVED":
            return { status: "APPROVED" };
        case "PAYMENT_PENDING":
            return { status: "PAYMENT_PENDING" };
        case "PENDING":
            return { status: { in: ["PENDING", "PROFILE_PENDING"] } };
        case "EXISTING":
            return { memberType: "EXISTING", status: { not: "REJECTED" } };
        case "NEW":
            return { memberType: "NEW", status: { not: "REJECTED" } };
        case "ALL_NON_REJECTED":
        default:
            return { status: { not: "REJECTED" } };
    }
}

function normalizePhoneKey(mobile: string): string {
    const digits = (mobile || "").replace(/\D/g, "");
    return digits.length >= 10 ? digits.slice(-10) : digits;
}

function personalizeMessage(template: string, name: string, company: string): string {
    return template
        .replace(/\{name\}/gi, name)
        .replace(/\{company\}/gi, company);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function GET(request: Request) {
    try {
        const admin = await getAuthedAdmin(request);
        if (!admin) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }
        if (!admin.permissions.viewMembers) {
            return NextResponse.json({ message: "Forbidden" }, { status: 403 });
        }

        const members = await prisma.member.findMany({
            select: { status: true, memberType: true, primaryMobile: true },
        });

        const counts = {
            ACTIVE: 0,
            ALL_NON_REJECTED: 0,
            APPROVED: 0,
            PAYMENT_PENDING: 0,
            PENDING: 0,
            EXISTING: 0,
            NEW: 0,
        };

        for (const m of members) {
            if (!normalizePhoneKey(m.primaryMobile)) continue;
            if (m.status === "REJECTED") continue;
            counts.ALL_NON_REJECTED++;
            if (m.status === "ACTIVE") counts.ACTIVE++;
            if (m.status === "APPROVED") counts.APPROVED++;
            if (m.status === "PAYMENT_PENDING") counts.PAYMENT_PENDING++;
            if (m.status === "PENDING" || m.status === "PROFILE_PENDING") counts.PENDING++;
            if (m.memberType === "EXISTING") counts.EXISTING++;
            if (m.memberType === "NEW") counts.NEW++;
        }

        return NextResponse.json({ counts, status: broadcastState });
    } catch (error) {
        console.error("Broadcast GET error:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const admin = await getAuthedAdmin(request);
        if (!admin) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }
        if (!admin.permissions.viewMembers) {
            return NextResponse.json({ message: "You do not have permission to send broadcasts." }, { status: 403 });
        }

        const body = await request.json();
        const audience = (body.audience || "ACTIVE") as AudienceKey;
        const rawMessage = typeof body.message === "string" ? body.message.trim() : "";
        const testMobile = typeof body.testMobile === "string" ? body.testMobile.trim() : "";

        if (!rawMessage) {
            return NextResponse.json({ message: "Message content is required." }, { status: 400 });
        }

        if (audience === "TEST") {
            const digits = normalizePhoneKey(testMobile);
            if (digits.length < 10) {
                return NextResponse.json({ message: "Please enter a valid 10-digit WhatsApp number for test." }, { status: 400 });
            }
            const previewMsg = personalizeMessage(rawMessage, admin.name || "Member", "AKITDA Ernakulam");
            const ok = await NotificationService.send("WHATSAPP", {
                to: digits,
                message: previewMsg,
            });
            if (!ok) {
                return NextResponse.json(
                    { message: "Failed to send test WhatsApp. Check Settings -> WhatsApp Gateway Status." },
                    { status: 502 }
                );
            }
            return NextResponse.json({
                message: `Test WhatsApp sent to ${digits}.`,
                sent: 1,
                failed: 0,
                total: 1,
            });
        }

        if (broadcastState.inProgress) {
            return NextResponse.json(
                {
                    message: `A broadcast is already in progress (${broadcastState.sent + broadcastState.failed}/${broadcastState.total}). Please wait until it finishes.`,
                    status: broadcastState,
                },
                { status: 409 }
            );
        }

        const members = await prisma.member.findMany({
            where: buildWhereForAudience(audience),
            orderBy: { joinedAt: "desc" },
            include: { partners: { orderBy: { id: "asc" }, take: 1 } },
        });

        // Deduplicate by 10-digit mobile number
        const seen = new Set<string>();
        const recipients: { mobile: string; name: string; company: string }[] = [];
        for (const m of members) {
            const key = normalizePhoneKey(m.primaryMobile);
            if (key.length < 10 || seen.has(key)) continue;
            seen.add(key);
            recipients.push({
                mobile: key,
                name: formatMemberGreeting(m.partners?.[0]?.name, m.companyName),
                company: m.companyName,
            });
        }

        if (recipients.length === 0) {
            return NextResponse.json({ message: "No members with valid WhatsApp numbers found in this group." }, { status: 400 });
        }

        broadcastState.inProgress = true;
        broadcastState.total = recipients.length;
        broadcastState.sent = 0;
        broadcastState.failed = 0;
        broadcastState.audience = audience;
        broadcastState.startedAt = new Date().toISOString();
        broadcastState.finishedAt = null;
        broadcastState.startedBy = admin.email;

        // Run sequentially in background with a safe 1.2s delay between messages
        void (async () => {
            try {
                for (let i = 0; i < recipients.length; i++) {
                    const r = recipients[i];
                    const text = personalizeMessage(rawMessage, r.name, r.company);
                    const ok = await NotificationService.send("WHATSAPP", {
                        to: r.mobile,
                        message: text,
                    });
                    if (ok) {
                        broadcastState.sent++;
                    } else {
                        broadcastState.failed++;
                    }
                    if (i < recipients.length - 1) {
                        await sleep(1200);
                    }
                }
            } catch (err) {
                console.error("Broadcast background loop error:", err);
            } finally {
                broadcastState.inProgress = false;
                broadcastState.finishedAt = new Date().toISOString();
            }
        })();

        return NextResponse.json({
            message: `WhatsApp broadcast started for ${recipients.length} members.`,
            total: recipients.length,
            status: broadcastState,
        });
    } catch (error) {
        console.error("Broadcast POST error:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
