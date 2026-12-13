"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface BroadcastStatus {
    inProgress: boolean;
    total: number;
    sent: number;
    failed: number;
    audience: string;
    startedAt: string | null;
    finishedAt: string | null;
}

export function AdminBroadcastDialog() {
    const [open, setOpen] = useState(false);
    const [audience, setAudience] = useState("ACTIVE");
    const [message, setMessage] = useState("");
    const [testMobile, setTestMobile] = useState("");
    const [sending, setSending] = useState(false);
    const [sendingTest, setSendingTest] = useState(false);
    const [counts, setCounts] = useState<Record<string, number>>({});
    const [status, setStatus] = useState<BroadcastStatus | null>(null);

    async function fetchBroadcastStatus() {
        try {
            const res = await fetch("/api/admin/broadcast-whatsapp", { cache: "no-store" });
            if (res.ok) {
                const d = await res.json();
                setCounts(d.counts || {});
                setStatus(d.status || null);
            }
        } catch {
            /* ignore */
        }
    }

    useEffect(() => {
        if (!open || !status?.inProgress) return;
        const timer = setInterval(() => {
            void fetchBroadcastStatus();
        }, 2000);
        return () => clearInterval(timer);
    }, [open, status?.inProgress]);

    return (
        <>
            <Button
                onClick={() => {
                    setOpen(true);
                    void fetchBroadcastStatus();
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-md"
            >
                📢 Broadcast WhatsApp
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="bg-slate-900 border-slate-800 text-white sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="text-emerald-400">📢 Broadcast WhatsApp Message</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <Label className="text-slate-300 text-xs">Target Members</Label>
                            <select
                                value={audience}
                                onChange={(e) => setAudience(e.target.value)}
                                className="w-full rounded-md bg-slate-950 border border-slate-700 text-white text-sm px-3 py-2"
                            >
                                <option value="ACTIVE">
                                    Active Members ({counts.ACTIVE ?? 0})
                                </option>
                                <option value="ALL_NON_REJECTED">
                                    All Non-Rejected Members ({counts.ALL_NON_REJECTED ?? 0})
                                </option>
                                <option value="APPROVED">
                                    Approved — Awaiting Payment ({counts.APPROVED ?? 0})
                                </option>
                                <option value="PAYMENT_PENDING">
                                    Payment Pending Verification ({counts.PAYMENT_PENDING ?? 0})
                                </option>
                                <option value="PENDING">
                                    Pending Approval ({counts.PENDING ?? 0})
                                </option>
                                <option value="EXISTING">
                                    Existing Members ({counts.EXISTING ?? 0})
                                </option>
                                <option value="NEW">
                                    New Members ({counts.NEW ?? 0})
                                </option>
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="broadcastMsg" className="text-slate-300 text-xs">
                                Message (supports *bold*, {"{name}"}, {"{company}"})
                            </Label>
                            <textarea
                                id="broadcastMsg"
                                rows={5}
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                                placeholder={"Dear {name},\n\nImportant announcement from AKITDA Ernakulam..."}
                                className="w-full rounded-md bg-slate-950 border border-slate-700 text-white text-sm p-3 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            />
                        </div>

                        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 space-y-2">
                            <Label className="text-slate-400 text-xs">Test on Your Own WhatsApp First (Optional)</Label>
                            <div className="flex gap-2">
                                <Input
                                    value={testMobile}
                                    onChange={(e) => setTestMobile(e.target.value)}
                                    placeholder="10-digit WhatsApp mobile"
                                    className="bg-slate-900 border-slate-700 text-white text-sm"
                                />
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={sendingTest || !message.trim()}
                                    className="border-slate-700 text-slate-200 hover:bg-slate-800 shrink-0"
                                    onClick={async () => {
                                        setSendingTest(true);
                                        try {
                                            const res = await fetch("/api/admin/broadcast-whatsapp", {
                                                method: "POST",
                                                headers: { "Content-Type": "application/json" },
                                                body: JSON.stringify({
                                                    audience: "TEST",
                                                    testMobile,
                                                    message,
                                                }),
                                            });
                                            const d = await res.json();
                                            alert(d.message || "Done");
                                        } catch {
                                            alert("Failed to send test WhatsApp.");
                                        } finally {
                                            setSendingTest(false);
                                        }
                                    }}
                                >
                                    {sendingTest ? "Sending..." : "Send Test"}
                                </Button>
                            </div>
                        </div>

                        {status && (status.inProgress || status.total > 0) && (
                            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs space-y-1">
                                <div className="flex justify-between font-medium">
                                    <span className={status.inProgress ? "text-amber-400" : "text-emerald-400"}>
                                        {status.inProgress ? "⏳ Sending Broadcast..." : "✅ Last Broadcast Complete"}
                                    </span>
                                    <span className="text-slate-300">
                                        {status.sent} sent / {status.failed} failed (of {status.total})
                                    </span>
                                </div>
                                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                                    <div
                                        className="bg-emerald-500 h-full transition-all"
                                        style={{
                                            width: `${
                                                status.total > 0
                                                    ? Math.round(((status.sent + status.failed) / status.total) * 100)
                                                    : 0
                                            }%`,
                                        }}
                                    />
                                </div>
                            </div>
                        )}

                        <div className="flex justify-end gap-2 pt-1">
                            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                                Close
                            </Button>
                            <Button
                                type="button"
                                disabled={sending || Boolean(status?.inProgress) || !message.trim()}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                                onClick={async () => {
                                    const count = counts[audience] ?? 0;
                                    if (!confirm(`Send this WhatsApp message to ${count} members?`)) return;
                                    setSending(true);
                                    try {
                                        const res = await fetch("/api/admin/broadcast-whatsapp", {
                                            method: "POST",
                                            headers: { "Content-Type": "application/json" },
                                            body: JSON.stringify({
                                                audience,
                                                message,
                                            }),
                                        });
                                        const d = await res.json();
                                        if (!res.ok) {
                                            alert(d.message || "Failed to start broadcast.");
                                        } else {
                                            if (d.status) setStatus(d.status);
                                            void fetchBroadcastStatus();
                                        }
                                    } catch {
                                        alert("Failed to start broadcast.");
                                    } finally {
                                        setSending(false);
                                    }
                                }}
                            >
                                {sending || status?.inProgress
                                    ? "Broadcasting..."
                                    : `Send to ${counts[audience] ?? 0} Members`}
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
