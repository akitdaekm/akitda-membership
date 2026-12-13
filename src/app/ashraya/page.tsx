"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
    CheckCircle2,
    HeartHandshake,
    PhoneCall,
    ShieldCheck,
    Sparkles,
    Search,
    UserCheck,
    ArrowRight,
    RotateCcw,
} from "lucide-react";
import { ERNAKULAM_UNITS } from "@/lib/units";

const KERALA_DISTRICTS = [
    "Ernakulam",
    "Thiruvananthapuram",
    "Kollam",
    "Pathanamthitta",
    "Alappuzha",
    "Kottayam",
    "Idukki",
    "Thrissur",
    "Palakkad",
    "Malappuram",
    "Kozhikode",
    "Wayanad",
    "Kannur",
    "Kasaragod",
];

interface RegistrationResult {
    referenceId: string;
    fullName: string;
    companyName: string;
    phone: string;
    district: string;
    unit: string | null;
    status: string;
}

export default function AshrayaPage() {
    const [fullName, setFullName] = useState("");
    const [companyName, setCompanyName] = useState("");
    const [phone, setPhone] = useState("");
    const [email, setEmail] = useState("");
    const [district, setDistrict] = useState("Ernakulam");
    const [unit, setUnit] = useState("");
    const [membershipId, setMembershipId] = useState("");
    const [notes, setNotes] = useState("");

    const [lookupPhone, setLookupPhone] = useState("");
    const [lookingUp, setLookingUp] = useState(false);
    const [lookupInfo, setLookupInfo] = useState<string | null>(null);

    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [result, setResult] = useState<{
        mode: "created" | "updated";
        data: RegistrationResult;
    } | null>(null);

    const handleLookup = async (e: React.FormEvent) => {
        e.preventDefault();
        setLookupInfo(null);
        setErrorMsg(null);
        if (!lookupPhone.trim()) return;
        setLookingUp(true);
        try {
            const res = await fetch(`/api/ashraya/register?phone=${encodeURIComponent(lookupPhone.trim())}`);
            const json = await res.json();
            if (!res.ok) {
                setLookupInfo(json.message || "No existing registration found. You can register below.");
                return;
            }
            const r = json.registration;
            setFullName(r.fullName || "");
            setCompanyName(r.companyName || "");
            setPhone(r.phone || "");
            setEmail(r.email || "");
            setDistrict(r.district || "Ernakulam");
            setUnit(r.unit || "");
            setMembershipId(r.membershipId || "");
            setLookupInfo(
                `Found existing registration (${r.referenceId}). Update any details below and submit.`
            );
        } catch {
            setLookupInfo("Could not look up registration right now.");
        } finally {
            setLookingUp(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg(null);
        setSubmitting(true);

        try {
            const res = await fetch("/api/ashraya/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    fullName,
                    companyName,
                    phone,
                    email,
                    district,
                    unit,
                    membershipId,
                    notes,
                }),
            });

            const json = await res.json();
            if (!res.ok) {
                setErrorMsg(json.message || "Registration failed. Please check your details.");
                return;
            }

            setResult({
                mode: json.status === "updated" ? "updated" : "created",
                data: json.registration,
            });
        } catch {
            setErrorMsg("Network error. Please try again.");
        } finally {
            setSubmitting(false);
        }
    };

    const resetForm = () => {
        setResult(null);
        setErrorMsg(null);
    };

    return (
        <div className="min-h-screen bg-gradient-to-b from-[#06234b] via-[#0b3d7a] to-[#041836] text-slate-50">
            {/* Top Bar */}
            <div className="border-b border-[#f3c969]/25 bg-[#041836]/90 backdrop-blur">
                <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between gap-3">
                    <Link href="/" className="flex items-center gap-4">
                        <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl bg-white p-1.5 shadow-md flex items-center justify-center shrink-0">
                            <img
                                src="/akitda-logo.png"
                                alt="AKITDA Logo"
                                className="h-full w-full object-contain"
                            />
                        </div>
                        <div>
                            <p className="text-base sm:text-2xl md:text-3xl uppercase tracking-wide text-[#f3c969] font-extrabold leading-tight">
                                ALL KERALA IT DEALERS ASSOCIATION
                            </p>
                            <p className="text-xs sm:text-sm font-semibold text-blue-100/90 mt-0.5">
                                AKITDA ആശ്രയ (Ashraya) • Family Protection Scheme
                            </p>
                        </div>
                    </Link>
                </div>
            </div>

            <main className="max-w-5xl mx-auto px-4 py-8 sm:py-10 space-y-8">
                {/* Hero Header */}
                <section className="relative overflow-hidden rounded-3xl border border-[#f3c969]/35 bg-gradient-to-br from-[#0e4488] via-[#082d5e] to-[#051c3d] p-6 sm:p-10 shadow-2xl">
                    <div className="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#f3c969]/10 blur-3xl pointer-events-none" />
                    <div className="absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-sky-400/10 blur-3xl pointer-events-none" />

                    <div className="relative text-center space-y-4">
                        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#f3c969]/15 border border-[#f3c969]/40 text-[#f3c969] text-xs sm:text-sm font-semibold">
                            <Sparkles className="h-4 w-4 text-[#f3c969]" />
                            AKITDA&apos;s New Year Gift for Members
                        </div>

                        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#fde68a] via-[#f3c969] to-[#eab308]">
                            AKITDA ASHRAYA <span className="text-2xl sm:text-4xl font-bold text-white">(ആശ്രയ)</span>
                        </h1>
                        <p className="text-base sm:text-xl font-semibold text-blue-100">
                            Family Protection &amp; Death Benefit Plan for Members
                        </p>

                        {/* 5 Lakh Highlight */}
                        <div className="inline-block mt-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-[#d4a238] via-[#f3c969] to-[#d4a238] text-[#051c3d] font-extrabold text-lg sm:text-2xl shadow-lg">
                            Family Protection Assistance: ₹5,00,000 (₹5 Lakhs)
                        </div>

                        {/* 3 Key Features */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 text-left">
                            <div className="rounded-2xl bg-[#fdf8ea] text-[#051c3d] p-4 shadow-md border-2 border-[#d4a238]">
                                <div className="flex items-center gap-2 font-bold text-sm sm:text-base">
                                    <span className="h-7 w-7 rounded-full bg-[#082d5e] text-[#f3c969] flex items-center justify-center text-xs font-extrabold shrink-0">
                                        1
                                    </span>
                                    No Age Limit
                                </div>
                                <p className="text-xs sm:text-sm text-slate-700 mt-1.5">
                                    Everyone can become a member without any age restriction.
                                </p>
                            </div>

                            <div className="rounded-2xl bg-[#fdf8ea] text-[#051c3d] p-4 shadow-md border-2 border-[#d4a238]">
                                <div className="flex items-center gap-2 font-bold text-sm sm:text-base">
                                    <span className="h-7 w-7 rounded-full bg-[#082d5e] text-[#f3c969] flex items-center justify-center text-xs font-extrabold shrink-0">
                                        2
                                    </span>
                                    Existing Illnesses Covered
                                </div>
                                <p className="text-xs sm:text-sm text-slate-700 mt-1.5">
                                    Pre-existing health conditions are not a barrier to membership.
                                </p>
                            </div>

                            <div className="rounded-2xl bg-[#fdf8ea] text-[#051c3d] p-4 shadow-md border-2 border-[#d4a238]">
                                <div className="flex items-center gap-2 font-bold text-sm sm:text-base">
                                    <span className="h-7 w-7 rounded-full bg-[#082d5e] text-[#f3c969] flex items-center justify-center text-xs font-extrabold shrink-0">
                                        3
                                    </span>
                                    Only ₹2,000 Fee
                                </div>
                                <p className="text-xs sm:text-sm text-slate-700 mt-1.5">
                                    Membership fee is just ₹2,000.
                                </p>
                            </div>
                        </div>

                        {/* Snehasparsham Executive Workflow Notice */}
                        <div className="mt-4 rounded-2xl bg-[#041836]/80 border border-[#f3c969]/30 p-4 text-xs sm:text-sm text-blue-100 flex flex-col sm:flex-row items-center justify-center gap-3 text-center sm:text-left">
                            <PhoneCall className="h-6 w-6 text-[#f3c969] shrink-0" />
                            <span>
                                Interested members can register or update their details below. A{" "}
                                <strong className="text-[#f3c969]">Snehasparsham Executive</strong> from the Executive Committee
                                will call you shortly to collect your{" "}
                                <strong className="text-[#f3c969]">Aadhaar &amp; PAN</strong> details.
                            </span>
                        </div>
                    </div>
                </section>

                {/* Registration / Update Section */}
                {result ? (
                    <section className="rounded-3xl border-2 border-emerald-500/50 bg-[#fdf8ea] text-[#051c3d] p-6 sm:p-10 shadow-2xl space-y-6">
                        <div className="flex flex-col items-center text-center space-y-3">
                            <div className="h-16 w-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                                <CheckCircle2 className="h-10 w-10" />
                            </div>
                            <h2 className="text-2xl sm:text-3xl font-extrabold text-emerald-900">
                                {result.mode === "updated"
                                    ? "Details Updated Successfully!"
                                    : "Registration Successful!"}
                            </h2>
                            <p className="text-sm sm:text-base text-slate-700 max-w-xl">
                                Your interest in the AKITDA Ashraya Family Protection Scheme has been recorded. A{" "}
                                <strong>Snehasparsham Executive</strong> will call you shortly to collect your Aadhaar &amp; PAN details.
                            </p>
                        </div>

                        <div className="max-w-lg mx-auto rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3 text-sm">
                            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                                <span className="text-slate-500">Reference ID</span>
                                <span className="font-mono font-bold text-base text-[#082d5e]">
                                    {result.data.referenceId}
                                </span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Full Name</span>
                                <span className="font-semibold">{result.data.fullName}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Business / Company</span>
                                <span className="font-semibold">{result.data.companyName}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Mobile</span>
                                <span className="font-semibold">{result.data.phone}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Unit / District</span>
                                <span className="font-semibold">
                                    {result.data.unit ? `${result.data.unit}, ` : ""}
                                    {result.data.district}
                                </span>
                            </div>
                            <div className="flex justify-between items-center pt-1">
                                <span className="text-slate-500">Next Step</span>
                                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900">
                                    Executive Call Pending
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-wrap justify-center gap-3">
                            <button
                                type="button"
                                onClick={resetForm}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#082d5e] text-white font-semibold hover:bg-[#0b3d7a] transition cursor-pointer"
                            >
                                <RotateCcw className="h-4 w-4" />
                                Edit Details / Register Another Member
                            </button>
                        </div>
                    </section>
                ) : (
                    <section className="rounded-3xl border-2 border-[#d4a238]/70 bg-[#fdf8ea] text-[#051c3d] p-6 sm:p-10 shadow-2xl space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-amber-200/80 pb-5">
                            <div>
                                <h2 className="text-xl sm:text-2xl font-extrabold text-[#06234b] flex items-center gap-2">
                                    <HeartHandshake className="h-6 w-6 text-[#b88628]" />
                                    Ashraya Member Registration
                                </h2>
                                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                                    Submit your details below. Already registered? Look up your mobile number to update.
                                </p>
                            </div>

                            {/* Quick Lookup by Mobile */}
                            <form onSubmit={handleLookup} className="flex items-center gap-2">
                                <input
                                    type="tel"
                                    value={lookupPhone}
                                    onChange={(e) => setLookupPhone(e.target.value)}
                                    placeholder="Mobile to update..."
                                    className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 w-44 focus:outline-none focus:ring-2 focus:ring-[#0b3d7a]"
                                />
                                <button
                                    type="submit"
                                    disabled={lookingUp}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#082d5e] hover:bg-[#0b3d7a] text-[#f3c969] text-xs font-bold transition cursor-pointer"
                                >
                                    <Search className="h-3.5 w-3.5" />
                                    {lookingUp ? "..." : "Find"}
                                </button>
                            </form>
                        </div>

                        {lookupInfo && (
                            <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-[#06234b]">
                                {lookupInfo}
                            </div>
                        )}

                        {errorMsg && (
                            <div className="rounded-xl bg-red-100 border border-red-300 px-4 py-3 text-sm text-red-800 font-medium">
                                {errorMsg}
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-bold text-[#06234b] mb-1">
                                        Full Name <span className="text-red-600">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={fullName}
                                        onChange={(e) => setFullName(e.target.value)}
                                        placeholder="Enter your full name"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#0b3d7a]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-[#06234b] mb-1">
                                        Business / Shop Name <span className="text-red-600">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={companyName}
                                        onChange={(e) => setCompanyName(e.target.value)}
                                        placeholder="Enter your shop / company name"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#0b3d7a]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-[#06234b] mb-1">
                                        Mobile / WhatsApp Number <span className="text-red-600">*</span>
                                    </label>
                                    <input
                                        type="tel"
                                        required
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        placeholder="10-digit mobile number"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#0b3d7a]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-[#06234b] mb-1">
                                        Email (Optional)
                                    </label>
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="you@example.com"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#0b3d7a]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-[#06234b] mb-1">
                                        AKITDA Unit
                                    </label>
                                    <select
                                        value={unit}
                                        onChange={(e) => setUnit(e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#0b3d7a]"
                                    >
                                        <option value="">Select Unit</option>
                                        {ERNAKULAM_UNITS.map((u) => (
                                            <option key={u} value={u}>
                                                {u}
                                            </option>
                                        ))}
                                        <option value="Other">Other</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-[#06234b] mb-1">
                                        District
                                    </label>
                                    <select
                                        value={district}
                                        onChange={(e) => setDistrict(e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#0b3d7a]"
                                    >
                                        {KERALA_DISTRICTS.map((d) => (
                                            <option key={d} value={d}>
                                                {d}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-[#06234b] mb-1">
                                        AKITDA Membership ID (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={membershipId}
                                        onChange={(e) => setMembershipId(e.target.value)}
                                        placeholder="e.g., AKITDA-EKM-..."
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#0b3d7a]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-[#06234b] mb-1">
                                        Preferred Call Time / Remarks
                                    </label>
                                    <input
                                        type="text"
                                        value={notes}
                                        onChange={(e) => setNotes(e.target.value)}
                                        placeholder="e.g., Call after 4 PM"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#0b3d7a]"
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={submitting}
                                className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-[#082d5e] to-[#0e4488] hover:from-[#0b3d7a] hover:to-[#1353a3] text-[#f3c969] border border-[#f3c969]/40 font-bold text-base shadow-lg flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
                            >
                                <UserCheck className="h-5 w-5" />
                                {submitting ? "Saving Details..." : "Submit Ashraya Registration"}
                                <ArrowRight className="h-5 w-5" />
                            </button>
                        </form>
                    </section>
                )}

                {/* Footer */}
                <footer className="text-center space-y-3 pt-2 pb-6">
                    <div className="inline-flex items-center gap-2 text-[#f3c969] font-bold text-base sm:text-lg">
                        <ShieldCheck className="h-5 w-5 text-[#f3c969]" />
                        Join Today • Secure Your Loved Ones&apos; Future
                    </div>
                    <p className="text-xs sm:text-sm text-blue-100/80 max-w-2xl mx-auto">
                        &ldquo;Let&apos;s move forward together — this is not charity, it is our organization&apos;s care for its members and their families.&rdquo;
                    </p>
                    <p className="text-xs font-bold tracking-widest text-[#f3c969] uppercase">
                        JAI AKITDA
                    </p>
                </footer>
            </main>
        </div>
    );
}
