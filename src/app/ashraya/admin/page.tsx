"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, HeartHandshake, Lock, LogOut, ShieldCheck } from "lucide-react";
import { AdminAshrayaTab } from "@/components/AdminAshrayaTab";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AshrayaAdminPage() {
    const [authState, setAuthState] = useState<"loading" | "authed" | "unauthed">("loading");
    const [adminName, setAdminName] = useState<string | null>(null);
    const [loginEmail, setLoginEmail] = useState("");
    const [loginPassword, setLoginPassword] = useState("");
    const [loginError, setLoginError] = useState<string | null>(null);
    const [loggingIn, setLoggingIn] = useState(false);

    const checkAuth = useCallback(async () => {
        try {
            const res = await fetch("/api/admin/me");
            if (!res.ok) {
                setAuthState("unauthed");
                return;
            }
            const data = await res.json();
            setAdminName(data.admin?.name || data.admin?.email || "Admin");
            setAuthState("authed");
        } catch {
            setAuthState("unauthed");
        }
    }, []);

    useEffect(() => {
        checkAuth();
    }, [checkAuth]);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoginError(null);
        setLoggingIn(true);
        try {
            const res = await fetch("/api/admin/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: loginEmail, password: loginPassword }),
            });
            const data = await res.json();
            if (!res.ok) {
                setLoginError(data.message || "Invalid email or password");
                return;
            }
            setLoginPassword("");
            await checkAuth();
        } catch {
            setLoginError("Network error while signing in.");
        } finally {
            setLoggingIn(false);
        }
    };

    const handleLogout = async () => {
        await fetch("/api/admin/logout", { method: "POST" });
        setAuthState("unauthed");
        setAdminName(null);
    };

    if (authState === "loading") {
        return (
            <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center">
                <p className="text-sm text-slate-400">Checking admin session...</p>
            </div>
        );
    }

    if (authState === "unauthed") {
        return (
            <div className="min-h-screen bg-gradient-to-b from-[#06234b] via-[#082d5e] to-[#041836] text-slate-100 flex items-center justify-center p-4">
                <div className="w-full max-w-md rounded-2xl bg-slate-900/95 border border-[#f3c969]/30 p-7 shadow-2xl space-y-6">
                    <div className="text-center space-y-2">
                        <div className="mx-auto h-14 w-14 rounded-2xl bg-white p-1.5 flex items-center justify-center shadow">
                            <img src="/akitda-logo.png" alt="AKITDA Logo" className="h-full w-full object-contain" />
                        </div>
                        <p className="text-xs uppercase tracking-widest text-[#f3c969] font-bold pt-1">
                            ALL KERALA IT DEALERS ASSOCIATION
                        </p>
                        <h1 className="text-xl font-extrabold text-white flex items-center justify-center gap-2">
                            <Lock className="h-5 w-5 text-[#f3c969]" />
                            Ashraya Admin Portal
                        </h1>
                        <p className="text-xs text-slate-400">
                            Sign in with your AKITDA Admin account to view Ashraya registrations and update executive calls.
                        </p>
                    </div>

                    {loginError && (
                        <div className="p-3 rounded-lg bg-red-950/70 border border-red-800 text-red-200 text-xs">
                            {loginError}
                        </div>
                    )}

                    <form onSubmit={handleLogin} className="space-y-4">
                        <div>
                            <Label className="text-xs text-slate-300">Admin Email</Label>
                            <Input
                                type="email"
                                required
                                value={loginEmail}
                                onChange={(e) => setLoginEmail(e.target.value)}
                                placeholder="admin@akitdaekm.com"
                                className="bg-slate-950 border-slate-700 text-white mt-1"
                            />
                        </div>
                        <div>
                            <Label className="text-xs text-slate-300">Password</Label>
                            <Input
                                type="password"
                                required
                                value={loginPassword}
                                onChange={(e) => setLoginPassword(e.target.value)}
                                placeholder="••••••••"
                                className="bg-slate-950 border-slate-700 text-white mt-1"
                            />
                        </div>
                        <Button
                            type="submit"
                            disabled={loggingIn}
                            className="w-full bg-[#0b3d7a] hover:bg-[#104e9c] text-[#f3c969] border border-[#f3c969]/40 font-bold"
                        >
                            {loggingIn ? "Signing in..." : "Sign In to Ashraya Admin"}
                        </Button>
                    </form>

                    <div className="text-center pt-2 border-t border-slate-800">
                        <Link href="/ashraya" className="text-xs text-slate-400 hover:text-[#f3c969] transition">
                            ← Back to Ashraya Registration Page
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100">
            <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur sticky top-0 z-20">
                <div className="max-w-[1600px] mx-auto px-4 lg:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-white p-1 flex items-center justify-center shrink-0">
                            <img src="/akitda-logo.png" alt="AKITDA Logo" className="h-full w-full object-contain" />
                        </div>
                        <div>
                            <h1 className="text-lg font-extrabold text-white flex items-center gap-2">
                                <HeartHandshake className="h-5 w-5 text-[#f3c969]" />
                                AKITDA Ashraya — Admin &amp; Call Database
                            </h1>
                            <p className="text-xs text-slate-400">
                                Signed in as <span className="text-amber-300 font-medium">{adminName}</span>
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href="/admin/dashboard"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition"
                        >
                            <ShieldCheck className="h-3.5 w-3.5 text-blue-400" />
                            Main Admin Dashboard
                        </Link>
                        <Link
                            href="/ashraya"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition"
                        >
                            <ArrowLeft className="h-3.5 w-3.5" />
                            Public Page
                        </Link>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleLogout}
                            className="text-red-400 hover:text-red-300 hover:bg-slate-800 text-xs"
                        >
                            <LogOut className="h-3.5 w-3.5 mr-1" />
                            Logout
                        </Button>
                    </div>
                </div>
            </header>

            <main className="max-w-[1600px] mx-auto px-4 lg:px-6 py-6">
                <AdminAshrayaTab />
            </main>
        </div>
    );
}
