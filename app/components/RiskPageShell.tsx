"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Building2, Calendar, RefreshCw, X, ChevronDown, Search } from "lucide-react";
import { Drawer } from "vaul";
import { toast } from "sonner";
import Layout from "./Layout";
import { ProcessedAssessment, QuestionAnalysis } from "./useRiskData";

// ─── Shared filter bar ────────────────────────────────────────────────────────
export function RiskFilterBar({
  companyFilter, setCompanyFilter,
  dateFilter, setDateFilter,
  availableCompanies, availableDates,
  onRefresh,
}: {
  companyFilter: string; setCompanyFilter: (v: string) => void;
  dateFilter: string; setDateFilter: (v: string) => void;
  availableCompanies: string[]; availableDates: string[];
  onRefresh: () => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row gap-3 items-end bg-card border border-border rounded-2xl p-4">
      <div className="flex flex-col gap-1 flex-1">
        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
          <Building2 className="w-3 h-3" /> Organization
        </label>
        <select
          value={companyFilter}
          onChange={(e) => setCompanyFilter(e.target.value)}
          className="bg-muted/30 border border-border/60 rounded-xl px-3 h-10 text-sm font-medium outline-none focus:ring-2 focus:ring-primary/30 appearance-none"
        >
          <option value="">All Organizations</option>
          {availableCompanies.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-1 flex-1">
        <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
          <Calendar className="w-3 h-3" /> Period
        </label>
        <select
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="bg-muted/30 border border-border/60 rounded-xl px-3 h-10 text-sm font-medium outline-none focus:ring-2 focus:ring-primary/30 appearance-none"
        >
          <option value="">All Periods</option>
          {availableDates.map((d) => <option key={d} value={d}>{new Date(d).toLocaleDateString()}</option>)}
        </select>
      </div>
      <button
        onClick={onRefresh}
        className="flex items-center gap-2 px-4 h-10 bg-secondary border border-border rounded-xl text-xs font-bold hover:bg-secondary/80 transition-all shrink-0"
      >
        <RefreshCw className="w-3.5 h-3.5" /> Refresh
      </button>
    </div>
  );
}

// ─── Risk level badge ─────────────────────────────────────────────────────────
export function RiskBadge({ level }: { level: string }) {
  const map: Record<string, string> = {
    critical: "bg-red-500/15 text-red-400 border-red-500/30",
    high: "bg-orange-500/15 text-orange-400 border-orange-500/30",
    medium: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
    low: "bg-green-500/15 text-green-400 border-green-500/30",
    very_low: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  };
  const cls = map[(level || "").toLowerCase()] || "bg-muted text-muted-foreground border-border";
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wider ${cls}`}>
      {level || "Unknown"}
    </span>
  );
}

// ─── Score bar ────────────────────────────────────────────────────────────────
export function ScoreBar({ value, max = 5, color }: { value: number; max?: number; color: string }) {
  return (
    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${Math.min(100, (value / max) * 100)}%` }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className={`h-full rounded-full ${color}`}
      />
    </div>
  );
}

// ─── Assessment card (list item) ──────────────────────────────────────────────
export function AssessmentListCard({
  assessment,
  onClick,
  accent,
  subtitle,
}: {
  assessment: ProcessedAssessment;
  onClick: () => void;
  accent: string;
  subtitle: string;
}) {
  const critical = assessment.analyses.filter(a => a.riskLevel?.toLowerCase() === "critical").length;
  const high = assessment.analyses.filter(a => a.riskLevel?.toLowerCase() === "high").length;
  const total = assessment.analyses.length;

  return (
    <motion.div
      whileHover={{ y: -2 }}
      onClick={onClick}
      className="bg-card border border-border rounded-2xl p-5 cursor-pointer hover:border-primary/40 hover:shadow-lg transition-all group"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="font-black text-foreground text-base leading-tight truncate group-hover:text-primary transition-colors">
            {assessment.company || "Unknown"}
          </p>
          <p className="text-[10px] text-muted-foreground mt-0.5 uppercase tracking-widest">{assessment.category}</p>
          <p className="text-[10px] text-muted-foreground mt-1">{new Date(assessment.date).toLocaleDateString()}</p>
        </div>
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <span className={`text-[9px] font-black uppercase px-2 py-1 rounded-full border ${accent}`}>{subtitle}</span>
          <span className="text-[10px] text-muted-foreground">{total} items</span>
        </div>
      </div>
      <div className="flex items-center gap-3 mt-3">
        {critical > 0 && <span className="text-[9px] font-black text-red-400 bg-red-500/10 px-2 py-0.5 rounded-full">{critical} critical</span>}
        {high > 0 && <span className="text-[9px] font-black text-orange-400 bg-orange-500/10 px-2 py-0.5 rounded-full">{high} high</span>}
        <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden flex ml-auto">
          {total > 0 && <>
            <div className="h-full bg-red-500" style={{ width: `${(critical / total) * 100}%` }} />
            <div className="h-full bg-orange-500" style={{ width: `${(high / total) * 100}%` }} />
          </>}
        </div>
      </div>
    </motion.div>
  );
}

// ─── Shared edit drawer ───────────────────────────────────────────────────────
// fields controls which fields are shown — each page passes only what's relevant
export function EditDrawer({
  open, onClose,
  analysis,
  onSave,
  fields: visibleFields = ["likelihood", "impact", "gap", "threat", "mitigation"],
}: {
  open: boolean;
  onClose: () => void;
  analysis: QuestionAnalysis | null;
  onSave: (fields: Partial<QuestionAnalysis>) => Promise<void>;
  fields?: Array<"likelihood" | "impact" | "gap" | "threat" | "mitigation">;
}) {
  const [form, setForm] = useState<Partial<QuestionAnalysis>>({});
  const [saving, setSaving] = useState(false);

  const field = (key: keyof QuestionAnalysis) =>
    (form[key] as string) ?? (analysis?.[key] as string) ?? "";

  const set = (key: keyof QuestionAnalysis, val: string | number) =>
    setForm((p) => ({ ...p, [key]: val }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({ ...analysis, ...form });
      setForm({});
      onClose();
    } catch {
      toast.error("Save failed");
    } finally {
      setSaving(false);
    }
  };

  const show = (f: string) => visibleFields.includes(f as any);

  return (
    <Drawer.Root open={open} onOpenChange={(o) => { if (!o) { setForm({}); onClose(); } }}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]" />
        <Drawer.Content className="bg-card border-l border-border flex flex-col fixed bottom-0 right-0 top-0 w-full md:w-[480px] z-[101] shadow-2xl outline-none">
          <div className="flex items-center justify-between px-6 py-5 border-b border-border">
            <Drawer.Title className="font-black text-lg text-foreground">Edit Risk Item</Drawer.Title>
            <button onClick={onClose} className="p-2 hover:bg-muted rounded-xl transition-all">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {analysis && (
              <div className="bg-muted/20 rounded-xl p-4 border border-border/50">
                <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest mb-1">Question</p>
                <p className="text-sm text-foreground font-medium leading-relaxed">{analysis.question}</p>
              </div>
            )}

            {(show("likelihood") || show("impact")) && (
              <div className="grid grid-cols-2 gap-4">
                {show("likelihood") && (
                  <EditField label="Likelihood (1-5)">
                    <input type="number" min={1} max={5} value={field("likelihood")}
                      onChange={(e) => set("likelihood", Number(e.target.value))}
                      className="w-full bg-muted/30 border border-border rounded-xl px-3 py-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-primary/30" />
                  </EditField>
                )}
                {show("impact") && (
                  <EditField label="Impact (1-5)">
                    <input type="number" min={1} max={5} value={field("impact")}
                      onChange={(e) => set("impact", Number(e.target.value))}
                      className="w-full bg-muted/30 border border-border rounded-xl px-3 py-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-primary/30" />
                  </EditField>
                )}
              </div>
            )}

            {show("gap") && (
              <EditField label="Gap">
                <textarea value={field("gap")} onChange={(e) => set("gap", e.target.value)} rows={3}
                  className="w-full bg-muted/30 border border-border rounded-xl px-3 py-2.5 text-sm font-medium outline-none focus:ring-2 focus:ring-primary/30 resize-none" />
              </EditField>
            )}
            {show("threat") && (
              <EditField label="Threat">
                <textarea value={field("threat")} onChange={(e) => set("threat", e.target.value)} rows={3}
                  className="w-full bg-muted/30 border border-border rounded-xl px-3 py-2.5 text-sm font-medium outline-none focus:ring-2 focus:ring-primary/30 resize-none" />
              </EditField>
            )}
            {show("mitigation") && (
              <EditField label="Mitigation">
                <textarea value={field("mitigation")} onChange={(e) => set("mitigation", e.target.value)} rows={4}
                  className="w-full bg-muted/30 border border-emerald-500/40 rounded-xl px-3 py-2.5 text-sm font-medium outline-none focus:ring-2 focus:ring-emerald-500/30 resize-none" />
              </EditField>
            )}
          </div>

          <div className="p-6 border-t border-border flex gap-3">
            <button onClick={onClose} className="flex-1 h-12 rounded-xl border border-border text-sm font-bold text-muted-foreground hover:bg-muted transition-all">
              Cancel
            </button>
            <button onClick={handleSave} disabled={saving}
              className="flex-[2] h-12 bg-primary text-primary-foreground rounded-xl text-sm font-black shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2">
              {saving ? <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" /> : "Save Changes"}
            </button>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

function EditField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

// ─── Loading state ────────────────────────────────────────────────────────────
export function RiskPageLoading() {
  return (
    <Layout>
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-muted-foreground text-sm font-medium animate-pulse">Loading...</p>
      </div>
    </Layout>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────
export function RiskPageEmpty() {
  return (
    <div className="bg-card border-2 border-dashed border-border rounded-2xl p-16 text-center">
      <Search className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-30" />
      <p className="font-black text-foreground">No assessments found</p>
      <p className="text-muted-foreground text-sm mt-1">Adjust filters or run a new analysis.</p>
    </div>
  );
}
