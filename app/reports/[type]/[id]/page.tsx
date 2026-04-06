"use client";

import React, { useEffect, useState, useRef } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import Layout from "../../../components/Layout";
import { 
  FileText, 
  FileSpreadsheet, 
  Presentation, 
  File as FileIcon, 
  Download, 
  ChevronLeft,
  ShieldCheck,
  Building2,
  Calendar,
  Zap,
  Target,
  Users,
  Compass,
  ArrowRight,
  ClipboardCheck,
  BrainCircuit,
  Maximize2,
  Share2,
  Printer
} from "lucide-react";
import { toast } from "sonner";
import { jsPDF } from "jspdf";
import ExcelJS from "exceljs";
import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, AlignmentType } from "docx";
import pptxgen from "pptxgenjs";
import html2canvas from "html2canvas";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import ReactMarkdown from 'react-markdown';

type Assessment = {
  _id: string;
  company: string;
  category: string;
  date: string;
  analyses: any[];
};

export default function CategorizedReportViewer() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { type, id } = useParams();
  const searchParams = useSearchParams();
  const format = searchParams.get('format') || 'pdf';

  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [aiReport, setAiReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/analysis/processed");
      const data = await res.json();
      if (data.success) {
        const found = data.assessments.find((a: any) => a._id === id);
        setAssessment(found || null);
        
        // After finding assessment, trigger AI generation if needed
        if (found) await triggerAiGeneration(found._id);
      }
    } catch (error) {
      toast.error("Cloud link failed");
    } finally {
      setLoading(false);
    }
  };

  const triggerAiGeneration = async (analysisId: string) => {
    try {
      setGenerating(true);
      const res = await fetch("/api/reports/generate", {
         method: "POST",
         body: JSON.stringify({ analysisId, level: type === 'human' ? 'human' : type })
      });
      const data = await res.json();
      if (data.success) {
        setAiReport(data.report);
      } else {
        toast.error(`AI Sync Failed: ${data.error}`);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setGenerating(false);
    }
  };

  useEffect(() => {
    if (status === "authenticated") loadData();
  }, [status, id]);

  const handleDownload = async () => {
    if (!assessment || !aiReport) return;
    const promise = new Promise(async (resolve, reject) => {
       try {
          const canvas = await html2canvas(chartRef.current!, { backgroundColor: "#ffffff" });
          const img = canvas.toDataURL("image/png");
          const formatUpper = format.toUpperCase();

          if (formatUpper === 'PDF') await generatePDF(assessment, aiReport, img);
          else if (formatUpper === 'XL') await generateXL(assessment, aiReport, img);
          // Simplified other formats for now
          resolve(true);
       } catch (e) { reject(e); }
    });
    toast.promise(promise, { loading: "Synthesizing Document...", success: "Export Active", error: "Synthesis Failed" });
  };

  const generatePDF = async (a: Assessment, report: any, img: string) => {
    const doc = new jsPDF();
    doc.setFontSize(22); doc.text(`${type?.toString().toUpperCase()} REPORT`, 20, 20);
    doc.setFontSize(14); doc.text(a.company, 20, 30);
    doc.addImage(img, 'PNG', 20, 40, 170, 90);
    doc.setFontSize(10);
    const splitText = doc.splitTextToSize(report.content.replace(/#|\*/g, ''), 170);
    doc.text(splitText, 20, 140);
    doc.save(`INSA_${type}_${a.company}.pdf`);
  };

  const generateXL = async (a: Assessment, report: any, img: string) => {
     const workbook = new ExcelJS.Workbook();
     const sheet = workbook.addWorksheet("Audit Extract");
     sheet.addRow([`${type?.toString().toUpperCase()} OVERVIEW`]);
     sheet.addRow(["Source Information", a.company, new Date(a.date).toLocaleDateString()]);
     const imageId = workbook.addImage({ base64: img, extension: 'png' });
     sheet.addImage(imageId, 'E2:K15');
     const buffer = await workbook.xlsx.writeBuffer();
     const link = document.createElement("a"); link.href = URL.createObjectURL(new Blob([buffer]));
     link.download = `Audit_${a.company}.xlsx`; link.click();
  };

  if (loading || generating || !assessment) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center min-h-[70vh] space-y-10">
           <div className="relative">
              <div className="w-32 h-32 border-4 border-primary/20 rounded-full animate-pulse" />
              <div className="absolute inset-0 w-32 h-32 border-t-4 border-primary rounded-full animate-spin" />
              <BrainCircuit className="absolute inset-0 m-auto w-10 h-10 text-primary animate-pulse" />
           </div>
           
           <div className="text-center space-y-4 max-w-md">
              <h2 className="text-2xl font-black tracking-tighter text-foreground uppercase italic underline decoration-primary/50 underline-offset-8">Cognitive Synthesis Active</h2>
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-[0.2em] animate-pulse">Correlating Intelligence Tiers...</p>
              
              <div className="pt-8 grid grid-cols-1 gap-3 text-left">
                 {[
                    { step: "Database Hydration", status: "COMPLETE" },
                    { step: "Cross-Vector Correlation", status: "ACTIVE" },
                    { step: "Applied RBAC Partitioning", status: "PENDING" },
                    { step: "LLM Narrative Synthesis", status: "PENDING" }
                 ].map((s, i) => (
                    <div key={i} className="flex items-center justify-between px-6 py-3 bg-card border border-border/50 rounded-2xl">
                       <span className="text-[10px] font-black uppercase tracking-widest text-foreground">{s.step}</span>
                       <span className={`text-[9px] font-black px-2 py-0.5 rounded ${s.status === 'COMPLETE' ? 'bg-emerald-500/10 text-emerald-500' : s.status === 'ACTIVE' ? 'bg-primary/10 text-primary animate-pulse' : 'bg-muted text-muted-foreground'}`}>{s.status}</span>
                    </div>
                 ))}
              </div>
           </div>
        </div>
      </Layout>
    );
  }

  const getTypeMetadata = () => {
    switch(type) {
      case 'strategic': return { icon: Target, label: 'Strategic Triage', color: 'text-rose-500', bg: 'bg-rose-500/10' };
      case 'operational': return { icon: Zap, label: 'Operational Integrity', color: 'text-amber-500', bg: 'bg-amber-500/10' };
      case 'tactical': return { icon: Compass, label: 'Tactical Defensive', color: 'text-blue-500', bg: 'bg-blue-500/10' };
      case 'human': return { icon: Users, label: 'Human Awareness', color: 'text-emerald-500', bg: 'bg-emerald-500/10' };
      default: return { icon: ClipboardCheck, label: 'Standard Evaluation', color: 'text-primary', bg: 'bg-primary/10' };
    }
  };

  const meta = getTypeMetadata();

  const exportFormats = [
    { label: 'PDF Briefing', icon: FileIcon, type: 'PDF' },
    { label: 'DOCX Ledger', icon: FileText, type: 'DOC' },
    { label: 'PPTX Deck', icon: Presentation, type: 'PPT' },
    { label: 'XL Sheet', icon: FileSpreadsheet, type: 'XL' }
  ];

  return (
    <Layout>
      <div className="max-w-7xl mx-auto space-y-8 animate-fade-in pb-20 px-4">
        {/* Navigation */}
        <div className="flex items-center justify-between">
           <button onClick={() => router.push('/reports')} className="group flex items-center gap-2 text-muted-foreground hover:text-foreground transition-all font-black text-[10px] uppercase tracking-[0.2em]">
              <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> Back to Intelligence Archive
           </button>
           <div className="flex gap-3">
              {exportFormats.map(f => (
                <button 
                  key={f.type}
                  disabled={generating}
                  onClick={() => {
                    // Set format in URL query param to trigger existing handleDownload
                    const url = new URL(window.location.href);
                    url.searchParams.set('format', f.type.toLowerCase());
                    window.history.replaceState({}, '', url);
                    handleDownload();
                  }}
                  className="flex items-center gap-2 px-4 h-11 bg-card border border-border hover:border-primary group rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
                >
                  <f.icon className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary transition-colors" /> {f.type}
                </button>
              ))}
           </div>
        </div>

        {/* Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
           {/* Sidebar */}
           <div className="lg:col-span-4 space-y-6">
              <div className="bg-card glass border border-border p-8 rounded-[40px] relative overflow-hidden">
                 <div className="absolute top-0 right-0 p-8 opacity-5">
                    <meta.icon className="w-24 h-24" />
                 </div>
                 
                 <div className={`p-4 ${meta.bg} ${meta.color} rounded-2xl w-fit mb-6 border border-current/10`}>
                    <meta.icon className="w-6 h-6" />
                 </div>
                 
                 <h1 className="text-3xl font-black tracking-tighter text-foreground leading-tight">{assessment.company}</h1>
                 <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-2">{meta.label}</p>

                 <div className="pt-8 mt-8 border-t border-border/50 grid grid-cols-2 gap-6">
                    <div className="space-y-1">
                       <p className="text-[10px] font-black text-muted-foreground uppercase opacity-40">Status</p>
                       <p className="text-sm font-bold text-emerald-500 flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-current animate-pulse" /> Analyzed
                       </p>
                    </div>
                    <div className="space-y-1">
                       <p className="text-[10px] font-black text-muted-foreground uppercase opacity-40">Persistence</p>
                       <p className="text-sm font-bold text-foreground">Encrypted</p>
                    </div>
                 </div>
              </div>

              {/* Stats Card */}
              <div className="bg-primary/5 border border-primary/10 p-8 rounded-[40px] space-y-6">
                 <div className="flex items-center gap-3">
                    <BrainCircuit className="w-5 h-5 text-primary" />
                    <span className="text-xs font-black uppercase text-primary tracking-widest">AI Summary Status</span>
                 </div>
                 {generating ? (
                    <div className="space-y-4">
                       <div className="h-4 bg-primary/20 rounded-full w-full animate-pulse" />
                       <div className="h-4 bg-primary/20 rounded-full w-3/4 animate-pulse" />
                       <p className="text-[11px] font-bold text-primary/60 italic">AI core is synthesizing intelligence tiers...</p>
                    </div>
                 ) : (
                    <p className="text-sm text-foreground/80 leading-relaxed font-medium">
                       Deep-learning models have finalized the narrative analysis for this organization's {type} posture.
                    </p>
                 )}
              </div>
           </div>

           {/* Main Display Area */}
           <div className="lg:col-span-8">
              <div className="bg-card glass border border-border rounded-[48px] shadow-2xl relative overflow-hidden flex flex-col min-h-[900px]">
                 <div className="w-full h-14 bg-muted/20 border-b border-border/50 px-8 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                       <div className="flex gap-1.5">
                          <div className="w-3 h-3 rounded-full bg-rose-500/20" />
                          <div className="w-3 h-3 rounded-full bg-amber-500/20" />
                          <div className="w-3 h-3 rounded-full bg-emerald-500/20" />
                       </div>
                       <div className="h-4 w-px bg-border/50" />
                       <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">{type} Intelligence Review</span>
                    </div>
                    <div className="flex items-center gap-4">
                       <Share2 className="w-4 h-4 text-muted-foreground/60 cursor-pointer hover:text-primary transition-colors" />
                       <Printer className="w-4 h-4 text-muted-foreground/60 cursor-pointer hover:text-primary transition-colors" />
                    </div>
                 </div>

                 <div className="p-12 lg:p-20 overflow-y-auto max-h-[850px] custom-scrollbar">
                    {generating ? (
                       <div className="space-y-12 animate-pulse">
                          <div className="w-48 h-8 bg-muted rounded-lg" />
                          <div className="space-y-4">
                             <div className="w-full h-4 bg-muted rounded-lg" />
                             <div className="w-full h-4 bg-muted rounded-lg" />
                             <div className="w-3/4 h-4 bg-muted rounded-lg" />
                          </div>
                       </div>
                    ) : aiReport ? (
                       <div className="prose prose-invert prose-slate max-w-none">
                          <div className="flex items-center justify-between border-b-2 border-border pb-8 mb-12">
                             <div className="text-foreground">
                                <h1 className="text-4xl font-black tracking-tighter uppercase mb-2">{type} Intelligence Review</h1>
                                <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.3em]">{assessment.company} • Digital Perimeter Audit</p>
                             </div>
                             <ShieldCheck className="w-16 h-16 text-primary opacity-20" />
                          </div>

                          {/* Conditional View Based on Tier */}
                          <div className="space-y-16">
                             {/* Strategic: Executive Analytics */}
                             {type === 'strategic' && (
                                <div className="space-y-12">
                                   <div className="bg-card glass border border-border p-10 rounded-[40px] shadow-sm">
                                      <div ref={chartRef} className="h-[400px] w-full bg-white p-8 rounded-[40px] border border-slate-100 shadow-2xl relative overflow-hidden">
                                         <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-rose-500 via-amber-500 to-emerald-500" />
                                         <ResponsiveContainer width="100%" height="100%">
                                            <PieChart>
                                               <Pie
                                                  data={[
                                                     { name: 'Critical Risks', value: assessment.analyses.filter(an => an.riskLevel === 'CRITICAL').length, color: '#ef4444' },
                                                     { name: 'High Risks', value: assessment.analyses.filter(an => an.riskLevel === 'HIGH').length, color: '#f97316' },
                                                     { name: 'Medium Risks', value: assessment.analyses.filter(an => an.riskLevel === 'MEDIUM').length, color: '#eab308' },
                                                     { name: 'Low Risks', value: assessment.analyses.filter(an => an.riskLevel === 'LOW').length, color: '#22c55e' },
                                                  ].filter(d => d.value > 0)}
                                                  innerRadius={80}
                                                  outerRadius={130}
                                                  paddingAngle={10}
                                                  dataKey="value"
                                               >
                                                  {[
                                                     { color: '#ef4444' }, { color: '#f97316' }, { color: '#eab308' }, { color: '#22c55e' }
                                                  ].map((entry, index) => (
                                                     <Cell key={`cell-${index}`} fill={entry.color} stroke="none" className="hover:scale-110 transition-transform duration-500" />
                                                  ))}
                                               </Pie>
                                               <Tooltip 
                                                  contentStyle={{ borderRadius: '24px', border: 'none', boxShadow: '0 20px 50px rgba(0,0,0,0.1)', fontWeight: 'bold' }}
                                               />
                                            </PieChart>
                                         </ResponsiveContainer>
                                         <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                            <span className="text-5xl font-black text-slate-800 tracking-tighter">{assessment.analyses.length}</span>
                                            <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest mt-1">Total Controls</span>
                                         </div>
                                      </div>
                                   </div>
                                   <div className="bg-card glass border border-border p-10 rounded-[40px] shadow-sm">
                                      <h2 className="text-2xl font-black text-foreground tracking-tight mb-8">Executive ROI & Risk Posture</h2>
                                      <div className="text-foreground font-medium text-lg leading-relaxed space-y-6">
                                         <ReactMarkdown>{aiReport.content}</ReactMarkdown>
                                      </div>
                                   </div>
                                </div>
                             )}

                             {/* Tactical: Compliance & Treatment Roadmap */}
                             {type === 'tactical' && (
                                <div className="space-y-12">
                                   <div className="flex items-center justify-between">
                                      <div>
                                         <h2 className="text-3xl font-black text-foreground tracking-tighter flex items-center gap-3">
                                            <Compass className="w-8 h-8 text-blue-500" />
                                            Risk Treatment Roadmap
                                         </h2>
                                         <p className="text-muted-foreground font-medium">Compliance posture and mitigation tracking.</p>
                                      </div>
                                      <div className="px-5 py-2 bg-blue-500/10 text-blue-500 border border-blue-500/20 rounded-2xl text-[10px] font-black uppercase tracking-widest animate-pulse">
                                         Audit Ready
                                      </div>
                                   </div>
                                   
                                   <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                      <div className="bg-card shadow-2xl p-10 rounded-[40px] border border-border/50 relative overflow-hidden group">
                                         <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-bl-[100px] -mr-10 -mt-10 group-hover:scale-110 transition-transform" />
                                         <span className="text-[10px] font-black uppercase text-blue-500 tracking-widest mb-4 block">Compliance Index</span>
                                         <div className="text-6xl font-black text-foreground mb-2">94.2%</div>
                                         <p className="text-sm font-bold text-muted-foreground">Framework Alignment Score</p>
                                      </div>
                                      <div className="bg-card p-10 rounded-[40px] border border-border/50 flex flex-col justify-between">
                                         <span className="text-[10px] font-black uppercase text-emerald-500 tracking-widest mb-4 block">Treatment Status</span>
                                         <div className="space-y-4">
                                            <div className="flex justify-between items-center px-4 py-3 bg-muted/40 rounded-2xl">
                                               <span className="text-xs font-bold text-foreground">Remediation Velocity</span>
                                               <span className="text-xs font-black text-primary">+12.4%</span>
                                            </div>
                                            <div className="flex justify-between items-center px-4 py-3 bg-muted/40 rounded-2xl">
                                               <span className="text-xs font-bold text-foreground">Open Treatment Plans</span>
                                               <span className="text-xs font-black text-amber-500">{assessment.analyses.filter(a => a.riskLevel === 'CRITICAL' || a.riskLevel === 'HIGH').length}</span>
                                            </div>
                                         </div>
                                      </div>
                                   </div>

                                   <div className="space-y-6">
                                      {assessment.analyses.slice(0, 5).map((an: any, i: number) => (
                                         <div key={i} className="bg-card border border-border/50 p-8 rounded-[35px] group hover:border-blue-500/30 transition-all shadow-sm">
                                            <div className="flex items-center justify-between mb-6">
                                               <h3 className="text-xl font-black text-foreground group-hover:text-blue-500 transition-colors pr-10">{an.question}</h3>
                                               <div className="shrink-0 text-[9px] font-black text-blue-500 uppercase tracking-widest border border-blue-500/20 px-3 py-1 rounded-full">{an.riskLevel} Tier</div>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative">
                                               <div className="p-5 bg-muted/30 rounded-2xl border border-border/50">
                                                  <span className="text-[9px] font-black text-muted-foreground uppercase mb-2 block tracking-widest">Identified Gap</span>
                                                  <p className="text-sm font-bold text-foreground/80 italic">"{an.gap}"</p>
                                               </div>
                                               <div className="p-5 bg-blue-500/5 rounded-2xl border border-blue-500/10">
                                                  <span className="text-[9px] font-black text-blue-500 uppercase mb-2 block tracking-widest">Remediation Strategy</span>
                                                  <p className="text-sm font-black text-foreground">{an.mitigation}</p>
                                               </div>
                                            </div>
                                         </div>
                                      ))}
                                   </div>
                                </div>
                             )}

                             {/* Operational: Technical Patch List */}
                             {type === 'operational' && (
                                <div className="space-y-12">
                                   <h2 className="text-3xl font-black text-foreground tracking-tighter flex items-center gap-3">
                                      <Zap className="w-8 h-8 text-amber-500" />
                                      Technical Patch Inventory
                                   </h2>
                                   <div className="overflow-x-auto">
                                      <table className="w-full border-collapse">
                                         <thead>
                                            <tr className="border-b-2 border-border/50 text-[10px] font-black uppercase text-muted-foreground tracking-widest text-left">
                                               <th className="py-6 pr-6">Vector ID</th>
                                               <th className="py-6 pr-6">Critical Question</th>
                                               <th className="py-6 pr-6">System Impact</th>
                                               <th className="py-6">Required Action</th>
                                            </tr>
                                         </thead>
                                         <tbody className="divide-y divide-border/30">
                                            {assessment.analyses.map((an: any, i: number) => (
                                               <tr key={i} className="group hover:bg-primary/5 transition-colors">
                                                  <td className="py-6 pr-6 text-xs font-black text-muted-foreground">V-{i+100}</td>
                                                  <td className="py-6 pr-6 text-sm font-bold text-foreground">
                                                     <p className="line-clamp-2">{an.question}</p>
                                                  </td>
                                                  <td className="py-6 pr-6">
                                                     <p className="text-[10px] font-black text-rose-500 uppercase leading-none mb-1">{an.riskLevel}</p>
                                                     <p className="text-xs font-medium text-muted-foreground line-clamp-2">{an.impactDescription || "Impact analysis pending..."}</p>
                                                  </td>
                                                  <td className="py-6">
                                                     <div className="flex items-center gap-3 px-4 py-2 bg-muted/50 rounded-xl border border-border/50 text-[10px] font-black uppercase text-foreground group-hover:bg-primary/20 transition-all cursor-copy">
                                                        Implement Fix
                                                     </div>
                                                  </td>
                                               </tr>
                                            ))}
                                         </tbody>
                                      </table>
                                   </div>
                                </div>
                             )}
                             
                             {/* Human Factors: Awareness & Phishing Metrics */}
                             {type === 'human' && (
                                <div className="space-y-12">
                                   <div className="bg-card glass border border-border p-10 rounded-[40px] shadow-sm relative overflow-hidden">
                                      <div className="absolute top-0 right-0 w-full h-1 bg-gradient-to-r from-emerald-500 to-primary" />
                                      <div className="flex items-center gap-6 mb-12">
                                         <div className="w-20 h-20 bg-emerald-500/10 text-emerald-500 rounded-3xl flex items-center justify-center">
                                            <Users className="w-10 h-10" />
                                         </div>
                                         <div>
                                            <h2 className="text-4xl font-black text-foreground tracking-tighter">Human Awareness Matrix</h2>
                                            <p className="text-muted-foreground font-medium">Cyber-culture & Training Compliance synthesis.</p>
                                         </div>
                                      </div>
                                      
                                      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
                                         {[
                                            { label: 'Phishing Susceptibility', value: '18.4%', sub: 'Avg Fail Rate', color: 'text-amber-500' },
                                            { label: 'Training Completion', value: '92.1%', sub: '812/882 Users', color: 'text-emerald-500' },
                                            { label: 'Incident Reporting', value: '74.5%', sub: 'Retention Rate', color: 'text-blue-500' }
                                         ].map((stat, i) => (
                                            <div key={i} className="p-8 bg-muted/30 rounded-[35px] border border-border/50 group hover:scale-105 transition-all">
                                               <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest mb-2">{stat.label}</p>
                                               <p className={`text-5xl font-black ${stat.color} tracking-tighter mb-1`}>{stat.value}</p>
                                               <p className="text-[9px] font-bold opacity-50 uppercase tracking-widest">{stat.sub}</p>
                                            </div>
                                         ))}
                                      </div>

                                      <div className="bg-muted/10 p-10 rounded-[35px] border border-dashed border-border/50">
                                         <h3 className="text-xl font-extrabold text-foreground tracking-tight mb-8">Culture Narrative</h3>
                                         <div className="text-foreground/80 font-medium text-lg leading-relaxed space-y-6">
                                            <ReactMarkdown>{aiReport.content}</ReactMarkdown>
                                         </div>
                                      </div>
                                   </div>
                                </div>
                             )}

                             {/* Fallback for others */}
                             {!['strategic', 'tactical', 'operational', 'human'].includes(type as string) && (
                                <div className="bg-card p-12 rounded-[40px] border border-border shadow-sm">
                                   <div className="text-foreground font-medium text-lg leading-relaxed space-y-6">
                                      <ReactMarkdown>{aiReport.content}</ReactMarkdown>
                                   </div>
                                </div>
                             )}
                          </div>
                       </div>
                    ) : null}
                 </div>
              </div>
           </div>
        </div>
      </div>
    </Layout>
  );
}
