"use client";

/**
 * Risk Identification — what was found
 * Shows: question asked, answer given, identified gap, and the threat it exposes.
 * No scores, no mitigation — that's for other pages.
 */

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, AlertCircle, X, ChevronRight, FileSearch } from "lucide-react";
import { toast } from "sonner";
import Layout from "../components/Layout";
import { useRiskData } from "../components/useRiskData";
import {
  RiskFilterBar, RiskBadge, AssessmentListCard,
  EditDrawer, RiskPageLoading, RiskPageEmpty,
} from "../components/RiskPageShell";
import type { ProcessedAssessment, QuestionAnalysis } from "../components/useRiskData";

export default function RiskIdentificationPage() {
  const {
    session, status, loading,
    assessments, companyFilter, setCompanyFilter,
    dateFilter, setDateFilter,
    availableCompanies, availableDates,
    fetchAssessments, saveEdit,
  } = useRiskData();

  const [selected, setSelected] = useState<ProcessedAssessment | null>(null);
  const [editItem, setEditItem] = useState<{ assessment: ProcessedAssessment; analysis: QuestionAnalysis; idx: number } | null>(null);
  const [search, setSearch] = useState("");

  if (status === "loading" || loading) return <RiskPageLoading />;
  if (!session) return null;

  const filteredAnalyses = selected?.analyses.filter(a =>
    !search || a.question.toLowerCase().includes(search.toLowerCase()) || a.gap?.toLowerCase().includes(search.toLowerCase())
  ) ?? [];

  return (
    <Layout>
      <div className="max-w-[1400px] mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <FileSearch className="w-5 h-5 text-primary" />
              <span className="text-[10px] font-black uppercase tracking-widest text-primary">Step 1 of 4</span>
            </div>
            <h1 className="text-3xl font-black tracking-tight text-foreground">Risk Identification</h1>
            <p className="text-muted-foreground text-sm mt-1">What risks were found — questions, answers, and identified gaps.</p>
          </div>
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
            {assessments.length === 0 ? <RiskPageEmpty /> : assessments.map(a => (
              <AssessmentListCard
                key={a._id}
                assessment={a}
                onClick={() => { setSelected(a); setSearch(""); }}
                accent={selected?._id === a._id ? "bg-primary/10 text-primary border-primary/30" : "bg-muted text-muted-foreground border-border"}
                subtitle="Identified"
              />
            ))}
          </div>

          {/* Detail panel */}
          <div>
            {!selected ? (
              <div className="h-full flex flex-col items-center justify-center gap-3 bg-card border-2 border-dashed border-border rounded-2xl p-16 text-center">
                <ChevronRight className="w-8 h-8 text-muted-foreground opacity-30" />
                <p className="text-muted-foreground text-sm">Select an assessment to view identified risks</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Panel header */}
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-black text-xl text-foreground">{selected.company}</h2>
                    <p className="text-xs text-muted-foreground">{selected.category} · {new Date(selected.date).toLocaleDateString()}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                      <input
                        value={search} onChange={e => setSearch(e.target.value)}
                        placeholder="Search gaps..."
                        className="bg-muted/30 border border-border rounded-xl pl-9 pr-3 h-9 text-sm outline-none focus:ring-2 focus:ring-primary/30 w-48"
                      />
                    </div>
                    <button onClick={() => setSelected(null)} className="p-2 hover:bg-muted rounded-xl transition-all">
                      <X className="w-4 h-4 text-muted-foreground" />
                    </button>
                  </div>
                </div>

                {/* Risk items — focused on Q&A + Gap + Threat */}
                <div className="space-y-3">
                  <AnimatePresence>
                    {filteredAnalyses.map((a, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.03 }}
                        className="bg-card border border-border rounded-2xl p-5 space-y-4"
                      >
                        {/* Question + badge */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1">
                            <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest mb-1">Q{idx + 1}</p>
                            <p className="text-sm font-bold text-foreground leading-relaxed">{a.question}</p>
                          </div>
                          <RiskBadge level={a.riskLevel} />
                        </div>

                        {/* Answer */}
                        <div className="bg-muted/20 rounded-xl p-3 border-l-2 border-primary/40">
                          <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest mb-1">Answer</p>
                          <p className="text-sm text-foreground/80 leading-relaxed">{a.answer || "—"}</p>
                        </div>

                        {/* Gap — the core of identification */}
                        {a.gap && (
                          <div className="bg-red-500/5 rounded-xl p-3 border border-red-500/15">
                            <p className="text-[10px] font-black uppercase text-red-400 tracking-widest mb-1 flex items-center gap-1.5">
                              <AlertCircle className="w-3 h-3" /> Identified Gap
                            </p>
                            <p className="text-sm text-foreground/80 leading-relaxed">{a.gap}</p>
                          </div>
                        )}

                        {/* Threat exposed */}
                        {a.threat && (
                          <div className="bg-orange-500/5 rounded-xl p-3 border border-orange-500/15">
                            <p className="text-[10px] font-black uppercase text-orange-400 tracking-widest mb-1">Threat Exposed</p>
                            <p className="text-sm text-foreground/80 leading-relaxed">{a.threat}</p>
                          </div>
                        )}

                        <div className="flex justify-end">
                          <button
                            onClick={() => setEditItem({ assessment: selected, analysis: a, idx })}
                            className="text-[10px] font-black uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors px-3 py-1.5 rounded-lg hover:bg-primary/5"
                          >
                            Edit
                          </button>
                        </div>
                      </motion.div>
                    ))}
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
        fields={["gap", "threat"]}
        onSave={async (fields) => {
          if (!editItem) return;
          const ok = await saveEdit({
            analysisId: editItem.assessment._id,
            level: editItem.analysis.level,
            questionId: Number(editItem.analysis.questionId ?? editItem.idx),
            ...fields,
          });
          if (ok) toast.success("Saved"); else toast.error("Save failed");
        }}
      />
    </Layout>
  );
}
