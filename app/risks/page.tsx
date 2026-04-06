"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { ColumnDef, VisibilityState } from "@tanstack/react-table";
import { format } from "date-fns";
import { 
  AlertTriangle, 
  Search, 
  ArrowUpDown, 
  MoreHorizontal, 
  Edit3, 
  ArrowLeft, 
  Filter,
  ShieldCheck,
  ChevronRight,
  Plus,
  Settings2,
  CheckCircle2,
  XCircle,
  Zap,
  Target,
  BarChart3,
  Globe,
  Database,
  Lock,
  MessageSquare,
  DollarSign,
  Briefcase,
  Users,
  FileText
} from "lucide-react";
import { Drawer } from "vaul";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

import Layout from "../components/Layout";
import { DataTable } from "../components/ui/data-table";

// --- Interfaces ---

interface QuestionAnalysis {
  questionId: string;
  level: string;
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
}

type RiskRow = QuestionAnalysis & {
  company: string;
  category: string;
  date: string;
  analysisId: string;
  // New visual fields for modern table
  status: "Open" | "Closed";
  type: "Risk" | "Issue";
  threatType: "Threat" | "Opportunity";
  residualScore: number;
  preCost: number;
  mitigationCost: number;
  postLikelihood: number;
  postImpact: number;
  postScore: number;
  postCost: number;
};

// --- Sub-components ---

function TabButton({ label, active, onClick, icon }: { label: string, active: boolean, onClick: () => void, icon?: React.ReactNode }) {
  return (
    <button 
      onClick={onClick}
      className={`px-6 py-3 text-xs font-black uppercase tracking-widest transition-all relative flex items-center gap-2 ${active ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
    >
      {icon}
      {label}
      {active && (
        <motion.div 
          layoutId="tabUnderline"
          className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-full"
        />
      )}
    </button>
  );
}

function MetricCard({ label, value, icon, trend, color }: { label: string, value: string, icon: any, trend?: string, color: string }) {
  const Icon = icon;
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card glass border border-border p-5 rounded-3xl group hover:shadow-xl transition-all"
    >
      <div className="flex items-start justify-between">
        <div className={`p-3 rounded-2xl ${color} bg-opacity-10 text-opacity-100`}>
          <Icon className="w-6 h-6" />
        </div>
        {trend && (
          <span className="text-[10px] font-black px-2 py-1 bg-green-500/10 text-green-500 rounded-full border border-green-500/20">
            {trend}
          </span>
        )}
      </div>
      <div className="mt-4">
        <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">{label}</p>
        <p className="text-3xl font-black text-foreground mt-1 tracking-tight">{value}</p>
      </div>
    </motion.div>
  );
}

// --- Main Page ---

export default function RiskRegisterPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [assessments, setAssessments] = useState<ProcessedAssessment[]>([]);
  const [selectedRisk, setSelectedRisk] = useState<RiskRow | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("Outline");
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({
    "postLikelihood": false,
    "postImpact": false,
    "postScore": false,
    "postCost": false,
  });
  const [showColMenu, setShowColMenu] = useState(false);

  // Edit form state
  const [editForm, setEditForm] = useState({
    likelihood: "",
    impact: "",
    gap: "",
    threat: "",
    mitigation: "",
    impactLabel: "",
    impactDescription: ""
  });

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    } else if (status === "authenticated") {
      fetchAssessments();
    }
  }, [status, router]);

  const fetchAssessments = async () => {
    try {
      const res = await fetch("/api/analysis/processed");
      const data = await res.json();
      setAssessments(Array.isArray(data.assessments) ? data.assessments : []);
      setLoading(false);
    } catch (error) {
      toast.error("Failed to load assessments");
      setLoading(false);
    }
  };

  const rows: RiskRow[] = useMemo(() => {
    return assessments.flatMap((a) =>
      (a.analyses || []).map((q) => ({
        ...q,
        company: a.company,
        category: a.category,
        date: a.date,
        analysisId: a._id,
        // Mocked missing fields for visualization as requested in Image 2
        status: Math.random() > 0.3 ? "Open" : "Closed",
        type: Math.random() > 0.5 ? "Risk" : "Issue",
        threatType: Math.random() > 0.2 ? "Threat" : "Opportunity",
        residualScore: Math.floor(q.riskScore * 0.7),
        preCost: (q.riskScore || 0) * 1500,
        mitigationCost: (q.riskScore || 0) * 800,
        postLikelihood: Math.max(1, q.likelihood - 1),
        postImpact: Math.max(1, q.impact - 1),
        postScore: (Math.max(1, q.likelihood - 1)) * (Math.max(1, q.impact - 1)),
        postCost: Math.floor(q.riskScore * 0.4 * 1500),
      }))
    );
  }, [assessments]);

  const handleEdit = (risk: RiskRow) => {
    setSelectedRisk(risk);
    setEditForm({
      likelihood: String(risk.likelihood || ""),
      impact: String(risk.impact || ""),
      gap: risk.gap || "",
      threat: risk.threat || "",
      mitigation: risk.mitigation || "",
      impactLabel: risk.impactLabel || "",
      impactDescription: risk.impactDescription || ""
    });
    setIsDrawerOpen(true);
  };

  const saveEdit = async () => {
    if (!selectedRisk) return;
    try {
      setSaving(true);
      const res = await fetch("/api/analysis/processed/update", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          analysisId: selectedRisk.analysisId,
          level: selectedRisk.level,
          questionId: Number(selectedRisk.questionId),
          likelihood: Number(editForm.likelihood),
          impact: Number(editForm.impact),
          gap: editForm.gap,
          threat: editForm.threat,
          mitigation: editForm.mitigation,
          impactLabel: editForm.impactLabel,
          impactDescription: editForm.impactDescription,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setAssessments(prev => prev.map(a => a._id === data.assessment._id ? data.assessment : a));
        toast.success("Risk point updated successfully");
        setIsDrawerOpen(false);
      } else {
        toast.error("Update failed: " + (data.error || "Unknown error"));
      }
    } catch (error) {
      toast.error("An error occurred during save");
    } finally {
      setSaving(false);
    }
  };

  const columns: ColumnDef<RiskRow>[] = [
    {
      accessorKey: "questionId",
      header: "RISK ID",
      cell: ({ row }) => {
        const val = row.getValue("questionId");
        const idStr = val !== undefined && val !== null ? String(val).padStart(4, "0") : "0000";
        return <span className="font-mono text-[10px] font-bold text-muted-foreground whitespace-nowrap">R-{idStr}</span>;
      }
    },
    {
      accessorKey: "question",
      header: "Risk Name",
      cell: ({ row }) => <div className="max-w-[150px] font-bold text-foreground truncate group-hover:whitespace-normal transition-all text-xs leading-tight">{row.getValue("question")}</div>
    },
    {
      accessorKey: "category",
      header: "Risk Category",
      cell: ({ row }) => (
        <span className="font-black text-primary text-[9px] uppercase tracking-tighter border border-primary/20 px-1.5 py-0.5 rounded bg-primary/5">
          {row.getValue("category")}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: "Open/Close",
      cell: ({ row }) => {
        const status = row.getValue("status") as string;
        return (
          <div className="flex items-center gap-1.5 font-bold text-[10px] uppercase">
            {status === "Open" ? (
              <><Zap className="w-2.5 h-2.5 text-amber-500" /> <span className="text-amber-500">Open</span></>
            ) : (
              <><CheckCircle2 className="w-2.5 h-2.5 text-green-500" /> <span className="text-green-500">Closed</span></>
            )}
          </div>
        );
      }
    },
    {
      accessorKey: "type",
      header: "Risk/Issue",
      cell: ({ row }) => <span className="text-[10px] font-bold text-muted-foreground italic uppercase tracking-widest">{row.getValue("type")}</span>
    },
    {
      accessorKey: "threatType",
      header: "Threat/Opp",
      cell: ({ row }) => (
        <span className={`text-[10px] font-black uppercase ${row.getValue("threatType") === "Threat" ? "text-rose-400" : "text-emerald-400"}`}>
          {row.getValue("threatType")}
        </span>
      )
    },
    {
      accessorKey: "riskLevel",
      header: "Level",
      cell: ({ row }) => {
        const level = row.getValue("riskLevel") as string;
        const colors: Record<string, string> = {
          critical: "bg-red-500/20 text-red-400 border-red-500/30 font-black",
          high: "bg-orange-500/20 text-orange-400 border-orange-500/30 font-black",
          medium: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30 font-bold",
          low: "bg-green-500/20 text-green-400 border-green-500/30 font-bold",
        };
        return (
          <div className={`px-2 py-0.5 rounded text-[9px] uppercase border w-fit ${colors[level.toLowerCase()] || "bg-slate-500/10 text-slate-500 border-slate-500/20"}`}>
            {level}
          </div>
        );
      },
    },
    {
      id: "preMitigation",
      header: "Pre-Mitigation Analysis",
      columns: [
        {
          accessorKey: "likelihood",
          header: "Probability",
          cell: ({ row }) => <span className="font-bold text-muted-foreground">{((row.getValue("likelihood") as number) * 20)}%</span>
        },
        {
          accessorKey: "impact",
          header: "Impact",
          cell: ({ row }) => <span className="font-bold text-muted-foreground">{((row.getValue("impact") as number) * 20)}%</span>
        },
        {
          accessorKey: "riskScore",
          header: "Score",
          cell: ({ row }) => (
            <span className="font-mono font-black text-rose-500 bg-rose-500/10 px-1.5 py-0.5 rounded border border-rose-500/20">
              {Math.round(((row.getValue("riskScore") as number) / 25) * 100)}%
            </span>
          )
        },
        {
          accessorKey: "preCost",
          header: "Cost",
          cell: ({ row }) => <span className="font-bold text-foreground text-[11px]">${(row.getValue("preCost") as number).toLocaleString()}</span>
        },
      ]
    },
    {
      accessorKey: "mitigationCost",
      header: "Cost (Mitigation)",
      cell: ({ row }) => <span className="font-medium text-primary text-xs bg-primary/5 px-2 py-0.5 rounded border border-primary/10">${(row.getValue("mitigationCost") as number).toLocaleString()}</span>
    },
    {
      id: "postMitigation",
      header: "Post-Mitigation Forecast",
      columns: [
        {
          accessorKey: "postLikelihood",
          header: "Probability",
          cell: ({ row }) => <span className="text-muted-foreground text-[10px]">{((row.getValue("postLikelihood") as number) * 20)}%</span>
        },
        {
          accessorKey: "postImpact",
          header: "Impact",
          cell: ({ row }) => <span className="text-muted-foreground text-[10px]">{((row.getValue("postImpact") as number) * 20)}%</span>
        },
        {
          accessorKey: "postScore",
          header: "Score",
          cell: ({ row }) => (
            <span className="font-mono font-black text-green-500 bg-green-500/10 px-1.5 py-0.5 rounded border border-green-500/20">
              {Math.round(((row.getValue("postScore") as number) / 25) * 100)}%
            </span>
          )
        },
        {
          accessorKey: "postCost",
          header: "Cost",
          cell: ({ row }) => <span className="text-[11px] font-bold text-green-600">${(row.getValue("postCost") as number).toLocaleString()}</span>
        },
      ]
    },
    {
      accessorKey: "threat",
      header: "Description",
      cell: ({ row }) => <div className="max-w-[200px] truncate text-[10px] text-muted-foreground font-medium leading-tight">{row.getValue("threat") || "Analyzed risk context not available"}</div>
    },
    {
      id: "actions",
      header: "Act",
      cell: ({ row }) => (
        <button
          onClick={() => handleEdit(row.original)}
          className="p-1.5 hover:bg-primary/10 text-muted-foreground hover:text-primary rounded-md transition-all"
        >
          <Edit3 className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  const toolbar = (
    <div className="flex flex-col sm:flex-row items-center gap-3 w-full">
      <div className="relative flex-1 group">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
        <input 
          type="text" 
          placeholder="Intelligence search across risks..."
          className="w-full bg-card border border-border pl-10 pr-4 py-2 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm"
        />
      </div>
      
      <div className="flex items-center gap-2 relative">
        <button 
           onClick={() => setShowColMenu(!showColMenu)}
           className="px-4 py-2 h-10 bg-card border border-border rounded-xl text-xs font-bold hover:bg-muted transition-all flex items-center gap-2"
        >
          <Settings2 className="w-4 h-4" /> Customize Columns
        </button>

        <AnimatePresence>
          {showColMenu && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="absolute right-0 top-full mt-2 w-56 bg-card border border-border rounded-2xl shadow-2xl z-[50] p-4 space-y-2 overflow-hidden"
            >
               <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest mb-2 px-1">Column Visibility</p>
               <div className="max-h-[300px] overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                  {columns.map((col: any) => {
                    const id = col.accessorKey || col.id;
                    if (!id || id === "actions") return null;
                    const label = typeof col.header === "string" ? col.header : id;
                    
                    return (
                      <label key={id} className="flex items-center gap-3 p-2 hover:bg-muted rounded-lg cursor-pointer transition-colors group">
                         <input 
                            type="checkbox" 
                            checked={columnVisibility[id] !== false}
                            onChange={() => setColumnVisibility(prev => ({
                               ...prev,
                               [id]: prev[id] === false ? true : false
                            }))}
                            className="w-4 h-4 rounded border-border text-primary focus:ring-primary/20 cursor-pointer"
                         />
                         <span className="text-[11px] font-bold text-foreground group-hover:text-primary transition-colors">{label}</span>
                      </label>
                    );
                  })}
               </div>
            </motion.div>
          )}
        </AnimatePresence>

        <button className="px-4 py-2 h-10 bg-primary text-primary-foreground rounded-xl text-xs font-black hover:scale-[1.02] shadow-lg shadow-primary/20 transition-all flex items-center gap-2">
          <Plus className="w-4 h-4" /> Add Section
        </button>
      </div>
    </div>
  );

  if (status === "loading" || loading) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground animate-pulse font-medium">Synchronizing Risk Register...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-8 animate-fade-in max-w-[1600px] mx-auto pb-12">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 px-1">
          <div className="space-y-3">
             <div className="flex items-center gap-2 text-primary text-[10px] font-black uppercase tracking-widest px-2.5 py-1.5 bg-primary/10 w-fit rounded-lg border border-primary/20">
                <ShieldCheck className="w-3.5 h-3.5" /> Intelligence Registry
             </div>
            <h1 className="text-5xl font-black tracking-tighter text-foreground">
              Risk Management
            </h1>
            <p className="text-muted-foreground text-lg max-w-xl leading-relaxed">
              Real-time monitoring and lifecycle management of organizational vulnerabilities.
            </p>
          </div>
          
          <div className="flex bg-card/40 backdrop-blur-md border border-border p-1 rounded-2xl">
             {["Outline", "Past Performance", "Key Personnel", "Focus Documents"].map(tab => (
               <TabButton 
                  key={tab} 
                  label={tab} 
                  active={activeTab === tab} 
                  onClick={() => setActiveTab(tab)}
                  icon={tab === "Outline" ? <FileText className="w-3 h-3" /> : tab === "Key Personnel" ? <Users className="w-3 h-3" /> : undefined}
                />
             ))}
          </div>
        </div>

        {/* Secondary Visual Layer (2nd image lists as requested) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
           <MetricCard 
              label="Overall Posture" 
              value="Stable" 
              icon={Target} 
              trend="+0.2%" 
              color="bg-green-500 text-green-500" 
           />
           <MetricCard 
              label="Critical Risks" 
              value={`${rows.filter(r => r.riskLevel.toLowerCase() === 'critical').length}`} 
              icon={AlertTriangle} 
              color="bg-rose-500 text-rose-500 shadow-rose-500/20" 
           />
           <MetricCard 
              label="Intelligence Velocity" 
              value="High" 
              icon={Zap} 
              color="bg-amber-500 text-amber-500" 
           />
           <MetricCard 
              label="Mitigation Rate" 
              value="78%" 
              icon={BarChart3} 
              trend="+5%" 
              color="bg-blue-500 text-blue-500" 
           />
        </div>

        {/* Search & Table Area */}
        <div className="space-y-6 pt-4 border-t border-border/50">
          <DataTable 
            columns={columns} 
            data={rows} 
            onRowClick={handleEdit} 
            toolbar={toolbar}
            columnVisibility={columnVisibility}
            onColumnVisibilityChange={setColumnVisibility}
          />
        </div>

        {/* Edit Drawer */}
        <Drawer.Root open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
          <Drawer.Portal>
            <Drawer.Overlay className="fixed inset-0 bg-black/60 backdrop-blur-[2px] z-[100]" />
            <Drawer.Content className="bg-card border-l border-border flex flex-col fixed bottom-0 right-0 top-0 w-full md:w-[500px] z-[101] outline-none shadow-2xl">
              <div className="p-8 flex-1 overflow-y-auto custom-scrollbar">
                <Drawer.Title className="text-2xl font-black text-foreground mb-1 flex items-center gap-3">
                   <div className="p-2.5 bg-primary/10 rounded-xl text-primary">
                      <Edit3 className="w-5 h-5" />
                   </div>
                   Refine Risk Vector
                </Drawer.Title>
                <Drawer.Description className="text-muted-foreground text-sm mb-8 pb-4 border-b border-border font-medium">
                   Adjust assessment parameters and mitigation strategies.
                </Drawer.Description>

                <div className="space-y-8">
                  <div className="grid grid-cols-2 gap-6 bg-muted/30 p-6 rounded-3xl border border-border">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest flex items-center gap-2">
                        <Zap className="w-3 h-3" /> Likelihood (0-5)
                      </label>
                      <input
                        type="number"
                        min="0" max="5"
                        value={editForm.likelihood}
                        onChange={(e) => setEditForm(prev => ({ ...prev, likelihood: e.target.value }))}
                        className="w-full bg-background border border-border rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-primary/20 transition-all font-bold"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest flex items-center gap-2">
                        <Target className="w-3 h-3" /> Impact (0-5)
                      </label>
                      <input
                        type="number"
                        min="0" max="5"
                        value={editForm.impact}
                        onChange={(e) => setEditForm(prev => ({ ...prev, impact: e.target.value }))}
                        className="w-full bg-background border border-border rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-primary/20 transition-all font-bold"
                      />
                    </div>
                  </div>

                  <div className="space-y-5">
                    <FormArea label="Identified Gap" icon={<Search className="w-3.5 h-3.5"/>}>
                       <textarea
                         value={editForm.gap}
                         onChange={(e) => setEditForm(prev => ({ ...prev, gap: e.target.value }))}
                         className="w-full bg-muted/20 border border-border rounded-2xl px-4 py-4 min-h-[100px] text-sm focus:ring-2 focus:ring-primary/10 transition-all font-medium leading-relaxed"
                         placeholder="Describe the missing control or vulnerability..."
                       />
                    </FormArea>

                    <FormArea label="Intelligence Threat" icon={<AlertTriangle className="w-3.5 h-3.5"/>}>
                       <textarea
                         value={editForm.threat}
                         onChange={(e) => setEditForm(prev => ({ ...prev, threat: e.target.value }))}
                         className="w-full bg-muted/20 border border-border rounded-2xl px-4 py-4 min-h-[100px] text-sm focus:ring-2 focus:ring-primary/10 transition-all font-medium leading-relaxed"
                         placeholder="What specific threat leverages this gap?"
                       />
                    </FormArea>

                    <FormArea label="Proposed Resolution" icon={<ShieldCheck className="w-3.5 h-3.5"/>}>
                       <textarea
                         value={editForm.mitigation}
                         onChange={(e) => setEditForm(prev => ({ ...prev, mitigation: e.target.value }))}
                         className="w-full bg-muted/20 border border-border rounded-2xl px-4 py-4 min-h-[100px] text-sm focus:ring-2 focus:ring-primary/10 transition-all font-medium leading-relaxed"
                         placeholder="Step-by-step resolution plan..."
                       />
                    </FormArea>
                  </div>
                </div>
              </div>

              <div className="p-8 bg-card/80 backdrop-blur-xl border-t border-border flex items-center gap-4">
                 <button 
                   onClick={() => setIsDrawerOpen(false)}
                   className="flex-1 px-4 h-14 rounded-2xl text-sm font-bold text-muted-foreground hover:bg-muted transition-all border border-transparent hover:border-border"
                 >
                    Discard Changes
                 </button>
                 <button 
                    onClick={saveEdit}
                    disabled={saving}
                    className="flex-[2] px-4 h-14 bg-primary text-primary-foreground rounded-2xl text-sm font-black shadow-xl shadow-primary/30 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 group"
                 >
                    {saving ? <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" /> : (
                      <>
                        <ShieldCheck className="w-4 h-4 group-hover:rotate-12 transition-transform" />
                        Commit Registry Update
                      </>
                    )}
                 </button>
              </div>
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>
      </div>
    </Layout>
  );
}

function FormArea({ label, children, icon }: any) {
  return (
    <div className="space-y-2">
      <label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest flex items-center gap-2 px-1">
        {icon} {label}
      </label>
      {children}
    </div>
  );
}
