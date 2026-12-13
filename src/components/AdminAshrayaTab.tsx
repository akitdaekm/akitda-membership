"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import {
    CheckCircle2,
    Download,
    ExternalLink,
    FileCheck2,
    HeartHandshake,
    MessageCircle,
    Pencil,
    Phone,
    Plus,
    RefreshCw,
    Search,
    Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { ERNAKULAM_UNITS } from "@/lib/units";

export interface AshrayaRegistration {
    id: string;
    referenceId: string;
    fullName: string;
    companyName: string;
    phone: string;
    email: string | null;
    district: string;
    unit: string | null;
    membershipId: string | null;
    nomineeName: string | null;
    nomineeRelation: string | null;
    aadhaarNumber: string | null;
    panNumber: string | null;
    notes: string | null;
    status: string;
    assignedExecutive: string | null;
    executiveNotes: string | null;
    docsCollected: boolean;
    feePaid: boolean;
    createdAt: string;
    updatedAt: string;
}

const STATUS_OPTIONS = [
    { value: "PENDING_CALL", label: "Pending Call", color: "bg-amber-500/20 text-amber-300 border-amber-500/40" },
    { value: "CALLED", label: "Called", color: "bg-blue-500/20 text-blue-300 border-blue-500/40" },
    { value: "DOCS_COLLECTED", label: "Docs Collected", color: "bg-indigo-500/20 text-indigo-300 border-indigo-500/40" },
    { value: "ENROLLED", label: "Enrolled", color: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40" },
    { value: "NOT_INTERESTED", label: "Not Interested", color: "bg-slate-600/30 text-slate-300 border-slate-600" },
];

function getStatusBadge(status: string) {
    const found = STATUS_OPTIONS.find((s) => s.value === status);
    return (
        <Badge variant="outline" className={found?.color || "bg-slate-700 text-slate-200"}>
            {found?.label || status}
        </Badge>
    );
}

function formatWaNumber(phone: string) {
    const digits = phone.replace(/\D/g, "");
    if (digits.length === 10) return `91${digits}`;
    return digits;
}

export function AdminAshrayaTab() {
    const [items, setItems] = useState<AshrayaRegistration[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [unitFilter, setUnitFilter] = useState("ALL");

    // Edit / Follow-up modal
    const [editingItem, setEditingItem] = useState<AshrayaRegistration | null>(null);
    const [editForm, setEditForm] = useState({
        fullName: "",
        companyName: "",
        phone: "",
        email: "",
        district: "Ernakulam",
        unit: "",
        membershipId: "",
        nomineeName: "",
        nomineeRelation: "",
        aadhaarNumber: "",
        panNumber: "",
        status: "PENDING_CALL",
        assignedExecutive: "",
        executiveNotes: "",
        docsCollected: false,
        feePaid: false,
    });
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);

    // Add offline entry modal
    const [addingOpen, setAddingOpen] = useState(false);
    const [addForm, setAddForm] = useState({
        fullName: "",
        companyName: "",
        phone: "",
        email: "",
        district: "Ernakulam",
        unit: "",
        membershipId: "",
        nomineeName: "",
        nomineeRelation: "",
        aadhaarNumber: "",
        panNumber: "",
        executiveNotes: "",
    });

    const fetchRegistrations = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch("/api/admin/ashraya");
            const json = await res.json();
            if (!res.ok) {
                setError(json.message || "Failed to load Ashraya registrations.");
                return;
            }
            setItems(json.registrations || []);
        } catch {
            setError("Network error while loading Ashraya registrations.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchRegistrations();
    }, [fetchRegistrations]);

    const stats = useMemo(() => {
        const total = items.length;
        const pendingCall = items.filter((i) => i.status === "PENDING_CALL").length;
        const docsCollected = items.filter((i) => i.docsCollected || (i.aadhaarNumber && i.panNumber)).length;
        const enrolled = items.filter((i) => i.status === "ENROLLED" || i.feePaid).length;
        return { total, pendingCall, docsCollected, enrolled };
    }, [items]);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return items.filter((item) => {
            if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
            if (unitFilter !== "ALL" && (item.unit || "") !== unitFilter) return false;
            if (!q) return true;
            return (
                item.fullName.toLowerCase().includes(q) ||
                item.companyName.toLowerCase().includes(q) ||
                item.phone.toLowerCase().includes(q) ||
                item.referenceId.toLowerCase().includes(q) ||
                (item.unit || "").toLowerCase().includes(q) ||
                (item.aadhaarNumber || "").includes(q) ||
                (item.panNumber || "").toLowerCase().includes(q)
            );
        });
    }, [items, search, statusFilter, unitFilter]);

    const openEdit = (item: AshrayaRegistration) => {
        setEditingItem(item);
        setSaveError(null);
        setEditForm({
            fullName: item.fullName,
            companyName: item.companyName,
            phone: item.phone,
            email: item.email || "",
            district: item.district || "Ernakulam",
            unit: item.unit || "",
            membershipId: item.membershipId || "",
            nomineeName: item.nomineeName || "",
            nomineeRelation: item.nomineeRelation || "",
            aadhaarNumber: item.aadhaarNumber || "",
            panNumber: item.panNumber || "",
            status: item.status || "PENDING_CALL",
            assignedExecutive: item.assignedExecutive || "",
            executiveNotes: item.executiveNotes || "",
            docsCollected: item.docsCollected,
            feePaid: item.feePaid,
        });
    };

    const handleSaveEdit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingItem) return;
        setSaving(true);
        setSaveError(null);
        try {
            const res = await fetch(`/api/admin/ashraya/${editingItem.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(editForm),
            });
            const json = await res.json();
            if (!res.ok) {
                setSaveError(json.message || "Failed to update registration.");
                return;
            }
            setItems((prev) => prev.map((it) => (it.id === editingItem.id ? json.registration : it)));
            setEditingItem(null);
        } catch {
            setSaveError("Network error while saving.");
        } finally {
            setSaving(false);
        }
    };

    const handleAddOffline = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setSaveError(null);
        try {
            const res = await fetch("/api/admin/ashraya", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(addForm),
            });
            const json = await res.json();
            if (!res.ok) {
                setSaveError(json.message || "Failed to add registration.");
                return;
            }
            setItems((prev) => [json.registration, ...prev]);
            setAddingOpen(false);
            setAddForm({
                fullName: "",
                companyName: "",
                phone: "",
                email: "",
                district: "Ernakulam",
                unit: "",
                membershipId: "",
                nomineeName: "",
                nomineeRelation: "",
                aadhaarNumber: "",
                panNumber: "",
                executiveNotes: "",
            });
        } catch {
            setSaveError("Network error while adding.");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (item: AshrayaRegistration) => {
        if (!confirm(`Delete Ashraya registration ${item.referenceId} (${item.fullName})?`)) return;
        try {
            const res = await fetch(`/api/admin/ashraya/${item.id}`, { method: "DELETE" });
            if (res.ok) {
                setItems((prev) => prev.filter((it) => it.id !== item.id));
            }
        } catch {
            alert("Failed to delete entry.");
        }
    };

    const exportToExcel = () => {
        const rows = filtered.map((r) => ({
            "Reference ID": r.referenceId,
            "Full Name": r.fullName,
            "Business / Company": r.companyName,
            "Mobile": r.phone,
            "Email": r.email || "",
            "Unit": r.unit || "",
            "District": r.district,
            "AKITDA Membership ID": r.membershipId || "",
            "Aadhaar Number": r.aadhaarNumber || "",
            "PAN Number": r.panNumber || "",
            "Nominee Name": r.nomineeName || "",
            "Nominee Relation": r.nomineeRelation || "",
            "Status": r.status,
            "Docs Collected": r.docsCollected ? "Yes" : "No",
            "Fee Paid (Rs. 2000)": r.feePaid ? "Yes" : "No",
            "Assigned Executive": r.assignedExecutive || "",
            "Executive Notes": r.executiveNotes || "",
            "Member Notes": r.notes || "",
            "Registered At": new Date(r.createdAt).toLocaleString("en-IN"),
        }));

        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Ashraya Registrations");
        XLSX.writeFile(wb, `AKITDA_Ashraya_Database_${new Date().toISOString().slice(0, 10)}.xlsx`);
    };

    return (
        <div className="space-y-6">
            {/* Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="bg-slate-900 border-slate-800 text-slate-100">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                            Total Registered
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-white">{stats.total}</div>
                        <p className="text-xs text-slate-400 mt-1">Ashraya family protection</p>
                    </CardContent>
                </Card>

                <Card className="bg-slate-900 border-slate-800 text-slate-100">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-xs font-medium text-amber-400 uppercase tracking-wider">
                            Pending Executive Call
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-amber-300">{stats.pendingCall}</div>
                        <p className="text-xs text-slate-400 mt-1">Awaiting Snehasparsham call</p>
                    </CardContent>
                </Card>

                <Card className="bg-slate-900 border-slate-800 text-slate-100">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-xs font-medium text-indigo-400 uppercase tracking-wider">
                            Aadhaar &amp; PAN Collected
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-indigo-300">{stats.docsCollected}</div>
                        <p className="text-xs text-slate-400 mt-1">KYC details recorded</p>
                    </CardContent>
                </Card>

                <Card className="bg-slate-900 border-slate-800 text-slate-100">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-xs font-medium text-emerald-400 uppercase tracking-wider">
                            Enrolled / Fee Paid
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-emerald-300">{stats.enrolled}</div>
                        <p className="text-xs text-slate-400 mt-1">₹2,000 membership complete</p>
                    </CardContent>
                </Card>
            </div>

            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 p-4 rounded-xl border border-slate-800">
                <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
                    <div className="relative flex-1 min-w-[220px] max-w-sm">
                        <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search name, company, phone, ref ID..."
                            className="pl-9 bg-slate-950 border-slate-700 text-slate-100"
                        />
                    </div>

                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="h-9 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-slate-200"
                    >
                        <option value="ALL">All Statuses</option>
                        {STATUS_OPTIONS.map((s) => (
                            <option key={s.value} value={s.value}>
                                {s.label}
                            </option>
                        ))}
                    </select>

                    <select
                        value={unitFilter}
                        onChange={(e) => setUnitFilter(e.target.value)}
                        className="h-9 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-slate-200"
                    >
                        <option value="ALL">All Units</option>
                        {ERNAKULAM_UNITS.map((u) => (
                            <option key={u} value={u}>
                                {u}
                            </option>
                        ))}
                        <option value="Other">Other</option>
                    </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={fetchRegistrations}
                        className="border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                    >
                        <RefreshCw className="h-4 w-4 mr-1.5" />
                        Refresh
                    </Button>

                    <Button
                        size="sm"
                        onClick={() => {
                            setSaveError(null);
                            setAddingOpen(true);
                        }}
                        className="bg-amber-600 hover:bg-amber-700 text-white"
                    >
                        <Plus className="h-4 w-4 mr-1.5" />
                        Add Entry
                    </Button>

                    <Button
                        size="sm"
                        onClick={exportToExcel}
                        disabled={filtered.length === 0}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                        <Download className="h-4 w-4 mr-1.5" />
                        Export Excel
                    </Button>

                    <Link
                        href="/ashraya"
                        target="_blank"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
                    >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Public Page
                    </Link>
                </div>
            </div>

            {error && (
                <div className="p-4 rounded-xl bg-red-950/60 border border-red-800 text-red-200 text-sm">
                    {error}
                </div>
            )}

            {/* Table */}
            <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-hidden">
                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader className="bg-slate-950/70">
                            <TableRow className="border-slate-800 hover:bg-transparent">
                                <TableHead className="text-slate-300">Ref ID &amp; Date</TableHead>
                                <TableHead className="text-slate-300">Member &amp; Business</TableHead>
                                <TableHead className="text-slate-300">Contact &amp; Unit</TableHead>
                                <TableHead className="text-slate-300">Aadhaar / PAN</TableHead>
                                <TableHead className="text-slate-300">Nominee</TableHead>
                                <TableHead className="text-slate-300">Status</TableHead>
                                <TableHead className="text-slate-300 text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading ? (
                                <TableRow className="border-slate-800">
                                    <TableCell colSpan={7} className="text-center py-10 text-slate-400">
                                        Loading Ashraya registrations...
                                    </TableCell>
                                </TableRow>
                            ) : filtered.length === 0 ? (
                                <TableRow className="border-slate-800">
                                    <TableCell colSpan={7} className="text-center py-10 text-slate-400">
                                        No Ashraya registrations found.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filtered.map((item) => (
                                    <TableRow key={item.id} className="border-slate-800 hover:bg-slate-800/40">
                                        <TableCell className="align-top">
                                            <div className="font-mono text-xs font-bold text-amber-300">
                                                {item.referenceId}
                                            </div>
                                            <div className="text-[11px] text-slate-400 mt-0.5">
                                                {new Date(item.createdAt).toLocaleDateString("en-IN", {
                                                    day: "2-digit",
                                                    month: "short",
                                                    year: "numeric",
                                                })}
                                            </div>
                                        </TableCell>

                                        <TableCell className="align-top">
                                            <div className="font-semibold text-white">{item.fullName}</div>
                                            <div className="text-xs text-slate-300">{item.companyName}</div>
                                            {item.membershipId && (
                                                <div className="text-[11px] text-blue-400 font-mono mt-0.5">
                                                    ID: {item.membershipId}
                                                </div>
                                            )}
                                        </TableCell>

                                        <TableCell className="align-top">
                                            <div className="flex items-center gap-2">
                                                <a
                                                    href={`tel:${item.phone}`}
                                                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 hover:underline"
                                                >
                                                    <Phone className="h-3 w-3" />
                                                    {item.phone}
                                                </a>
                                                <a
                                                    href={`https://wa.me/${formatWaNumber(item.phone)}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    title="WhatsApp Member"
                                                    className="text-emerald-400 hover:text-emerald-300"
                                                >
                                                    <MessageCircle className="h-3.5 w-3.5" />
                                                </a>
                                            </div>
                                            <div className="text-xs text-slate-400 mt-0.5">
                                                {item.unit ? `${item.unit}, ` : ""}
                                                {item.district}
                                            </div>
                                        </TableCell>

                                        <TableCell className="align-top text-xs">
                                            <div>
                                                <span className="text-slate-400">Aadhaar: </span>
                                                <span className={item.aadhaarNumber ? "text-slate-100 font-mono" : "text-amber-400"}>
                                                    {item.aadhaarNumber || "Pending"}
                                                </span>
                                            </div>
                                            <div className="mt-0.5">
                                                <span className="text-slate-400">PAN: </span>
                                                <span className={item.panNumber ? "text-slate-100 font-mono" : "text-amber-400"}>
                                                    {item.panNumber || "Pending"}
                                                </span>
                                            </div>
                                        </TableCell>

                                        <TableCell className="align-top text-xs">
                                            {item.nomineeName ? (
                                                <div>
                                                    <div className="text-slate-200 font-medium">{item.nomineeName}</div>
                                                    <div className="text-slate-400">{item.nomineeRelation || ""}</div>
                                                </div>
                                            ) : (
                                                <span className="text-slate-500">—</span>
                                            )}
                                        </TableCell>

                                        <TableCell className="align-top space-y-1">
                                            <div>{getStatusBadge(item.status)}</div>
                                            <div className="flex flex-wrap gap-1">
                                                {item.docsCollected && (
                                                    <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-700/40">
                                                        <FileCheck2 className="h-2.5 w-2.5" /> KYC
                                                    </span>
                                                )}
                                                {item.feePaid && (
                                                    <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700/40">
                                                        <CheckCircle2 className="h-2.5 w-2.5" /> ₹2000 Paid
                                                    </span>
                                                )}
                                            </div>
                                            {item.assignedExecutive && (
                                                <div className="text-[11px] text-slate-400">
                                                    Exec: {item.assignedExecutive}
                                                </div>
                                            )}
                                        </TableCell>

                                        <TableCell className="align-top text-right">
                                            <div className="inline-flex items-center gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => openEdit(item)}
                                                    className="text-blue-400 hover:text-blue-300 hover:bg-slate-800"
                                                >
                                                    <Pencil className="h-4 w-4 mr-1" />
                                                    Update
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => handleDelete(item)}
                                                    className="text-red-400 hover:text-red-300 hover:bg-slate-800"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            </div>

            {/* Edit / Snehasparsham Executive Follow-up Modal */}
            <Dialog open={Boolean(editingItem)} onOpenChange={(open) => !open && setEditingItem(null)}>
                <DialogContent className="bg-slate-900 border-slate-700 text-slate-100 max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-amber-300">
                            <HeartHandshake className="h-5 w-5" />
                            Update Ashraya Member — {editingItem?.referenceId}
                        </DialogTitle>
                    </DialogHeader>

                    {saveError && (
                        <div className="p-3 rounded-lg bg-red-950/70 border border-red-800 text-red-200 text-sm">
                            {saveError}
                        </div>
                    )}

                    <form onSubmit={handleSaveEdit} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <Label className="text-xs text-slate-300">Full Name</Label>
                                <Input
                                    required
                                    value={editForm.fullName}
                                    onChange={(e) => setEditForm((f) => ({ ...f, fullName: e.target.value }))}
                                    className="bg-slate-950 border-slate-700 text-white mt-1"
                                />
                            </div>
                            <div>
                                <Label className="text-xs text-slate-300">Business / Company</Label>
                                <Input
                                    required
                                    value={editForm.companyName}
                                    onChange={(e) => setEditForm((f) => ({ ...f, companyName: e.target.value }))}
                                    className="bg-slate-950 border-slate-700 text-white mt-1"
                                />
                            </div>
                            <div>
                                <Label className="text-xs text-slate-300">Mobile</Label>
                                <Input
                                    required
                                    value={editForm.phone}
                                    onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
                                    className="bg-slate-950 border-slate-700 text-white mt-1"
                                />
                            </div>
                            <div>
                                <Label className="text-xs text-slate-300">Unit</Label>
                                <select
                                    value={editForm.unit}
                                    onChange={(e) => setEditForm((f) => ({ ...f, unit: e.target.value }))}
                                    className="w-full h-9 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-white mt-1"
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
                                <Label className="text-xs text-slate-300">Aadhaar Number (12 digits)</Label>
                                <Input
                                    value={editForm.aadhaarNumber}
                                    onChange={(e) => setEditForm((f) => ({ ...f, aadhaarNumber: e.target.value }))}
                                    placeholder="123456789012"
                                    maxLength={14}
                                    className="bg-slate-950 border-slate-700 text-white mt-1 font-mono"
                                />
                            </div>
                            <div>
                                <Label className="text-xs text-slate-300">PAN Number</Label>
                                <Input
                                    value={editForm.panNumber}
                                    onChange={(e) =>
                                        setEditForm((f) => ({ ...f, panNumber: e.target.value.toUpperCase() }))
                                    }
                                    placeholder="ABCDE1234F"
                                    maxLength={10}
                                    className="bg-slate-950 border-slate-700 text-white mt-1 font-mono uppercase"
                                />
                            </div>
                            <div>
                                <Label className="text-xs text-slate-300">Nominee Name</Label>
                                <Input
                                    value={editForm.nomineeName}
                                    onChange={(e) => setEditForm((f) => ({ ...f, nomineeName: e.target.value }))}
                                    className="bg-slate-950 border-slate-700 text-white mt-1"
                                />
                            </div>
                            <div>
                                <Label className="text-xs text-slate-300">Nominee Relationship</Label>
                                <Input
                                    value={editForm.nomineeRelation}
                                    onChange={(e) => setEditForm((f) => ({ ...f, nomineeRelation: e.target.value }))}
                                    placeholder="Spouse / Son / Daughter..."
                                    className="bg-slate-950 border-slate-700 text-white mt-1"
                                />
                            </div>
                            <div>
                                <Label className="text-xs text-slate-300">Follow-up Status</Label>
                                <select
                                    value={editForm.status}
                                    onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))}
                                    className="w-full h-9 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-white mt-1"
                                >
                                    {STATUS_OPTIONS.map((s) => (
                                        <option key={s.value} value={s.value}>
                                            {s.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <Label className="text-xs text-slate-300">Snehasparsham Executive Name</Label>
                                <Input
                                    value={editForm.assignedExecutive}
                                    onChange={(e) => setEditForm((f) => ({ ...f, assignedExecutive: e.target.value }))}
                                    placeholder="Executive who called"
                                    className="bg-slate-950 border-slate-700 text-white mt-1"
                                />
                            </div>
                        </div>

                        <div>
                            <Label className="text-xs text-slate-300">Executive Call Notes</Label>
                            <Input
                                value={editForm.executiveNotes}
                                onChange={(e) => setEditForm((f) => ({ ...f, executiveNotes: e.target.value }))}
                                placeholder="Call summary / document verification notes"
                                className="bg-slate-950 border-slate-700 text-white mt-1"
                            />
                        </div>

                        <div className="flex flex-wrap gap-6 pt-1">
                            <label className="flex items-center gap-2 text-sm text-slate-200 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={editForm.docsCollected}
                                    onChange={(e) => setEditForm((f) => ({ ...f, docsCollected: e.target.checked }))}
                                    className="h-4 w-4 accent-indigo-500"
                                />
                                Aadhaar &amp; PAN Collected
                            </label>
                            <label className="flex items-center gap-2 text-sm text-slate-200 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={editForm.feePaid}
                                    onChange={(e) => setEditForm((f) => ({ ...f, feePaid: e.target.checked }))}
                                    className="h-4 w-4 accent-emerald-500"
                                />
                                ₹2,000 Membership Fee Paid
                            </label>
                        </div>

                        <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => setEditingItem(null)}
                                className="text-slate-300"
                            >
                                Cancel
                            </Button>
                            <Button type="submit" disabled={saving} className="bg-amber-600 hover:bg-amber-700 text-white">
                                {saving ? "Saving..." : "Save Changes"}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Add Offline Entry Modal */}
            <Dialog open={addingOpen} onOpenChange={setAddingOpen}>
                <DialogContent className="bg-slate-900 border-slate-700 text-slate-100 max-w-xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="text-amber-300">Add Ashraya Registration (Offline)</DialogTitle>
                    </DialogHeader>

                    {saveError && (
                        <div className="p-3 rounded-lg bg-red-950/70 border border-red-800 text-red-200 text-sm">
                            {saveError}
                        </div>
                    )}

                    <form onSubmit={handleAddOffline} className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <Label className="text-xs text-slate-300">Full Name *</Label>
                                <Input
                                    required
                                    value={addForm.fullName}
                                    onChange={(e) => setAddForm((f) => ({ ...f, fullName: e.target.value }))}
                                    className="bg-slate-950 border-slate-700 text-white mt-1"
                                />
                            </div>
                            <div>
                                <Label className="text-xs text-slate-300">Business / Company *</Label>
                                <Input
                                    required
                                    value={addForm.companyName}
                                    onChange={(e) => setAddForm((f) => ({ ...f, companyName: e.target.value }))}
                                    className="bg-slate-950 border-slate-700 text-white mt-1"
                                />
                            </div>
                            <div>
                                <Label className="text-xs text-slate-300">Mobile *</Label>
                                <Input
                                    required
                                    value={addForm.phone}
                                    onChange={(e) => setAddForm((f) => ({ ...f, phone: e.target.value }))}
                                    className="bg-slate-950 border-slate-700 text-white mt-1"
                                />
                            </div>
                            <div>
                                <Label className="text-xs text-slate-300">Unit</Label>
                                <select
                                    value={addForm.unit}
                                    onChange={(e) => setAddForm((f) => ({ ...f, unit: e.target.value }))}
                                    className="w-full h-9 rounded-md border border-slate-700 bg-slate-950 px-3 text-sm text-white mt-1"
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
                                <Label className="text-xs text-slate-300">Aadhaar Number</Label>
                                <Input
                                    value={addForm.aadhaarNumber}
                                    onChange={(e) => setAddForm((f) => ({ ...f, aadhaarNumber: e.target.value }))}
                                    className="bg-slate-950 border-slate-700 text-white mt-1 font-mono"
                                />
                            </div>
                            <div>
                                <Label className="text-xs text-slate-300">PAN Number</Label>
                                <Input
                                    value={addForm.panNumber}
                                    onChange={(e) =>
                                        setAddForm((f) => ({ ...f, panNumber: e.target.value.toUpperCase() }))
                                    }
                                    className="bg-slate-950 border-slate-700 text-white mt-1 font-mono uppercase"
                                />
                            </div>
                        </div>

                        <div>
                            <Label className="text-xs text-slate-300">Executive Notes</Label>
                            <Input
                                value={addForm.executiveNotes}
                                onChange={(e) => setAddForm((f) => ({ ...f, executiveNotes: e.target.value }))}
                                className="bg-slate-950 border-slate-700 text-white mt-1"
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => setAddingOpen(false)}
                                className="text-slate-300"
                            >
                                Cancel
                            </Button>
                            <Button type="submit" disabled={saving} className="bg-amber-600 hover:bg-amber-700 text-white">
                                {saving ? "Saving..." : "Add Registration"}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
