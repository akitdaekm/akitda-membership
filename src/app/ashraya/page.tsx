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
    FileCheck2,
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

const NOMINEE_RELATIONS = [
    "Spouse",
    "Son",
    "Daughter",
    "Father",
    "Mother",
    "Brother",
    "Sister",
    "Other",
];

interface RegistrationResult {
    referenceId: string;
    fullName: string;
    companyName: string;
    phone: string;
    district: string;
    unit: string | null;
    status: string;
    hasAadhaar: boolean;
    hasPan: boolean;
}

export default function AshrayaPage() {
    const [fullName, setFullName] = useState("");
    const [companyName, setCompanyName] = useState("");
    const [phone, setPhone] = useState("");
    const [email, setEmail] = useState("");
    const [district, setDistrict] = useState("Ernakulam");
    const [unit, setUnit] = useState("");
    const [membershipId, setMembershipId] = useState("");
    const [nomineeName, setNomineeName] = useState("");
    const [nomineeRelation, setNomineeRelation] = useState("");
    const [aadhaarNumber, setAadhaarNumber] = useState("");
    const [panNumber, setPanNumber] = useState("");
    const [notes, setNotes] = useState("");
    const [showOptionalKyc, setShowOptionalKyc] = useState(false);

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
            setNomineeName(r.nomineeName || "");
            setNomineeRelation(r.nomineeRelation || "");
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
                    nomineeName,
                    nomineeRelation,
                    aadhaarNumber,
                    panNumber,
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
        <div className="min-h-screen bg-gradient-to-b from-[#4a1009] via-[#5c160c] to-[#2e0905] text-amber-50">
            {/* Top Festive Banner */}
            <div className="border-b border-amber-400/20 bg-[#3a0c06]/80 backdrop-blur">
                <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
                    <Link href="/" className="flex items-center gap-3">
                        <img
                            src="/akitda-logo.png"
                            alt="AKITDA Logo"
                            className="h-11 w-11 rounded-full bg-white p-1 object-contain shadow"
                        />
                        <div>
                            <p className="text-xs uppercase tracking-widest text-amber-300 font-semibold">
                                All Kerala IT Dealers Association
                            </p>
                            <p className="text-base font-bold text-white leading-tight">
                                AKITDA ആശ്രയ (Ashraya)
                            </p>
                        </div>
                    </Link>
                </div>
            </div>

            <main className="max-w-5xl mx-auto px-4 py-8 sm:py-10 space-y-8">
                {/* Hero Poster Header */}
                <section className="relative overflow-hidden rounded-3xl border border-amber-400/30 bg-gradient-to-br from-[#6e1b10] via-[#55120a] to-[#3b0b06] p-6 sm:p-10 shadow-2xl">
                    <div className="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />
                    <div className="absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-orange-500/10 blur-3xl pointer-events-none" />

                    <div className="relative text-center space-y-4">
                        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-400/15 border border-amber-300/30 text-amber-200 text-xs sm:text-sm font-semibold">
                            <Sparkles className="h-4 w-4 text-amber-300" />
                            AKITDA യുടെ പുതുവത്സര സമ്മാനം • New Year Gift for Members
                        </div>

                        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-100 to-amber-300">
                            AKITDA ആശ്രയ
                        </h1>
                        <p className="text-lg sm:text-2xl font-semibold text-amber-100">
                            അംഗങ്ങൾക്കുള്ള കുടുംബ സുരക്ഷ പദ്ധതി
                        </p>
                        <p className="text-sm text-amber-200/80">
                            Family Protection &amp; Death Benefit Plan for AKITDA Members
                        </p>

                        {/* 5 Lakh Highlight */}
                        <div className="inline-block mt-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-[#4a1009] font-extrabold text-lg sm:text-2xl shadow-lg">
                            കുടുംബ സുരക്ഷാ സഹായധനം ₹5 ലക്ഷം രൂപ
                        </div>

                        {/* 3 Key Features from Poster */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 text-left">
                            <div className="rounded-2xl bg-[#fdf6e7] text-[#4a1009] p-4 shadow-md border border-amber-300">
                                <div className="flex items-center gap-2 font-bold text-sm sm:text-base">
                                    <span className="h-7 w-7 rounded-full bg-[#7a1d11] text-amber-100 flex items-center justify-center text-xs font-extrabold shrink-0">
                                        1
                                    </span>
                                    പ്രായ പരിധിയില്ല
                                </div>
                                <p className="text-xs sm:text-sm text-[#6b2217] mt-1.5">
                                    പ്രായ പരിധിയില്ലാതെ എല്ലാവർക്കും അംഗങ്ങളാവാം (No age limit)
                                </p>
                            </div>

                            <div className="rounded-2xl bg-[#fdf6e7] text-[#4a1009] p-4 shadow-md border border-amber-300">
                                <div className="flex items-center gap-2 font-bold text-sm sm:text-base">
                                    <span className="h-7 w-7 rounded-full bg-[#7a1d11] text-amber-100 flex items-center justify-center text-xs font-extrabold shrink-0">
                                        2
                                    </span>
                                    രോഗങ്ങൾ തടസ്സമല്ല
                                </div>
                                <p className="text-xs sm:text-sm text-[#6b2217] mt-1.5">
                                    നിലവിലുള്ള രോഗങ്ങൾ അംഗത്വത്തിന് തടസ്സമല്ല (Pre-existing illnesses covered)
                                </p>
                            </div>

                            <div className="rounded-2xl bg-[#fdf6e7] text-[#4a1009] p-4 shadow-md border border-amber-300">
                                <div className="flex items-center gap-2 font-bold text-sm sm:text-base">
                                    <span className="h-7 w-7 rounded-full bg-[#7a1d11] text-amber-100 flex items-center justify-center text-xs font-extrabold shrink-0">
                                        3
                                    </span>
                                    കേവലം ₹2,000 മാത്രം
                                </div>
                                <p className="text-xs sm:text-sm text-[#6b2217] mt-1.5">
                                    അംഗത്വ ഫീസ് കേവലം 2000 രൂപ മാത്രം (Membership fee ₹2,000)
                                </p>
                            </div>
                        </div>

                        {/* Snehasparsham Executive Workflow Notice */}
                        <div className="mt-4 rounded-2xl bg-amber-950/60 border border-amber-400/25 p-4 text-xs sm:text-sm text-amber-100/90 flex flex-col sm:flex-row items-center justify-center gap-3 text-center sm:text-left">
                            <PhoneCall className="h-6 w-6 text-amber-300 shrink-0" />
                            <span>
                                താല്പര്യമുള്ള അംഗങ്ങൾ താഴെ വിവരങ്ങൾ രജിസ്റ്റർ ചെയ്യുക. തുടർന്ന്{" "}
                                <strong className="text-amber-300">സ്നേഹസ്പർശം എക്സിക്യൂട്ടീവ്</strong> നിങ്ങളെ വിളിച്ച്{" "}
                                <strong className="text-amber-300">ആധാർ കാർഡ് &amp; പാൻ കാർഡ്</strong> വിവരങ്ങൾ ശേഖരിക്കുന്നതാണ്.
                            </span>
                        </div>
                    </div>
                </section>

                {/* Registration / Update Section */}
                {result ? (
                    <section className="rounded-3xl border border-emerald-400/40 bg-[#fdf6e7] text-[#3a0c06] p-6 sm:p-10 shadow-2xl space-y-6">
                        <div className="flex flex-col items-center text-center space-y-3">
                            <div className="h-16 w-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                                <CheckCircle2 className="h-10 w-10" />
                            </div>
                            <h2 className="text-2xl sm:text-3xl font-extrabold text-emerald-900">
                                {result.mode === "updated"
                                    ? "വിവരങ്ങൾ അപ്ഡേറ്റ് ചെയ്തു!"
                                    : "രജിസ്ട്രേഷൻ വിജയകരം!"}
                            </h2>
                            <p className="text-sm sm:text-base text-slate-700 max-w-xl">
                                AKITDA ആശ്രയ കുടുംബ സുരക്ഷാ പദ്ധതിയിലേക്കുള്ള നിങ്ങളുടെ വിവരങ്ങൾ ഡാറ്റാബേസിൽ
                                രേഖപ്പെടുത്തിയിട്ടുണ്ട്. ഉടൻ തന്നെ <strong>സ്നേഹസ്പർശം എക്സിക്യൂട്ടീവ്</strong>{" "}
                                നിങ്ങളെ ബന്ധപ്പെടുന്നതാണ്.
                            </p>
                        </div>

                        <div className="max-w-lg mx-auto rounded-2xl bg-white border border-amber-200 p-5 shadow-sm space-y-3 text-sm">
                            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                                <span className="text-slate-500">Reference ID</span>
                                <span className="font-mono font-bold text-base text-[#7a1d11]">
                                    {result.data.referenceId}
                                </span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">പേര് (Name)</span>
                                <span className="font-semibold">{result.data.fullName}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">സ്ഥാപനം (Company)</span>
                                <span className="font-semibold">{result.data.companyName}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">മൊബൈൽ (Mobile)</span>
                                <span className="font-semibold">{result.data.phone}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">യൂണിറ്റ് / ജില്ല</span>
                                <span className="font-semibold">
                                    {result.data.unit ? `${result.data.unit}, ` : ""}
                                    {result.data.district}
                                </span>
                            </div>
                            <div className="flex justify-between items-center pt-1">
                                <span className="text-slate-500">KYC Status (Aadhaar / PAN)</span>
                                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900">
                                    {result.data.hasAadhaar && result.data.hasPan
                                        ? "Submitted"
                                        : "Executive Will Collect on Call"}
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-wrap justify-center gap-3">
                            <button
                                type="button"
                                onClick={resetForm}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7a1d11] text-white font-semibold hover:bg-[#5e150c] transition cursor-pointer"
                            >
                                <RotateCcw className="h-4 w-4" />
                                Edit Details / Register Another Member
                            </button>
                        </div>
                    </section>
                ) : (
                    <section className="rounded-3xl border border-amber-300/40 bg-[#fdf6e7] text-[#3a0c06] p-6 sm:p-10 shadow-2xl space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-amber-200 pb-5">
                            <div>
                                <h2 className="text-xl sm:text-2xl font-extrabold text-[#5c160c] flex items-center gap-2">
                                    <HeartHandshake className="h-6 w-6 text-[#9b2414]" />
                                    ആശ്രയ രജിസ്ട്രേഷൻ / വിവരങ്ങൾ അപ്ഡേറ്റ് ചെയ്യുക
                                </h2>
                                <p className="text-xs sm:text-sm text-[#6b2217] mt-1">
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
                                    className="px-3 py-2 rounded-xl border border-amber-300 bg-white text-sm text-slate-900 w-44 focus:outline-none focus:ring-2 focus:ring-[#9b2414]"
                                />
                                <button
                                    type="submit"
                                    disabled={lookingUp}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-200 hover:bg-amber-300 text-[#4a1009] text-xs font-bold transition cursor-pointer"
                                >
                                    <Search className="h-3.5 w-3.5" />
                                    {lookingUp ? "..." : "Find"}
                                </button>
                            </form>
                        </div>

                        {lookupInfo && (
                            <div className="rounded-xl bg-amber-100 border border-amber-300 px-4 py-3 text-sm text-[#4a1009]">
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
                                    <label className="block text-sm font-bold text-[#4a1009] mb-1">
                                        പേര് / Full Name <span className="text-red-600">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={fullName}
                                        onChange={(e) => setFullName(e.target.value)}
                                        placeholder="Enter your full name"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#9b2414]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-[#4a1009] mb-1">
                                        സ്ഥാപനത്തിന്റെ പേര് / Business Name <span className="text-red-600">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={companyName}
                                        onChange={(e) => setCompanyName(e.target.value)}
                                        placeholder="Enter your shop / company name"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#9b2414]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-[#4a1009] mb-1">
                                        മൊബൈൽ നമ്പർ / Mobile (WhatsApp) <span className="text-red-600">*</span>
                                    </label>
                                    <input
                                        type="tel"
                                        required
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        placeholder="10-digit mobile number"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#9b2414]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-[#4a1009] mb-1">
                                        ഇമെയിൽ / Email (Optional)
                                    </label>
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="you@example.com"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#9b2414]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-[#4a1009] mb-1">
                                        യൂണിറ്റ് / AKITDA Unit
                                    </label>
                                    <select
                                        value={unit}
                                        onChange={(e) => setUnit(e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#9b2414]"
                                    >
                                        <option value="">Select Unit (യൂണിറ്റ് തിരഞ്ഞെടുക്കുക)</option>
                                        {ERNAKULAM_UNITS.map((u) => (
                                            <option key={u} value={u}>
                                                {u}
                                            </option>
                                        ))}
                                        <option value="Other">Other</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-[#4a1009] mb-1">
                                        ജില്ല / District
                                    </label>
                                    <select
                                        value={district}
                                        onChange={(e) => setDistrict(e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#9b2414]"
                                    >
                                        {KERALA_DISTRICTS.map((d) => (
                                            <option key={d} value={d}>
                                                {d}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-[#4a1009] mb-1">
                                        AKITDA Membership ID (If available)
                                    </label>
                                    <input
                                        type="text"
                                        value={membershipId}
                                        onChange={(e) => setMembershipId(e.target.value)}
                                        placeholder="e.g., AKITDA-EKM-..."
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#9b2414]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-[#4a1009] mb-1">
                                        വിളിക്കാൻ അനുയോജ്യമായ സമയം / Remarks
                                    </label>
                                    <input
                                        type="text"
                                        value={notes}
                                        onChange={(e) => setNotes(e.target.value)}
                                        placeholder="e.g., Call after 4 PM"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#9b2414]"
                                    />
                                </div>
                            </div>

                            {/* Optional Aadhaar / PAN / Nominee Toggle */}
                            <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-4 space-y-4">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                    <div className="flex items-start gap-2.5">
                                        <FileCheck2 className="h-5 w-5 text-[#7a1d11] shrink-0 mt-0.5" />
                                        <div>
                                            <p className="text-sm font-bold text-[#4a1009]">
                                                ആധാർ, പാൻ &amp; നോമിനി വിവരങ്ങൾ (Optional Now)
                                            </p>
                                            <p className="text-xs text-[#6b2217]">
                                                ഇപ്പോൾ നൽകണമെന്നില്ല — സ്നേഹസ്പർശം എക്സിക്യൂട്ടീവ് വിളിക്കുമ്പോൾ നൽകിയാലും മതി.
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setShowOptionalKyc((v) => !v)}
                                        className="self-start sm:self-center text-xs font-bold px-3.5 py-1.5 rounded-lg border border-[#7a1d11]/30 text-[#7a1d11] hover:bg-[#7a1d11]/10 transition cursor-pointer"
                                    >
                                        {showOptionalKyc ? "Hide KYC Fields" : "+ Enter Aadhaar / PAN / Nominee Now"}
                                    </button>
                                </div>

                                {showOptionalKyc && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-amber-200">
                                        <div>
                                            <label className="block text-xs font-bold text-[#4a1009] mb-1">
                                                ആധാർ നമ്പർ / Aadhaar Number (12 digits)
                                            </label>
                                            <input
                                                type="text"
                                                value={aadhaarNumber}
                                                onChange={(e) => setAadhaarNumber(e.target.value)}
                                                placeholder="1234 5678 9012"
                                                maxLength={14}
                                                className="w-full px-3.5 py-2 rounded-xl border border-amber-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#9b2414]"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-xs font-bold text-[#4a1009] mb-1">
                                                പാൻ നമ്പർ / PAN Number
                                            </label>
                                            <input
                                                type="text"
                                                value={panNumber}
                                                onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                                                placeholder="ABCDE1234F"
                                                maxLength={10}
                                                className="w-full px-3.5 py-2 rounded-xl border border-amber-300 bg-white text-slate-900 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#9b2414]"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-xs font-bold text-[#4a1009] mb-1">
                                                നോമിനിയുടെ പേര് / Nominee Name
                                            </label>
                                            <input
                                                type="text"
                                                value={nomineeName}
                                                onChange={(e) => setNomineeName(e.target.value)}
                                                placeholder="Nominee full name"
                                                className="w-full px-3.5 py-2 rounded-xl border border-amber-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#9b2414]"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-xs font-bold text-[#4a1009] mb-1">
                                                നോമിനിയുമായുള്ള ബന്ധം / Relationship
                                            </label>
                                            <select
                                                value={nomineeRelation}
                                                onChange={(e) => setNomineeRelation(e.target.value)}
                                                className="w-full px-3.5 py-2 rounded-xl border border-amber-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#9b2414]"
                                            >
                                                <option value="">Select relationship</option>
                                                {NOMINEE_RELATIONS.map((rel) => (
                                                    <option key={rel} value={rel}>
                                                        {rel}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <button
                                type="submit"
                                disabled={submitting}
                                className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-[#8b1e10] to-[#5c1208] hover:from-[#a12413] hover:to-[#6e160a] text-amber-50 font-bold text-base shadow-lg flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
                            >
                                <UserCheck className="h-5 w-5" />
                                {submitting
                                    ? "Saving Details..."
                                    : "രജിസ്റ്റർ ചെയ്യുക / Submit Ashraya Details"}
                                <ArrowRight className="h-5 w-5" />
                            </button>
                        </form>
                    </section>
                )}

                {/* Footer Quote from Poster */}
                <footer className="text-center space-y-3 pt-2 pb-6">
                    <div className="inline-flex items-center gap-2 text-amber-200 font-bold text-base sm:text-lg">
                        <ShieldCheck className="h-5 w-5 text-amber-300" />
                        അംഗമാവൂ • പ്രിയപ്പെട്ടവരുടെ ഭാവി സുരക്ഷിതമാക്കൂ
                    </div>
                    <p className="text-xs sm:text-sm text-amber-100/80 max-w-2xl mx-auto">
                        &ldquo;നമുക്ക് ഒരുമിച്ച് മുന്നേറാം — ഇത് സഹായമല്ല, അംഗങ്ങളോടും കുടുംബങ്ങളോടുമുള്ള സംഘടനയുടെ കരുതലാണ്.&rdquo;
                    </p>
                    <p className="text-xs font-bold tracking-widest text-amber-300 uppercase">
                        ജയ് AKITDA
                    </p>
                </footer>
            </main>
        </div>
    );
}
