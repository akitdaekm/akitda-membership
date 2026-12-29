"use client";

import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { AdminBroadcastDialog } from "@/components/AdminBroadcastDialog";
import { AdminAshrayaTab } from "@/components/AdminAshrayaTab";
import { AdminVisitorReportTab } from "@/components/AdminVisitorReportTab";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRouter } from "next/navigation";
import { Check, X, Pencil, Trash2, Plus, Upload, Save, Download, Upload as UploadIcon, Lock, Image as ImageIcon, ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import * as XLSX from "xlsx";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PDFDownloadLink } from "@react-pdf/renderer";
import { MemberIDCardDocument } from "@/components/IDCard";
import { MembershipCertificate } from "@/components/Certificate";
import { ReceiptDocument } from "@/components/Receipt";
import { TaxInvoice } from "@/components/TaxInvoice";
import { getFinancialYear } from "@/lib/financial-year";
import { openBase64File } from "@/lib/utils";
import type { AboutSlide } from "@/lib/about-slides";

// --- Types ---

type Member = {
    id: string;
    companyName: string;
    companyType: string;
    memberType: "NEW" | "EXISTING";
    membershipId: string | null;
    primaryMobile: string;
    primaryEmail: string;
    status: "PENDING" | "APPROVED" | "REJECTED" | "PAYMENT_PENDING" | "ACTIVE" | "PROFILE_PENDING";
    gstNumber: string;
    gstFile: string;
    photoFile: string;
    profilePhoto?: string | null;
    validUntil?: string | null;
    joinedAt: string;
    addressBuilding: string;
    addressArea: string;
    district: string | null;
    unit?: string | null;
    approvalPresident?: boolean;
    approvalSecretary?: boolean;
    approvalTreasurer?: boolean;
    partners?: { name: string; phone?: string; email?: string; photoFile?: string | null }[];
    payments?: any[];
    pincode?: string;
};

type OfficeBearer = {
    id: string;
    name: string;
    position: string;
    level: string;
    district?: string;
    phone?: string;
    photoUrl?: string;
    order: number;
};

type GalleryItem = {
    id: string;
    title: string | null;
    type: "PHOTO" | "VIDEO";
    url: string;
    description: string | null;
    createdAt: string;
};

type ProgramItem = {
    id: string;
    title: string;
    date: string;
    venue: string;
    category: string;
    description: string;
    posterUrl?: string | null;
    order: number;
    createdAt: string;
};

const canApproveRole = (role: string | undefined, type: "PRESIDENT" | "SECRETARY" | "TREASURER") => {
    if (!role) return false;
    if (role === "SUPER_ADMIN") return true;
    return role === type;
};

interface MemberRowProps {
    member: Member;
    currentAdminRole?: string;
    isMounted: boolean;
    financialYearLabel: string;
    signatures: {
        presidentSignatureUrl: string | null;
        secretarySignatureUrl: string | null;
        treasurerSignatureUrl: string | null;
        officialSealUrl: string | null;
    };
    busyLabel?: string;
    isRequestingProof: boolean;
    onSetBusy: (id: string, label: string | null) => void;
    onMergeMember: (id: string, updated: Partial<Member>) => void;
    onFetchMembers: () => void;
    onUpdateApproval: (id: string, field: string, value: boolean) => void;
    onDeleteMember: (id: string) => void;
    onOpenPaymentLink: (member: Member) => void;
    onSetRequestingProofId: (id: string | null) => void;
    onSelectMember: (member: Member) => void;
}

const MemberRow = memo(function MemberRow({
    member,
    currentAdminRole,
    isMounted,
    financialYearLabel,
    signatures,
    busyLabel,
    isRequestingProof,
    onSetBusy,
    onMergeMember,
    onFetchMembers,
    onUpdateApproval,
    onDeleteMember,
    onOpenPaymentLink,
    onSetRequestingProofId,
    onSelectMember,
}: MemberRowProps) {
    const isBusy = Boolean(busyLabel);
    const pendingPay = member.status === "PAYMENT_PENDING"
        ? member.payments?.find((p: any) => p.status === "PENDING")
        : undefined;

    let pendingMeta: { payerName?: string; payerPhone?: string; screenshotUrl?: string } = {};
    if (pendingPay?.breakdown) {
        try {
            pendingMeta = JSON.parse(pendingPay.breakdown) || {};
        } catch {
            /* ignore */
        }
    }
    const utr = pendingPay?.transactionId || "";
    const isRealUtr =
        /^[A-Z0-9]{10,24}$/i.test(utr) &&
        !utr.startsWith("PST_LINK_") &&
        !utr.startsWith("EXISTING_PAID_");

    return (
        <TableRow className="border-slate-800 hover:bg-slate-800/40">
            <TableCell className="font-medium text-slate-200 whitespace-normal break-words max-w-[200px]">
                <button
                    type="button"
                    onClick={() => onSelectMember(member)}
                    className="text-left font-medium text-slate-200 hover:text-amber-400 hover:underline transition-colors cursor-pointer"
                    title="Click to view complete member details"
                >
                    {member.companyName}
                </button>
                {member.membershipId && (
                    <div className="text-[11px] font-mono text-amber-400/90 mt-0.5">{member.membershipId}</div>
                )}
            </TableCell>
            <TableCell className="text-slate-300 whitespace-normal">
                <div>{member.companyType}</div>
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                    <span
                        className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded border ${
                            member.memberType === "EXISTING"
                                ? "bg-amber-950/50 text-amber-300 border-amber-700/60"
                                : "bg-blue-950/50 text-blue-300 border-blue-700/60"
                        }`}
                    >
                        {member.memberType === "EXISTING" ? "EXISTING (₹1,416)" : "NEW (₹3,776)"}
                    </span>
                    {member.status !== "ACTIVE" && member.status !== "REJECTED" && (
                        <button
                            type="button"
                            disabled={isBusy}
                            className="text-[10px] text-slate-400 hover:text-white underline disabled:opacity-50"
                            onClick={async () => {
                                const targetType = member.memberType === "EXISTING" ? "NEW" : "EXISTING";
                                const targetFee = targetType === "EXISTING" ? "₹1,416" : "₹3,776";
                                if (!confirm(`Change ${member.companyName} to ${targetType} (${targetFee})?`)) return;
                                onSetBusy(member.id, "Switching...");
                                try {
                                    const res = await fetch(`/api/admin/members/${member.id}/status`, {
                                        method: "PUT",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ memberType: targetType }),
                                    });
                                    const data = await res.json();
                                    if (res.ok) {
                                        if (data?.member) onMergeMember(member.id, data.member);
                                        else onMergeMember(member.id, { memberType: targetType });
                                    } else {
                                        alert(data.message);
                                    }
                                } finally {
                                    onSetBusy(member.id, null);
                                }
                            }}
                        >
                            {busyLabel === "Switching..." ? "Switching..." : "⇄ Switch"}
                        </button>
                    )}
                </div>
            </TableCell>
            <TableCell className="whitespace-normal break-words max-w-[260px]">
                <div className="font-medium text-slate-200">{member.primaryMobile}</div>
                <div className="text-sm text-slate-400">{member.primaryEmail}</div>
                <div className="text-xs text-slate-500 mt-1">
                    {member.addressBuilding}, {member.addressArea}<br />
                    {member.district}
                </div>
            </TableCell>
            <TableCell>
                <Badge variant={(member.status === "PENDING" || member.status === "PROFILE_PENDING") ? "outline" : member.status === "APPROVED" ? "default" : "destructive"}>
                    {member.status}
                </Badge>
            </TableCell>
            <TableCell>
                <div className="flex gap-2 mb-2">
                    {member.gstFile && (
                        <Button size="sm" variant="ghost" className="h-6 px-2" onClick={() => openBase64File(member.gstFile)}>GST</Button>
                    )}
                    {member.photoFile && (
                        <Button size="sm" variant="ghost" className="h-6 px-2" onClick={() => openBase64File(member.photoFile)}>Photo</Button>
                    )}
                </div>
                {member.status === "ACTIVE" && isMounted && (
                    <div className="flex flex-col gap-1 mt-1 pt-1 border-t border-slate-800">
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            className="h-7 text-[11px] border-red-500/50 text-red-400 hover:bg-red-500/10"
                            onClick={async () => {
                                const reason = prompt("Reverse this payment back to 'Payment Pending'?\nEnter the reason (e.g., Payment was not from this member):");
                                if (reason === null) return;
                                if (!reason.trim()) { alert("A reason is required."); return; }
                                onSetBusy(member.id, "Reversing...");
                                try {
                                    const res = await fetch(`/api/admin/members/${member.id}/reverse-payment`, {
                                        method: "PUT",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ reason }),
                                    });
                                    if (res.ok) onFetchMembers();
                                    else alert((await res.json()).message);
                                } finally {
                                    onSetBusy(member.id, null);
                                }
                            }}
                        >
                            {busyLabel === "Reversing..." ? "Reversing..." : "Reverse Payment"}
                        </Button>
                        {false && (
                            <PDFDownloadLink
                                document={
                                    <MemberIDCardDocument
                                        companyName={member.companyName}
                                        proprietorName={member.partners?.[0]?.name}
                                        membershipId={member.membershipId || ""}
                                        primaryMobile={member.primaryMobile}
                                        primaryEmail={member.primaryEmail}
                                        district={member.district || "Ernakulam"}
                                        unit={member.unit || undefined}
                                        profilePhoto={member.photoFile}
                                        financialYear={financialYearLabel}
                                        presidentSignatureUrl={signatures.presidentSignatureUrl}
                                        secretarySignatureUrl={signatures.secretarySignatureUrl}
                                        officialSealUrl={signatures.officialSealUrl}
                                    />
                                }
                                fileName={`AKITDA_ID_Card_${member.membershipId}.pdf`}
                                className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1"
                            >
                                {({ loading }) => (loading ? "..." : "🪪 ID Card")}
                            </PDFDownloadLink>
                        )}
                        <PDFDownloadLink
                            document={
                                <MembershipCertificate
                                    memberName={member.companyName}
                                    membershipId={member.membershipId || ""}
                                    financialYear={financialYearLabel}
                                    presidentSignatureUrl={signatures.presidentSignatureUrl || undefined}
                                    secretarySignatureUrl={signatures.secretarySignatureUrl || undefined}
                                    treasurerSignatureUrl={signatures.treasurerSignatureUrl || undefined}
                                    officialSealUrl={signatures.officialSealUrl || undefined}
                                />
                            }
                            fileName={`AKITDA_Certificate_${member.membershipId}.pdf`}
                            className="text-[11px] text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1"
                        >
                            {({ loading }) => (loading ? "..." : "📜 Certificate")}
                        </PDFDownloadLink>
                    </div>
                )}
            </TableCell>
            <TableCell>
                <div className="flex gap-4 items-center">
                    <label className="flex items-center gap-1 text-sm">
                        <input
                            type="checkbox"
                            checked={member.approvalPresident || false}
                            onChange={(e) => onUpdateApproval(member.id, "approvalPresident", e.target.checked)}
                            disabled={isBusy || !canApproveRole(currentAdminRole, "PRESIDENT")}
                            className="w-4 h-4"
                        /> P
                    </label>
                    <label className="flex items-center gap-1 text-sm">
                        <input
                            type="checkbox"
                            checked={member.approvalSecretary || false}
                            onChange={(e) => onUpdateApproval(member.id, "approvalSecretary", e.target.checked)}
                            disabled={isBusy || !canApproveRole(currentAdminRole, "SECRETARY")}
                            className="w-4 h-4"
                        /> S
                    </label>
                    <label className="flex items-center gap-1 text-sm">
                        <input
                            type="checkbox"
                            checked={member.approvalTreasurer || false}
                            onChange={(e) => onUpdateApproval(member.id, "approvalTreasurer", e.target.checked)}
                            disabled={isBusy || !canApproveRole(currentAdminRole, "TREASURER")}
                            className="w-4 h-4"
                        /> T
                    </label>
                </div>
            </TableCell>
            <TableCell>
                <div className="flex flex-col gap-2 min-w-[140px] items-end">
                    {member.status === "PAYMENT_PENDING" && (
                        <div className="flex flex-col gap-2 w-full min-w-[180px]">
                            <div className="text-xs text-blue-300 bg-blue-950/50 p-2 rounded text-left border border-blue-800/60 space-y-1">
                                <div className="flex items-center justify-between font-semibold">
                                    <span>Pending Check</span>
                                    {pendingPay?.amount !== undefined && (
                                        <span className="text-emerald-300 font-bold">₹{Number(pendingPay.amount).toLocaleString("en-IN")}</span>
                                    )}
                                </div>
                                {isRealUtr ? (
                                    <div className="text-[11px] font-mono text-amber-300 select-all">
                                        UTR: {utr}
                                    </div>
                                ) : (
                                    <div className="text-[11px] font-semibold text-red-400">
                                        ⚠️ No UTR / Bank Ref submitted!
                                    </div>
                                )}
                                {pendingMeta.payerName ? (
                                    <div className="text-[11px] text-slate-200">
                                        Paid By: <span className="font-semibold text-white">{pendingMeta.payerName}</span>
                                        {pendingMeta.payerPhone ? ` (${pendingMeta.payerPhone})` : ""}
                                    </div>
                                ) : (
                                    <div className="text-[10px] text-slate-400 italic">Payer name not provided</div>
                                )}
                                {pendingMeta.screenshotUrl ? (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="w-full h-6 text-[11px] mt-1 border-emerald-600/60 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-800 hover:text-white"
                                        onClick={() => openBase64File(pendingMeta.screenshotUrl!)}
                                    >
                                        🖼️ View Payment Screenshot
                                    </Button>
                                ) : (
                                    <div className="text-[10px] text-red-400 font-medium">
                                        ⚠️ No screenshot uploaded
                                    </div>
                                )}
                            </div>
                            <Button
                                size="sm"
                                disabled={isBusy}
                                className="bg-purple-600 hover:bg-purple-700 text-white w-full shadow"
                                onClick={async () => {
                                    const summary = `Verify payment for ${member.companyName}?\n\n• Amount: ₹${pendingPay?.amount ?? 0}\n• UTR: ${isRealUtr ? utr : "MISSING / NOT SUBMITTED"}\n• Paid By: ${pendingMeta.payerName || "Unknown"}\n• Screenshot: ${pendingMeta.screenshotUrl ? "Uploaded" : "MISSING"}\n\nConfirm this exact UTR & amount appear in the SBI bank statement?`;
                                    if (!confirm(summary)) return;
                                    onSetBusy(member.id, "Verifying...");
                                    try {
                                        const res = await fetch(`/api/admin/members/${member.id}/verify-payment`, { method: "PUT" });
                                        const data = await res.json();
                                        if (res.ok) {
                                            onMergeMember(member.id, {
                                                status: "ACTIVE",
                                                membershipId: data.membershipId ?? member.membershipId,
                                                payments: (member.payments || []).map((p: any) =>
                                                    p.id === pendingPay?.id
                                                        ? { ...p, status: "PAID", receiptNumber: data.receiptNumber ?? p.receiptNumber }
                                                        : p
                                                ),
                                            });
                                        } else {
                                            alert(data.message);
                                        }
                                    } finally {
                                        onSetBusy(member.id, null);
                                    }
                                }}
                            >
                                <Check className="w-4 h-4 mr-1" /> {busyLabel === "Verifying..." ? "Verifying..." : "Verify Payment"}
                            </Button>
                            <Button
                                size="sm"
                                variant="destructive"
                                disabled={isBusy}
                                className="w-full shadow"
                                onClick={async () => {
                                    const reason = prompt("Reason for declining (e.g., Payment not received / Cancelled):", "Payment not received in bank statement");
                                    if (reason === null) return;
                                    onSetBusy(member.id, "Declining...");
                                    try {
                                        const res = await fetch(`/api/admin/members/${member.id}/verify-payment`, {
                                            method: "PUT",
                                            headers: { "Content-Type": "application/json" },
                                            body: JSON.stringify({ action: "DECLINE", reason }),
                                        });
                                        if (res.ok) {
                                            onMergeMember(member.id, {
                                                status: "APPROVED",
                                                payments: (member.payments || []).map((p: any) =>
                                                    p.id === pendingPay?.id ? { ...p, status: "DECLINED" } : p
                                                ),
                                            });
                                        } else {
                                            alert((await res.json()).message);
                                        }
                                    } finally {
                                        onSetBusy(member.id, null);
                                    }
                                }}
                            >
                                {busyLabel === "Declining..." ? "Declining..." : "Decline"}
                            </Button>
                        </div>
                    )}

                    {(member.status === "PROFILE_PENDING" || member.status === "PENDING" || member.status === "APPROVED") && (
                        <Button
                            size="sm"
                            disabled={isBusy}
                            onClick={async () => {
                                let myRoleField = "";
                                if (currentAdminRole === "PRESIDENT") myRoleField = "approvalPresident";
                                else if (currentAdminRole === "SECRETARY") myRoleField = "approvalSecretary";
                                else if (currentAdminRole === "TREASURER") myRoleField = "approvalTreasurer";

                                if (myRoleField && !member[myRoleField as keyof Member]) {
                                    onUpdateApproval(member.id, myRoleField, true);
                                } else {
                                    onSetBusy(member.id, "Approving...");
                                    try {
                                        const res = await fetch(`/api/admin/members/${member.id}/status`, {
                                            method: "PUT",
                                            headers: { "Content-Type": "application/json" },
                                            body: JSON.stringify({ status: "APPROVED" }),
                                        });
                                        const data = await res.json();
                                        if (res.ok) {
                                            if (data?.member) onMergeMember(member.id, data.member);
                                            else onMergeMember(member.id, { status: "APPROVED" });
                                        } else {
                                            alert(data?.message || "Need more approvals");
                                        }
                                    } finally {
                                        onSetBusy(member.id, null);
                                    }
                                }
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white w-full shadow"
                        >
                            <Check className="w-4 h-4 mr-1" /> {busyLabel === "Approving..." || busyLabel === "Updating..." ? busyLabel : "Vote / Approve"}
                        </Button>
                    )}

                    {member.status === "APPROVED" && (
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            className="border-blue-600/60 bg-blue-950/40 text-blue-200 hover:bg-blue-700 hover:text-white w-full text-xs"
                            onClick={() => onOpenPaymentLink(member)}
                        >
                            📩 Resend Payment Msg
                        </Button>
                    )}

                    {member.status !== "ACTIVE" && member.status !== "REJECTED" && (
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={isBusy || isRequestingProof}
                            className="border-amber-600/70 bg-amber-950/35 text-amber-300 hover:bg-amber-700 hover:text-white w-full text-xs"
                            onClick={async () => {
                                if (
                                    !confirm(
                                        `Send separate "Upload Payment Screenshot & UTR" link via WhatsApp & Email to ${member.companyName} (${member.primaryMobile})?`
                                    )
                                ) {
                                    return;
                                }
                                onSetRequestingProofId(member.id);
                                try {
                                    const res = await fetch(`/api/admin/members/${member.id}/request-proof`, {
                                        method: "POST",
                                    });
                                    const d = await res.json();
                                    alert(d.message || "Sent");
                                } catch {
                                    alert("Failed to send screenshot upload link.");
                                } finally {
                                    onSetRequestingProofId(null);
                                }
                            }}
                        >
                            {isRequestingProof ? "Sending..." : "📤 Ask Screenshot & UTR"}
                        </Button>
                    )}

                    {member.memberType === "EXISTING" && member.status !== "ACTIVE" && member.status !== "REJECTED" && (
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            className="border-cyan-700/60 bg-cyan-950/30 text-cyan-300 hover:bg-cyan-800 hover:text-white w-full text-xs"
                            onClick={async () => {
                                if (!confirm(`Mark ${member.companyName} as EXISTING PAID and activate without payment? (Requires 2 committee approvals)`)) return;
                                onSetBusy(member.id, "Activating...");
                                try {
                                    const res = await fetch(`/api/admin/members/${member.id}/status`, {
                                        method: "PUT",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ markExistingPaid: true }),
                                    });
                                    const data = await res.json();
                                    if (res.ok) {
                                        if (data?.member) onMergeMember(member.id, data.member);
                                        else onFetchMembers();
                                    } else {
                                        alert(data.message);
                                    }
                                } finally {
                                    onSetBusy(member.id, null);
                                }
                            }}
                        >
                            {busyLabel === "Activating..." ? "Activating..." : "Existing Paid (Activate)"}
                        </Button>
                    )}

                    {member.status === "REJECTED" && (
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            className="border-emerald-600/60 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-800 hover:text-white w-full text-xs"
                            onClick={async () => {
                                if (!confirm(`Restore ${member.companyName}? It will return to its previous state (Active if already paid).`)) return;
                                onSetBusy(member.id, "Restoring...");
                                try {
                                    const res = await fetch(`/api/admin/members/${member.id}/restore`, { method: "PUT" });
                                    const data = await res.json();
                                    alert(data.message);
                                    if (res.ok) onFetchMembers();
                                } finally {
                                    onSetBusy(member.id, null);
                                }
                            }}
                        >
                            {busyLabel === "Restoring..." ? "Restoring..." : "↩️ Restore Member"}
                        </Button>
                    )}

                    {member.status !== "REJECTED" && member.status !== "ACTIVE" && (
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            className="border-red-900/50 bg-red-950/20 text-red-500 hover:bg-red-900 hover:text-white w-full"
                            onClick={async () => {
                                if (!confirm("Are you sure you want to reject this application?")) return;
                                onSetBusy(member.id, "Rejecting...");
                                try {
                                    const res = await fetch(`/api/admin/members/${member.id}/status`, {
                                        method: "PUT",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ status: "REJECTED" }),
                                    });
                                    const data = await res.json();
                                    if (res.ok) {
                                        if (data?.member) onMergeMember(member.id, data.member);
                                        else onMergeMember(member.id, { status: "REJECTED" });
                                    } else {
                                        alert(data.message);
                                    }
                                } catch (e) {
                                    console.error(e);
                                } finally {
                                    onSetBusy(member.id, null);
                                }
                            }}
                        >
                            <X className="h-4 w-4 mr-1" /> {busyLabel === "Rejecting..." ? "Rejecting..." : "Reject"}
                        </Button>
                    )}

                    {currentAdminRole === "SUPER_ADMIN" && (
                        <Button
                            size="sm"
                            variant="ghost"
                            disabled={isBusy}
                            className="text-slate-400 hover:bg-slate-800 hover:text-red-400 w-full"
                            onClick={() => onDeleteMember(member.id)}
                        >
                            <Trash2 className="h-4 w-4 mr-1" /> {busyLabel === "Deleting..." ? "Deleting..." : "Delete"}
                        </Button>
                    )}
                </div>
            </TableCell>
        </TableRow>
    );
});

export default function AdminDashboard() {
    const router = useRouter();
    const [members, setMembers] = useState<Member[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [officeBearers, setOfficeBearers] = useState<OfficeBearer[]>([]);
    const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
    const [programs, setPrograms] = useState<ProgramItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [currentAdmin, setCurrentAdmin] = useState<{ id: string, email: string, role: string } | null>(null);

    // Dialog States for Office Bearers
    const [isOBDialogOpen, setIsOBDialogOpen] = useState(false);
    const [editingBearer, setEditingBearer] = useState<OfficeBearer | null>(null);

    // Dialog States for Upcoming Programs Board
    const [isProgramDialogOpen, setIsProgramDialogOpen] = useState(false);
    const [selectedMember, setSelectedMember] = useState<Member | null>(null);
    const [paymentLinkMember, setPaymentLinkMember] = useState<Member | null>(null);
    const [paymentFeeType, setPaymentFeeType] = useState<"NEW" | "RENEWAL" | "CUSTOM">("NEW");
    const [paymentAmount, setPaymentAmount] = useState("3776");
    const [customPaymentUrl, setCustomPaymentUrl] = useState("");
    const [sendingPaymentLink, setSendingPaymentLink] = useState(false);
    const [docSettings, setDocSettings] = useState({
        showIdCard: false,
        showCertificate: true,
        showTaxInvoice: true,
        showReceipt: true,
    });
    const [savingDocSettings, setSavingDocSettings] = useState(false);
    const [aboutSlides, setAboutSlides] = useState<AboutSlide[]>([]);
    const [aboutSlideCaption, setAboutSlideCaption] = useState("");
    const [aboutSlideFiles, setAboutSlideFiles] = useState<FileList | null>(null);
    const [savingAboutSlides, setSavingAboutSlides] = useState(false);
    const [paySettings, setPaySettings] = useState({
        upiId: "8547026604@okbizaxis",
        payeeName: "AKITDA",
        bankName: "State Bank of India (SBI)",
        branchName: "",
        accountName: "ALL KERALA IT DEALERS ASSOCIATION",
        accountNumber: "",
        ifscCode: "",
        accountType: "Current Account",
    });
    const [savingPaySettings, setSavingPaySettings] = useState(false);
    const [quickShareForm, setQuickShareForm] = useState({
        name: "",
        phone: "",
        email: "",
        amount: "1416",
    });
    const [sendingQuickShare, setSendingQuickShare] = useState(false);
    const [waHealth, setWaHealth] = useState<{
        checked: boolean;
        connected: boolean;
        account?: string | null;
        latencyMs?: number;
        error?: string;
    }>({ checked: false, connected: false });
    const [waTestPhone, setWaTestPhone] = useState("");
    const [testingWa, setTestingWa] = useState(false);
    const [exportPasswords, setExportPasswords] = useState<Record<string, string>>({
        "support@akitdaekm.com": "",
        "president@akitdaekm.com": "",
        "secretary@akitdaekm.com": "",
        "treasurer@akitdaekm.com": "",
    });
    const [exportingAccounts, setExportingAccounts] = useState(false);
    const [requestingProofId, setRequestingProofId] = useState<string | null>(null);
    const [includeUtrInExport, setIncludeUtrInExport] = useState(false);
    const [busyMembers, setBusyMembers] = useState<Record<string, string>>({});

    const setMemberBusy = useCallback((id: string, label: string | null) => {
        setBusyMembers((prev) => {
            if (label === null) {
                if (!(id in prev)) return prev;
                const next = { ...prev };
                delete next[id];
                return next;
            }
            return { ...prev, [id]: label };
        });
    }, []);

    async function checkWhatsAppStatus() {
        try {
            const res = await fetch("/api/admin/whatsapp-status", { cache: "no-store" });
            if (res.ok) {
                const d = await res.json();
                setWaHealth({
                    checked: true,
                    connected: Boolean(d.connected),
                    account: d.account,
                    latencyMs: d.latencyMs,
                });
            }
        } catch {
            setWaHealth({ checked: true, connected: false, error: "Could not reach status endpoint" });
        }
    }

    useEffect(() => {
        fetch("/api/settings/documents")
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
                if (d) setDocSettings(d);
            })
            .catch(() => {});
        fetch("/api/settings/payment")
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
                if (d && d.upiId) setPaySettings((prev) => ({ ...prev, ...d }));
            })
            .catch(() => {});
        fetch("/api/settings/about-slides")
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
                if (d && Array.isArray(d.slides)) setAboutSlides(d.slides);
            })
            .catch(() => {});
    }, []);
    const [editingProgram, setEditingProgram] = useState<ProgramItem | null>(null);

    // Settings
    const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
    const [changingPassword, setChangingPassword] = useState(false);
    const [importing, setImporting] = useState(false);

    // Signatures & Seal
    const [signatures, setSignatures] = useState<{
        presidentSignatureUrl: string | null;
        secretarySignatureUrl: string | null;
        treasurerSignatureUrl: string | null;
        officialSealUrl: string | null;
    }>({
        presidentSignatureUrl: null,
        secretarySignatureUrl: null,
        treasurerSignatureUrl: null,
        officialSealUrl: null,
    });
    const [uploadingSignature, setUploadingSignature] = useState<string | null>(null);
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        setIsMounted(true);
        fetchAdminAndData();
    }, []);

    async function fetchAdminAndData() {
        try {
            // Fetch Current Admin
            const adminRes = await fetch("/api/admin/me");
            if (adminRes.status === 401) {
                router.push("/admin/login");
                return;
            }
            const adminData = await adminRes.json();
            setCurrentAdmin(adminData);

            // Fetch Members
            fetchMembers();

            // Fetch Office Bearers
            fetchOfficeBearers();
            fetchPrograms();
            fetchGalleryItems();
            fetchSignatures();
        } catch (e) {
            console.error("Error fetching data:", e);
        } finally {
            setLoading(false);
        }
    }

    async function fetchSignatures() {
        try {
            const res = await fetch("/api/admin/signatures");
            if (res.ok) {
                const data = await res.json();
                setSignatures(data);
            }
        } catch (e) {
            console.error("Error fetching signatures:", e);
        }
    }

    async function handleSignatureUpload(role: "president" | "secretary" | "treasurer" | "seal", file: File) {
        if (!file) return;
        setUploadingSignature(role);
        const formData = new FormData();
        formData.append("role", role);
        formData.append("file", file);

        try {
            const res = await fetch("/api/admin/signatures", {
                method: "POST",
                body: formData,
            });
            const data = await res.json();
            if (res.ok) {
                alert(`${role.toUpperCase()} uploaded successfully!`);
                fetchSignatures();
            } else {
                alert(data.message || "Failed to upload file");
            }
        } catch (e) {
            console.error(e);
            alert("Upload error");
        } finally {
            setUploadingSignature(null);
        }
    }



    async function fetchMembers() {
        try {
            const res = await fetch("/api/admin/members");
            if (res.ok) {
                const data = await res.json();
                setMembers(data.members || []);
            }
        } catch (e) {
            console.error(e);
        }
    }

    async function fetchOfficeBearers() {
        try {
            const res = await fetch("/api/admin/office-bearers");
            if (res.ok) {
                const data = await res.json();
                setOfficeBearers(data);
            }
        } catch (e) {
            console.error(e);
        }
    }

    async function fetchPrograms() {
        try {
            const res = await fetch("/api/admin/programs");
            if (res.ok) {
                const data = await res.json();
                setPrograms(Array.isArray(data) ? data : []);
            }
        } catch (e) {
            console.error(e);
        }
    }

    async function fetchGalleryItems() {
        try {
            const res = await fetch("/api/admin/gallery");
            if (res.ok) {
                const data = await res.json();
                setGalleryItems(data.items);
            }
        } catch (e) {
            console.error(e);
        }
    }

    async function handleChangePassword(e: React.FormEvent) {
        e.preventDefault();
        if (passwordForm.newPassword !== passwordForm.confirmPassword) {
            alert("New passwords do not match.");
            return;
        }
        setChangingPassword(true);
        try {
            const res = await fetch("/api/admin/reset-password", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    currentPassword: passwordForm.currentPassword,
                    newPassword: passwordForm.newPassword
                }),
            });
            const data = await res.json();
            if (res.ok) {
                alert("Password updated successfully");
                setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
            } else {
                alert(data.message || "Failed to update password");
            }
        } catch (err) {
            console.error(err);
            alert("An error occurred");
        } finally {
            setChangingPassword(false);
        }
    }

    async function handleDataReset() {
        if (!confirm("DANGER: Are you absolutely sure you want to wipe ALL membership data? This cannot be undone.")) return;

        const verification = prompt("Type 'DELETE' to confirm data wipe:");
        if (verification !== "DELETE") {
            alert("Data wipe cancelled.");
            return;
        }

        try {
            const res = await fetch("/api/admin/system/reset", {
                method: "POST",
            });
            if (res.ok) {
                alert("All membership data has been wiped successfully.");
                fetchMembers();
            } else {
                alert((await res.json()).message);
            }
        } catch (e) {
            console.error("Error wiping data:", e);
            alert("Failed to wipe data.");
        }
    }

    async function handleBackup() {
        try {
            const res = await fetch("/api/admin/system/backup");
            if (!res.ok) throw new Error("Backup failed");

            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `akitda_backup_${new Date().toISOString().split('T')[0]}.zip`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
        } catch (e) {
            console.error(e);
            alert("Failed to download backup.");
        }
    }

    async function handleRestore(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const form = e.currentTarget;
        const formData = new FormData(form);
        const file = formData.get("backupFile") as File;

        if (!file) return alert("Please select a ZIP file.");
        if (!confirm("WARNING: Restoring will overwrite the current database and all uploads. This action cannot be undone. Proceed?")) return;

        try {
            const res = await fetch("/api/admin/system/restore", {
                method: "POST",
                body: formData
            });

            if (res.ok) {
                alert("System restored successfully. Please refresh the page.");
                window.location.reload();
            } else {
                alert((await res.json()).message || "Restore failed");
            }
        } catch (err) {
            console.error(err);
            alert("An error occurred during restore.");
        }
    }

    // --- Member Actions ---

    const mergeUpdatedMember = useCallback((id: string, updated: Partial<Member>) => {
        setMembers((prev) =>
            prev.map((m) =>
                m.id === id
                    ? {
                          ...m,
                          ...updated,
                          payments: updated.payments ?? m.payments,
                          partners: updated.partners ?? m.partners,
                      }
                    : m
            )
        );
    }, []);

    const updateApproval = useCallback(async (id: string, field: string, value: boolean) => {
        setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, [field]: value } : m)));
        setMemberBusy(id, "Updating...");
        try {
            const res = await fetch(`/api/admin/members/${id}/status`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ [field]: value }),
            });
            const data = await res.json();
            if (res.ok) {
                if (data?.member) mergeUpdatedMember(id, data.member);
            } else {
                alert(data?.message || "Failed to update approval.");
                fetchMembers();
            }
        } catch (e) {
            console.error(e);
            fetchMembers();
        } finally {
            setMemberBusy(id, null);
        }
    }, [mergeUpdatedMember, setMemberBusy]);

    const deleteMember = useCallback(async (id: string) => {
        if (!confirm("Are you sure you want to delete this member?")) return;
        setMemberBusy(id, "Deleting...");
        try {
            const res = await fetch(`/api/admin/members/${id}`, { method: "DELETE" });
            if (res.ok) {
                setMembers((prev) => prev.filter((m) => m.id !== id));
            } else {
                alert("Failed to delete member.");
            }
        } catch (e) {
            console.error(e);
        } finally {
            setMemberBusy(id, null);
        }
    }, [setMemberBusy]);

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setImporting(true);
        const reader = new FileReader();
        reader.onload = async (evt) => {
            try {
                const bstr = evt.target?.result;
                const wb = XLSX.read(bstr, { type: 'binary' });
                const wsname = wb.SheetNames[0];
                const ws = wb.Sheets[wsname];
                const data = XLSX.utils.sheet_to_json(ws) as Record<string, any>[];

                const membersToImport = data.map((row) => ({
                    companyName: row["Company Name"] || row["Company"] || row["company_name"] || row["companyName"] || "",
                    memberName: row["Member Name"] || row["Partner"] || row["Name"] || row["memberName"] || row["Partners / Proprietors"] || "",
                    mobile: row["Primary Mobile"] || row["Mobile"] || row["Phone"] || row["mobile"] || ""
                })).filter(m => m.companyName && m.mobile);

                if (membersToImport.length === 0) {
                    alert("No valid rows found. Ensure Excel has columns like 'Company Name' and 'Primary Mobile'.");
                    setImporting(false);
                    return;
                }

                const res = await fetch("/api/admin/members/bulk-import", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(membersToImport)
                });

                if (res.ok) {
                    const result = await res.json();
                    alert(result.message || "Import successful!");
                    fetchMembers();
                } else {
                    alert("Import failed: " + (await res.json()).message);
                }
            } catch (e) {
                console.error(e);
                alert("An error occurred during import. Check the file format.");
            } finally {
                setImporting(false);
                e.target.value = "";
            }
        };
        reader.readAsBinaryString(file);
    };

    const downloadExcel = () => {
        const data = members.map(member => {
            const firstPartnerName = member.partners && member.partners.length > 0 ? member.partners[0].name : "N/A";

            const baseRow: Record<string, string | number | null | undefined> = {
                "Membership ID": member.membershipId || "N/A",
                "Company Name": member.companyName,
                "Company Type": member.companyType,
                "Building Name": member.addressBuilding,
                "Local Area": member.addressArea,
                "District": member.district,
                "Unit": member.unit || "N/A",
                "Pincode": member.pincode,
                "Partners / Proprietors": firstPartnerName,
                "Phone": member.primaryMobile,
                "Email": member.primaryEmail,
                "GST Number": member.gstNumber,
                "Status": member.status,
                "Joined At": new Date(member.joinedAt).toLocaleDateString(),
            };

            if (includeUtrInExport) {
                const payments = member.payments || [];
                const relevantPayment =
                    payments.find((p: any) => p.status === "VERIFIED" || p.status === "PAID") ||
                    payments.find((p: any) => p.status === "PENDING") ||
                    payments.find((p: any) => Boolean(p.transactionId)) ||
                    payments[0];

                let payerName = "";
                if (relevantPayment?.breakdown) {
                    try {
                        const meta = JSON.parse(relevantPayment.breakdown);
                        if (meta?.payerName) payerName = String(meta.payerName);
                    } catch {
                        /* ignore malformed breakdown */
                    }
                }

                baseRow["UTR / Transaction Ref"] = relevantPayment?.transactionId ? String(relevantPayment.transactionId) : "";
                baseRow["Payment Amount"] = relevantPayment?.amount ?? "";
                baseRow["Payment Status"] = relevantPayment?.status || "";
                baseRow["Payment Date"] = relevantPayment?.paymentDate
                    ? new Date(relevantPayment.paymentDate).toLocaleDateString("en-IN")
                    : "";
                baseRow["Receipt Number"] = relevantPayment?.receiptNumber || "";
                baseRow["Payer Name"] = payerName;
            }

            return baseRow;
        });

        const worksheet = XLSX.utils.json_to_sheet(data);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Members");
        XLSX.writeFile(workbook, includeUtrInExport ? "akitda_members_with_utr.xlsx" : "akitda_members.xlsx");
    };

    // --- Gallery Actions ---

    async function handleAddGalleryItem(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        try {
            const res = await fetch("/api/admin/gallery", {
                method: "POST",
                body: formData,
            });
            if (res.ok) {
                fetchGalleryItems();
                alert("Gallery item added!");
            } else {
                alert((await res.json()).message);
            }
        } catch (e) {
            console.error(e);
        }
    }

    async function handleDeleteGalleryItem(id: string) {
        if (!confirm("Delete this gallery item?")) return;
        try {
            const res = await fetch(`/api/admin/gallery/${id}`, { method: "DELETE" });
            if (res.ok) fetchGalleryItems();
            else alert("Failed to delete");
        } catch (e) {
            console.error(e);
        }
    }

    // --- Office Bearer Actions ---

    async function handleBearerSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);

        // If editing, use PUT to [id], else POST to root
        const url = editingBearer
            ? `/api/admin/office-bearers/${editingBearer.id}`
            : "/api/admin/office-bearers";

        const method = editingBearer ? "PUT" : "POST";

        // Append 'edit' ID if needed, though usually in URL for PUT
        // Clean up formData if file is empty string (though browser handles this usually)

        try {
            const res = await fetch(url, {
                method,
                body: formData,
            });

            if (res.ok) {
                fetchOfficeBearers();
                setIsOBDialogOpen(false);
                setEditingBearer(null);
            } else {
                alert("Failed to save office bearer.");
            }
        } catch (e) {
            console.error("Error saving office bearer:", e);
        }
    }

    async function deleteBearer(id: string) {
        if (!confirm("Are you sure you want to delete this office bearer?")) return;
        try {
            const res = await fetch(`/api/admin/office-bearers/${id}`, { method: "DELETE" });
            if (res.ok) fetchOfficeBearers();
            else alert("Failed to delete.");
        } catch (e) {
            console.error(e);
        }
    }

    // --- Upcoming Programs Board Actions ---

    async function handleProgramSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);

        const url = editingProgram
            ? `/api/admin/programs/${editingProgram.id}`
            : "/api/admin/programs";
        const method = editingProgram ? "PUT" : "POST";

        try {
            const res = await fetch(url, {
                method,
                body: formData,
            });

            if (res.ok) {
                fetchPrograms();
                setIsProgramDialogOpen(false);
                setEditingProgram(null);
            } else {
                const err = await res.json();
                alert(err.message || "Failed to save program.");
            }
        } catch (e) {
            console.error("Error saving program:", e);
        }
    }

    async function deleteProgram(id: string) {
        if (!confirm("Are you sure you want to delete this program from the board?")) return;
        try {
            const res = await fetch(`/api/admin/programs/${id}`, { method: "DELETE" });
            if (res.ok) fetchPrograms();
            else alert("Failed to delete program.");
        } catch (e) {
            console.error(e);
        }
    }


    const financialYearLabel = useMemo(() => getFinancialYear().label, []);

    const openPaymentLinkModal = useCallback((member: Member) => {
        const defaultType = member.memberType === "EXISTING" ? "RENEWAL" : "NEW";
        setPaymentLinkMember(member);
        setPaymentFeeType(defaultType);
        setPaymentAmount(defaultType === "RENEWAL" ? "1416" : "3776");
        setCustomPaymentUrl("");
    }, []);

    const fetchMembersCb = useCallback(() => {
        void fetchMembers();
    }, []);

    const filteredMembers = useMemo(() => {
        const q = searchQuery.toLowerCase();
        if (!q) return members;
        return members.filter(
            (m) =>
                m.companyName?.toLowerCase().includes(q) ||
                m.primaryMobile?.includes(searchQuery) ||
                m.membershipId?.toLowerCase().includes(q) ||
                m.status?.toLowerCase().includes(q) ||
                m.primaryEmail?.toLowerCase().includes(q)
        );
    }, [members, searchQuery]);

    if (loading) return <div className="p-8">Loading...</div>;

    return (
        <div className="min-h-screen bg-slate-950 font-sans text-slate-200">
            {/* Professional Admin Header */}
            <header className="bg-slate-900 border-b border-slate-800 text-white shadow-lg sticky top-0 z-50">
                <div className="container mx-auto px-6 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="h-8 w-8 bg-blue-600 rounded-lg flex items-center justify-center font-bold text-lg text-white">A</div>
                        <h1 className="text-xl font-bold tracking-tight">AKITDA Admin</h1>
                    </div>

                    <div className="flex items-center gap-6">
                        {currentAdmin && (
                            <div className="flex items-center gap-3 px-4 py-1.5 bg-slate-800 rounded-full border border-slate-700">
                                <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse"></div>
                                <span className="text-sm font-medium text-slate-300">
                                    {currentAdmin.role.replace(/_/g, " ")}
                                </span>
                            </div>
                        )}
                        <Dialog>
                            <DialogTrigger asChild>
                                <Button variant="ghost" size="sm" className="text-slate-300 hover:text-white hover:bg-slate-800">
                                    <Lock className="mr-2 h-4 w-4" /> Change Password
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="bg-slate-900 border-slate-800 text-slate-200">
                                <DialogHeader>
                                    <DialogTitle className="text-white flex items-center gap-2">
                                        <Lock className="h-5 w-5 text-slate-400" /> Change Password
                                    </DialogTitle>
                                </DialogHeader>
                                <form onSubmit={handleChangePassword} className="space-y-4">
                                    <div className="space-y-2">
                                        <Label>Current Password</Label>
                                        <Input
                                            type="password"
                                            required
                                            value={passwordForm.currentPassword}
                                            onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                                            className="bg-slate-950 border-slate-800 text-slate-200 focus-visible:ring-blue-500"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>New Password</Label>
                                        <Input
                                            type="password"
                                            required
                                            value={passwordForm.newPassword}
                                            onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                                            className="bg-slate-950 border-slate-800 text-slate-200 focus-visible:ring-blue-500"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Confirm New Password</Label>
                                        <Input
                                            type="password"
                                            required
                                            value={passwordForm.confirmPassword}
                                            onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                                            className="bg-slate-950 border-slate-800 text-slate-200 focus-visible:ring-blue-500"
                                        />
                                    </div>
                                    <Button type="submit" disabled={changingPassword} className="w-full bg-blue-600 hover:bg-blue-700 text-white shadow-lg mt-2">
                                        {changingPassword ? "Updating Password..." : "Update Password"}
                                    </Button>
                                </form>
                            </DialogContent>
                        </Dialog>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="text-slate-300 hover:text-white hover:bg-slate-800"
                            onClick={async () => {
                                await fetch("/api/admin/logout", { method: "POST" });
                                router.push("/admin/login");
                            }}
                        >
                            Sign Out
                        </Button>
                    </div>
                </div>
            </header>

            <main className="w-full max-w-[1600px] mx-auto px-4 lg:px-6 py-8">
                <div className="mb-8">
                    <h2 className="text-3xl font-bold text-white tracking-tight">Dashboard Overview</h2>
                    <p className="text-slate-400 mt-1">Manage members, upcoming programs board, office bearers, and gallery content.</p>
                </div>

                <Tabs defaultValue="members" className="space-y-8">
                    <div className="bg-slate-900 p-1 rounded-xl shadow-sm border border-slate-800 inline-flex flex-wrap">
                        <TabsList className="h-auto p-0 bg-transparent flex flex-wrap gap-1">
                            <TabsTrigger
                                value="members"
                                className="px-6 py-2.5 rounded-lg data-[state=active]:bg-slate-800 data-[state=active]:text-blue-400 data-[state=active]:shadow-none font-medium text-slate-400 hover:text-slate-200"
                            >
                                Members
                            </TabsTrigger>
                            <TabsTrigger
                                value="programs"
                                className="px-6 py-2.5 rounded-lg data-[state=active]:bg-slate-800 data-[state=active]:text-orange-400 data-[state=active]:shadow-none font-medium text-slate-400 hover:text-slate-200"
                            >
                                Programs Board
                            </TabsTrigger>
                            <TabsTrigger
                                value="ashraya"
                                className="px-6 py-2.5 rounded-lg data-[state=active]:bg-slate-800 data-[state=active]:text-amber-400 data-[state=active]:shadow-none font-medium text-slate-400 hover:text-slate-200"
                            >
                                Ashraya Scheme
                            </TabsTrigger>
                            <TabsTrigger
                                value="visitors"
                                className="px-6 py-2.5 rounded-lg data-[state=active]:bg-slate-800 data-[state=active]:text-emerald-400 data-[state=active]:shadow-none font-medium text-slate-400 hover:text-slate-200"
                            >
                                Visitors Report
                            </TabsTrigger>
                            {currentAdmin?.role === "SUPER_ADMIN" && (
                                <TabsTrigger
                                    value="office-bearers"
                                    className="px-6 py-2.5 rounded-lg data-[state=active]:bg-slate-800 data-[state=active]:text-blue-400 data-[state=active]:shadow-none font-medium text-slate-400 hover:text-slate-200"
                                >
                                    Office Bearers
                                </TabsTrigger>
                            )}
                            {currentAdmin?.role === "SUPER_ADMIN" && (
                                <TabsTrigger
                                    value="gallery"
                                    className="px-6 py-2.5 rounded-lg data-[state=active]:bg-slate-800 data-[state=active]:text-blue-400 data-[state=active]:shadow-none font-medium text-slate-400 hover:text-slate-200"
                                >
                                    Gallery
                                </TabsTrigger>
                            )}
                            {currentAdmin?.role === "SUPER_ADMIN" && (
                                <TabsTrigger
                                    value="settings"
                                    className="px-6 py-2.5 rounded-lg data-[state=active]:bg-red-900/50 data-[state=active]:text-red-400 data-[state=active]:shadow-lg font-medium text-red-500/70 hover:text-red-400"
                                >
                                    Settings & Data
                                </TabsTrigger>
                            )}
                        </TabsList>
                    </div>

                    {/* --- MEMBERS TAB --- */}
                    <TabsContent value="members" className="space-y-4">
                        <div className="flex flex-wrap justify-end items-center gap-3">
                            <AdminBroadcastDialog />
                            <div>
                                <input type="file" id="excel-upload" accept=".xlsx, .xls, .csv" className="hidden" onChange={handleFileUpload} disabled={importing} />
                                <Button asChild className="bg-blue-600 hover:bg-blue-700 cursor-pointer text-white shadow-md">
                                    <label htmlFor="excel-upload">{importing ? "Importing..." : "Bulk Import (Excel)"}</label>
                                </Button>
                            </div>
                            <label className="flex items-center gap-2 px-3 py-2 rounded-md bg-slate-800/80 border border-slate-700 text-xs sm:text-sm text-slate-200 cursor-pointer select-none hover:border-slate-600">
                                <input
                                    type="checkbox"
                                    checked={includeUtrInExport}
                                    onChange={(e) => setIncludeUtrInExport(e.target.checked)}
                                    className="h-4 w-4 accent-emerald-500 rounded cursor-pointer"
                                />
                                Include UTR &amp; Payment Details
                            </label>
                            <Button onClick={downloadExcel} className="bg-green-600 hover:bg-green-700 shadow-md">
                                Export to Excel
                            </Button>
                        </div>
                        <Card className="bg-slate-900 border-slate-800">
                            <CardHeader className="border-b border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                <CardTitle className="text-white">Member Applications</CardTitle>
                                <Input
                                    placeholder="Search company, phone, ID, status..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="max-w-xs bg-slate-800/50 border-slate-700 text-slate-200 placeholder:text-slate-500"
                                />
                            </CardHeader>
                            <CardContent className="p-0">
                                <Table>
                                    <TableHeader className="bg-slate-800/50">
                                        <TableRow className="border-slate-800 hover:bg-slate-800/50">
                                            <TableHead className="text-slate-300">Company</TableHead>
                                            <TableHead className="text-slate-300">Type</TableHead>
                                            <TableHead className="text-slate-300">Contact / Address</TableHead>
                                            <TableHead className="text-slate-300">Status</TableHead>
                                            <TableHead className="text-slate-300">Files</TableHead>
                                            <TableHead className="text-slate-300">Committee (P/S/T)</TableHead>
                                            <TableHead className="text-slate-300 text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filteredMembers.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={7} className="text-center text-slate-500 py-8">No members found matching your search.</TableCell>
                                            </TableRow>
                                        ) : (
                                            filteredMembers.map((member) => (
                                                <MemberRow
                                                    key={member.id}
                                                    member={member}
                                                    currentAdminRole={currentAdmin?.role}
                                                    isMounted={isMounted}
                                                    financialYearLabel={financialYearLabel}
                                                    signatures={signatures}
                                                    busyLabel={busyMembers[member.id]}
                                                    isRequestingProof={requestingProofId === member.id}
                                                    onSetBusy={setMemberBusy}
                                                    onMergeMember={mergeUpdatedMember}
                                                    onFetchMembers={fetchMembersCb}
                                                    onUpdateApproval={updateApproval}
                                                    onDeleteMember={deleteMember}
                                                    onOpenPaymentLink={openPaymentLinkModal}
                                                    onSetRequestingProofId={setRequestingProofId}
                                                    onSelectMember={setSelectedMember}
                                                />
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* --- UPCOMING PROGRAMS / NEWS BOARD TAB --- */}
                    <TabsContent value="programs" className="space-y-4">
                        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                            <div>
                                <h2 className="text-xl font-bold text-slate-200">Upcoming Programs &amp; News Board</h2>
                                <p className="text-sm text-slate-400">
                                    Items added here rotate one by one on the main page&apos;s Upcoming Programs Board.
                                </p>
                            </div>
                            <Dialog
                                open={isProgramDialogOpen}
                                onOpenChange={(open) => {
                                    setIsProgramDialogOpen(open);
                                    if (!open) setEditingProgram(null);
                                }}
                            >
                                <DialogTrigger asChild>
                                    <Button
                                        className="bg-orange-600 hover:bg-orange-700 text-white"
                                        onClick={() => setEditingProgram(null)}
                                    >
                                        <Plus className="mr-2 h-4 w-4" /> Add Program / News
                                    </Button>
                                </DialogTrigger>
                                <DialogContent
                                    key={editingProgram ? editingProgram.id : "new-program"}
                                    className="bg-slate-900 border-slate-800 text-slate-200 max-h-[90vh] overflow-y-auto"
                                >
                                    <DialogHeader>
                                        <DialogTitle className="text-white">
                                            {editingProgram ? "Edit Program / Announcement" : "Add New Program / Announcement"}
                                        </DialogTitle>
                                    </DialogHeader>
                                    <form onSubmit={handleProgramSubmit} className="space-y-4">
                                        <div className="grid gap-2">
                                            <Label htmlFor="prog-title">Program Title *</Label>
                                            <Input
                                                id="prog-title"
                                                name="title"
                                                defaultValue={editingProgram?.title}
                                                required
                                                placeholder="e.g. AKITDA District Annual General Body & Tech Meet"
                                            />
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div className="grid gap-2">
                                                <Label htmlFor="prog-category">Category / Badge</Label>
                                                <Select
                                                    name="category"
                                                    defaultValue={editingProgram?.category || "Upcoming Program"}
                                                >
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Select Category" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="Upcoming Program">Upcoming Program</SelectItem>
                                                        <SelectItem value="Official Announcement">Official Announcement</SelectItem>
                                                        <SelectItem value="Workshop & Training">Workshop &amp; Training</SelectItem>
                                                        <SelectItem value="Exhibition & Expo">Exhibition &amp; Expo</SelectItem>
                                                        <SelectItem value="General Body Meet">General Body Meet</SelectItem>
                                                        <SelectItem value="Welfare Initiative">Welfare Initiative</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="prog-order">Display Order (1 = First)</Label>
                                                <Input
                                                    id="prog-order"
                                                    name="order"
                                                    type="number"
                                                    defaultValue={editingProgram?.order || programs.length + 1}
                                                    required
                                                />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div className="grid gap-2">
                                                <Label htmlFor="prog-date">Date &amp; Time</Label>
                                                <Input
                                                    id="prog-date"
                                                    name="date"
                                                    defaultValue={editingProgram?.date}
                                                    placeholder="e.g. Nov 25, 2026 • 10:00 AM"
                                                />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="prog-venue">Venue / Location</Label>
                                                <Input
                                                    id="prog-venue"
                                                    name="venue"
                                                    defaultValue={editingProgram?.venue}
                                                    placeholder="e.g. IMA House, Kaloor, Kochi"
                                                />
                                            </div>
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="prog-description">Description / Details</Label>
                                            <textarea
                                                id="prog-description"
                                                name="description"
                                                defaultValue={editingProgram?.description}
                                                rows={3}
                                                placeholder="Short summary of the program, agenda, or announcement..."
                                                className="w-full rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="prog-poster">Poster / Banner Image (Optional)</Label>
                                            <Input id="prog-poster" name="posterFile" type="file" accept="image/*" />
                                            {editingProgram?.posterUrl && (
                                                <p className="text-xs text-slate-400 truncate">
                                                    Current image: {editingProgram.posterUrl.slice(0, 60)}
                                                </p>
                                            )}
                                        </div>
                                        <Button type="submit" className="w-full bg-orange-600 hover:bg-orange-700 text-white">
                                            {editingProgram ? "Update Program" : "Add to Programs Board"}
                                        </Button>
                                    </form>
                                </DialogContent>
                            </Dialog>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {programs.map((prog) => (
                                <Card key={prog.id} className="overflow-hidden bg-slate-900 border-slate-800 flex flex-col justify-between">
                                    <div>
                                        <div className="aspect-video bg-slate-800 relative overflow-hidden border-b border-slate-800">
                                            {prog.posterUrl ? (
                                                /* eslint-disable-next-line @next/next/no-img-element */
                                                <img
                                                    src={prog.posterUrl}
                                                    alt={prog.title}
                                                    className="object-cover w-full h-full"
                                                />
                                            ) : (
                                                <div className="flex items-center justify-center h-full text-slate-500 text-sm">
                                                    No Poster Image
                                                </div>
                                            )}
                                            <div className="absolute top-2 left-2">
                                                <Badge className="bg-orange-600 text-white hover:bg-orange-500">
                                                    {prog.category}
                                                </Badge>
                                            </div>
                                            <div className="absolute top-2 right-2">
                                                <Badge variant="secondary" className="bg-slate-900/90 text-slate-200">
                                                    #{prog.order}
                                                </Badge>
                                            </div>
                                        </div>
                                        <CardContent className="p-4">
                                            <h3 className="font-bold text-lg text-slate-100 mb-1 line-clamp-2">
                                                {prog.title}
                                            </h3>
                                            <div className="text-xs text-blue-400 font-medium mb-1">
                                                📅 {prog.date || "TBA"}
                                            </div>
                                            <div className="text-xs text-emerald-400 font-medium mb-3">
                                                📍 {prog.venue || "Ernakulam"}
                                            </div>
                                            {prog.description && (
                                                <p className="text-sm text-slate-400 line-clamp-3">
                                                    {prog.description}
                                                </p>
                                            )}
                                        </CardContent>
                                    </div>
                                    <div className="p-4 pt-0 flex gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="flex-1 border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
                                            onClick={() => {
                                                setEditingProgram(prog);
                                                setIsProgramDialogOpen(true);
                                            }}
                                        >
                                            <Pencil className="h-4 w-4 mr-1" /> Edit
                                        </Button>
                                        <Button
                                            variant="destructive"
                                            size="sm"
                                            className="flex-1 bg-red-900/50 text-red-500 hover:bg-red-800 hover:text-white"
                                            onClick={() => deleteProgram(prog.id)}
                                        >
                                            <Trash2 className="h-4 w-4 mr-1" /> Delete
                                        </Button>
                                    </div>
                                </Card>
                            ))}
                            {programs.length === 0 && (
                                <div className="col-span-full text-center py-12 text-slate-500 border-2 border-slate-800 border-dashed rounded-xl">
                                    No upcoming programs on the board. Click &quot;Add Program / News&quot; to add one.
                                </div>
                            )}
                        </div>
                    </TabsContent>

                    {/* --- OFFICE BEARERS TAB --- */}
                    <TabsContent value="office-bearers" className="space-y-4">
                        {/* ... (Office Bearers Content) */}
                        <div className="flex justify-between items-center">
                            <h2 className="text-xl font-bold text-slate-200">Committee Management</h2>
                            <Dialog open={isOBDialogOpen} onOpenChange={setIsOBDialogOpen}>
                                <DialogTrigger asChild>
                                    <Button className="bg-blue-600 hover:bg-blue-700 text-white">
                                        <Plus className="mr-2 h-4 w-4" /> Add Office Bearer
                                    </Button>
                                </DialogTrigger>
                                <DialogContent key={editingBearer ? editingBearer.id : "new"} className="bg-slate-900 border-slate-800 text-slate-200">
                                    <DialogHeader>
                                        <DialogTitle className="text-white">{editingBearer ? "Edit Office Bearer" : "Add New Office Bearer"}</DialogTitle>
                                    </DialogHeader>
                                    <form onSubmit={handleBearerSubmit} className="space-y-4">
                                        <div className="grid gap-2">
                                            <Label htmlFor="name">Name</Label>
                                            <Input id="name" name="name" defaultValue={editingBearer?.name} required placeholder="Full Name" />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="position">Position / Designation</Label>
                                            <Input id="position" name="position" defaultValue={editingBearer?.position} required placeholder="e.g. President, Secretary" />
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="grid gap-2">
                                                <Label htmlFor="level">Level</Label>
                                                <Select name="level" defaultValue={editingBearer?.level || "DISTRICT"}>
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Select Level" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="DISTRICT">District</SelectItem>
                                                        <SelectItem value="STATE">State</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="district">District (if applicable)</Label>
                                                <Select name="district" defaultValue={editingBearer?.district || "Ernakulam"}>
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Select District" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="Ernakulam">Ernakulam</SelectItem>
                                                        <SelectItem value="Trivandrum">Trivandrum</SelectItem>
                                                        <SelectItem value="Kozhikode">Kozhikode</SelectItem>
                                                        {/* Add more as needed */}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="phone">Phone (Optional)</Label>
                                            <Input id="phone" name="phone" defaultValue={editingBearer?.phone} placeholder="+91..." />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="order">Sort Order (1 = Top)</Label>
                                            <Input id="order" name="order" type="number" defaultValue={editingBearer?.order || 0} required />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="photoFile">Photo</Label>
                                            <Input id="photoFile" name="photoFile" type="file" accept="image/*" />
                                            {editingBearer?.photoUrl && <p className="text-xs text-slate-400">Current: {editingBearer.photoUrl.split('/').pop()}</p>}
                                        </div>
                                        <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                                            {editingBearer ? "Update Details" : "Create Office Bearer"}
                                        </Button>
                                    </form>
                                </DialogContent>
                            </Dialog>
                        </div>

                        <Tabs defaultValue="state" className="w-full">
                            <div className="flex mb-6">
                                <TabsList className="bg-slate-900 border border-slate-800 p-1 rounded-xl">
                                    <TabsTrigger value="district" className="px-6 py-2 rounded-lg data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=active]:shadow-md text-slate-400">
                                        District Committee
                                    </TabsTrigger>
                                    <TabsTrigger value="state" className="px-6 py-2 rounded-lg data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=active]:shadow-md text-slate-400">
                                        State Committee
                                    </TabsTrigger>
                                </TabsList>
                            </div>
                            
                            <TabsContent value="district">
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {officeBearers.filter(b => b.level === "DISTRICT").map((bearer) => (
                                        <Card key={bearer.id} className="overflow-hidden bg-slate-900 border-slate-800">
                                            <div className="flex justify-center pt-6 pb-2">
                                                <div className="aspect-square w-1/2 bg-slate-800 relative rounded-md overflow-hidden border border-slate-700">
                                                    {bearer.photoUrl ? (
                                                        <img src={bearer.photoUrl} alt={bearer.name} className="object-cover object-top w-full h-full" />
                                                    ) : (
                                                        <div className="flex items-center justify-center h-full text-slate-600">
                                                            <Upload className="h-8 w-8 opacity-50" />
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            <CardContent className="p-4">
                                                <div className="flex justify-between items-start mb-2">
                                                    <div>
                                                        <h3 className="font-bold text-lg text-slate-200">{bearer.name}</h3>
                                                        <p className="text-blue-400 font-medium">{bearer.position}</p>
                                                    </div>
                                                    <Badge variant="secondary" className="bg-slate-800 text-slate-300 hover:bg-slate-700">{bearer.district || "District"}</Badge>
                                                </div>
                                                <p className="text-sm text-slate-500 mb-4">Order: {bearer.order}</p>
                                                <div className="flex gap-2">
                                                    <Button variant="outline" size="sm" className="flex-1 border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white" onClick={() => {
                                                        setEditingBearer(bearer);
                                                        setIsOBDialogOpen(true);
                                                    }}>
                                                        <Pencil className="h-4 w-4 mr-1" /> Edit
                                                    </Button>
                                                    <Button variant="destructive" size="sm" className="flex-1 bg-red-900/50 text-red-500 hover:bg-red-800 hover:text-white" onClick={() => deleteBearer(bearer.id)}>
                                                        <Trash2 className="h-4 w-4 mr-1" /> Delete
                                                    </Button>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    ))}
                                    {officeBearers.filter(b => b.level === "DISTRICT").length === 0 && (
                                        <div className="col-span-full text-center py-12 text-slate-500 border-2 border-slate-800 border-dashed rounded-xl">
                                            No district office bearers found. Click &quot;Add Office Bearer&quot; to start.
                                        </div>
                                    )}
                                </div>
                            </TabsContent>

                            <TabsContent value="state">
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {officeBearers.filter(b => b.level === "STATE").map((bearer) => (
                                        <Card key={bearer.id} className="overflow-hidden bg-slate-900 border-slate-800">
                                            <div className="flex justify-center pt-6 pb-2">
                                                <div className="aspect-square w-1/2 bg-slate-800 relative rounded-md overflow-hidden border border-slate-700">
                                                    {bearer.photoUrl ? (
                                                        <img src={bearer.photoUrl} alt={bearer.name} className="object-cover object-top w-full h-full" />
                                                    ) : (
                                                        <div className="flex items-center justify-center h-full text-slate-600">
                                                            <Upload className="h-8 w-8 opacity-50" />
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            <CardContent className="p-4">
                                                <div className="flex justify-between items-start mb-2">
                                                    <div>
                                                        <h3 className="font-bold text-lg text-slate-200">{bearer.name}</h3>
                                                        <p className="text-blue-400 font-medium">{bearer.position}</p>
                                                    </div>
                                                    <Badge variant="secondary" className="bg-slate-800 text-slate-300 hover:bg-slate-700">STATE</Badge>
                                                </div>
                                                <p className="text-sm text-slate-500 mb-4">Order: {bearer.order}</p>
                                                <div className="flex gap-2">
                                                    <Button variant="outline" size="sm" className="flex-1 border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white" onClick={() => {
                                                        setEditingBearer(bearer);
                                                        setIsOBDialogOpen(true);
                                                    }}>
                                                        <Pencil className="h-4 w-4 mr-1" /> Edit
                                                    </Button>
                                                    <Button variant="destructive" size="sm" className="flex-1 bg-red-900/50 text-red-500 hover:bg-red-800 hover:text-white" onClick={() => deleteBearer(bearer.id)}>
                                                        <Trash2 className="h-4 w-4 mr-1" /> Delete
                                                    </Button>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    ))}
                                    {officeBearers.filter(b => b.level === "STATE").length === 0 && (
                                        <div className="col-span-full text-center py-12 text-slate-500 border-2 border-slate-800 border-dashed rounded-xl">
                                            No state office bearers found. Click &quot;Add Office Bearer&quot; to start.
                                        </div>
                                    )}
                                </div>
                            </TabsContent>
                        </Tabs>
                    </TabsContent>

                    {/* --- GALLERY TAB --- */}
                    <TabsContent value="gallery" className="space-y-4">
                        <div className="flex justify-between items-center">
                            <h2 className="text-xl font-bold text-slate-200">Gallery Management</h2>
                            <Dialog>
                                <DialogTrigger asChild>
                                    <Button className="bg-blue-600 hover:bg-blue-700 text-white"><Plus className="mr-2 h-4 w-4" /> Add Item</Button>
                                </DialogTrigger>
                                <DialogContent className="bg-slate-900 border-slate-800 text-slate-200">
                                    <DialogHeader>
                                        <DialogTitle className="text-white">Add Gallery Item</DialogTitle>
                                    </DialogHeader>
                                    <form onSubmit={handleAddGalleryItem} className="space-y-4">
                                        <div>
                                            <Label>Title</Label>
                                            <Input name="title" required placeholder="Event Title" />
                                        </div>
                                        <div>
                                            <Label>Type</Label>
                                            <Select name="type" defaultValue="PHOTO">
                                                <SelectTrigger><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="PHOTO">Photo</SelectItem>
                                                    <SelectItem value="VIDEO">Video</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div>
                                            <Label>Description</Label>
                                            <Input name="description" placeholder="Optional description" />
                                        </div>
                                        <div>
                                            <Label>Photo File (if Photo)</Label>
                                            <Input name="photoFile" type="file" accept="image/*" />
                                        </div>
                                        <div>
                                            <Label>Video URL (for YouTube)</Label>
                                            <Input name="videoUrl" placeholder="https://youtube.com/..." />
                                        </div>
                                        <Button type="submit" className="w-full">Save Item</Button>
                                    </form>
                                </DialogContent>
                            </Dialog>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {galleryItems.map((item) => (
                                <Card key={item.id} className="overflow-hidden bg-slate-900 border-slate-800">
                                    <div className="aspect-video bg-slate-800 relative group">
                                        {item.type === "PHOTO" ? (
                                            <img src={item.url} alt={item.title || "Gallery"} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="flex items-center justify-center h-full bg-slate-950 text-white">
                                                Video: {item.title}
                                            </div>
                                        )}
                                        <button
                                            onClick={() => handleDeleteGalleryItem(item.id)}
                                            className="absolute top-2 right-2 bg-red-900/80 text-white p-1.5 rounded opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                    <CardContent className="p-4">
                                        <h4 className="font-bold truncate text-slate-200">{item.title}</h4>
                                        <p className="text-xs text-slate-500">{item.type}</p>
                                    </CardContent>
                                </Card>
                            ))}
                            {galleryItems.length === 0 && (
                                <div className="col-span-full text-center py-12 text-slate-500 border-2 border-slate-800 border-dashed rounded-xl">
                                    No gallery items found.
                                </div>
                            )}
                        </div>
                    </TabsContent>

                    {/* --- SETTINGS TAB --- */}
                    {currentAdmin?.role === "SUPER_ADMIN" && (
                        <TabsContent value="settings" className="space-y-4">
                            <div className="flex justify-between items-center mb-4">
                                <h2 className="text-xl font-bold text-slate-200">System Settings & Data Management</h2>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {/* Certificate Signatures Card */}
                                <Card className="col-span-full border-blue-900/50 bg-slate-900/80 shadow-xl">
                                    <CardHeader className="border-b border-slate-800 bg-slate-900/50">
                                        <CardTitle className="text-slate-200 flex items-center gap-2">
                                            <UploadIcon className="h-5 w-5 text-blue-400" /> Official Certificate Signatures & Seal
                                        </CardTitle>
                                        <p className="text-xs text-slate-400">
                                            Upload official digital signatures for President, Secretary, Treasurer, and the Official Association Seal. These will be automatically rendered on member certificates.
                                        </p>
                                    </CardHeader>
                                    <CardContent className="p-6">
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                            {/* PRESIDENT */}
                                            <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 flex flex-col items-center space-y-3">
                                                <h4 className="font-bold text-slate-200 text-sm">President Signature</h4>
                                                <div className="h-24 w-full bg-slate-900 rounded-lg border border-dashed border-slate-700 flex items-center justify-center p-2">
                                                    {signatures.presidentSignatureUrl ? (
                                                        /* eslint-disable-next-line @next/next/no-img-element */
                                                        <img src={signatures.presidentSignatureUrl} alt="President Signature" className="h-full object-contain" />
                                                    ) : (
                                                        <span className="text-xs text-slate-500 italic">No signature uploaded</span>
                                                    )}
                                                </div>
                                                <label className="w-full cursor-pointer">
                                                    <Input
                                                        type="file"
                                                        accept="image/*"
                                                        className="hidden"
                                                        onChange={(e) => {
                                                            const file = e.target.files?.[0];
                                                            if (file) handleSignatureUpload("president", file);
                                                        }}
                                                    />
                                                    <Button variant="outline" type="button" className="w-full border-blue-600/50 text-blue-400 hover:bg-blue-900/40 text-xs pointer-events-none">
                                                        {uploadingSignature === "president" ? "Uploading..." : "Upload President Sign"}
                                                    </Button>
                                                </label>
                                            </div>

                                            {/* SECRETARY */}
                                            <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 flex flex-col items-center space-y-3">
                                                <h4 className="font-bold text-slate-200 text-sm">Secretary Signature</h4>
                                                <div className="h-24 w-full bg-slate-900 rounded-lg border border-dashed border-slate-700 flex items-center justify-center p-2">
                                                    {signatures.secretarySignatureUrl ? (
                                                        /* eslint-disable-next-line @next/next/no-img-element */
                                                        <img src={signatures.secretarySignatureUrl} alt="Secretary Signature" className="h-full object-contain" />
                                                    ) : (
                                                        <span className="text-xs text-slate-500 italic">No signature uploaded</span>
                                                    )}
                                                </div>
                                                <label className="w-full cursor-pointer">
                                                    <Input
                                                        type="file"
                                                        accept="image/*"
                                                        className="hidden"
                                                        onChange={(e) => {
                                                            const file = e.target.files?.[0];
                                                            if (file) handleSignatureUpload("secretary", file);
                                                        }}
                                                    />
                                                    <Button variant="outline" type="button" className="w-full border-blue-600/50 text-blue-400 hover:bg-blue-900/40 text-xs pointer-events-none">
                                                        {uploadingSignature === "secretary" ? "Uploading..." : "Upload Secretary Sign"}
                                                    </Button>
                                                </label>
                                            </div>

                                            {/* TREASURER */}
                                            <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 flex flex-col items-center space-y-3">
                                                <h4 className="font-bold text-slate-200 text-sm">Treasurer Signature</h4>
                                                <div className="h-24 w-full bg-slate-900 rounded-lg border border-dashed border-slate-700 flex items-center justify-center p-2">
                                                    {signatures.treasurerSignatureUrl ? (
                                                        /* eslint-disable-next-line @next/next/no-img-element */
                                                        <img src={signatures.treasurerSignatureUrl} alt="Treasurer Signature" className="h-full object-contain" />
                                                    ) : (
                                                        <span className="text-xs text-slate-500 italic">No signature uploaded</span>
                                                    )}
                                                </div>
                                                <label className="w-full cursor-pointer">
                                                    <Input
                                                        type="file"
                                                        accept="image/*"
                                                        className="hidden"
                                                        onChange={(e) => {
                                                            const file = e.target.files?.[0];
                                                            if (file) handleSignatureUpload("treasurer", file);
                                                        }}
                                                    />
                                                    <Button variant="outline" type="button" className="w-full border-blue-600/50 text-blue-400 hover:bg-blue-900/40 text-xs pointer-events-none">
                                                        {uploadingSignature === "treasurer" ? "Uploading..." : "Upload Treasurer Sign"}
                                                    </Button>
                                                </label>
                                            </div>

                                            {/* OFFICIAL SEAL */}
                                            <div className="bg-slate-950/60 p-4 rounded-xl border border-amber-900/40 flex flex-col items-center space-y-3">
                                                <h4 className="font-bold text-amber-400 text-sm">Official Association Seal</h4>
                                                <div className="h-24 w-full bg-slate-900 rounded-lg border border-dashed border-amber-500/40 flex items-center justify-center p-2">
                                                    {signatures.officialSealUrl ? (
                                                        /* eslint-disable-next-line @next/next/no-img-element */
                                                        <img src={signatures.officialSealUrl} alt="Official Seal" className="h-full object-contain" />
                                                    ) : (
                                                        <span className="text-xs text-amber-500/70 italic">No seal uploaded</span>
                                                    )}
                                                </div>
                                                <label className="w-full cursor-pointer">
                                                    <Input
                                                        type="file"
                                                        accept="image/*"
                                                        className="hidden"
                                                        onChange={(e) => {
                                                            const file = e.target.files?.[0];
                                                            if (file) handleSignatureUpload("seal", file);
                                                        }}
                                                    />
                                                    <Button variant="outline" type="button" className="w-full border-amber-600/50 text-amber-400 hover:bg-amber-900/40 text-xs pointer-events-none">
                                                        {uploadingSignature === "seal" ? "Uploading..." : "Upload Official Seal"}
                                                    </Button>
                                                </label>
                                            </div>
                                        </div>
                                    </CardContent>

                                </Card>

                                <Card className="border-slate-800 bg-slate-900 shadow-xl">
                                    <CardHeader className="border-b border-slate-800 bg-slate-950/50">
                                        <CardTitle className="text-white flex items-center gap-2">
                                            Payment &amp; Bank Settings (UPI / SBI)
                                        </CardTitle>
                                        <p className="text-sm text-slate-400">
                                            Configure the UPI ID and optional SBI account details shown on members&apos; payment screens and QR codes.
                                        </p>
                                    </CardHeader>
                                    <CardContent className="p-6 space-y-4">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div className="space-y-1.5">
                                                <Label className="text-slate-300 text-xs">UPI ID *</Label>
                                                <Input
                                                    value={paySettings.upiId}
                                                    onChange={(e) => setPaySettings((p) => ({ ...p, upiId: e.target.value }))}
                                                    placeholder="8547026604@okbizaxis"
                                                    className="bg-slate-950 border-slate-800 text-white font-mono text-sm"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label className="text-slate-300 text-xs">UPI Payee Name</Label>
                                                <Input
                                                    value={paySettings.payeeName}
                                                    onChange={(e) => setPaySettings((p) => ({ ...p, payeeName: e.target.value }))}
                                                    placeholder="AKITDA"
                                                    className="bg-slate-950 border-slate-800 text-white text-sm"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label className="text-slate-300 text-xs">Bank Name</Label>
                                                <Input
                                                    value={paySettings.bankName}
                                                    onChange={(e) => setPaySettings((p) => ({ ...p, bankName: e.target.value }))}
                                                    placeholder="State Bank of India (SBI)"
                                                    className="bg-slate-950 border-slate-800 text-white text-sm"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label className="text-slate-300 text-xs">Account Holder Name</Label>
                                                <Input
                                                    value={paySettings.accountName}
                                                    onChange={(e) => setPaySettings((p) => ({ ...p, accountName: e.target.value }))}
                                                    placeholder="ALL KERALA IT DEALERS ASSOCIATION"
                                                    className="bg-slate-950 border-slate-800 text-white text-sm"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label className="text-slate-300 text-xs">Account Number (Optional)</Label>
                                                <Input
                                                    value={paySettings.accountNumber}
                                                    onChange={(e) => setPaySettings((p) => ({ ...p, accountNumber: e.target.value }))}
                                                    placeholder="SBI Current Account Number"
                                                    className="bg-slate-950 border-slate-800 text-white font-mono text-sm"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label className="text-slate-300 text-xs">IFSC Code</Label>
                                                <Input
                                                    value={paySettings.ifscCode}
                                                    onChange={(e) => setPaySettings((p) => ({ ...p, ifscCode: e.target.value.toUpperCase() }))}
                                                    placeholder="SBIN000XXXX"
                                                    className="bg-slate-950 border-slate-800 text-white font-mono text-sm"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label className="text-slate-300 text-xs">Branch Name</Label>
                                                <Input
                                                    value={paySettings.branchName || ""}
                                                    onChange={(e) => setPaySettings((p) => ({ ...p, branchName: e.target.value }))}
                                                    placeholder="e.g., Ravipuram, Ernakulam"
                                                    className="bg-slate-950 border-slate-800 text-white text-sm"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label className="text-slate-300 text-xs">Account Type</Label>
                                                <Input
                                                    value={paySettings.accountType || "Current Account"}
                                                    onChange={(e) => setPaySettings((p) => ({ ...p, accountType: e.target.value }))}
                                                    placeholder="Current Account"
                                                    className="bg-slate-950 border-slate-800 text-white text-sm"
                                                />
                                            </div>
                                        </div>
                                        <Button
                                            disabled={savingPaySettings}
                                            className="bg-blue-600 hover:bg-blue-700 text-white"
                                            onClick={async () => {
                                                setSavingPaySettings(true);
                                                try {
                                                    const res = await fetch("/api/settings/payment", {
                                                        method: "PUT",
                                                        headers: { "Content-Type": "application/json" },
                                                        body: JSON.stringify(paySettings),
                                                    });
                                                    const data = await res.json();
                                                    alert(data.message || "Saved");
                                                } catch {
                                                    alert("Failed to update payment settings");
                                                } finally {
                                                    setSavingPaySettings(false);
                                                }
                                            }}
                                        >
                                            {savingPaySettings ? "Saving..." : "Save Payment & Bank Settings"}
                                        </Button>

                                        <div className="pt-5 mt-4 border-t border-slate-800 space-y-3">
                                            <div>
                                                <h4 className="text-sm font-bold text-teal-400">
                                                    🏦 Quick Share Bank Details on WhatsApp &amp; Email
                                                </h4>
                                                <p className="text-xs text-slate-400">
                                                    Send AKITDA&apos;s SBI Bank Account &amp; UPI details directly to any member or dealer asking for transfer details.
                                                </p>
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                                                <Input
                                                    value={quickShareForm.name}
                                                    onChange={(e) => setQuickShareForm((f) => ({ ...f, name: e.target.value }))}
                                                    placeholder="Member / Firm Name"
                                                    className="bg-slate-950 border-slate-800 text-white text-xs"
                                                />
                                                <Input
                                                    value={quickShareForm.phone}
                                                    onChange={(e) => setQuickShareForm((f) => ({ ...f, phone: e.target.value }))}
                                                    placeholder="WhatsApp Mobile (10 digits)"
                                                    className="bg-slate-950 border-slate-800 text-white font-mono text-xs"
                                                />
                                                <Input
                                                    value={quickShareForm.email}
                                                    onChange={(e) => setQuickShareForm((f) => ({ ...f, email: e.target.value }))}
                                                    placeholder="Email Address (Optional)"
                                                    className="bg-slate-950 border-slate-800 text-white text-xs"
                                                />
                                                <Input
                                                    value={quickShareForm.amount}
                                                    onChange={(e) => setQuickShareForm((f) => ({ ...f, amount: e.target.value.replace(/[^\d.]/g, "") }))}
                                                    placeholder="Amount e.g. 1416 or 3776"
                                                    className="bg-slate-950 border-slate-800 text-white font-mono text-xs"
                                                />
                                            </div>
                                            <Button
                                                type="button"
                                                disabled={sendingQuickShare}
                                                className="bg-teal-600 hover:bg-teal-500 text-white text-xs"
                                                onClick={async () => {
                                                    if (!quickShareForm.phone.trim() && !quickShareForm.email.trim()) {
                                                        alert("Please enter a WhatsApp mobile number or Email address.");
                                                        return;
                                                    }
                                                    setSendingQuickShare(true);
                                                    try {
                                                        const res = await fetch("/api/admin/share-bank-details", {
                                                            method: "POST",
                                                            headers: { "Content-Type": "application/json" },
                                                            body: JSON.stringify({
                                                                name: quickShareForm.name.trim() || "Member",
                                                                phone: quickShareForm.phone.trim(),
                                                                email: quickShareForm.email.trim(),
                                                                amount: quickShareForm.amount ? Number(quickShareForm.amount) : undefined,
                                                            }),
                                                        });
                                                        const data = await res.json();
                                                        alert(data.message || (res.ok ? "Sent!" : "Failed to send."));
                                                        if (res.ok) {
                                                            setQuickShareForm({ name: "", phone: "", email: "", amount: "1416" });
                                                        }
                                                    } catch {
                                                        alert("Failed to send bank details.");
                                                    } finally {
                                                        setSendingQuickShare(false);
                                                    }
                                                }}
                                            >
                                                {sendingQuickShare ? "Sending..." : "Send Bank Details on WhatsApp & Email"}
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card className="border-emerald-900/60 bg-slate-900 shadow-xl">
                                    <CardHeader className="border-b border-slate-800 bg-slate-950/50">
                                        <CardTitle className="text-emerald-400 flex items-center gap-2">
                                            🔐 Local Master Accounts &amp; Password Backup (.xlsx)
                                        </CardTitle>
                                        <p className="text-xs text-slate-400">
                                            Save a complete Excel file to your computer containing all Admin emails, Office Bearers, Bank/UPI info, and Member phones &amp; emails (OTP login). Optionally set new Admin passwords below to include them directly in your downloaded local Excel file (passwords are never stored in plain text on the server).
                                        </p>
                                    </CardHeader>
                                    <CardContent className="p-6 space-y-4">
                                        <div className="flex flex-wrap gap-2">
                                            <Button
                                                type="button"
                                                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                                                onClick={() => {
                                                    window.location.href = "/api/admin/system/accounts-export";
                                                }}
                                            >
                                                <Download className="mr-2 h-4 w-4" /> Download Master Accounts &amp; Contacts (.xlsx)
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                className="border-slate-700 text-slate-200 hover:bg-slate-800 text-xs"
                                                onClick={() => {
                                                    const gen = () => "Akitda#" + Math.floor(100000 + Math.random() * 900000);
                                                    setExportPasswords({
                                                        "support@akitdaekm.com": gen(),
                                                        "president@akitdaekm.com": gen(),
                                                        "secretary@akitdaekm.com": gen(),
                                                        "treasurer@akitdaekm.com": gen(),
                                                    });
                                                }}
                                            >
                                                🎲 Fill Suggested Passwords
                                            </Button>
                                        </div>

                                        <div className="pt-3 border-t border-slate-800 space-y-2.5">
                                            <div className="text-xs font-semibold text-slate-300">
                                                Optional: Set New Admin Passwords &amp; Save Copy to Your PC
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                {Object.keys(exportPasswords).map((emailKey) => (
                                                    <div key={emailKey} className="space-y-1">
                                                        <Label className="text-[11px] text-slate-400 font-mono">{emailKey}</Label>
                                                        <Input
                                                            type="text"
                                                            value={exportPasswords[emailKey]}
                                                            onChange={(e) =>
                                                                setExportPasswords((prev) => ({
                                                                    ...prev,
                                                                    [emailKey]: e.target.value,
                                                                }))
                                                            }
                                                            placeholder="Leave blank to keep current password"
                                                            className="bg-slate-950 border-slate-800 text-white font-mono text-xs h-8"
                                                        />
                                                    </div>
                                                ))}
                                            </div>
                                            <Button
                                                type="button"
                                                disabled={exportingAccounts}
                                                className="bg-blue-600 hover:bg-blue-500 text-white text-xs"
                                                onClick={async () => {
                                                    const hasAny = Object.values(exportPasswords).some((v) => v.trim().length > 0);
                                                    if (hasAny && !confirm("Update the entered Admin password(s) and download the updated Excel file to your computer?")) {
                                                        return;
                                                    }
                                                    setExportingAccounts(true);
                                                    try {
                                                        const res = await fetch("/api/admin/system/accounts-export", {
                                                            method: "POST",
                                                            headers: { "Content-Type": "application/json" },
                                                            body: JSON.stringify({ passwords: exportPasswords }),
                                                        });
                                                        if (!res.ok) {
                                                            const err = await res.json().catch(() => ({}));
                                                            alert(err.message || "Failed to update and export.");
                                                            return;
                                                        }
                                                        const blob = await res.blob();
                                                        const url = URL.createObjectURL(blob);
                                                        const a = document.createElement("a");
                                                        a.href = url;
                                                        a.download = `AKITDA_Master_Accounts_${new Date().toISOString().slice(0, 10)}.xlsx`;
                                                        document.body.appendChild(a);
                                                        a.click();
                                                        a.remove();
                                                        URL.revokeObjectURL(url);
                                                        setExportPasswords({
                                                            "support@akitdaekm.com": "",
                                                            "president@akitdaekm.com": "",
                                                            "secretary@akitdaekm.com": "",
                                                            "treasurer@akitdaekm.com": "",
                                                        });
                                                    } catch {
                                                        alert("Failed to download accounts sheet.");
                                                    } finally {
                                                        setExportingAccounts(false);
                                                    }
                                                }}
                                            >
                                                {exportingAccounts ? "Saving & Downloading..." : "Save Entered Passwords & Download Local Excel"}
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card className="border-slate-800 bg-slate-900 shadow-xl">
                                    <CardHeader className="border-b border-slate-800 bg-slate-950/50">
                                        <CardTitle className="text-white flex items-center justify-between gap-2">
                                            <span>📲 WhatsApp Gateway Status &amp; Speed Test</span>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                className="border-slate-700 text-slate-200 text-xs h-7"
                                                onClick={checkWhatsAppStatus}
                                            >
                                                Check Live Status
                                            </Button>
                                        </CardTitle>
                                        <p className="text-xs text-slate-400">
                                            Verify whether the Baileys WhatsApp server (used for all post-OTP notifications &amp; QR messages) is connected and fast.
                                        </p>
                                    </CardHeader>
                                    <CardContent className="p-6 space-y-4">
                                        {waHealth.checked ? (
                                            <div
                                                className={`p-3 rounded-lg border text-xs ${
                                                    waHealth.connected
                                                        ? "bg-emerald-950/40 border-emerald-700/60 text-emerald-200"
                                                        : "bg-amber-950/40 border-amber-700/60 text-amber-200"
                                                }`}
                                            >
                                                <div>
                                                    Status:{" "}
                                                    <strong>
                                                        {waHealth.connected ? "Connected & Ready ✅" : "Disconnected / Needs QR Scan ⚠️"}
                                                    </strong>
                                                </div>
                                                {waHealth.account && <div>Linked Account: <span className="font-mono">{waHealth.account}</span></div>}
                                                {waHealth.latencyMs !== undefined && <div>Gateway Ping: <span className="font-mono">{waHealth.latencyMs} ms</span></div>}
                                            </div>
                                        ) : (
                                            <div className="text-xs text-slate-400">
                                                Click <strong>Check Live Status</strong> above to inspect the WhatsApp gateway connection.
                                            </div>
                                        )}

                                        <div className="flex flex-col sm:flex-row gap-2">
                                            <Input
                                                value={waTestPhone}
                                                onChange={(e) => setWaTestPhone(e.target.value)}
                                                placeholder="Enter 10-digit WhatsApp mobile to test"
                                                className="bg-slate-950 border-slate-800 text-white font-mono text-xs"
                                            />
                                            <Button
                                                type="button"
                                                disabled={testingWa}
                                                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs shrink-0"
                                                onClick={async () => {
                                                    setTestingWa(true);
                                                    try {
                                                        const res = await fetch("/api/admin/whatsapp-status", {
                                                            method: "POST",
                                                            headers: { "Content-Type": "application/json" },
                                                            body: JSON.stringify({ phone: waTestPhone }),
                                                        });
                                                        const d = await res.json();
                                                        alert(d.message || "Done");
                                                        checkWhatsAppStatus();
                                                    } catch {
                                                        alert("Test request failed.");
                                                    } finally {
                                                        setTestingWa(false);
                                                    }
                                                }}
                                            >
                                                {testingWa ? "Sending..." : "Send Test WhatsApp"}
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card className="border-slate-800 bg-slate-900 shadow-xl">
                                    <CardHeader className="border-b border-slate-800 bg-slate-950/50">
                                        <CardTitle className="text-white flex items-center gap-2">
                                            Member Dashboard Document Visibility
                                        </CardTitle>
                                        <p className="text-sm text-slate-400">
                                            Enable or disable documents shown on active members&apos; dashboards (Super Admin only).
                                        </p>
                                    </CardHeader>
                                    <CardContent className="p-6 space-y-4">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            {[
                                                { key: "showIdCard", label: "Members ID Card" },
                                                { key: "showCertificate", label: "Membership Certificate" },
                                                { key: "showTaxInvoice", label: "Tax Invoice" },
                                                { key: "showReceipt", label: "Payment Receipt" },
                                            ].map((item) => {
                                                const checked = docSettings[item.key as keyof typeof docSettings];
                                                return (
                                                    <label
                                                        key={item.key}
                                                        className="flex items-center justify-between p-3 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer"
                                                    >
                                                        <span className="text-sm font-medium text-slate-200">{item.label}</span>
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={(e) =>
                                                                setDocSettings((prev) => ({
                                                                    ...prev,
                                                                    [item.key]: e.target.checked,
                                                                }))
                                                            }
                                                            className="w-4 h-4 accent-blue-600"
                                                        />
                                                    </label>
                                                );
                                            })}
                                        </div>
                                        <Button
                                            disabled={savingDocSettings}
                                            className="bg-blue-600 hover:bg-blue-700 text-white"
                                            onClick={async () => {
                                                setSavingDocSettings(true);
                                                try {
                                                    const res = await fetch("/api/settings/documents", {
                                                        method: "PUT",
                                                        headers: { "Content-Type": "application/json" },
                                                        body: JSON.stringify(docSettings),
                                                    });
                                                    const data = await res.json();
                                                    alert(data.message || "Saved");
                                                } catch {
                                                    alert("Failed to update document settings");
                                                } finally {
                                                    setSavingDocSettings(false);
                                                }
                                            }}
                                        >
                                            {savingDocSettings ? "Saving..." : "Save Document Settings"}
                                        </Button>
                                    </CardContent>
                                </Card>

                                <Card className="border-orange-500/30 bg-slate-900 shadow-xl">
                                    <CardHeader className="border-b border-slate-800 bg-orange-950/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                        <div>
                                            <CardTitle className="text-orange-400 flex items-center gap-2">
                                                <ImageIcon className="h-5 w-5" /> Homepage Orange Section Photos (About Slideshow)
                                            </CardTitle>
                                            <p className="text-sm text-slate-400 mt-1">
                                                Upload, reorder, or remove the photos shown in the orange About Us slideshow on the homepage.
                                            </p>
                                        </div>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            disabled={savingAboutSlides}
                                            className="border-slate-700 text-slate-300 hover:bg-slate-800 shrink-0"
                                            onClick={async () => {
                                                if (!confirm("Restore the default 3 homepage photos?")) return;
                                                setSavingAboutSlides(true);
                                                try {
                                                    const res = await fetch("/api/settings/about-slides", {
                                                        method: "PUT",
                                                        headers: { "Content-Type": "application/json" },
                                                        body: JSON.stringify({ reset: true }),
                                                    });
                                                    const data = await res.json();
                                                    if (res.ok && Array.isArray(data.slides)) {
                                                        setAboutSlides(data.slides);
                                                    }
                                                    alert(data.message || "Restored default photos");
                                                } catch {
                                                    alert("Failed to restore default photos");
                                                } finally {
                                                    setSavingAboutSlides(false);
                                                }
                                            }}
                                        >
                                            <RotateCcw className="h-4 w-4 mr-1.5" /> Restore Defaults
                                        </Button>
                                    </CardHeader>
                                    <CardContent className="p-6 space-y-6">
                                        {/* Existing Slides */}
                                        {aboutSlides.length === 0 ? (
                                            <p className="text-sm text-slate-400 italic">No photos configured yet.</p>
                                        ) : (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                                {aboutSlides.map((slide, idx) => (
                                                    <div
                                                        key={slide.id}
                                                        className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden flex flex-col"
                                                    >
                                                        <div className="relative h-40 w-full bg-slate-900">
                                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                                            <img
                                                                src={slide.src}
                                                                alt={slide.alt || "Homepage slide"}
                                                                className="h-full w-full object-cover"
                                                            />
                                                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/70 text-white text-xs font-semibold">
                                                                #{idx + 1}
                                                            </span>
                                                        </div>
                                                        <div className="p-3 flex-1 flex flex-col justify-between gap-3">
                                                            <p className="text-xs text-slate-300 line-clamp-2">
                                                                {slide.caption || <span className="text-slate-500 italic">No caption</span>}
                                                            </p>
                                                            <div className="flex items-center justify-between gap-2">
                                                                <div className="flex items-center gap-1">
                                                                    <Button
                                                                        type="button"
                                                                        variant="outline"
                                                                        size="sm"
                                                                        disabled={savingAboutSlides || idx === 0}
                                                                        className="h-8 px-2 border-slate-700 text-slate-300 hover:bg-slate-800"
                                                                        onClick={async () => {
                                                                            const next = [...aboutSlides];
                                                                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                                                            setSavingAboutSlides(true);
                                                                            try {
                                                                                const res = await fetch("/api/settings/about-slides", {
                                                                                    method: "PUT",
                                                                                    headers: { "Content-Type": "application/json" },
                                                                                    body: JSON.stringify({ slides: next }),
                                                                                });
                                                                                const data = await res.json();
                                                                                if (res.ok && Array.isArray(data.slides)) setAboutSlides(data.slides);
                                                                            } finally {
                                                                                setSavingAboutSlides(false);
                                                                            }
                                                                        }}
                                                                    >
                                                                        <ArrowLeft className="h-3.5 w-3.5" />
                                                                    </Button>
                                                                    <Button
                                                                        type="button"
                                                                        variant="outline"
                                                                        size="sm"
                                                                        disabled={savingAboutSlides || idx === aboutSlides.length - 1}
                                                                        className="h-8 px-2 border-slate-700 text-slate-300 hover:bg-slate-800"
                                                                        onClick={async () => {
                                                                            const next = [...aboutSlides];
                                                                            [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                                                                            setSavingAboutSlides(true);
                                                                            try {
                                                                                const res = await fetch("/api/settings/about-slides", {
                                                                                    method: "PUT",
                                                                                    headers: { "Content-Type": "application/json" },
                                                                                    body: JSON.stringify({ slides: next }),
                                                                                });
                                                                                const data = await res.json();
                                                                                if (res.ok && Array.isArray(data.slides)) setAboutSlides(data.slides);
                                                                            } finally {
                                                                                setSavingAboutSlides(false);
                                                                            }
                                                                        }}
                                                                    >
                                                                        <ArrowRight className="h-3.5 w-3.5" />
                                                                    </Button>
                                                                </div>
                                                                <Button
                                                                    type="button"
                                                                    variant="destructive"
                                                                    size="sm"
                                                                    disabled={savingAboutSlides || aboutSlides.length <= 1}
                                                                    className="h-8 px-2.5 bg-red-600/80 hover:bg-red-600 text-white"
                                                                    onClick={async () => {
                                                                        if (!confirm("Remove this photo from the homepage slideshow?")) return;
                                                                        setSavingAboutSlides(true);
                                                                        try {
                                                                            const res = await fetch(`/api/settings/about-slides?id=${encodeURIComponent(slide.id)}`, {
                                                                                method: "DELETE",
                                                                            });
                                                                            const data = await res.json();
                                                                            if (res.ok && Array.isArray(data.slides)) {
                                                                                setAboutSlides(data.slides);
                                                                            } else {
                                                                                alert(data.message || "Could not remove photo");
                                                                            }
                                                                        } catch {
                                                                            alert("Failed to remove photo");
                                                                        } finally {
                                                                            setSavingAboutSlides(false);
                                                                        }
                                                                    }}
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                                                                </Button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {/* Add New Photos Form */}
                                        <form
                                            className="pt-4 border-t border-slate-800 space-y-4"
                                            onSubmit={async (e) => {
                                                e.preventDefault();
                                                if (!aboutSlideFiles || aboutSlideFiles.length === 0) {
                                                    alert("Please select at least one photo to upload.");
                                                    return;
                                                }
                                                setSavingAboutSlides(true);
                                                try {
                                                    const fd = new FormData();
                                                    Array.from(aboutSlideFiles).forEach((f) => fd.append("files", f));
                                                    if (aboutSlideCaption.trim()) {
                                                        fd.append("caption", aboutSlideCaption.trim());
                                                    }
                                                    const res = await fetch("/api/settings/about-slides", {
                                                        method: "POST",
                                                        body: fd,
                                                    });
                                                    const data = await res.json();
                                                    if (res.ok && Array.isArray(data.slides)) {
                                                        setAboutSlides(data.slides);
                                                        setAboutSlideCaption("");
                                                        setAboutSlideFiles(null);
                                                        (e.target as HTMLFormElement).reset();
                                                        alert(data.message || "Photo(s) added!");
                                                    } else {
                                                        alert(data.message || "Failed to upload photo(s)");
                                                    }
                                                } catch {
                                                    alert("Failed to upload photo(s)");
                                                } finally {
                                                    setSavingAboutSlides(false);
                                                }
                                            }}
                                        >
                                            <h4 className="text-sm font-semibold text-white">Add New Photo(s)</h4>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <div className="space-y-1.5">
                                                    <Label className="text-slate-300 text-xs">Select Image(s) (JPG, PNG, WEBP)</Label>
                                                    <Input
                                                        type="file"
                                                        accept="image/*"
                                                        multiple
                                                        required
                                                        onChange={(e) => setAboutSlideFiles(e.target.files)}
                                                        className="bg-slate-950 border-slate-700 text-slate-200 file:text-slate-200"
                                                    />
                                                </div>
                                                <div className="space-y-1.5">
                                                    <Label className="text-slate-300 text-xs">Caption (optional, shown on photo)</Label>
                                                    <Input
                                                        type="text"
                                                        placeholder="e.g. 20th Annual General Body & Exhibition"
                                                        value={aboutSlideCaption}
                                                        onChange={(e) => setAboutSlideCaption(e.target.value)}
                                                        className="bg-slate-950 border-slate-700 text-slate-200"
                                                    />
                                                </div>
                                            </div>
                                            <Button
                                                type="submit"
                                                disabled={savingAboutSlides}
                                                className="bg-orange-600 hover:bg-orange-700 text-white"
                                            >
                                                <Upload className="h-4 w-4 mr-2" />
                                                {savingAboutSlides ? "Uploading..." : "Upload & Add to Homepage"}
                                            </Button>
                                        </form>
                                    </CardContent>
                                </Card>

                                <Card className="border-red-900/50 bg-red-950/20 shadow-xl">

                                    <CardHeader className="border-b border-red-900/50 bg-red-900/10">
                                        <CardTitle className="text-red-500 flex items-center gap-2">
                                            <Trash2 className="h-5 w-5" /> Danger Zone
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-6">
                                        <p className="text-sm text-red-400 mb-6">
                                            This action will permanently delete ALL member data, including partners, payments, generated PDFs, and uploaded photos. This action cannot be undone. Proceed with extreme caution.
                                        </p>
                                        <Button
                                            variant="destructive"
                                            className="w-full sm:w-auto bg-red-600 hover:bg-red-700 shadow-lg text-white font-bold"
                                            onClick={handleDataReset}
                                        >
                                            Wipe All Membership Data
                                        </Button>
                                    </CardContent>
                                </Card>

                                <Card className="border-blue-900/50 bg-blue-950/20 shadow-xl">
                                    <CardHeader className="border-b border-blue-900/50 bg-blue-900/10">
                                        <CardTitle className="text-blue-400 flex items-center gap-2">
                                            <Save className="h-5 w-5" /> Data Backup & Restore
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-6 space-y-6">
                                        <div>
                                            <h4 className="font-semibold text-blue-300 mb-2">Create Backup</h4>
                                            <p className="text-sm text-blue-400/80 mb-4">
                                                Download a complete ZIP archive of the `dev.db` database and all `uploads` (photos, GST docs, receipts).
                                            </p>
                                            <Button
                                                onClick={handleBackup}
                                                className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white shadow-lg"
                                            >
                                                <Download className="mr-2 h-4 w-4" /> Download Full Backup
                                            </Button>
                                        </div>

                                        <div className="pt-6 border-t border-blue-900/50">
                                            <h4 className="font-semibold text-blue-300 mb-2">Restore Backup</h4>
                                            <p className="text-sm text-blue-400/80 mb-4">
                                                Upload a generated ZIP backup to restore the system. <strong className="text-red-400">This overrides all current data!</strong>
                                            </p>
                                            <form onSubmit={handleRestore} className="flex flex-col sm:flex-row gap-3">
                                                <Input
                                                    type="file"
                                                    name="backupFile"
                                                    accept=".zip"
                                                    required
                                                    className="bg-slate-900 border-blue-800 text-slate-200 file:text-slate-200 focus-visible:ring-blue-500"
                                                />
                                                <Button type="submit" variant="outline" className="border-blue-600/50 text-blue-400 hover:bg-blue-900/50 shrink-0">
                                                    <UploadIcon className="mr-2 h-4 w-4" /> Restore
                                                </Button>
                                            </form>
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>
                        </TabsContent>
                    )}

                    {/* --- ASHRAYA SCHEME TAB --- */}
                    <TabsContent value="ashraya" className="space-y-4">
                        <AdminAshrayaTab />
                    </TabsContent>

                    {/* --- VISITORS REPORT TAB --- */}
                    <TabsContent value="visitors" className="space-y-4">
                        <AdminVisitorReportTab />
                    </TabsContent>
                </Tabs>
            </main>

            {/* SEND PAYMENT LINK DIALOG */}
            <Dialog open={!!paymentLinkMember} onOpenChange={(open) => !open && setPaymentLinkMember(null)}>
                <DialogContent className="bg-slate-900 border-slate-800 text-slate-100 max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-white">Set Payable Fee &amp; Send Approval Message</DialogTitle>
                        <p className="text-sm text-slate-400">
                            Choose whether <strong>{paymentLinkMember?.companyName}</strong> is an <strong>Existing Member (₹1,416)</strong> or <strong>New Member (₹3,776)</strong>. Only after clicking Send will the member receive their fee, UPI, and SBI Bank details.
                        </p>
                    </DialogHeader>
                    <form
                        onSubmit={async (e) => {
                            e.preventDefault();
                            if (!paymentLinkMember) return;
                            setSendingPaymentLink(true);
                            try {
                                const res = await fetch(`/api/admin/members/${paymentLinkMember.id}/send-payment-link`, {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({
                                        feeType: paymentFeeType,
                                        amount: Number(paymentAmount),
                                        paymentLink: customPaymentUrl,
                                    }),
                                });
                                const data = await res.json();
                                if (res.ok) {
                                    alert(data.message);
                                    setPaymentLinkMember(null);
                                    fetchMembers();
                                } else {
                                    alert(data.message || "Failed to send payment link");
                                }
                            } catch {
                                alert("Failed to send payment link");
                            } finally {
                                setSendingPaymentLink(false);
                            }
                        }}
                        className="space-y-4 mt-2"
                    >
                        <div className="space-y-2">
                            <Label className="text-slate-300 text-xs">Fee Category</Label>
                            <div className="grid grid-cols-3 gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={paymentFeeType === "NEW" ? "default" : "outline"}
                                    className={paymentFeeType === "NEW" ? "bg-blue-600 text-white" : "border-slate-700 text-slate-300"}
                                    onClick={() => { setPaymentFeeType("NEW"); setPaymentAmount("3776"); }}
                                >
                                    New (₹3,776)
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={paymentFeeType === "RENEWAL" ? "default" : "outline"}
                                    className={paymentFeeType === "RENEWAL" ? "bg-blue-600 text-white" : "border-slate-700 text-slate-300"}
                                    onClick={() => { setPaymentFeeType("RENEWAL"); setPaymentAmount("1416"); }}
                                >
                                    Renewal (₹1,416)
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={paymentFeeType === "CUSTOM" ? "default" : "outline"}
                                    className={paymentFeeType === "CUSTOM" ? "bg-blue-600 text-white" : "border-slate-700 text-slate-300"}
                                    onClick={() => setPaymentFeeType("CUSTOM")}
                                >
                                    Custom
                                </Button>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="payAmount" className="text-slate-300 text-xs">Amount (₹)</Label>
                            <Input
                                id="payAmount"
                                type="number"
                                min="1"
                                step="any"
                                value={paymentAmount}
                                onChange={(e) => setPaymentAmount(e.target.value)}
                                required
                                className="bg-slate-950 border-slate-700 text-white font-mono"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="customPayUrl" className="text-slate-300 text-xs">Custom Payment Link (Optional)</Label>
                            <Input
                                id="customPayUrl"
                                type="url"
                                placeholder="Leave blank to auto-send official UPI pay link"
                                value={customPaymentUrl}
                                onChange={(e) => setCustomPaymentUrl(e.target.value)}
                                className="bg-slate-950 border-slate-700 text-white text-sm"
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <Button type="button" variant="ghost" onClick={() => setPaymentLinkMember(null)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={sendingPaymentLink} className="bg-blue-600 hover:bg-blue-700 text-white">
                                {sendingPaymentLink ? "Sending..." : "Send to WhatsApp & Email"}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {/* COMPLETE MEMBER DETAILS MODAL */}
            <Dialog open={Boolean(selectedMember)} onOpenChange={(open) => { if (!open) setSelectedMember(null); }}>
                <DialogContent className="bg-slate-900 border-slate-800 text-white max-w-2xl max-h-[85vh] overflow-y-auto">
                    {selectedMember && (
                        <>
                            <DialogHeader>
                                <DialogTitle className="text-xl text-amber-400 flex flex-wrap items-center gap-2 pr-6">
                                    <span>{selectedMember.companyName}</span>
                                    <Badge variant={(selectedMember.status === "PENDING" || selectedMember.status === "PROFILE_PENDING") ? "outline" : selectedMember.status === "APPROVED" || selectedMember.status === "ACTIVE" ? "default" : "destructive"}>
                                        {selectedMember.status}
                                    </Badge>
                                </DialogTitle>
                                <div className="text-xs text-slate-400 flex flex-wrap gap-3 pt-1">
                                    {selectedMember.membershipId && (
                                        <span className="font-mono text-amber-300">ID: {selectedMember.membershipId}</span>
                                    )}
                                    <span>Type: {selectedMember.memberType} ({selectedMember.companyType})</span>
                                    <span>Joined: {new Date(selectedMember.joinedAt).toLocaleDateString("en-IN")}</span>
                                    {selectedMember.validUntil && (
                                        <span>Valid Until: {new Date(selectedMember.validUntil).toLocaleDateString("en-IN")}</span>
                                    )}
                                </div>
                            </DialogHeader>

                            <div className="space-y-4 mt-3 text-sm">
                                {/* Contact & Address */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-950/60 border border-slate-800 rounded-lg p-3">
                                    <div>
                                        <div className="text-xs text-slate-400">Primary Mobile</div>
                                        <div className="font-medium text-slate-200">{selectedMember.primaryMobile || "—"}</div>
                                    </div>
                                    <div>
                                        <div className="text-xs text-slate-400">Primary Email</div>
                                        <div className="font-medium text-slate-200 break-all">{selectedMember.primaryEmail || "—"}</div>
                                    </div>
                                    <div>
                                        <div className="text-xs text-slate-400">GST Number</div>
                                        <div className="font-mono text-slate-200">{selectedMember.gstNumber || "—"}</div>
                                    </div>
                                    <div>
                                        <div className="text-xs text-slate-400">District / Unit</div>
                                        <div className="text-slate-200">
                                            {selectedMember.district || "—"}
                                            {selectedMember.unit ? ` / ${selectedMember.unit}` : ""}
                                        </div>
                                    </div>
                                    <div className="sm:col-span-2">
                                        <div className="text-xs text-slate-400">Address</div>
                                        <div className="text-slate-200">
                                            {[
                                                selectedMember.addressBuilding,
                                                selectedMember.addressArea,
                                                selectedMember.district,
                                                selectedMember.pincode,
                                            ].filter(Boolean).join(", ") || "—"}
                                        </div>
                                    </div>
                                </div>

                                {/* Approvals */}
                                <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3">
                                    <div className="text-xs font-semibold text-slate-400 uppercase mb-2">Committee Approvals</div>
                                    <div className="flex flex-wrap gap-2">
                                        <Badge variant={selectedMember.approvalPresident ? "default" : "outline"} className={selectedMember.approvalPresident ? "bg-emerald-600" : "text-slate-400 border-slate-700"}>
                                            President: {selectedMember.approvalPresident ? "Approved" : "Pending"}
                                        </Badge>
                                        <Badge variant={selectedMember.approvalSecretary ? "default" : "outline"} className={selectedMember.approvalSecretary ? "bg-emerald-600" : "text-slate-400 border-slate-700"}>
                                            Secretary: {selectedMember.approvalSecretary ? "Approved" : "Pending"}
                                        </Badge>
                                        <Badge variant={selectedMember.approvalTreasurer ? "default" : "outline"} className={selectedMember.approvalTreasurer ? "bg-emerald-600" : "text-slate-400 border-slate-700"}>
                                            Treasurer: {selectedMember.approvalTreasurer ? "Approved" : "Pending"}
                                        </Badge>
                                    </div>
                                </div>

                                {/* Partners / Proprietors */}
                                <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3">
                                    <div className="text-xs font-semibold text-slate-400 uppercase mb-2">
                                        Partners / Proprietors ({selectedMember.partners?.length || 0})
                                    </div>
                                    {selectedMember.partners && selectedMember.partners.length > 0 ? (
                                        <div className="space-y-2">
                                            {selectedMember.partners.map((partner, idx) => (
                                                <div key={idx} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 last:border-0 pb-2 last:pb-0">
                                                    <div>
                                                        <div className="font-medium text-slate-200">{partner.name}</div>
                                                        <div className="text-xs text-slate-400">
                                                            {[partner.phone, partner.email].filter(Boolean).join(" • ") || "No contact info"}
                                                        </div>
                                                    </div>
                                                    {partner.photoFile && (
                                                        <Button size="sm" variant="outline" className="h-7 text-xs border-slate-700 text-slate-200" onClick={() => openBase64File(partner.photoFile!)}>
                                                            View Photo
                                                        </Button>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="text-xs text-slate-500">No partners recorded.</div>
                                    )}
                                </div>

                                {/* Documents */}
                                <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 space-y-3">
                                    <div className="text-xs font-semibold text-slate-400 uppercase">Documents &amp; Certificates</div>
                                    <div className="flex flex-wrap gap-2">
                                        {selectedMember.gstFile ? (
                                            <Button size="sm" variant="outline" className="border-slate-700 text-slate-200" onClick={() => openBase64File(selectedMember.gstFile)}>
                                                📄 View GST Certificate
                                            </Button>
                                        ) : (
                                            <span className="text-xs text-slate-500">No GST Certificate uploaded</span>
                                        )}
                                        {(selectedMember.photoFile || selectedMember.profilePhoto) ? (
                                            <Button size="sm" variant="outline" className="border-slate-700 text-slate-200" onClick={() => openBase64File((selectedMember.photoFile || selectedMember.profilePhoto)!)}>
                                                🖼️ View Profile Photo
                                            </Button>
                                        ) : (
                                            <span className="text-xs text-slate-500">No profile photo</span>
                                        )}
                                        {selectedMember.status === "ACTIVE" && isMounted && (
                                            <PDFDownloadLink
                                                document={
                                                    <MembershipCertificate
                                                        memberName={selectedMember.companyName}
                                                        membershipId={selectedMember.membershipId || ""}
                                                        financialYear={financialYearLabel}
                                                        presidentSignatureUrl={signatures.presidentSignatureUrl || undefined}
                                                        secretarySignatureUrl={signatures.secretarySignatureUrl || undefined}
                                                        treasurerSignatureUrl={signatures.treasurerSignatureUrl || undefined}
                                                        officialSealUrl={signatures.officialSealUrl || undefined}
                                                    />
                                                }
                                                fileName={`AKITDA_Certificate_${selectedMember.membershipId || selectedMember.companyName}.pdf`}
                                                className="inline-flex items-center gap-1.5 rounded-md border border-blue-500/50 bg-blue-950/40 px-3 py-1.5 text-xs font-semibold text-blue-300 hover:bg-blue-900/50"
                                            >
                                                {({ loading }) => (loading ? "Generating Certificate..." : "📜 Download Member Certificate")}
                                            </PDFDownloadLink>
                                        )}
                                        {(() => {
                                            const paidPay = selectedMember.payments?.find(
                                                (pm: any) => (pm.status === "PAID" || pm.status === "VERIFIED") && pm.receiptNumber
                                            );
                                            if (!paidPay || !isMounted) return null;
                                            const payDateStr = new Date(paidPay.paymentDate || paidPay.createdAt).toLocaleDateString("en-IN", {
                                                day: "2-digit",
                                                month: "short",
                                                year: "numeric",
                                            });
                                            const safeReceiptNo = String(paidPay.receiptNumber).replace(/\//g, "_");
                                            return (
                                                <>
                                                    <PDFDownloadLink
                                                        document={
                                                            <ReceiptDocument
                                                                receiptNumber={paidPay.receiptNumber}
                                                                date={payDateStr}
                                                                companyName={selectedMember.companyName}
                                                                amount={paidPay.amount ?? (selectedMember.memberType === "NEW" ? 3776 : 1416)}
                                                                treasurerSignatureUrl={signatures.treasurerSignatureUrl || undefined}
                                                                officialSealUrl={signatures.officialSealUrl || undefined}
                                                            />
                                                        }
                                                        fileName={`AKITDA_Receipt_${safeReceiptNo}.pdf`}
                                                        className="inline-flex items-center gap-1.5 rounded-md border border-teal-500/50 bg-teal-950/40 px-3 py-1.5 text-xs font-semibold text-teal-300 hover:bg-teal-900/50"
                                                    >
                                                        {({ loading }) => (loading ? "Generating Receipt..." : "🧾 Download Payment Receipt")}
                                                    </PDFDownloadLink>
                                                    <PDFDownloadLink
                                                        document={
                                                            <TaxInvoice
                                                                invoiceNo={paidPay.receiptNumber}
                                                                date={payDateStr}
                                                                customerName={selectedMember.companyName}
                                                                customerGst={selectedMember.gstNumber || ""}
                                                                customerAddress={[selectedMember.addressBuilding, selectedMember.addressArea, selectedMember.district].filter(Boolean).join(", ")}
                                                                customerPhone={selectedMember.primaryMobile}
                                                                items={selectedMember.memberType === "NEW" ? [
                                                                    { name: "Admission Fee", hsn: "9995", qty: 1, rate: 2000, taxable: false },
                                                                    { name: "Membership Fee", hsn: "9995", qty: 1, rate: 1200, taxable: true },
                                                                ] : [
                                                                    { name: "Membership Fee", hsn: "9995", qty: 1, rate: 1200, taxable: true },
                                                                ]}
                                                                treasurerSignatureUrl={signatures.treasurerSignatureUrl || undefined}
                                                                officialSealUrl={signatures.officialSealUrl || undefined}
                                                            />
                                                        }
                                                        fileName={`AKITDA_Invoice_${safeReceiptNo}.pdf`}
                                                        className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/50 bg-emerald-950/40 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/50"
                                                    >
                                                        {({ loading }) => (loading ? "Generating Invoice..." : "📑 Download Tax Invoice")}
                                                    </PDFDownloadLink>
                                                </>
                                            );
                                        })()}
                                    </div>
                                    {/* Inline GST Certificate & Profile Photo Preview when image */}
                                    {(selectedMember.gstFile || selectedMember.photoFile || selectedMember.profilePhoto) && (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                            {selectedMember.gstFile && (/^data:image\//i.test(selectedMember.gstFile) || /\.(png|jpe?g|webp)$/i.test(selectedMember.gstFile)) && (
                                                <div className="border border-slate-800 rounded-md p-2 bg-slate-900/60">
                                                    <div className="text-[11px] text-slate-400 mb-1">GST Certificate Preview</div>
                                                    <img
                                                        src={selectedMember.gstFile}
                                                        alt="GST Certificate"
                                                        className="max-h-40 w-full object-contain rounded cursor-pointer bg-white/5"
                                                        onClick={() => openBase64File(selectedMember.gstFile)}
                                                    />
                                                </div>
                                            )}
                                            {(selectedMember.photoFile || selectedMember.profilePhoto) && (
                                                <div className="border border-slate-800 rounded-md p-2 bg-slate-900/60">
                                                    <div className="text-[11px] text-slate-400 mb-1">Profile Photo</div>
                                                    <img
                                                        src={(selectedMember.photoFile || selectedMember.profilePhoto)!}
                                                        alt="Profile Photo"
                                                        className="max-h-40 w-full object-contain rounded cursor-pointer bg-white/5"
                                                        onClick={() => openBase64File((selectedMember.photoFile || selectedMember.profilePhoto)!)}
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Payments */}
                                <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3">
                                    <div className="text-xs font-semibold text-slate-400 uppercase mb-2">
                                        Payment History ({selectedMember.payments?.length || 0})
                                    </div>
                                    {selectedMember.payments && selectedMember.payments.length > 0 ? (
                                        <div className="space-y-2">
                                            {selectedMember.payments.map((pay: any, idx: number) => {
                                                let meta: { payerName?: string; payerPhone?: string; screenshotUrl?: string } = {};
                                                if (pay.breakdown) {
                                                    try { meta = JSON.parse(pay.breakdown) || {}; } catch { /* ignore */ }
                                                }
                                                return (
                                                    <div key={pay.id || idx} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 last:border-0 pb-2 last:pb-0 text-xs">
                                                        <div className="space-y-0.5">
                                                            <div className="font-medium text-slate-200">
                                                                ₹{Number(pay.amount || 0).toLocaleString("en-IN")} • {pay.status} {pay.year ? `(FY ${pay.year})` : ""}
                                                            </div>
                                                            <div className="text-slate-400 font-mono">
                                                                {pay.transactionId ? `UTR/Ref: ${pay.transactionId}` : "No UTR"}
                                                                {pay.receiptNumber ? ` • Receipt: ${pay.receiptNumber}` : ""}
                                                            </div>
                                                            {(meta.payerName || pay.paymentDate) && (
                                                                <div className="text-slate-400">
                                                                    {meta.payerName ? `Paid By: ${meta.payerName}${meta.payerPhone ? ` (${meta.payerPhone})` : ""}` : ""}
                                                                    {pay.paymentDate ? `${meta.payerName ? " • " : ""}${new Date(pay.paymentDate).toLocaleDateString("en-IN")}` : ""}
                                                                </div>
                                                            )}
                                                        </div>
                                                        {meta.screenshotUrl && (
                                                            <Button size="sm" variant="outline" className="h-7 text-xs border-emerald-600/60 text-emerald-300" onClick={() => openBase64File(meta.screenshotUrl!)}>
                                                                View Screenshot
                                                            </Button>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <div className="text-xs text-slate-500">No payments recorded.</div>
                                    )}
                                </div>
                            </div>

                            <div className="flex justify-end pt-2">
                                <Button type="button" variant="outline" className="border-slate-700 text-slate-200" onClick={() => setSelectedMember(null)}>
                                    Close
                                </Button>
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
