"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageSquare } from "lucide-react";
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

export function AgmBroadcastDialog() {
    const [open, setOpen] = useState(false);
    const [audience, setAudience] = useState("AGM_ALL");
    const [message, setMessage] = useState("");
    const [testMobile, setTestMobile] = useState("");
    const [sending, setSending] = useState(false);
    const [sendingTest, setSendingTest] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const [counts, setCounts] = useState<Record<string, number>>({});
    const [status, setStatus] = useState<BroadcastStatus | null>(null);

    const fetchBroadcastStatus = useCallback(async () => {
        try {
            const res = await fetch("/api/agm/broadcast-whatsapp", { cache: "no-store" });
            if (res.ok) {
                const d = await res.json();
                setCounts(d.counts || {});
                setStatus(d.status || null);
            }
        } catch {
            /* ignore */
        }
    }, []);

    useEffect(() => {
        if (!open || !status?.inProgress) return;
        const timer = setInterval(() => {
            void fetchBroadcastStatus();
        }, 2000);
        return () => clearInterval(timer);
    }, [open, status?.inProgress, fetchBroadcastStatus]);

    const handleSendTest = async () => {
        setFeedback(null);
        setSendingTest(true);
        try {
            const res = await fetch("/api/agm/broadcast-whatsapp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    audience: "TEST",
                    testMobile,
                    message,
                }),
            });
            const d = await res.json();
            setFeedback({
                type: res.ok ? "success" : "error",
                text: d.message || (res.ok ? "Test WhatsApp sent." : "Failed to send test WhatsApp."),
            });
        } catch {
            setFeedback({ type: "error", text: "Network error while sending test WhatsApp." });
        } finally {
            setSendingTest(false);
        }
    };

    const handleStartBroadcast = async () => {
        const count = counts[audience] ?? 0;
        if (!window.confirm(`Send this WhatsApp message to ${count} recipients?`)) return;
        setFeedback(null);
        setSending(true);
        try {
            const res = await fetch("/api/agm/broadcast-whatsapp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    audience,
                    message,
                }),
            });
            const d = await res.json();
            if (!res.ok) {
                setFeedback({ type: "error", text: d.message || "Failed to start broadcast." });
            } else {
                setFeedback({ type: "success", text: d.message || "Broadcast started." });
                if (d.status) setStatus(d.status);
                void fetchBroadcastStatus();
            }
        } catch {
            setFeedback({ type: "error", text: "Network error while starting broadcast." });
        } finally {
            setSending(false);
        }
    };

    return (
        <>
            <button
                type="button"
                onClick={() => {
                    setFeedback(null);
                    setOpen(true);
                    void fetchBroadcastStatus();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white shadow-md cursor-pointer"
            >
                <MessageSquare className="h-3.5 w-3.5" />
                Broadcast WhatsApp
            </button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="bg-slate-900 border-slate-800 text-white sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="text-emerald-400">
                            Broadcast WhatsApp Message
                        </DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <Label className="text-slate-300 text-xs">Target Recipients</Label>
                            <select
                                value={audience}
                                onChange={(e) => setAudience(e.target.value)}
                                className="w-full rounded-md bg-slate-950 border border-slate-700 text-white text-sm px-3 py-2"
                            >
                                <option value="AGM_ALL">
                                    All AGM Registered Delegates ({counts.AGM_ALL ?? 0})
                                </option>
                                <option value="AGM_CHECKED_IN">
                                    AGM Checked-In Delegates ({counts.AGM_CHECKED_IN ?? 0})
                                </option>
                                <option value="AGM_NOT_CHECKED_IN">
                                    AGM Not Yet Checked-In ({counts.AGM_NOT_CHECKED_IN ?? 0})
                                </option>
                                <option value="MEMBERS_ACTIVE">
                                    All Active AKITDA Members ({counts.MEMBERS_ACTIVE ?? 0})
                                </option>
                                <option value="MEMBERS_ALL">
                                    All Non-Rejected AKITDA Members ({counts.MEMBERS_ALL ?? 0})
                                </option>
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="agmBroadcastMsg" className="text-slate-300 text-xs">
                                Message (supports *bold*, {"{name}"}, {"{company}"}, {"{passId}"})
                            </Label>
                            <textarea
                                id="agmBroadcastMsg"
                                rows={5}
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                                placeholder={"Dear {name},\n\nImportant update regarding AKITDA General Body Meeting 2026..."}
                                className="w-full rounded-md bg-slate-950 border border-slate-700 text-white text-sm p-3 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            />
                        </div>

                        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 space-y-2">
                            <Label className="text-slate-400 text-xs">
                                Test on Your Own WhatsApp First (Optional)
                            </Label>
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
                                    onClick={handleSendTest}
                                >
                                    {sendingTest ? "Sending..." : "Send Test"}
                                </Button>
                            </div>
                        </div>

                        {feedback && (
                            <div
                                className={`rounded-lg border p-2.5 text-xs ${
                                    feedback.type === "success"
                                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                                        : "bg-red-500/15 border-red-500/30 text-red-300"
                                }`}
                            >
                                {feedback.text}
                            </div>
                        )}

                        {status && (status.inProgress || status.total > 0) && (
                            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs space-y-1">
                                <div className="flex justify-between font-medium">
                                    <span className={status.inProgress ? "text-amber-400" : "text-emerald-400"}>
                                        {status.inProgress ? "Sending Broadcast..." : "Last Broadcast Complete"}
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
                                disabled={
                                    sending ||
                                    Boolean(status?.inProgress) ||
                                    !message.trim() ||
                                    (counts[audience] ?? 0) === 0
                                }
                                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                                onClick={handleStartBroadcast}
                            >
                                {sending || status?.inProgress
                                    ? "Broadcasting..."
                                    : `Send to ${counts[audience] ?? 0} Recipients`}
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
