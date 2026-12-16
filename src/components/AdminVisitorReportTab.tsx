"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download, RefreshCw, Users, Eye, Calendar, Globe } from "lucide-react";
import * as XLSX from "xlsx";

type PeriodStat = {
    uniqueVisitors: number;
    pageViews: number;
};

type VisitorReportData = {
    days: number;
    summary: {
        today: PeriodStat;
        last7Days: PeriodStat;
        last30Days: PeriodStat;
        allTime: PeriodStat;
    };
    daily: { date: string; uniqueVisitors: number; pageViews: number }[];
    topPages: { path: string; uniqueVisitors: number; pageViews: number }[];
};

export function AdminVisitorReportTab() {
    const [report, setReport] = useState<VisitorReportData | null>(null);
    const [days, setDays] = useState<number>(30);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchReport = useCallback(async (selectedDays = days) => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch(`/api/admin/visitor-report?days=${selectedDays}`);
            const data = await res.json();
            if (!res.ok) {
                setError(data?.message || "Failed to load visitor report");
            } else {
                setReport(data);
            }
        } catch {
            setError("Network error while loading visitor report.");
        } finally {
            setLoading(false);
        }
    }, [days]);

    useEffect(() => {
        fetchReport(days);
    }, [days, fetchReport]);

    const handleExportExcel = () => {
        if (!report) return;
        const wb = XLSX.utils.book_new();

        const summaryRows = [
            { Period: "Today", Unique_Persons: report.summary.today.uniqueVisitors, Page_Views: report.summary.today.pageViews },
            { Period: "Last 7 Days", Unique_Persons: report.summary.last7Days.uniqueVisitors, Page_Views: report.summary.last7Days.pageViews },
            { Period: "Last 30 Days", Unique_Persons: report.summary.last30Days.uniqueVisitors, Page_Views: report.summary.last30Days.pageViews },
            { Period: "All Time", Unique_Persons: report.summary.allTime.uniqueVisitors, Page_Views: report.summary.allTime.pageViews },
        ];
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), "Summary");

        const dailyRows = report.daily.map((d) => ({
            Date_IST: d.date,
            Unique_Persons: d.uniqueVisitors,
            Page_Views: d.pageViews,
        }));
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dailyRows), "Daily Visitors");

        const pageRows = report.topPages.map((p) => ({
            Page_Path: p.path,
            Unique_Persons: p.uniqueVisitors,
            Page_Views: p.pageViews,
        }));
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(pageRows), "Top Pages");

        XLSX.writeFile(wb, `AKITDA_Visitor_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                <div>
                    <h2 className="text-xl font-bold text-slate-200">Website Visitor Report</h2>
                    <p className="text-sm text-slate-400">
                        Tracks unique persons and page views across public portal pages (excludes admin pages).
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {[7, 30, 90].map((d) => (
                        <Button
                            key={d}
                            size="sm"
                            variant={days === d ? "default" : "outline"}
                            className={days === d ? "bg-blue-600 text-white" : "border-slate-700 text-slate-300"}
                            onClick={() => setDays(d)}
                        >
                            {d} Days
                        </Button>
                    ))}
                    <Button
                        size="sm"
                        variant="outline"
                        className="border-slate-700 text-slate-200"
                        onClick={() => fetchReport(days)}
                        disabled={loading}
                    >
                        <RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
                        Refresh
                    </Button>
                    <Button
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                        onClick={handleExportExcel}
                        disabled={!report}
                    >
                        <Download className="h-4 w-4 mr-1.5" />
                        Export Excel
                    </Button>
                </div>
            </div>

            {error && (
                <div className="p-3 rounded-lg bg-red-950/50 border border-red-800 text-red-300 text-sm">
                    {error}
                </div>
            )}

            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="bg-slate-900 border-slate-800">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-sm text-slate-400 font-medium">Today&apos;s Visitors</CardTitle>
                        <Users className="h-4 w-4 text-emerald-400" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-white">
                            {loading ? "—" : report?.summary.today.uniqueVisitors ?? 0}
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                            {loading ? "" : `${report?.summary.today.pageViews ?? 0} page views`}
                        </p>
                    </CardContent>
                </Card>

                <Card className="bg-slate-900 border-slate-800">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-sm text-slate-400 font-medium">Last 7 Days</CardTitle>
                        <Calendar className="h-4 w-4 text-blue-400" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-white">
                            {loading ? "—" : report?.summary.last7Days.uniqueVisitors ?? 0}
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                            {loading ? "" : `${report?.summary.last7Days.pageViews ?? 0} page views`}
                        </p>
                    </CardContent>
                </Card>

                <Card className="bg-slate-900 border-slate-800">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-sm text-slate-400 font-medium">Last 30 Days</CardTitle>
                        <Eye className="h-4 w-4 text-amber-400" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-white">
                            {loading ? "—" : report?.summary.last30Days.uniqueVisitors ?? 0}
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                            {loading ? "" : `${report?.summary.last30Days.pageViews ?? 0} page views`}
                        </p>
                    </CardContent>
                </Card>

                <Card className="bg-slate-900 border-slate-800">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-sm text-slate-400 font-medium">All-Time Unique Persons</CardTitle>
                        <Globe className="h-4 w-4 text-purple-400" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-white">
                            {loading ? "—" : report?.summary.allTime.uniqueVisitors ?? 0}
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                            {loading ? "" : `${report?.summary.allTime.pageViews ?? 0} total page views`}
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Daily & Page Breakdowns */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="bg-slate-900 border-slate-800">
                    <CardHeader>
                        <CardTitle className="text-base text-slate-200">Daily Visitors (Last {days} Days)</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0 overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="border-slate-800 hover:bg-transparent">
                                    <TableHead className="text-slate-400">Date (IST)</TableHead>
                                    <TableHead className="text-slate-400 text-right">Unique Persons</TableHead>
                                    <TableHead className="text-slate-400 text-right">Page Views</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {!report?.daily?.length ? (
                                    <TableRow className="border-slate-800">
                                        <TableCell colSpan={3} className="text-center text-slate-500 py-6">
                                            {loading ? "Loading..." : "No visitor data recorded yet."}
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    report.daily.map((row) => (
                                        <TableRow key={row.date} className="border-slate-800 hover:bg-slate-800/40">
                                            <TableCell className="font-mono text-slate-200">{row.date}</TableCell>
                                            <TableCell className="text-right font-semibold text-emerald-400">{row.uniqueVisitors}</TableCell>
                                            <TableCell className="text-right text-slate-300">{row.pageViews}</TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>

                <Card className="bg-slate-900 border-slate-800">
                    <CardHeader>
                        <CardTitle className="text-base text-slate-200">Visited Pages (Last {days} Days)</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0 overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="border-slate-800 hover:bg-transparent">
                                    <TableHead className="text-slate-400">Page</TableHead>
                                    <TableHead className="text-slate-400 text-right">Unique Persons</TableHead>
                                    <TableHead className="text-slate-400 text-right">Page Views</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {!report?.topPages?.length ? (
                                    <TableRow className="border-slate-800">
                                        <TableCell colSpan={3} className="text-center text-slate-500 py-6">
                                            {loading ? "Loading..." : "No page visits recorded yet."}
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    report.topPages.map((row) => (
                                        <TableRow key={row.path} className="border-slate-800 hover:bg-slate-800/40">
                                            <TableCell className="font-mono text-slate-200 break-all">{row.path}</TableCell>
                                            <TableCell className="text-right font-semibold text-blue-400">{row.uniqueVisitors}</TableCell>
                                            <TableCell className="text-right text-slate-300">{row.pageViews}</TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
