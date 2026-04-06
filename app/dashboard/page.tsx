"use client";

import { useEffect, useState, useMemo } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { 
  BarChart3, 
  BarChart2,
  PieChart as PieIcon, 
  ListFilter, 
  AlertTriangle, 

  ShieldCheck, 
  Building2, 
  Calendar,
  LayoutDashboard,
  Search,
  RefreshCw,
  TrendingUp,
  Grid3X3,
  History as HistoryIcon
} from "lucide-react";

import Layout from "../components/Layout";
import { RiskCharts, RiskVisualizationData } from "../components/RiskCharts";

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
  critical: "#ef4444", // Red-500
  high: "#f97316",     // Orange-500
  medium: "#eab308",   // Yellow-500
  low: "#22c55e",      // Green-500
};

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [processedAssessments, setProcessedAssessments] = useState<ProcessedAssessment[]>([]);
  const [companyFilter, setCompanyFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [questionnaireFilter, setQuestionnaireFilter] = useState("");
  const [chartType, setChartType] = useState<"pie" | "bar" | "area" | "trend" | "heatmap">("area");
  const [availableCompanies, setAvailableCompanies] = useState<string[]>([]);
  const [availableDates, setAvailableDates] = useState<string[]>([]);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    } else if (status === "authenticated") {
      refreshData();
      setLoading(false);
    }
  }, [status, router]);

  useEffect(() => {
    if (status !== "authenticated") return;
    let es: EventSource | null = null;
    if (typeof window !== "undefined" && "EventSource" in window) {
      try {
        es = new EventSource("/api/notifications/stream");
        es.addEventListener("analysis", () => {
          fetchProcessedAssessments();
        });
      } catch {
        es = null;
      }
    }
    const interval = setInterval(() => { if (!es) fetchProcessedAssessments(); }, 15000);
    return () => { if (es) es.close(); clearInterval(interval); };
  }, [status]);

  const refreshData = () => {
    fetchProcessedAssessments();
    fetchCompanies();
  };

  const fetchCompanies = async () => {
    try {
      const res = await fetch("/api/analysis/processed");
      const data = await res.json();
      if (data.success && Array.isArray(data.assessments)) {
        const companies = Array.from(new Set(data.assessments.map((a: any) => a.company).filter(Boolean))) as string[];
        setAvailableCompanies(companies);
      }
    } catch (error) { console.error("Error fetching companies:", error); }
  };

  const fetchProcessedAssessments = async () => {
    try {
      const res = await fetch("/api/analysis/processed");
      const data = await res.json();
      const assessments: ProcessedAssessment[] = data.success && Array.isArray(data.assessments) ? data.assessments : [];
      setProcessedAssessments(assessments);
      const dates = Array.from(new Set(assessments.map((a) => a.date).filter(Boolean))).sort();
      setAvailableDates(dates);
    } catch (error) {
      console.error("Error:", error);
      setProcessedAssessments([]);
      setAvailableDates([]);
    }
  };

  const filteredAssessments = useMemo(() => {
    return processedAssessments.filter((item) => {
      const matchCompany = !companyFilter || item.company?.toLowerCase() === companyFilter.toLowerCase();
      const matchDate = !dateFilter || item.date === dateFilter;
      const matchQuestionnaire = !questionnaireFilter || item._id === questionnaireFilter;
      return matchCompany && matchDate && matchQuestionnaire;
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [processedAssessments, companyFilter, dateFilter, questionnaireFilter]);

  const stats = useMemo(() => {
    const counts = { critical: 0, high: 0, medium: 0, low: 0, total: 0 };
    filteredAssessments.forEach((a) => {
      a.analyses?.forEach((analysis) => {
        counts.total++;
        const level = (analysis.riskLevel || "").toLowerCase();
        if (level === "critical") counts.critical++;
        else if (level === "high") counts.high++;
        else if (level === "medium") counts.medium++;
        else if (level === "low") counts.low++;
      });
    });
    return counts;
  }, [filteredAssessments]);

  const riskData: RiskVisualizationData[] = useMemo(() => {
    return [
      { level: "Critical", count: stats.critical, color: RISK_COLORS.critical },
      { level: "High", count: stats.high, color: RISK_COLORS.high },
      { level: "Medium", count: stats.medium, color: RISK_COLORS.medium },
      { level: "Low", count: stats.low, color: RISK_COLORS.low },
    ].filter((item) => item.count > 0);
  }, [stats]);

  if (status === "loading" || loading) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground animate-pulse font-medium">Initializing Dashboard...</p>
        </div>
      </Layout>
    );
  }

  if (!session) return null;

  return (
    <Layout>
      <div className="max-w-[1600px] mx-auto space-y-8 animate-fade-in">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight text-foreground flex items-center gap-3">
              <LayoutDashboard className="w-10 h-10 text-primary" />
              Risk Overview
            </h1>
            <p className="text-muted-foreground mt-1 text-lg">
              Visualize and manage your organization's security posture.
            </p>
          </div>
          <button 
            onClick={refreshData}
            className="flex items-center gap-2 px-4 py-2 bg-secondary text-secondary-foreground hover:bg-secondary/80 rounded-lg transition-all active:scale-95 border border-border"
          >
            <RefreshCw className="w-4 h-4" />
            Sync Data
          </button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard 
            title="Total Intelligence Points" 
            value={stats.total} 
            icon={<ShieldCheck className="w-5 h-5" />} 
            color="bg-blue-500/10 text-blue-500"
          />
          <StatCard 
            title="Critical Vectors" 
            value={stats.critical} 
            icon={<AlertTriangle className="w-5 h-5" />} 
            color="bg-red-500/10 text-red-500"
            isUrgent={stats.critical > 0}
            status="critical"
          />
          <StatCard 
            title="High Risks" 
            value={stats.high} 
            icon={<TrendingUp className="w-5 h-5" />} 
            color="bg-orange-500/10 text-orange-500"
            status="high"
          />
          <StatCard 
            title="Medium Risks" 
            value={stats.medium} 
            icon={<BarChart3 className="w-5 h-5" />} 
            color="bg-yellow-500/10 text-yellow-500"
            status="medium"
          />

        </div>


        {/* Intelligence Filters (Moved Above Cards) */}
        <div className="bg-card glass border border-border p-6 rounded-[32px] shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
           <div className="flex items-center gap-4 bg-primary/10 px-6 py-4 rounded-2xl border border-primary/20 shadow-sm">
              <ListFilter className="w-5 h-5 text-primary" />
              <div className="flex flex-col">
                 <span className="text-[10px] font-black uppercase text-primary tracking-[0.2em] leading-none mb-1">Control Hub</span>
                 <span className="text-sm font-black text-foreground tracking-tight leading-none whitespace-nowrap">Intelligence Stream</span>
              </div>
           </div>

           <div className="grid grid-cols-1 md:grid-cols-2 gap-6 flex-grow">
              <FilterGroup label="Target Organization" icon={<Building2 className="w-3.5 h-3.5" />}>
                <select 
                  value={companyFilter} 
                  onChange={(e) => setCompanyFilter(e.target.value)}
                  className="w-full bg-muted/40 border border-border/50 rounded-2xl px-5 h-14 outline-none focus:ring-2 focus:ring-primary/40 transition-all font-bold text-sm appearance-none cursor-pointer hover:bg-muted/60"
                >
                  <option value="">All Regions / Entities</option>
                  {availableCompanies.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </FilterGroup>

              <FilterGroup label="Assessment Period" icon={<Calendar className="w-3.5 h-3.5" />}>
                <select 
                  value={dateFilter} 
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="w-full bg-muted/40 border border-border/50 rounded-2xl px-5 h-14 outline-none focus:ring-2 focus:ring-primary/40 transition-all font-bold text-sm appearance-none cursor-pointer hover:bg-muted/60"
                >
                  <option value="">Full History</option>
                  {availableDates.map(d => <option key={d} value={d}>{new Date(d).toLocaleDateString()}</option>)}
                </select>
              </FilterGroup>
           </div>
           
           <div className="hidden lg:flex items-center gap-4 px-6 border-l border-border/50">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.5)]" />
              <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest whitespace-nowrap">System Sync: OK</span>
           </div>
        </div>

        {/* Dual Division Charting Area */}
        <div className="space-y-8">
          <AnimatePresence mode="wait">
            {riskData.length > 0 ? (
              <div className="grid grid-cols-1 gap-8">
                 {/* Division 1: Systemic Criticality (Heatmap) */}
                 <motion.div 
                    key="heatmap-div"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.1 }}
                 >
                   <RiskCharts
                      data={riskData}
                      chartType="heatmap"
                      companyName={companyFilter || "Organization-wide Overview"}
                      date={dateFilter || ""}
                      assessmentData={filteredAssessments.flatMap(a => a.analyses.map(an => ({ ...an, date: a.date })) || [])}
                   />
                 </motion.div>

                 {/* Division 2: Intelligence Velocity (Trends) */}
                 <motion.div 
                    key="trend-div"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.2 }}
                 >
                   <RiskCharts
                      data={riskData}
                      chartType="trend"
                      companyName={companyFilter || "Organizational Posture"}
                      date={dateFilter || ""}
                      assessmentData={filteredAssessments.flatMap(a => a.analyses.map(an => ({ ...an, date: a.date })) || [])}
                   />
                 </motion.div>
              </div>
            ) : (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="bg-card glass border border-border border-dashed border-4 rounded-[40px] p-32 text-center flex flex-col items-center justify-center gap-6"
              >
                <div className="w-24 h-24 bg-muted/50 rounded-full flex items-center justify-center animate-bounce">
                  <Search className="w-12 h-12 text-muted-foreground opacity-50" />
                </div>
                <div className="max-w-md">
                  <h3 className="text-3xl font-black text-foreground tracking-tight">Intelligence Void</h3>
                  <p className="text-muted-foreground mt-3 font-medium">
                    No matching vector datasets found for the selected critical filter. Please adjust your organizational parameters.
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {/* Risk Load Inventory Section (New) */}
        <div className="space-y-6">
           <div className="flex items-center justify-between">
              <div>
                 <h2 className="text-3xl font-black tracking-tighter text-foreground flex items-center gap-3">
                    <HistoryIcon className="w-8 h-8 text-primary" />
                    Risk Load Inventory
                 </h2>
                 <p className="text-muted-foreground font-medium">Detailed vector breakdown for every registered organizational assessment.</p>
              </div>
              <div className="bg-primary/10 px-4 py-2 rounded-xl border border-primary/20 text-[10px] font-black uppercase text-primary tracking-widest">
                 Live Ledger
              </div>
           </div>

           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredAssessments.length > 0 ? (
                 filteredAssessments.map((assessment) => {
                    const criticalCount = assessment.analyses.filter(an => an.riskLevel === 'CRITICAL').length;
                    const highCount = assessment.analyses.filter(an => an.riskLevel === 'HIGH').length;
                    const mediumCount = assessment.analyses.filter(an => an.riskLevel === 'MEDIUM').length;
                    const lowCount = assessment.analyses.filter(an => (an.riskLevel === 'LOW' || an.riskLevel === 'VERY_LOW')).length;
                    const totalCount = assessment.analyses.length;

                    return (
                       <motion.div 
                          key={assessment._id}
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          whileHover={{ y: -5 }}
                          className="bg-card glass border border-border p-8 rounded-[40px] shadow-sm hover:shadow-2xl transition-all group overflow-hidden relative"
                       >
                          <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-bl-[80px] opacity-20 -mr-8 -mt-8 group-hover:scale-110 transition-transform" />
                          
                          <div className="flex items-baseline justify-between mb-6">
                             <h3 className="text-2xl font-black text-foreground tracking-tighter line-clamp-1 group-hover:text-primary transition-colors">{assessment.company}</h3>
                             <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest opacity-40">{new Date(assessment.date).toLocaleDateString()}</span>
                          </div>

                          <div className="flex items-center gap-6 mb-8">
                             <div className="flex flex-col items-center justify-center p-4 bg-muted/40 rounded-[24px] border border-border shadow-inner min-w-[80px]">
                                <span className="text-3xl font-black text-foreground">{totalCount}</span>
                                <span className="text-[8px] font-black uppercase text-muted-foreground tracking-[0.2em]">Total Vectors</span>
                             </div>
                             <div className="h-10 w-px bg-border/50" />
                             <p className="text-xs font-bold text-muted-foreground leading-relaxed italic opacity-60">
                                This organizational load encompasses {totalCount} analyzed security controls across the entity's digital perimeter.
                             </p>
                          </div>

                          {/* Breakdown Badges */}
                          <div className="grid grid-cols-2 gap-3 mb-8">
                             <div className="flex items-center justify-between p-3 bg-red-500/5 rounded-2xl border border-red-500/10">
                                <span className="text-[9px] font-black uppercase text-red-500/60">Critical</span>
                                <span className="text-sm font-black text-red-500">{criticalCount}</span>
                             </div>
                             <div className="flex items-center justify-between p-3 bg-orange-500/5 rounded-2xl border border-orange-500/10">
                                <span className="text-[9px] font-black uppercase text-orange-500/60">High</span>
                                <span className="text-sm font-black text-orange-500">{highCount}</span>
                             </div>
                             <div className="flex items-center justify-between p-3 bg-yellow-500/5 rounded-2xl border border-yellow-500/10">
                                <span className="text-[9px] font-black uppercase text-yellow-500/60">Medium</span>
                                <span className="text-sm font-black text-yellow-500">{mediumCount}</span>
                             </div>
                             <div className="flex items-center justify-between p-3 bg-green-500/5 rounded-2xl border border-green-500/10">
                                <span className="text-[9px] font-black uppercase text-green-500/60">Low</span>
                                <span className="text-sm font-black text-green-500">{lowCount}</span>
                             </div>
                          </div>

                          {/* Intensity Bar (Visual Load) */}
                          <div className="space-y-3">
                             <div className="flex justify-between items-center px-1">
                                <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Risk Composition</span>
                                <div className={`px-2 py-1 rounded-full text-[8px] font-black uppercase tracking-widest ${criticalCount > 0 ? 'bg-red-500 text-white' : 'bg-primary/10 text-primary'}`}>
                                   {criticalCount > 0 ? 'Urgent Remediation' : 'Operational'}
                                </div>
                             </div>
                             <div className="w-full h-3 bg-muted rounded-full overflow-hidden flex shadow-inner">
                                <div className="h-full bg-red-500 transition-all duration-1000" style={{ width: `${(criticalCount / totalCount) * 100}%` }} title={`Critical: ${criticalCount}`} />
                                <div className="h-full bg-orange-500 transition-all duration-1000" style={{ width: `${(highCount / totalCount) * 100}%` }} title={`High: ${highCount}`} />
                                <div className="h-full bg-yellow-500 transition-all duration-1000" style={{ width: `${(mediumCount / totalCount) * 100}%` }} title={`Medium: ${mediumCount}`} />
                                <div className="h-full bg-green-500 transition-all duration-1000" style={{ width: `${(lowCount / totalCount) * 100}%` }} title={`Low: ${lowCount}`} />
                             </div>
                          </div>
                       </motion.div>
                    );
                 })
              ) : (
                 <div className="col-span-full py-20 text-center bg-muted/10 rounded-[40px] border border-dashed border-border">
                    <HistoryIcon className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-20" />
                    <p className="text-muted-foreground font-black uppercase tracking-widest text-xs">No Load Data Synchronized</p>
                 </div>
              )}
           </div>
        </div>
      </div>
    </Layout>
  );
}

function StatCard({ title, value, icon, color, isUrgent, status }: any) {
  const statusColors: Record<string, string> = {
     critical: "ring-red-500/50 shadow-[0_0_15px_rgba(239,68,68,0.2)]",
     high: "ring-orange-500/30",
     medium: "ring-yellow-500/20",
     low: "ring-green-500/20"
  };

  return (
    <div className={`bg-card p-6 rounded-[24px] border border-border shadow-sm flex items-center justify-between group transition-all hover:shadow-xl hover:-translate-y-1 relative overflow-hidden ${status ? statusColors[status] : ''} ${isUrgent ? 'animate-pulse ring-2' : ''}`}>
      {status === 'critical' && (
         <div className="absolute top-0 left-0 w-1 h-full bg-red-500" />
      )}
      <div className="relative z-10">
        <p className="text-[10px] font-black text-muted-foreground mb-1 group-hover:text-primary transition-colors uppercase tracking-widest">{title}</p>
        <p className="text-4xl font-black text-foreground tracking-tighter group-hover:scale-110 origin-left transition-transform duration-500">{value}</p>
      </div>
      <div className={`p-4 rounded-2xl transition-all duration-500 group-hover:rotate-[15deg] group-hover:scale-110 ${color} shadow-inner`}>
        {icon}
      </div>
    </div>
  );
}


function FilterGroup({ label, children, icon }: any) {
  return (
    <div className="space-y-2">
      <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
        {icon} {label}
      </label>
      <div className="relative">
        {children}
        <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground">
          <RefreshCw className="w-3 h-3 opacity-20" />
        </div>
      </div>
    </div>
  );
}

