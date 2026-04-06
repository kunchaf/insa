"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import Layout from "../components/Layout";
import {
  FileText, FileSpreadsheet, Building2, Calendar, ShieldCheck,
  BarChart3, Search, RefreshCw, Download, X, Lock,
  Target, Compass, Zap, Loader2, ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { jsPDF } from "jspdf";
import ExcelJS from "exceljs";
import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, AlignmentType } from "docx";
import pptxgen from "pptxgenjs";
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from "recharts";
import type { GeneratedReport, ReportSection } from "@/lib/services/reportGeneratorService";

type Assessment = {
  _id: string; company: string; category: string; date: string;
  analyses: any[];
};
type ReportType = "strategic" | "tactical" | "operational";
type ExportFmt = "PDF" | "XL" | "PPT" | "DOC";

const REPORT_ACCESS: Record<ReportType, string[]> = {
  strategic:   ["Director", "Division Head"],
  tactical:    ["Director", "Division Head", "Risk Analyst"],
  operational: ["Director", "Division Head", "Risk Analyst", "Staff"],
};

const REPORT_META: Record<ReportType, { label: string; Icon: React.ElementType; color: string; bg: string; border: string; audience: string }> = {
  strategic:   { label: "Strategic",   Icon: Target,  color: "text-rose-400",  bg: "bg-rose-500/10",  border: "border-rose-500/20",  audience: "Director / Division Head" },
  tactical:    { label: "Tactical",    Icon: Compass, color: "text-blue-400",  bg: "bg-blue-500/10",  border: "border-blue-500/20",  audience: "Security Manager / Risk Analyst" },
  operational: { label: "Operational", Icon: Zap,     color: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/20", audience: "Technical Team / All Staff" },
};

const LEVEL_BADGE: Record<string, string> = {
  CRITICAL: "bg-red-500/15 text-red-400 border-red-500/25",
  HIGH:     "bg-orange-500/15 text-orange-400 border-orange-500/25",
  MEDIUM:   "bg-yellow-500/15 text-yellow-400 border-yellow-500/25",
  LOW:      "bg-green-500/15 text-green-400 border-green-500/25",
};

export default function ReportsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const chartRef = useRef<HTMLDivElement>(null);

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [generating, setGenerating] = useState<string | null>(null); // "id-type"
  const [openReport, setOpenReport] = useState<{ report: GeneratedReport; assessmentId: string } | null>(null);

  const userRole: string = (session?.user as any)?.role || "";
  const canAccess = (type: ReportType) => REPORT_ACCESS[type].includes(userRole);

  useEffect(() => { if (status === "unauthenticated") router.push("/login"); }, [status, router]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/analysis/processed");
      const data = await res.json();
      setAssessments(data.success && Array.isArray(data.assessments) ? data.assessments : []);
    } catch { toast.error("Failed to load assessments"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { if (status === "authenticated") fetchData(); }, [status, fetchData]);

  const filtered = assessments.filter(a =>
    !search || a.company.toLowerCase().includes(search.toLowerCase())
  );

  // ── Generate AI report ──────────────────────────────────────────────────────
  const generateReport = async (assessment: Assessment, type: ReportType) => {
    if (!canAccess(type)) { toast.error("Access denied"); return; }
    const key = `${assessment._id}-${type}`;
    setGenerating(key);
    try {
      const res = await fetch("/api/reports/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assessmentId: assessment._id, type }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Generation failed");
      setOpenReport({ report: data.report, assessmentId: assessment._id });
    } catch (e: any) {
      toast.error(e.message || "Failed to generate report");
    } finally {
      setGenerating(null);
    }
  };

  // ── Export from generated report ────────────────────────────────────────────
  const exportReport = async (fmt: ExportFmt) => {
    if (!openReport) return;
    const { report } = openReport;
    const promise = new Promise(async (resolve, reject) => {
      try {
        if (fmt === "PDF") await exportPDF(report);
        else if (fmt === "XL") await exportXL(report);
        else if (fmt === "PPT") await exportPPT(report);
        else if (fmt === "DOC") await exportDOC(report);
        resolve(true);
      } catch (e) { reject(e); }
    });
    toast.promise(promise, { loading: `Exporting ${fmt}...`, success: "Downloaded", error: "Export failed" });
  };

  const exportPDF = async (r: GeneratedReport) => {
    const doc = new jsPDF();
    let y = 20;
    const addText = (text: string, size = 10, bold = false, color: [number,number,number] = [30,30,30]) => {
      doc.setFontSize(size); doc.setTextColor(...color);
      const lines = doc.splitTextToSize(text, 170);
      lines.forEach((line: string) => {
        if (y > 270) { doc.addPage(); y = 20; }
        doc.text(line, 20, y); y += size * 0.5 + 2;
      });
      y += 3;
    };
    addText(`INSA — ${r.type.toUpperCase()} REPORT`, 18, true, [20,20,20]);
    addText(`${r.company} | ${r.category} | ${new Date(r.date).toLocaleDateString()}`, 10, false, [100,100,100]);
    addText(`Generated: ${new Date(r.generatedAt).toLocaleString()}`, 9, false, [150,150,150]);
    y += 5;
    addText("EXECUTIVE SUMMARY", 12, true, [30,30,30]);
    addText(r.executiveSummary, 10);
    y += 4;
    for (const section of r.sections) {
      if (y > 250) { doc.addPage(); y = 20; }
      addText(section.title.toUpperCase(), 12, true, [30,30,30]);
      if (section.type === "paragraph") {
        addText(section.content, 10);
      } else if (section.type === "table" && section.data?.rows) {
        addText(section.content, 10, false, [100,100,100]);
        const headers = section.data.headers as string[];
        const rows = section.data.rows as string[][];
        const colW = 170 / headers.length;
        doc.setFontSize(8); doc.setTextColor(50,50,50);
        headers.forEach((h, i) => doc.text(h, 20 + i * colW, y));
        y += 6;
        rows.slice(0, 20).forEach(row => {
          if (y > 270) { doc.addPage(); y = 20; }
          doc.setTextColor(80,80,80);
          row.forEach((cell, i) => {
            const txt = doc.splitTextToSize(String(cell).substring(0, 40), colW - 2);
            doc.text(txt[0] || "", 20 + i * colW, y);
          });
          y += 7;
        });
        y += 4;
      } else if (section.type === "list" && section.data?.items) {
        addText(section.content, 10, false, [100,100,100]);
        section.data.items.forEach((item: any) => {
          if (y > 270) { doc.addPage(); y = 20; }
          addText(`• [${item.level}] ${item.title}`, 9);
          addText(`  Action: ${item.action}`, 9, false, [100,100,100]);
        });
      } else {
        addText(section.content, 10, false, [100,100,100]);
      }
    }
    doc.save(`INSA_${r.type}_${r.company}.pdf`);
  };

  const exportXL = async (r: GeneratedReport) => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(`${r.type} Report`);
    ws.addRow([`INSA — ${r.type.toUpperCase()} REPORT`]);
    ws.addRow([`${r.company} | ${r.category} | ${new Date(r.date).toLocaleDateString()}`]);
    ws.addRow([]);
    ws.addRow(["EXECUTIVE SUMMARY"]);
    ws.addRow([r.executiveSummary]);
    ws.addRow([]);
    for (const section of r.sections) {
      ws.addRow([section.title.toUpperCase()]);
      if (section.type === "paragraph" || section.type === "chart") {
        ws.addRow([section.content]);
      } else if (section.type === "table" && section.data?.rows) {
        ws.addRow([section.content]);
        ws.addRow(section.data.headers);
        section.data.rows.forEach((row: string[]) => ws.addRow(row));
      } else if (section.type === "list" && section.data?.items) {
        section.data.items.forEach((item: any) => ws.addRow([`[${item.level}] ${item.title}`, item.action]));
      }
      ws.addRow([]);
    }
    ws.columns = [{ width: 60 }, { width: 20 }, { width: 20 }, { width: 40 }, { width: 20 }, { width: 40 }, { width: 50 }];
    const buf = await wb.xlsx.writeBuffer();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    link.download = `INSA_${r.type}_${r.company}.xlsx`;
    link.click();
  };

  const exportPPT = async (r: GeneratedReport) => {
    const pres = new pptxgen();
    const s1 = pres.addSlide();
    s1.addText(`INSA — ${r.type.toUpperCase()} REPORT`, { x: 0.5, y: 0.5, fontSize: 24, bold: true });
    s1.addText(`${r.company} | ${r.category}`, { x: 0.5, y: 1.2, fontSize: 14, color: "64748b" });
    s1.addText(`Generated: ${new Date(r.generatedAt).toLocaleDateString()}`, { x: 0.5, y: 1.6, fontSize: 11, color: "94a3b8" });
    const s2 = pres.addSlide();
    s2.addText("Executive Summary", { x: 0.5, y: 0.3, fontSize: 20, bold: true });
    s2.addText(r.executiveSummary, { x: 0.5, y: 1, w: 9, fontSize: 12 });
    for (const section of r.sections) {
      if (section.type === "paragraph") {
        const s = pres.addSlide();
        s.addText(section.title, { x: 0.5, y: 0.3, fontSize: 18, bold: true });
        s.addText(section.content, { x: 0.5, y: 1, w: 9, fontSize: 11 });
      } else if (section.type === "table" && section.data?.rows) {
        const s = pres.addSlide();
        s.addText(section.title, { x: 0.5, y: 0.2, fontSize: 16, bold: true });
        const tableData = [
          section.data.headers.map((h: string) => ({ text: h, options: { bold: true, fill: "1e293b", color: "ffffff" } })),
          ...section.data.rows.slice(0, 10).map((row: string[]) => row.map((cell: string) => ({ text: cell.substring(0, 40) }))),
        ];
        s.addTable(tableData, { x: 0.3, y: 0.8, w: 9.4, fontSize: 9 });
      }
    }
    pres.writeFile({ fileName: `INSA_${r.type}_${r.company}.pptx` });
  };

  const exportDOC = async (r: GeneratedReport) => {
    const children: any[] = [
      new Paragraph({ text: `INSA — ${r.type.toUpperCase()} REPORT`, heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER }),
      new Paragraph({ text: `${r.company} | ${r.category} | ${new Date(r.date).toLocaleDateString()}` }),
      new Paragraph({ text: `Generated: ${new Date(r.generatedAt).toLocaleString()}` }),
      new Paragraph({ text: "" }),
      new Paragraph({ text: "EXECUTIVE SUMMARY", heading: HeadingLevel.HEADING_2 }),
      new Paragraph({ children: [new TextRun({ text: r.executiveSummary, size: 20 })] }),
      new Paragraph({ text: "" }),
    ];
    for (const section of r.sections) {
      children.push(new Paragraph({ text: section.title, heading: HeadingLevel.HEADING_2 }));
      if (section.type === "paragraph" || section.type === "chart") {
        children.push(new Paragraph({ children: [new TextRun({ text: section.content, size: 20 })] }));
      } else if (section.type === "table" && section.data?.rows) {
        children.push(new Paragraph({ children: [new TextRun({ text: section.content, size: 18, italics: true })] }));
        children.push(new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({ children: section.data.headers.map((h: string) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, size: 18 })] })] })) }),
            ...section.data.rows.map((row: string[]) => new TableRow({ children: row.map((cell: string) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: cell, size: 16 })] })] })) })),
          ],
        }));
      } else if (section.type === "list" && section.data?.items) {
        section.data.items.forEach((item: any) => {
          children.push(new Paragraph({ children: [new TextRun({ text: `[${item.level}] ${item.title}`, bold: true, size: 18 })] }));
          children.push(new Paragraph({ children: [new TextRun({ text: `Action: ${item.action}`, size: 16 })] }));
        });
      }
      children.push(new Paragraph({ text: "" }));
    }
    const doc = new Document({ sections: [{ children }] });
    const blob = await Packer.toBlob(doc);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `INSA_${r.type}_${r.company}.docx`;
    link.click();
  };

  if (loading) return (
    <Layout>
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-muted-foreground text-sm animate-pulse">Loading reports...</p>
      </div>
    </Layout>
  );
  if (!session) return null;

  return (
    <Layout>
      <div className="max-w-[1100px] mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-foreground flex items-center gap-3">
              <BarChart3 className="w-8 h-8 text-primary" /> Reports
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              AI-generated reports — select a type to generate, read, and download.
            </p>
          </div>
          <button onClick={fetchData} className="flex items-center gap-2 px-4 py-2 bg-card border border-border rounded-xl text-sm font-bold hover:bg-muted transition-all">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>

        {/* Report type legend */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(Object.entries(REPORT_META) as [ReportType, typeof REPORT_META[ReportType]][]).map(([type, meta]) => (
            <div key={type} className={`flex items-start gap-3 p-4 rounded-2xl border ${meta.border} ${meta.bg} ${!canAccess(type) ? "opacity-40" : ""}`}>
              <div className={`p-2 rounded-xl border ${meta.border} shrink-0`}>
                <meta.Icon className={`w-4 h-4 ${meta.color}`} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className={`text-xs font-black ${meta.color}`}>{meta.label}</p>
                  {!canAccess(type) && <Lock className="w-3 h-3 text-muted-foreground" />}
                </div>
                <p className="text-[10px] text-muted-foreground/60 font-bold uppercase tracking-widest mt-0.5">{meta.audience}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search organization..."
            className="w-full bg-card border border-border rounded-xl pl-10 pr-4 h-10 text-sm outline-none focus:ring-2 focus:ring-primary/30" />
        </div>

        {/* Assessment list */}
        {filtered.length === 0 ? (
          <div className="bg-card border-2 border-dashed border-border rounded-2xl p-16 text-center">
            <FileText className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-30" />
            <p className="font-black text-foreground">No assessments found</p>
            <p className="text-muted-foreground text-sm mt-1">Run an analysis first to generate reports.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((a, i) => {
              const c = {
                critical: a.analyses.filter((x: any) => x.riskLevel === "CRITICAL").length,
                high:     a.analyses.filter((x: any) => x.riskLevel === "HIGH").length,
                total:    a.analyses.length,
              };
              return (
                <motion.div key={a._id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                  className="bg-card border border-border rounded-2xl overflow-hidden">

                  {/* Card header */}
                  <div className="flex items-center gap-4 p-5 border-b border-border/50">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-black text-foreground text-base leading-none">{a.company}</p>
                      <div className="flex items-center gap-3 mt-1 flex-wrap">
                        <span className="text-[10px] text-muted-foreground flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(a.date).toLocaleDateString()}</span>
                        <span className="text-[10px] text-muted-foreground flex items-center gap-1"><ShieldCheck className="w-3 h-3" />{a.category}</span>
                        <span className="text-[10px] text-muted-foreground">{c.total} risks</span>
                        {c.critical > 0 && <span className="text-[10px] text-red-400 font-black">{c.critical} critical</span>}
                      </div>
                    </div>
                  </div>

                  {/* Report type buttons */}
                  <div className="divide-y divide-border/30">
                    {(Object.entries(REPORT_META) as [ReportType, typeof REPORT_META[ReportType]][]).map(([type, meta]) => {
                      const accessible = canAccess(type);
                      const key = `${a._id}-${type}`;
                      const isGenerating = generating === key;
                      return (
                        <div key={type} className={`flex items-center justify-between gap-4 px-5 py-3 ${!accessible ? "opacity-40" : ""}`}>
                          <div className="flex items-center gap-3">
                            <div className={`p-1.5 rounded-lg border ${meta.border} ${meta.bg}`}>
                              <meta.Icon className={`w-3.5 h-3.5 ${meta.color}`} />
                            </div>
                            <div>
                              <p className="text-xs font-black text-foreground">{meta.label} Report</p>
                              <p className="text-[10px] text-muted-foreground">{meta.audience}</p>
                            </div>
                          </div>
                          <button
                            disabled={!accessible || isGenerating}
                            onClick={() => generateReport(a, type)}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all border ${
                              accessible
                                ? `${meta.bg} ${meta.border} ${meta.color} hover:scale-105 active:scale-95`
                                : "bg-muted border-border text-muted-foreground cursor-not-allowed"
                            }`}
                          >
                            {isGenerating ? (
                              <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating...</>
                            ) : (
                              <><ChevronRight className="w-3.5 h-3.5" /> Generate & Read</>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Report Reader Modal ── */}
      <AnimatePresence>
        {openReport && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setOpenReport(null)}>
            <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }}
              onClick={e => e.stopPropagation()}
              className="bg-card border border-border rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">

              {/* Modal header */}
              {(() => {
                const meta = REPORT_META[openReport.report.type];
                return (
                  <div className={`flex items-center justify-between px-6 py-4 border-b border-border ${meta.bg}`}>
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-xl border ${meta.border}`}>
                        <meta.Icon className={`w-5 h-5 ${meta.color}`} />
                      </div>
                      <div>
                        <p className="font-black text-foreground">{meta.label} Report — {openReport.report.company}</p>
                        <p className="text-[10px] text-muted-foreground">{openReport.report.category} · {new Date(openReport.report.date).toLocaleDateString()} · AI Generated</p>
                      </div>
                    </div>
                    <button onClick={() => setOpenReport(null)} className="p-2 hover:bg-muted rounded-xl transition-all">
                      <X className="w-4 h-4 text-muted-foreground" />
                    </button>
                  </div>
                );
              })()}

              {/* Modal body */}
              <div className="overflow-y-auto flex-1 p-6">
                <ReportViewer report={openReport.report} />
              </div>

              {/* Modal footer */}
              <div className="px-6 py-4 border-t border-border bg-muted/10 flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black uppercase text-muted-foreground tracking-widest mr-2">Export as:</span>
                {(["PDF", "XL", "PPT", "DOC"] as ExportFmt[]).map(fmt => (
                  <button key={fmt} onClick={() => exportReport(fmt)}
                    className="flex items-center gap-1.5 px-4 py-2 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 rounded-xl text-xs font-black transition-all hover:scale-105">
                    <Download className="w-3.5 h-3.5" /> {fmt}
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Layout>
  );
}

// ── Report Viewer ─────────────────────────────────────────────────────────────
function ReportViewer({ report }: { report: GeneratedReport }) {
  const meta = REPORT_META[report.type];

  return (
    <div className="space-y-8 max-w-4xl mx-auto">

      {/* Executive Summary */}
      <div className={`p-6 rounded-2xl border ${meta.border} ${meta.bg}`}>
        <p className={`text-[10px] font-black uppercase tracking-widest mb-3 ${meta.color}`}>Executive Summary</p>
        <p className="text-sm text-foreground leading-relaxed font-medium">{report.executiveSummary}</p>
      </div>

      {/* Sections */}
      {report.sections.map((section, i) => (
        <motion.div key={i} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
          className="space-y-4">

          {/* Section title */}
          <div className="flex items-center gap-3">
            <div className={`w-1 h-6 rounded-full ${meta.color.replace("text-", "bg-")}`} />
            <h3 className="font-black text-foreground text-base">{section.title}</h3>
          </div>

          {/* Paragraph */}
          {section.type === "paragraph" && (
            <div className="bg-muted/10 border border-border/50 rounded-xl p-5">
              <p className="text-sm text-foreground/85 leading-relaxed">{section.content}</p>
            </div>
          )}

          {/* Chart section */}
          {section.type === "chart" && (
            <div className="bg-muted/10 border border-border/50 rounded-xl p-5">
              <p className="text-xs text-muted-foreground mb-4 italic">{section.content}</p>
              {section.data?.chartType === "pie" && (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={report.chartData.riskDistribution} dataKey="value" nameKey="name"
                        cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={3}>
                        {report.chartData.riskDistribution.map((d, idx) => <Cell key={idx} fill={d.color} />)}
                      </Pie>
                      <Tooltip formatter={(v, n) => [v, n]} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
              {section.data?.chartType === "bar" && report.chartData.riskByLevel && (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.chartData.riskByLevel} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                      <XAxis dataKey="level" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="critical" fill="#ef4444" radius={[4,4,0,0]} />
                      <Bar dataKey="high"     fill="#f97316" radius={[4,4,0,0]} />
                      <Bar dataKey="medium"   fill="#eab308" radius={[4,4,0,0]} />
                      <Bar dataKey="low"      fill="#22c55e" radius={[4,4,0,0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
              {section.data?.chartType === "scoreBar" && report.chartData.scoreDistribution && (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.chartData.scoreDistribution} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                      <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4,4,0,0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}

          {/* Table */}
          {section.type === "table" && section.data?.rows && (
            <div className="bg-muted/10 border border-border/50 rounded-xl overflow-hidden">
              {section.content && (
                <p className="text-xs text-muted-foreground italic px-4 pt-4 pb-2">{section.content}</p>
              )}
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      {section.data.headers.map((h: string, idx: number) => (
                        <th key={idx} className="px-4 py-3 text-left font-black text-muted-foreground uppercase tracking-widest text-[9px]">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {section.data.rows.map((row: string[], ri: number) => (
                      <tr key={ri} className="border-b border-border/30 hover:bg-muted/20 transition-colors">
                        {row.map((cell: string, ci: number) => (
                          <td key={ci} className={`px-4 py-3 text-foreground/80 leading-snug ${
                            ci === 1 && Object.keys(LEVEL_BADGE).includes(cell)
                              ? `font-black text-[10px] uppercase` : ""
                          }`}>
                            {ci === 1 && Object.keys(LEVEL_BADGE).includes(cell) ? (
                              <span className={`px-2 py-0.5 rounded-full border text-[9px] ${LEVEL_BADGE[cell] || ""}`}>{cell}</span>
                            ) : cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* List */}
          {section.type === "list" && section.data?.items && (
            <div className="space-y-2">
              {section.content && <p className="text-xs text-muted-foreground italic">{section.content}</p>}
              {section.data.items.map((item: any, idx: number) => (
                <div key={idx} className="bg-muted/10 border border-border/50 rounded-xl p-4 flex items-start gap-3">
                  <span className={`text-[9px] font-black uppercase px-2 py-1 rounded-full border shrink-0 mt-0.5 ${LEVEL_BADGE[item.level] || ""}`}>
                    {item.level}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-foreground leading-snug">{item.title}</p>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{item.action}</p>
                  </div>
                  <span className="text-[10px] font-black text-muted-foreground shrink-0">Score: {item.score}</span>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      ))}

      {/* Footer */}
      <div className="pt-4 border-t border-border/50 flex items-center justify-between text-[10px] text-muted-foreground/50">
        <span>INSA — Cyber Security Risk Analysis & Reporting System (CSRARS)</span>
        <span>Generated {new Date(report.generatedAt).toLocaleString()}</span>
      </div>
    </div>
  );
}
