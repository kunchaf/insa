"use client";

/**
 * Risk Evaluation — how bad is it?
 * Shows: likelihood, impact, risk score, risk level with visual metrics.
 * No Q&A text, no mitigation — purely quantitative assessment.
 */

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BarChart3, X, ChevronRight, TrendingUp, Activity } from "lucide-react";
import { toast } from "sonner";
import Layout from "../components/Layout";
import { useRiskData } from "../components/useRiskData";
import {
  RiskFilterBar, RiskBadge, ScoreBar, AssessmentListCard,
  EditDrawer, RiskPageLoading, RiskPageEmpty,
} from "../components/RiskPageShell";
import type { ProcessedAssessment, QuestionAnalysis } from "../components/useRiskData";

const SCORE_COLOR = (s: number) =>
  s >= 16 ? "bg-red-500" : s >= 9 ? "bg-orange-500" : s >= 4 ? "bg-yellow-400" : "bg-green-500";

export default function RiskEvaluationPage() {
  const {
    session, status, loading,
    assessments, companyFilter, setCompanyFilter,
    dateFilter, setDateFilter,
    availableCompanies, availableDates,
    fetchAssessments, saveEdit,
  } = useRiskData();

  const [selected, setSelected] = useState<ProcessedAssessment | null>(null);
  const [editItem, setEditItem] = useState<{ assessment: ProcessedAssessment; analysis: QuestionAnalysis; idx: number } | null>(null);
  const [sortBy, setSortBy] = useState<"score" | "likelihood" | "impact">("score");

  if (status === "loading" || loading) return <RiskPageLoading />;
  if (!session) return null;

  const sorted = [...(selected?.analyses ?? [])].sort((a, b) => {
    if (sortBy === "score") return (b.riskScore ?? 0) - (a.riskScore ?? 0);
    if (sortBy === "likelihood") return (b.likelihood ?? 0) - (a.likelihood ?? 0);
    return (b.impact ?? 0) - (a.impact ?? 0);
  });

  return (
    <Layout>
      <div className="max-w-[1400px] mx-auto space-y-6">

        {/* Header */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <BarChart3 className="w-5 h-5 text-orange-500" />
            <span className="text-[10px] font-black uppercase tracking-widest text-orange-500">Step 2 of 4</span>
          </div>
          <h1 className="text-3xl font-black tracking-tight text-foreground">Risk Evaluation</h1>
          <p className="text-muted-foreground text-sm mt-1">Quantitative scoring — likelihood, impact, and risk level per item.</p>
        </div>

        <RiskFilterBar
          companyFilter={companyFilter} setCompanyFilter={setCompanyFilter}
          dateFilter={dateFilter} setDateFilter={setDateFilter}
          availableCompanies={availableCompanies} availableDates={availableDates}
          onRefresh={fetchAssessments}
        />

        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
          {/* Assessment list with score summary */}
          <div className="space-y-3">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground px-1">
              {assessments.length} Assessment{assessments.length !== 1 ? "s" : ""}
            </p>
            {assessments.length === 0 ? <RiskPageEmpty /> : assessments.map(a => {
              const avgScore = a.analyses.length
                ? (a.analyses.reduce((s, x) => s + (x.riskScore ?? 0), 0) / a.analyses.length).toFixed(1)
                : "0";
              return (
                <AssessmentListCard
                  key={a._id}
                  assessment={a}
                  onClick={() => setSelected(a)}
                  accent={selected?._id === a._id ? "bg-orange-500/10 text-orange-400 border-orange-500/30" : "bg-muted text-muted-foreground border-border"}
                  subtitle={`Avg ${avgScore}`}
                />
              );
            })}
          </div>

          {/* Detail panel */}
          <div>
            {!selected ? (
              <div className="h-full flex flex-col items-center justify-center gap-3 bg-card border-2 border-dashed border-border rounded-2xl p-16 text-center">
                <ChevronRight className="w-8 h-8 text-muted-foreground opacity-30" />
                <p className="text-muted-foreground text-sm">Select an assessment to view evaluation scores</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Panel header + summary stats */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-black text-xl text-foreground">{selected.company}</h2>
                    <p className="text-xs text-muted-foreground">{selected.category} · {new Date(selected.date).toLocaleDateString()}</p>
                  </div>
                  <button onClick={() => setSelected(null)} className="p-2 hover:bg-muted rounded-xl transition-all">
                    <X className="w-4 h-4 text-muted-foreground" />
                  </button>
                </div>

                {/* Summary row */}
                <SummaryRow analyses={selected.analyses} />

                {/* Sort controls */}
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Sort by:</span>
                  {(["score", "likelihood", "impact"] as const).map(s => (
                    <button key={s} onClick={() => setSortBy(s)}
                      className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${sortBy === s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}>
                      {s}
                    </button>
                  ))}
                </div>

                {/* Score cards */}
                <div className="space-y-3">
                  <AnimatePresence>
                    {sorted.map((a, idx) => {
                      const score = a.riskScore ?? a.likelihood * a.impact;
                      return (
                        <motion.div
                          key={idx}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.02 }}
                          className="bg-card border border-border rounded-2xl p-5"
                        >
                          <div className="flex items-start justify-between gap-3 mb-4">
                            <p className="text-sm font-bold text-foreground leading-snug flex-1 line-clamp-2">{a.question}</p>
                            <RiskBadge level={a.riskLevel} />
                          </div>

                          {/* Metric grid */}
                          <div className="grid grid-cols-3 gap-3">
                            <MetricBox label="Likelihood" value={a.likelihood ?? 0} max={5} color="bg-blue-500" barColor="bg-blue-500" />
                            <MetricBox label="Impact" value={a.impact ?? 0} max={5} color="bg-purple-500" barColor="bg-purple-500" />
                            <div className="bg-muted/20 rounded-xl p-3 border border-border">
                              <p className="text-[9px] font-black uppercase text-muted-foreground tracking-widest mb-1">Risk Score</p>
                              <p className={`text-2xl font-black ${score >= 16 ? "text-red-400" : score >= 9 ? "text-orange-400" : score >= 4 ? "text-yellow-400" : "text-green-400"}`}>
                                {score}<span className="text-xs text-muted-foreground">/25</span>
                              </p>
                              <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${(score / 25) * 100}%` }}
                                  transition={{ duration: 0.6 }}
                                  className={`h-full rounded-full ${SCORE_COLOR(score)}`}
                                />
                              </div>
                            </div>
                          </div>

                          {a.impactLabel && (
                            <div className="mt-3 flex items-center gap-2">
                              <Activity className="w-3 h-3 text-muted-foreground" />
                              <span className="text-[10px] text-muted-foreground">{a.impactLabel}</span>
                            </div>
                          )}

                          <div className="flex justify-end mt-3">
                            <button
                              onClick={() => setEditItem({ assessment: selected, analysis: a, idx })}
                              className="text-[10px] font-black uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors px-3 py-1.5 rounded-lg hover:bg-primary/5"
                            >
                              Edit Scores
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
        fields={["likelihood", "impact"]}
        onSave={async (fields) => {
          if (!editItem) return;
          const ok = await saveEdit({
            analysisId: editItem.assessment._id,
            level: editItem.analysis.level,
            questionId: Number(editItem.analysis.questionId ?? editItem.idx),
            ...fields,
          });
          if (ok) toast.success("Scores updated"); else toast.error("Save failed");
        }}
      />
    </Layout>
  );
}

function MetricBox({ label, value, max, color, barColor }: { label: string; value: number; max: number; color: string; barColor: string }) {
  return (
    <div className="bg-muted/20 rounded-xl p-3 border border-border">
      <p className="text-[9px] font-black uppercase text-muted-foreground tracking-widest mb-1">{label}</p>
      <p className={`text-2xl font-black text-foreground`}>{value}<span className="text-xs text-muted-foreground">/{max}</span></p>
      <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${(value / max) * 100}%` }}
          transition={{ duration: 0.6 }}
          className={`h-full rounded-full ${barColor}`}
        />
      </div>
    </div>
  );
}

function SummaryRow({ analyses }: { analyses: QuestionAnalysis[] }) {
  const counts = useMemo(() => {
    const c = { critical: 0, high: 0, medium: 0, low: 0 };
    analyses.forEach(a => {
      const l = (a.riskLevel || "").toLowerCase();
      if (l === "critical") c.critical++;
      else if (l === "high") c.high++;
      else if (l === "medium") c.medium++;
      else c.low++;
    });
    return c;
  }, [analyses]);

  const avgScore = analyses.length
    ? (analyses.reduce((s, a) => s + (a.riskScore ?? 0), 0) / analyses.length).toFixed(1)
    : "0";

  return (
    <div className="grid grid-cols-5 gap-3">
      {[
        { label: "Avg Score", value: avgScore, cls: "text-foreground" },
        { label: "Critical", value: counts.critical, cls: "text-red-400" },
        { label: "High", value: counts.high, cls: "text-orange-400" },
        { label: "Medium", value: counts.medium, cls: "text-yellow-400" },
        { label: "Low", value: counts.low, cls: "text-green-400" },
      ].map(({ label, value, cls }) => (
        <div key={label} className="bg-card border border-border rounded-xl p-3 text-center">
          <p className={`text-xl font-black ${cls}`}>{value}</p>
          <p className="text-[9px] font-black uppercase text-muted-foreground tracking-widest mt-0.5">{label}</p>
        </div>
      ))}
    </div>
  );
}
