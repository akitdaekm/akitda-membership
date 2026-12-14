import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthedAdmin } from "@/lib/admin-auth";
import { NotificationService, formatMemberGreeting } from "@/lib/notifications";

type AgmAudienceKey =
    | "AGM_ALL"
    | "AGM_CHECKED_IN"
    | "AGM_NOT_CHECKED_IN"
    | "MEMBERS_ACTIVE"
    | "MEMBERS_ALL"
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

interface Recipient {
    mobile: string;
    name: string;
    company: string;
    passId: string;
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

function normalizePhoneKey(mobile: string): string {
    const digits = (mobile || "").replace(/\D/g, "");
    return digits.length >= 10 ? digits.slice(-10) : digits;
}

function personalizeMessage(
    template: string,
    name: string,
    company: string,
    passId: string
): string {
    return template
        .replace(/\{name\}/gi, name)
        .replace(/\{company\}/gi, company)
        .replace(/\{passid\}/gi, passId);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function dedupeRecipients(items: Recipient[]): Recipient[] {
    const seen = new Set<string>();
    const result: Recipient[] = [];
    for (const item of items) {
        if (item.mobile.length < 10 || seen.has(item.mobile)) continue;
        seen.add(item.mobile);
        result.push(item);
    }
    return result;
}

async function getRecipientsForAudience(audience: AgmAudienceKey): Promise<Recipient[]> {
    if (audience === "AGM_ALL" || audience === "AGM_CHECKED_IN" || audience === "AGM_NOT_CHECKED_IN") {
        const registrations = await prisma.agmRegistration.findMany({
            include: {
                _count: {
                    select: { scans: true },
                },
            },
            orderBy: { registeredAt: "desc" },
        });

        const filtered = registrations.filter((r) => {
            if (audience === "AGM_CHECKED_IN") return r._count.scans > 0;
            if (audience === "AGM_NOT_CHECKED_IN") return r._count.scans === 0;
            return true;
        });

        return dedupeRecipients(
            filtered.map((r) => ({
                mobile: normalizePhoneKey(r.phone),
                name: r.name || r.company,
                company: r.company,
                passId: r.passId,
            }))
        );
    }

    const where =
        audience === "MEMBERS_ACTIVE"
            ? { status: "ACTIVE" }
            : { status: { not: "REJECTED" } };

    const members = await prisma.member.findMany({
        where,
        orderBy: { joinedAt: "desc" },
        include: { partners: { orderBy: { id: "asc" }, take: 1 } },
    });

    return dedupeRecipients(
        members.map((m) => ({
            mobile: normalizePhoneKey(m.primaryMobile),
            name: formatMemberGreeting(m.partners?.[0]?.name, m.companyName),
            company: m.companyName,
            passId: m.membershipId || "",
        }))
    );
}

export async function GET(request: Request) {
    try {
        const admin = await getAuthedAdmin(request);
        if (!admin) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }

        const [registrations, members] = await Promise.all([
            prisma.agmRegistration.findMany({
                select: {
                    phone: true,
                    _count: { select: { scans: true } },
                },
            }),
            prisma.member.findMany({
                select: {
                    status: true,
                    primaryMobile: true,
                },
            }),
        ]);

        const agmAllPhones = new Set<string>();
        const agmCheckedInPhones = new Set<string>();
        const agmNotCheckedInPhones = new Set<string>();

        for (const r of registrations) {
            const key = normalizePhoneKey(r.phone);
            if (key.length < 10) continue;
            agmAllPhones.add(key);
            if (r._count.scans > 0) {
                agmCheckedInPhones.add(key);
            } else {
                agmNotCheckedInPhones.add(key);
            }
        }

        const activeMemberPhones = new Set<string>();
        const allMemberPhones = new Set<string>();

        for (const m of members) {
            if (m.status === "REJECTED") continue;
            const key = normalizePhoneKey(m.primaryMobile);
            if (key.length < 10) continue;
            allMemberPhones.add(key);
            if (m.status === "ACTIVE") {
                activeMemberPhones.add(key);
            }
        }

        return NextResponse.json({
            counts: {
                AGM_ALL: agmAllPhones.size,
                AGM_CHECKED_IN: agmCheckedInPhones.size,
                AGM_NOT_CHECKED_IN: agmNotCheckedInPhones.size,
                MEMBERS_ACTIVE: activeMemberPhones.size,
                MEMBERS_ALL: allMemberPhones.size,
            },
            status: broadcastState,
        });
    } catch (error) {
        console.error("AGM Broadcast GET error:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const admin = await getAuthedAdmin(request);
        if (!admin) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }

        const body = await request.json();
        const audience = (body.audience || "AGM_ALL") as AgmAudienceKey;
        const rawMessage = typeof body.message === "string" ? body.message.trim() : "";
        const testMobile = typeof body.testMobile === "string" ? body.testMobile.trim() : "";

        if (!rawMessage) {
            return NextResponse.json({ message: "Message content is required." }, { status: 400 });
        }

        if (audience === "TEST") {
            const digits = normalizePhoneKey(testMobile);
            if (digits.length < 10) {
                return NextResponse.json(
                    { message: "Please enter a valid 10-digit WhatsApp number for test." },
                    { status: 400 }
                );
            }
            const previewMsg = personalizeMessage(
                rawMessage,
                admin.name || "Member",
                "AKITDA Ernakulam",
                "AGM-TEST-001"
            );
            const ok = await NotificationService.send("WHATSAPP", {
                to: digits,
                message: previewMsg,
            });
            if (!ok) {
                return NextResponse.json(
                    { message: "Failed to send test WhatsApp. Check WhatsApp Gateway Status." },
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

        const recipients = await getRecipientsForAudience(audience);
        if (recipients.length === 0) {
            return NextResponse.json(
                { message: "No members with valid WhatsApp numbers found in this group." },
                { status: 400 }
            );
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
                    const text = personalizeMessage(rawMessage, r.name, r.company, r.passId);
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
                console.error("AGM Broadcast background loop error:", err);
            } finally {
                broadcastState.inProgress = false;
                broadcastState.finishedAt = new Date().toISOString();
            }
        })();

        return NextResponse.json({
            message: `WhatsApp broadcast started for ${recipients.length} recipients.`,
            total: recipients.length,
            status: broadcastState,
        });
    } catch (error) {
        console.error("AGM Broadcast POST error:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
