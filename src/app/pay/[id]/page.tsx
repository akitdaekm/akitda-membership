"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckCircle, Clock, CreditCard, Download, AlertTriangle, Copy, Check, Smartphone } from "lucide-react";

type PublicPayData = {
    id: string;
    companyName: string;
    district: string | null;
    unit: string | null;
    status: string;
    hasAssignedFee: boolean;
    proofRequested?: boolean;
    payableAmount: number;
    feeLabel: string;
    upiRemark: string;
    upiUri: string;
    declineReason: string;
    pendingSummary: { amount: number; utr: string | null } | null;
    paySettings: {
        upiId: string;
        payeeName: string;
        bankName: string;
        branchName: string;
        accountName: string;
        accountNumber: string;
        ifscCode: string;
        accountType: string;
    };
};

function DirectMemberPayInner() {
    const params = useParams<{ id: string }>();
    const searchParams = useSearchParams();
    const memberId = params?.id;
    const uploadOnlyParam = searchParams?.get("upload") === "1";
    const autoOpen = searchParams?.get("open") === "1" && !uploadOnlyParam;

    const [data, setData] = useState<PublicPayData | null>(null);
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);
    const [qrDataUrl, setQrDataUrl] = useState("");
    const [copiedField, setCopiedField] = useState<string | null>(null);

    const [payerName, setPayerName] = useState("");
    const [payerPhone, setPayerPhone] = useState("");
    const [transactionId, setTransactionId] = useState("");
    const [screenshot, setScreenshot] = useState<File | null>(null);
    const [confirmedDebit, setConfirmedDebit] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [justSubmitted, setJustSubmitted] = useState(false);
    const [showPayOptionsInUploadMode, setShowPayOptionsInUploadMode] = useState(false);

    const didAutoLaunch = useRef(false);

    async function loadInfo() {
        if (!memberId) return;
        setLoading(true);
        try {
            const res = await fetch(`/api/payments/public/${memberId}`, { cache: "no-store" });
            if (!res.ok) {
                setNotFound(true);
                return;
            }
            const json: PublicPayData = await res.json();
            setData(json);
            if (json.upiUri) {
                QRCode.toDataURL(json.upiUri, { width: 320, margin: 2 })
                    .then((url: string) => setQrDataUrl(url))
                    .catch(() => setQrDataUrl(""));
            }
        } catch {
            setNotFound(true);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadInfo();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [memberId]);

    // Auto-open the member's default UPI app on mobile when tapped from WhatsApp / Email (?open=1)
    useEffect(() => {
        if (
            !didAutoLaunch.current &&
            autoOpen &&
            data &&
            data.status === "APPROVED" &&
            data.hasAssignedFee &&
            data.upiUri &&
            typeof navigator !== "undefined" &&
            /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
        ) {
            didAutoLaunch.current = true;
            const timer = setTimeout(() => {
                window.location.href = data.upiUri;
            }, 350);
            return () => clearTimeout(timer);
        }
    }, [autoOpen, data]);

    function copyValue(key: string, val: string) {
        navigator.clipboard?.writeText(val);
        setCopiedField(key);
        setTimeout(() => setCopiedField(null), 2000);
    }

    async function handleSubmitProof(e: React.FormEvent) {
        e.preventDefault();
        if (!memberId) return;
        const cleanUtr = transactionId.replace(/[^A-Za-z0-9]/g, "").toUpperCase().trim();
        if (!/^[A-Z0-9]{10,24}$/.test(cleanUtr)) {
            alert("Please enter a valid 12-digit UPI UTR or 10–24 character Bank NEFT/RTGS/IMPS Reference Number.");
            return;
        }
        if (payerName.trim().length < 2) {
            alert("Please enter the Payer Account Holder Name (name on the UPI / Bank account used).");
            return;
        }
        if (!screenshot) {
            alert("Please upload the Payment Success Screenshot.");
            return;
        }
        if (!confirmedDebit) {
            alert("Please tick the confirmation checkbox after verifying the amount was debited.");
            return;
        }

        setSubmitting(true);
        try {
            const fd = new FormData();
            fd.append("transactionId", cleanUtr);
            fd.append("payerName", payerName.trim());
            if (payerPhone.trim()) fd.append("payerPhone", payerPhone.trim());
            fd.append("confirmedDebit", "true");
            fd.append("screenshot", screenshot);

            const res = await fetch(`/api/payments/public/${memberId}`, {
                method: "POST",
                body: fd,
            });
            const resp = await res.json();
            if (res.ok) {
                setJustSubmitted(true);
                alert(resp.message || "Payment proof submitted!");
                await loadInfo();
            } else {
                alert(resp.message || "Failed to submit payment proof.");
            }
        } catch {
            alert("Network error while submitting payment proof. Please try again.");
        } finally {
            setSubmitting(false);
        }
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-[#0B1120] flex items-center justify-center text-slate-300 text-sm">
                Loading AKITDA Payment Portal...
            </div>
        );
    }

    if (notFound || !data) {
        return (
            <div className="min-h-screen bg-[#0B1120] flex items-center justify-center p-4">
                <Card className="max-w-md w-full bg-[#0f172a] border-slate-800 text-center p-6">
                    <h2 className="text-lg font-bold text-red-400 mb-2">Invalid Payment Link</h2>
                    <p className="text-slate-400 text-xs mb-4">This payment link could not be found. Please log in to your member portal.</p>
                    <a href="/login" className="inline-block rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white">
                        Go to Member Login
                    </a>
                </Card>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#0B1120] text-white py-6 px-4">
            <div className="max-w-2xl mx-auto space-y-5">
                {/* Header */}
                <div className="flex flex-col items-center text-center space-y-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/akitda-logo.png" alt="AKITDA" className="h-14 w-auto" />
                    <div className="text-[11px] font-bold tracking-widest uppercase text-blue-400">
                        All Kerala IT Dealers Association — Ernakulam
                    </div>
                    <h1 className="text-xl sm:text-2xl font-extrabold text-white">{data.companyName}</h1>
                    {data.unit && <div className="text-xs text-slate-400">{data.unit} Unit</div>}
                </div>

                {/* ACTIVE STATE */}
                {data.status === "ACTIVE" && (
                    <Card className="bg-[#0f172a] border-emerald-700/60 border-t-4 border-t-emerald-500 text-center">
                        <CardContent className="pt-8 pb-8 flex flex-col items-center space-y-3">
                            <div className="h-14 w-14 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400">
                                <CheckCircle className="h-8 w-8" />
                            </div>
                            <h2 className="text-xl font-bold text-emerald-400">Membership Active!</h2>
                            <p className="text-slate-300 text-sm max-w-md">
                                Your payment has been verified and your AKITDA membership is active. Log in to download your Official Receipt and Membership Certificate.
                            </p>
                            <a href="/login" className="mt-2 inline-flex items-center rounded-lg bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white">
                                Log in to Download Receipt &amp; Certificate
                            </a>
                        </CardContent>
                    </Card>
                )}

                {/* PAYMENT_PENDING STATE (shown unless admin specifically sent ?upload=1 to re-upload missing proof before submission) */}
                {data.status === "PAYMENT_PENDING" && (!uploadOnlyParam || justSubmitted) && (
                    <Card className="bg-[#0f172a] border-yellow-800/70 border-t-4 border-t-yellow-500 text-center">
                        <CardContent className="pt-8 pb-8 flex flex-col items-center space-y-3">
                            <div className="h-14 w-14 rounded-full bg-yellow-500/20 flex items-center justify-center text-yellow-400 animate-pulse">
                                <Clock className="h-8 w-8" />
                            </div>
                            <h2 className="text-xl font-bold text-yellow-400">Payment Proof Submitted</h2>
                            <p className="text-slate-300 text-sm max-w-md">
                                Our committee has received your UTR and screenshot. Once verified against the SBI bank statement, you will receive a WhatsApp &amp; Email confirmation to download your Receipt and Certificate.
                            </p>
                            {data.pendingSummary && (
                                <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-4 py-2.5 text-xs text-slate-300 space-y-1">
                                    <div>Amount: <strong className="text-white">₹{Number(data.pendingSummary.amount).toLocaleString("en-IN")}</strong></div>
                                    {data.pendingSummary.utr && (
                                        <div>UTR / Ref: <span className="font-mono text-amber-300">{data.pendingSummary.utr}</span></div>
                                    )}
                                </div>
                            )}
                            <a href="/login" className="mt-2 inline-flex items-center rounded-lg bg-slate-800 hover:bg-slate-700 px-4 py-2 text-xs font-semibold text-slate-200">
                                Go to Member Dashboard
                            </a>
                        </CardContent>
                    </Card>
                )}

                {/* APPROVED WITHOUT FEE ASSIGNED YET */}
                {data.status === "APPROVED" && !data.hasAssignedFee && (
                    <Card className="bg-[#0f172a] border-blue-900 border-t-4 border-t-blue-500 text-center">
                        <CardContent className="pt-8 pb-8 space-y-2">
                            <h2 className="text-lg font-bold text-blue-400">Fee Confirmation in Progress</h2>
                            <p className="text-slate-300 text-sm">
                                Our committee is confirming your fee category and will send your payment link shortly.
                            </p>
                        </CardContent>
                    </Card>
                )}

                {/* APPROVED OR UPLOAD-PROOF REQUESTED -> ONE-TAP PAY + QR + BANK + UPLOAD PROOF */}
                {((data.status === "APPROVED" && data.hasAssignedFee) ||
                    (uploadOnlyParam &&
                        !justSubmitted &&
                        data.status !== "ACTIVE" &&
                        data.status !== "REJECTED")) && (
                    <>
                        {data.declineReason && (
                            <div className="p-3.5 rounded-xl bg-red-950/70 border border-red-700 text-red-200 text-xs flex items-start gap-2.5">
                                <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                                <div>
                                    <strong className="text-red-300">Previous submission was declined: </strong>
                                    {data.declineReason}
                                </div>
                            </div>
                        )}

                        {uploadOnlyParam && (
                            <div className="p-3.5 rounded-xl bg-blue-950/70 border border-blue-700/70 text-blue-100 text-xs space-y-1">
                                <div className="font-bold text-blue-300">
                                    📤 Already Paid ₹{data.payableAmount.toLocaleString("en-IN")}? Upload Your Screenshot &amp; UTR Below
                                </div>
                                <p className="text-slate-300 leading-relaxed">
                                    WhatsApp-ൽ അയക്കുന്ന സ്ക്രീൻഷോട്ട് വെച്ച് സിസ്റ്റത്തിൽ അപ്രൂവൽ നൽകാൻ കഴിയില്ല. സർട്ടിഫിക്കറ്റും റെസീപ്റ്റും ലഭിക്കാൻ താഴെ കാണുന്ന ഫോമിൽ Payer Name, 12 അക്ക UTR നമ്പർ, സ്ക്രീൻഷോട്ട് എന്നിവ അപ്‌ലോഡ് ചെയ്യുക.
                                </p>
                            </div>
                        )}

                        {/* STEP 1 CARD: PAY NOW (Hidden by default when opened via ?upload=1 unless toggled) */}
                        {(!uploadOnlyParam || showPayOptionsInUploadMode) && (
                        <Card className="bg-[#0f172a] border-blue-800/80 border-t-4 border-t-emerald-500 shadow-xl">
                            <CardHeader className="pb-3 border-b border-slate-800">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <CardTitle className="text-base sm:text-lg font-bold text-emerald-400 flex items-center gap-2">
                                            <CreditCard className="h-5 w-5" /> Step 1: Pay Membership Fee
                                        </CardTitle>
                                        <CardDescription className="text-slate-400 text-xs mt-0.5">
                                            {data.feeLabel}
                                        </CardDescription>
                                    </div>
                                    <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-xl px-3.5 py-1.5 text-right">
                                        <div className="text-[10px] uppercase text-emerald-300 font-semibold">Payable</div>
                                        <div className="text-2xl font-extrabold text-white">₹{data.payableAmount.toLocaleString("en-IN")}</div>
                                    </div>
                                </div>
                            </CardHeader>

                            <CardContent className="pt-5 space-y-4">
                                {/* GIANT ONE-TAP UPI BUTTON FOR MOBILE */}
                                {data.upiUri && (
                                    <a
                                        href={data.upiUri}
                                        className="w-full flex items-center justify-center gap-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white font-bold text-sm sm:text-base py-3.5 px-5 shadow-lg shadow-emerald-900/40 transition-all"
                                    >
                                        <Smartphone className="h-5 w-5 shrink-0" />
                                        Tap to Pay ₹{data.payableAmount.toLocaleString("en-IN")} in UPI App
                                    </a>
                                )}
                                <p className="text-[11px] text-center text-slate-400 -mt-2">
                                    Opens your default UPI app (Google Pay, PhonePe, Paytm, BHIM, SBI Pay) with ₹{data.payableAmount.toLocaleString("en-IN")} pre-filled.
                                </p>

                                {/* QR CODE + DOWNLOAD QR */}
                                <div className="flex flex-col items-center bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-3">
                                    <div className="text-xs font-semibold text-blue-300">
                                        Or Scan / Save UPI QR Code
                                    </div>
                                    {qrDataUrl ? (
                                        <>
                                            <div className="bg-white p-3 rounded-xl shadow-md">
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img src={qrDataUrl} alt="AKITDA Payment QR" className="w-48 h-48" />
                                            </div>
                                            <a
                                                href={qrDataUrl}
                                                download={`AKITDA_QR_${data.payableAmount}.png`}
                                                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-300 hover:text-white bg-blue-950/60 border border-blue-700/50 rounded-lg px-3 py-1.5"
                                            >
                                                <Download className="h-3.5 w-3.5" /> Save QR Image (to open from Gallery in GPay/PhonePe)
                                            </a>
                                        </>
                                    ) : (
                                        <div className="w-48 h-48 bg-slate-800 rounded-xl flex items-center justify-center text-xs text-slate-400">
                                            Generating QR...
                                        </div>
                                    )}
                                </div>

                                {/* UPI ID + SBI BANK DETAILS WITH COPY BUTTONS */}
                                <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-2 text-xs">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-slate-400">UPI ID:</span>
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono font-bold text-white select-all">{data.paySettings.upiId}</span>
                                            <button
                                                type="button"
                                                onClick={() => copyValue("upi", data.paySettings.upiId)}
                                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-600/30 text-blue-300 hover:bg-blue-600/50 text-[11px]"
                                            >
                                                {copiedField === "upi" ? <><Check className="h-3 w-3" /> Copied</> : <><Copy className="h-3 w-3" /> Copy</>}
                                            </button>
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-slate-400">Reference Note:</span>
                                        <span className="font-mono text-amber-300 select-all">{data.upiRemark}</span>
                                    </div>

                                    {data.paySettings.accountNumber && (
                                        <div className="pt-2.5 mt-2 border-t border-slate-800 space-y-1.5">
                                            <div className="text-[11px] font-bold uppercase text-blue-300">
                                                🏦 Bank Transfer (NEFT / IMPS / RTGS)
                                            </div>
                                            <div className="text-slate-300">
                                                A/C Name: <strong className="text-white select-all">{data.paySettings.accountName}</strong>
                                            </div>
                                            <div className="text-slate-300">
                                                Bank: <span className="text-white">{data.paySettings.bankName}{data.paySettings.branchName ? ` (${data.paySettings.branchName})` : ""}</span>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <span className="text-slate-300">
                                                    A/C No: <strong className="font-mono text-white select-all">{data.paySettings.accountNumber}</strong>
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => copyValue("ac", data.paySettings.accountNumber)}
                                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:text-white text-[11px]"
                                                >
                                                    {copiedField === "ac" ? "Copied!" : "Copy A/C"}
                                                </button>
                                            </div>
                                            {data.paySettings.ifscCode && (
                                                <div className="flex items-center justify-between">
                                                    <span className="text-slate-300">
                                                        IFSC: <strong className="font-mono text-amber-300 select-all">{data.paySettings.ifscCode}</strong>
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => copyValue("ifsc", data.paySettings.ifscCode)}
                                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:text-white text-[11px]"
                                                    >
                                                        {copiedField === "ifsc" ? "Copied!" : "Copy IFSC"}
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                        )}

                        {/* STEP 2 CARD: SUBMIT PAYMENT PROOF RIGHT HERE */}
                        <Card className="bg-[#0f172a] border-slate-800 border-t-4 border-t-blue-500 shadow-xl">
                            <CardHeader className="pb-3 border-b border-slate-800">
                                <CardTitle className="text-base sm:text-lg font-bold text-blue-400">
                                    {uploadOnlyParam ? "Upload Payment Screenshot & UTR" : "Step 2: Upload Payment Screenshot & UTR"}
                                </CardTitle>
                                <CardDescription className="text-slate-400 text-xs">
                                    After completing the payment in your UPI / Bank app, submit your UTR &amp; screenshot here so our committee can verify and activate your membership.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="pt-4">
                                <form onSubmit={handleSubmitProof} className="space-y-3.5">
                                    <div className="space-y-1">
                                        <Label className="text-xs text-slate-200">
                                            Payer Account Holder Name <span className="text-red-400">*</span>
                                        </Label>
                                        <Input
                                            value={payerName}
                                            onChange={(e) => setPayerName(e.target.value)}
                                            placeholder="Name on GPay / Bank Account used to pay"
                                            required
                                            className="bg-slate-950 border-slate-700 text-white text-sm"
                                        />
                                        <p className="text-[11px] text-slate-400">
                                            ആരുടെ അക്കൗണ്ടിൽ നിന്നാണോ പണം അയച്ചത് ആ പേര് (SBI ബാങ്ക് സ്റ്റേറ്റ്‌മെന്റിൽ ഒത്തുനോക്കാൻ).
                                        </p>
                                    </div>

                                    <div className="space-y-1">
                                        <Label className="text-xs text-slate-200">
                                            Payer Mobile / UPI ID <span className="text-slate-500">(Optional)</span>
                                        </Label>
                                        <Input
                                            value={payerPhone}
                                            onChange={(e) => setPayerPhone(e.target.value)}
                                            placeholder="e.g., 98470XXXXX or name@oksbi"
                                            className="bg-slate-950 border-slate-700 text-white text-sm"
                                        />
                                    </div>

                                    <div className="space-y-1">
                                        <Label className="text-xs text-slate-200">
                                            12-Digit UPI UTR / Bank NEFT-RTGS Ref No. <span className="text-red-400">*</span>
                                        </Label>
                                        <Input
                                            value={transactionId}
                                            onChange={(e) =>
                                                setTransactionId(e.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 24))
                                            }
                                            maxLength={24}
                                            placeholder="Enter 12-digit UPI UTR or Bank Ref (e.g. SBIN...)"
                                            required
                                            className="bg-slate-950 border-slate-700 text-white font-mono tracking-wider text-sm"
                                        />
                                    </div>

                                    <div className="space-y-1">
                                        <Label className="text-xs text-slate-200">
                                            Payment Success Screenshot <span className="text-red-400">*</span>
                                        </Label>
                                        <Input
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp,application/pdf"
                                            required
                                            onChange={(e) => setScreenshot(e.target.files?.[0] || null)}
                                            className="bg-slate-950 border-slate-700 text-slate-200 text-xs file:text-blue-300 file:bg-blue-950 file:border-0 file:rounded file:px-2.5 file:py-1 file:mr-2 file:text-xs"
                                        />
                                        {screenshot && (
                                            <p className="text-[11px] text-emerald-400 truncate">Selected: {screenshot.name}</p>
                                        )}
                                    </div>

                                    <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={confirmedDebit}
                                            onChange={(e) => setConfirmedDebit(e.target.checked)}
                                            className="mt-0.5 h-4 w-4 accent-emerald-500 rounded"
                                        />
                                        <span className="text-xs text-slate-300 leading-snug">
                                            I confirm that ₹{data.payableAmount.toLocaleString("en-IN")} was debited from the bank account (not cancelled or failed).
                                        </span>
                                    </label>

                                    <Button
                                        type="submit"
                                        disabled={submitting}
                                        className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 text-sm"
                                    >
                                        {submitting ? "Uploading Payment Proof..." : "Submit Payment Proof for Verification"}
                                    </Button>
                                </form>
                                {uploadOnlyParam && !showPayOptionsInUploadMode && (
                                    <div className="pt-3 mt-3 border-t border-slate-800 text-center">
                                        <button
                                            type="button"
                                            onClick={() => setShowPayOptionsInUploadMode(true)}
                                            className="text-xs text-slate-400 hover:text-blue-300 underline"
                                        >
                                            Haven&apos;t paid yet? View UPI QR &amp; Bank Account Details
                                        </button>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </>
                )}
            </div>
        </div>
    );
}

export default function DirectMemberPayPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen bg-[#0B1120] flex items-center justify-center text-slate-300 text-sm">
                    Loading AKITDA Payment Portal...
                </div>
            }
        >
            <DirectMemberPayInner />
        </Suspense>
    );
}
