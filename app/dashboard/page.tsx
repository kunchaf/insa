"use client";

import { useEffect, useState, useMemo } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck, AlertTriangle, TrendingUp, BarChart3,
  Building2, Calendar, LayoutDashboard, RefreshCw,
  ListFilter, Search, ChevronDown, Check, Plus, X,
  Grid3X3, BarChart2, PieChart as PieIcon, Activity,
} from "lucide-react";

import Layout from "../components/Layout";
import { RiskCharts, RiskVisualizationData, ChartType, CHART_META } from "../components/RiskCharts";

interface QuestionAnalysis {
  question: string;
  answer: string;
  likelihood: number;
  impact: number;
  riskScore: number;
  riskLevel: string;
  gap: string;
  threat: string;
  mitigation: string;
  impactLabel?: string;
  impactDescription?: string;
  level?: string;
  category?: string;
}

interface ProcessedAssessment {
  _id: string;
  company: string;
  category: string;
  date: string;
  analyses: QuestionAnalysis[];
  riskMatrix: { likelihood: number; impact: number; count: number }[];
}

const RISK_COLORS = {
  critical: "#ef4444",
  high: "#f97316",
  medium: "#eab308",
  low: "#22c55e",
};

const OPTIONAL_CHARTS: ChartType[] = ["bar", "pie", "line", "radar"];

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [processedAssessments, setProcessedAssessments] = useState<ProcessedAssessment[]>([]);
  const [companyFilter, setCompanyFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [availableCompanies, setAvailableCompanies] = useState<string[]>([]);
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  // User-chosen optional charts (max 3, starts empty)
  const [activeCharts, setActiveCharts] = useState<ChartType[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
    else if (status === "authenticated") { refreshData(); setLoading(false); }
  }, [status, router]);

  useEffect(() => {
    if (status !== "authenticated") return;
    let es: EventSource | null = null;
    if (typeof window !== "undefined" && "EventSource" in window) {
      try {
        es = new EventSource("/api/notifications/stream");
        es.addEventListener("analysis", () => fetchProcessedAssessments());
      } catch { es = null; }
    }
    const interval = setInterval(() => { if (!es) fetchProcessedAssessments(); }, 15000);
    return () => { if (es) es.close(); clearInterval(interval); };
  }, [status]);

  const refreshData = () => { fetchProcessedAssessments(); fetchCompanies(); };

  const fetchCompanies = async () => {
    try {
      const res = await fetch("/api/analysis/processed");
      const data = await res.json();
      if (data.success && Array.isArray(data.assessments)) {
        const companies = Array.from(new Set(data.assessments.map((a: any) => a.company).filter(Boolean))) as string[];
        setAvailableCompanies(companies);
      }
    } catch {}
  };

  const fetchProcessedAssessments = async () => {
    try {
      const res = await fetch("/api/analysis/processed");
      const data = await res.json();
      const assessments: ProcessedAssessment[] = data.success && Array.isArray(data.assessments) ? data.assessments : [];
      setProcessedAssessments(assessments);
      const dates = Array.from(new Set(assessments.map(a => a.date).filter(Boolean))).sort() as string[];
      setAvailableDates(dates);
    } catch { setProcessedAssessments([]); setAvailableDates([]); }
  };

  const filteredAssessments = useMemo(() =>
    processedAssessments.filter(item => {
      const matchCompany = !companyFilter || item.company?.toLowerCase() === companyFilter.toLowerCase();
      const matchDate = !dateFilter || item.date === dateFilter;
      return matchCompany && matchDate;
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [processedAssessments, companyFilter, dateFilter]
  );

  const stats = useMemo(() => {
    const counts = { critical: 0, high: 0, medium: 0, low: 0, total: 0 };
    filteredAssessments.forEach(a => {
      a.analyses?.forEach(an => {
        counts.total++;
        const l = (an.riskLevel || "").toLowerCase();
        if (l === "critical") counts.critical++;
        else if (l === "high") counts.high++;
        else if (l === "medium") counts.medium++;
        else if (l === "low" || l === "very_low") counts.low++;
      });
    });
    return counts;
  }, [filteredAssessments]);

  const riskData: RiskVisualizationData[] = useMemo(() => [
    { level: "Critical", count: stats.critical, color: RISK_COLORS.critical },
    { level: "High", count: stats.high, color: RISK_COLORS.high },
    { level: "Medium", count: stats.medium, color: RISK_COLORS.medium },
    { level: "Low", count: stats.low, color: RISK_COLORS.low },
  ].filter(d => d.count > 0), [stats]);

  const flatAssessments = useMemo(() =>
    filteredAssessments.flatMap(a =>
      (a.analyses || []).map(an => ({ ...an, date: a.date, category: a.category }))
    ), [filteredAssessments]
  );

  const addChart = (type: ChartType) => {
    if (activeCharts.includes(type) || activeCharts.length >= 3) return;
    setActiveCharts(prev => [...prev, type]);
    setPickerOpen(false);
  };

  const removeChart = (type: ChartType) => setActiveCharts(prev => prev.filter(c => c !== type));

  const availableToAdd = OPTIONAL_CHARTS.filter(c => !activeCharts.includes(c));

  if (status === "loading" || loading) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground animate-pulse font-medium">Loading Dashboard...</p>
        </div>
      </Layout>
    );
  }

  if (!session) return null;

  return (
    <Layout>
      <div className="max-w-[1600px] mx-auto space-y-8">

        {/* ── Header ── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-3">
              <LayoutDashboard className="w-8 h-8 text-primary" />
              Risk Overview
            </h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Visualize and manage your organization's security posture.
            </p>
          </div>
          <button
            onClick={refreshData}
            className="flex items-center gap-2 px-4 py-2 bg-secondary text-secondary-foreground hover:bg-secondary/80 rounded-xl transition-all active:scale-95 border border-border text-sm font-medium"
          >
            <RefreshCw className="w-4 h-4" />
            Sync Data
          </button>
        </div>

        {/* ── Stats Cards ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Risks" value={stats.total} icon={<ShieldCheck className="w-5 h-5" />} color="bg-blue-500/10 text-blue-500" />
          <StatCard title="Critical" value={stats.critical} icon={<AlertTriangle className="w-5 h-5" />} color="bg-red-500/10 text-red-500" urgent={stats.critical > 0} />
          <StatCard title="High" value={stats.high} icon={<TrendingUp className="w-5 h-5" />} color="bg-orange-500/10 text-orange-500" />
          <StatCard title="Medium" value={stats.medium} icon={<BarChart3 className="w-5 h-5" />} color="bg-yellow-500/10 text-yellow-500" />
        </div>

        {/* ── Filters ── */}
        <div className="bg-card border border-border rounded-[24px] p-5 flex flex-col sm:flex-row gap-4 items-end">
          <div className="flex items-center gap-3 mr-2 shrink-0">
            <ListFilter className="w-4 h-4 text-primary" />
            <span className="text-xs font-black uppercase tracking-widest text-muted-foreground">Filters</span>
          </div>
          <FilterSelect
            label="Organization"
            icon={<Building2 className="w-3.5 h-3.5" />}
            value={companyFilter}
            onChange={setCompanyFilter}
            options={availableCompanies.map(c => ({ value: c, label: c }))}
            placeholder="All Organizations"
          />
          <FilterSelect
            label="Period"
            icon={<Calendar className="w-3.5 h-3.5" />}
            value={dateFilter}
            onChange={setDateFilter}
            options={availableDates.map(d => ({ value: d, label: new Date(d).toLocaleDateString() }))}
            placeholder="All Periods"
          />
          <div className="flex items-center gap-2 ml-auto">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Live</span>
          </div>
        </div>

        {/* ── Charts Area ── */}
        {riskData.length > 0 ? (
          <div className="space-y-6">
            {/* Default: Risk Matrix always shown */}
            <div>
              <SectionLabel color="bg-orange-500" text="Risk Matrix" sub="Always visible — likelihood × impact" />
              <RiskCharts
                data={riskData}
                chartType="heatmap"
                companyName={companyFilter || "All"}
                date={dateFilter}
                assessmentData={flatAssessments}
              />
            </div>

            {/* User-chosen charts */}
            {activeCharts.length > 0 && (
              <div>
                <SectionLabel color="bg-primary" text="Custom Charts" sub="Your selected visualizations" />
                <div className={`grid gap-6 ${activeCharts.length === 1 ? "grid-cols-1" : activeCharts.length === 2 ? "grid-cols-1 xl:grid-cols-2" : "grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3"}`}>
                  <AnimatePresence>
                    {activeCharts.map(type => (
                      <motion.div
                        key={type}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.3 }}
                        className="relative"
                      >
                        <button
                          onClick={() => removeChart(type)}
                          className="absolute top-3 right-3 z-10 w-7 h-7 flex items-center justify-center bg-card border border-border rounded-full text-muted-foreground hover:text-red-500 hover:border-red-500/50 transition-all"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <RiskCharts
                          data={riskData}
                          chartType={type}
                          companyName={companyFilter || "All"}
                          date={dateFilter}
                          assessmentData={flatAssessments}
                        />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            )}

            {/* Add Chart Button */}
            {availableToAdd.length > 0 && (
              <div className="relative">
                <button
                  onClick={() => setPickerOpen(p => !p)}
                  className="flex items-center gap-2 px-5 py-3 bg-card border border-dashed border-border hover:border-primary/50 hover:bg-primary/5 rounded-2xl text-sm font-black text-muted-foreground hover:text-primary transition-all group"
                >
                  <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform" />
                  Add Chart
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${pickerOpen ? "rotate-180" : ""}`} />
                </button>
                <AnimatePresence>
                  {pickerOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="absolute top-full mt-2 left-0 z-50 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden min-w-[220px]"
                    >
                      {availableToAdd.map(type => {
                        const meta = CHART_META[type];
                        return (
                          <button
                            key={type}
                            onClick={() => addChart(type)}
                            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-muted/40 transition-all text-left"
                          >
                            <div className={`p-2 rounded-lg border ${meta.color}`}>{meta.icon}</div>
                            <div>
                              <p className="text-xs font-black text-foreground">{meta.label}</p>
                              <p className="text-[10px] text-muted-foreground">{meta.description}</p>
                            </div>
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-card border-2 border-dashed border-border rounded-[32px] p-24 text-center flex flex-col items-center gap-6"
          >
            <div className="w-20 h-20 bg-muted/50 rounded-full flex items-center justify-center">
              <Search className="w-10 h-10 text-muted-foreground opacity-40" />
            </div>
            <div>
              <h3 className="text-2xl font-black text-foreground">No Data Found</h3>
              <p className="text-muted-foreground mt-2 text-sm">Adjust your filters or sync new assessments.</p>
            </div>
          </motion.div>
        )}

        {/* ── Assessment Inventory ── */}
        {filteredAssessments.length > 0 && (
          <div className="space-y-4">
            <SectionLabel color="bg-green-500" text="Assessment Inventory" sub="Breakdown per registered assessment" />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredAssessments.map(a => <AssessmentCard key={a._id} assessment={a} />)}
            </div>
          </div>
        )}

      </div>
    </Layout>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({ title, value, icon, color, urgent }: { title: string; value: number; icon: React.ReactNode; color: string; urgent?: boolean }) {
  return (
    <motion.div
      whileHover={{ y: -3 }}
      className={`bg-card border border-border rounded-[20px] p-5 flex items-center justify-between shadow-sm transition-all ${urgent ? "ring-2 ring-red-500/40 shadow-red-500/10 shadow-lg" : ""}`}
    >
      <div>
        <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">{title}</p>
        <p className="text-4xl font-black text-foreground tracking-tighter">{value}</p>
      </div>
      <div className={`p-3 rounded-xl ${color}`}>{icon}</div>
    </motion.div>
  );
}

function FilterSelect({ label, icon, value, onChange, options, placeholder }: {
  label: string; icon: React.ReactNode; value: string;
  onChange: (v: string) => void; options: { value: string; label: string }[]; placeholder: string;
}) {
  return (
    <div className="flex flex-col gap-1.5 flex-1 min-w-[160px]">
      <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">{icon}{label}</label>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="bg-muted/30 border border-border/60 rounded-xl px-4 h-11 text-sm font-medium outline-none focus:ring-2 focus:ring-primary/30 transition-all appearance-none cursor-pointer"
      >
        <option value="">{placeholder}</option>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

function SectionLabel({ color, text, sub }: { color: string; text: string; sub: string }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <div className={`w-1.5 h-6 rounded-full ${color}`} />
      <div>
        <p className="text-sm font-black text-foreground">{text}</p>
        <p className="text-[10px] text-muted-foreground">{sub}</p>
      </div>
    </div>
  );
}

function AssessmentCard({ assessment }: { assessment: ProcessedAssessment }) {
  const counts = useMemo(() => {
    const c = { critical: 0, high: 0, medium: 0, low: 0, total: assessment.analyses.length };
    assessment.analyses.forEach(an => {
      const l = (an.riskLevel || "").toLowerCase();
      if (l === "critical") c.critical++;
      else if (l === "high") c.high++;
      else if (l === "medium") c.medium++;
      else if (l === "low" || l === "very_low") c.low++;
    });
    return c;
  }, [assessment]);

  return (
    <motion.div
      whileHover={{ y: -4 }}
      className="bg-card border border-border rounded-[24px] p-6 shadow-sm hover:shadow-xl transition-all"
    >
      <div className="flex items-start justify-between mb-4">
        <h3 className="font-black text-foreground text-lg leading-tight line-clamp-1">{assessment.company}</h3>
        <span className="text-[10px] text-muted-foreground font-medium shrink-0 ml-2">{new Date(assessment.date).toLocaleDateString()}</span>
      </div>
      <div className="grid grid-cols-4 gap-2 mb-4">
        {[
          { label: "Crit", val: counts.critical, cls: "text-red-500 bg-red-500/5 border-red-500/10" },
          { label: "High", val: counts.high, cls: "text-orange-500 bg-orange-500/5 border-orange-500/10" },
          { label: "Med", val: counts.medium, cls: "text-yellow-500 bg-yellow-500/5 border-yellow-500/10" },
          { label: "Low", val: counts.low, cls: "text-green-500 bg-green-500/5 border-green-500/10" },
        ].map(({ label, val, cls }) => (
          <div key={label} className={`flex flex-col items-center py-2 rounded-xl border ${cls}`}>
            <span className="text-lg font-black">{val}</span>
            <span className="text-[9px] font-black uppercase opacity-60">{label}</span>
          </div>
        ))}
      </div>
      <div className="w-full h-2 bg-muted rounded-full overflow-hidden flex">
        {counts.total > 0 && <>
          <div className="h-full bg-red-500 transition-all" style={{ width: `${(counts.critical / counts.total) * 100}%` }} />
          <div className="h-full bg-orange-500 transition-all" style={{ width: `${(counts.high / counts.total) * 100}%` }} />
          <div className="h-full bg-yellow-500 transition-all" style={{ width: `${(counts.medium / counts.total) * 100}%` }} />
          <div className="h-full bg-green-500 transition-all" style={{ width: `${(counts.low / counts.total) * 100}%` }} />
        </>}
      </div>
      <div className="flex items-center justify-between mt-3">
        <span className="text-[10px] text-muted-foreground font-medium">{counts.total} total risks</span>
        <span className={`text-[9px] font-black uppercase px-2 py-1 rounded-full ${counts.critical > 0 ? "bg-red-500 text-white" : "bg-green-500/10 text-green-500"}`}>
          {counts.critical > 0 ? "Needs Attention" : "Operational"}
        </span>
      </div>
    </motion.div>
  );
}
