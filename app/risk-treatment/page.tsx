"use client";

/**
 * Risk Treatment — what to do about it
 * Shows: mitigation plan per risk, grouped by priority (critical first).
 * No Q&A, no raw scores — action-oriented view.
 */

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldCheck, X, ChevronRight, CheckCircle2, Circle, Filter } from "lucide-react";
import { toast } from "sonner";
import Layout from "../components/Layout";
import { useRiskData } from "../components/useRiskData";
import {
  RiskFilterBar, RiskBadge, AssessmentListCard,
  EditDrawer, RiskPageLoading, RiskPageEmpty,
} from "../components/RiskPageShell";
import type { ProcessedAssessment, QuestionAnalysis } from "../components/useRiskData";

const LEVEL_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3, very_low: 4 };

export default function RiskTreatmentPage() {
  const {
    session, status, loading,
    assessments, companyFilter, setCompanyFilter,
    dateFilter, setDateFilter,
    availableCompanies, availableDates,
    fetchAssessments, saveEdit,
  } = useRiskData();

  const [selected, setSelected] = useState<ProcessedAssessment | null>(null);
  const [editItem, setEditItem] = useState<{ assessment: ProcessedAssessment; analysis: QuestionAnalysis; idx: number } | null>(null);
  const [levelFilter, setLevelFilter] = useState<string>("all");
  const [acknowledged, setAcknowledged] = useState<Set<string>>(new Set());

  if (status === "loading" || loading) return <RiskPageLoading />;
  if (!session) return null;

  const toggleAck = (key: string) =>
    setAcknowledged(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });

  const filteredItems = useMemo(() => {
    if (!selected) return [];
    return [...selected.analyses]
      .filter(a => levelFilter === "all" || a.riskLevel?.toLowerCase() === levelFilter)
      .sort((a, b) => (LEVEL_ORDER[a.riskLevel?.toLowerCase()] ?? 5) - (LEVEL_ORDER[b.riskLevel?.toLowerCase()] ?? 5));
  }, [selected, levelFilter]);

  const mitigationCoverage = selected
    ? Math.round((selected.analyses.filter(a => a.mitigation?.trim()).length / (selected.analyses.length || 1)) * 100)
    : 0;

  return (
    <Layout>
      <div className="max-w-[1400px] mx-auto space-y-6">

        {/* Header */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <ShieldCheck className="w-5 h-5 text-emerald-500" />
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500">Step 3 of 4</span>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-foreground">Risk Treatment</h1>
          <p className="text-muted-foreground text-sm mt-1">Action plans — mitigation strategies sorted by priority.</p>
        </div>

        <RiskFilterBar
          companyFilter={companyFilter} setCompanyFilter={setCompanyFilter}
          dateFilter={dateFilter} setDateFilter={setDateFilter}
          availableCompanies={availableCompanies} availableDates={availableDates}
          onRefresh={fetchAssessments}
        />

        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
          {/* Assessment list */}
          <div className="space-y-3">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground px-1">
              {assessments.length} Assessment{assessments.length !== 1 ? "s" : ""}
            </p>
            {assessments.length === 0 ? <RiskPageEmpty /> : assessments.map(a => {
              const covered = a.analyses.filter(x => x.mitigation?.trim()).length;
              return (
                <AssessmentListCard
                  key={a._id}
                  assessment={a}
                  onClick={() => setSelected(a)}
                  accent={selected?._id === a._id ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" : "bg-muted text-muted-foreground border-border"}
                  subtitle={`${covered}/${a.analyses.length} treated`}
                />
              );
            })}
          </div>

          {/* Detail panel */}
          <div>
            {!selected ? (
              <div className="h-full flex flex-col items-center justify-center gap-3 bg-card border-2 border-dashed border-border rounded-2xl p-16 text-center">
                <ChevronRight className="w-8 h-8 text-muted-foreground opacity-30" />
                <p className="text-muted-foreground text-sm">Select an assessment to view treatment plans</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Panel header */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-black text-xl text-foreground">{selected.company}</h2>
                    <p className="text-xs text-muted-foreground">{selected.category} · {new Date(selected.date).toLocaleDateString()}</p>
                  </div>
                  <button onClick={() => setSelected(null)} className="p-2 hover:bg-muted rounded-xl transition-all">
                    <X className="w-4 h-4 text-muted-foreground" />
                  </button>
                </div>

                {/* Coverage bar */}
                <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-4">
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Mitigation Coverage</span>
                      <span className="text-sm font-black text-emerald-400">{mitigationCoverage}%</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${mitigationCoverage}%` }}
                        transition={{ duration: 0.8 }}
                        className="h-full bg-emerald-500 rounded-full"
                      />
                    </div>
                  </div>
                  <div className="text-center shrink-0">
                    <p className="text-2xl font-black text-foreground">{acknowledged.size}</p>
                    <p className="text-[9px] font-black uppercase text-muted-foreground tracking-widest">Acknowledged</p>
                  </div>
                </div>

                {/* Level filter */}
                <div className="flex items-center gap-2 flex-wrap">
                  <Filter className="w-3.5 h-3.5 text-muted-foreground" />
                  {["all", "critical", "high", "medium", "low"].map(l => (
                    <button key={l} onClick={() => setLevelFilter(l)}
                      className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${levelFilter === l ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}>
                      {l}
                    </button>
                  ))}
                </div>

                {/* Treatment cards — mitigation is the hero */}
                <div className="space-y-3">
                  <AnimatePresence>
                    {filteredItems.map((a, idx) => {
                      const key = `${selected._id}-${idx}`;
                      const isAcked = acknowledged.has(key);
                      return (
                        <motion.div
                          key={idx}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.02 }}
                          className={`bg-card border rounded-2xl p-5 transition-all ${isAcked ? "border-emerald-500/30 bg-emerald-500/5" : "border-border"}`}
                        >
                          <div className="flex items-start justify-between gap-3 mb-3">
                            <p className="text-sm font-bold text-foreground leading-snug flex-1 line-clamp-2">{a.question}</p>
                            <div className="flex items-center gap-2 shrink-0">
                              <RiskBadge level={a.riskLevel} />
                              <button onClick={() => toggleAck(key)} className="p-1 hover:bg-muted rounded-lg transition-all">
                                {isAcked
                                  ? <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                  : <Circle className="w-4 h-4 text-muted-foreground" />}
                              </button>
                            </div>
                          </div>

                          {/* Mitigation — the main content */}
                          {a.mitigation?.trim() ? (
                            <div className="bg-emerald-500/8 border border-emerald-500/20 rounded-xl p-4">
                              <p className="text-[10px] font-black uppercase text-emerald-400 tracking-widest mb-2 flex items-center gap-1.5">
                                <ShieldCheck className="w-3 h-3" /> Treatment Plan
                              </p>
                              <p className="text-sm text-foreground/85 leading-relaxed">{a.mitigation}</p>
                            </div>
                          ) : (
                            <div className="bg-muted/20 border border-dashed border-border rounded-xl p-4 text-center">
                              <p className="text-xs text-muted-foreground">No treatment plan defined yet</p>
                            </div>
                          )}

                          <div className="flex justify-end mt-3">
                            <button
                              onClick={() => setEditItem({ assessment: selected, analysis: a, idx })}
                              className="text-[10px] font-black uppercase tracking-widest text-muted-foreground hover:text-emerald-400 transition-colors px-3 py-1.5 rounded-lg hover:bg-emerald-500/5"
                            >
                              Edit Plan
                            </button>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <EditDrawer
        open={!!editItem}
        onClose={() => setEditItem(null)}
        analysis={editItem?.analysis ?? null}
        fields={["mitigation"]}
        onSave={async (fields) => {
          if (!editItem) return;
          const ok = await saveEdit({
            analysisId: editItem.assessment._id,
            level: editItem.analysis.level,
            questionId: Number(editItem.analysis.questionId ?? editItem.idx),
            ...fields,
          });
          if (ok) toast.success("Treatment plan saved"); else toast.error("Save failed");
        }}
      />
    </Layout>
  );
}
