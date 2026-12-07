import { NextResponse } from "next/server";
import { getAuthedAdmin } from "@/lib/admin-auth";
import { resolveWhatsAppGatewayUrl } from "@/lib/whatsapp-gateway";
import { NotificationService } from "@/lib/notifications";

export async function GET(request: Request) {
    const admin = await getAuthedAdmin(request);
    if (!admin) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

    try {
        const start = Date.now();
        const url = await resolveWhatsAppGatewayUrl(true);
        const res = await fetch(`${url}/health`, {
            method: "GET",
            signal: AbortSignal.timeout(4000),
        });
        const data = await res.json().catch(() => ({}));
        return NextResponse.json({
            gatewayUrl: url,
            reachable: res.ok,
            connected: Boolean(data.connected),
            account: data.user || null,
            latencyMs: Date.now() - start,
        });
    } catch (error: any) {
        return NextResponse.json({
            reachable: false,
            connected: false,
            error: error?.message || "Gateway unreachable",
        });
    }
}

export async function POST(request: Request) {
    const admin = await getAuthedAdmin(request);
    if (!admin) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const phone = String(body.phone || "").trim();
    if (phone.replace(/\D/g, "").length < 10) {
        return NextResponse.json({ message: "Enter a valid 10-digit WhatsApp mobile number." }, { status: 400 });
    }

    const start = Date.now();
    const ok = await NotificationService.send("WHATSAPP", {
        to: phone,
        message: `✅ AKITDA Ernakulam WhatsApp Gateway Test Successful!\nSent from Admin Portal in ${new Date().toLocaleTimeString("en-IN")}.`,
    });
    const elapsed = Date.now() - start;

    if (!ok) {
        return NextResponse.json(
            { message: `Failed to send WhatsApp test message (${elapsed}ms). Please check WhatsApp QR connection.` },
            { status: 502 }
        );
    }

    return NextResponse.json({
        message: `Test WhatsApp message delivered in ${(elapsed / 1000).toFixed(1)}s!`,
        latencyMs: elapsed,
    });
}
