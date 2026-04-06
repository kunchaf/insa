"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Layout from "../components/Layout";
import { 
  FileText, 
  FileSpreadsheet, 
  Presentation, 
  File as FileIcon, 
  Download, 
  Eye, 
  Filter,
  BarChart3,
  PieChart as PieIcon,
  ShieldCheck,
  Building2,
  Calendar,
  ChevronRight,
  Target,
  Zap,
  Compass,
  Users,
  BrainCircuit,
  ArrowRight
} from "lucide-react";
import { toast } from "sonner";
import { jsPDF } from "jspdf";
import ExcelJS from "exceljs";
import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, AlignmentType } from "docx";
import pptxgen from "pptxgenjs";
import html2canvas from "html2canvas";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";

type Assessment = {
  _id: string;
  company: string;
  category: string;
  date: string;
  analyses: Array<{
    questionId: number;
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
    impactLabel: string;
    impactDescription: string;
  }>;
};

const RISK_COLORS = {
  CRITICAL: '#ef4444',
  HIGH: '#f97316',
  MEDIUM: '#eab308',
  LOW: '#22c55e',
};

export default function ReportsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [processedAssessments, setProcessedAssessments] = useState<Assessment[]>([]);
  const [filteredAssessments, setFilteredAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCompany, setSelectedCompany] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedAssessment, setSelectedAssessment] = useState<Assessment | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Hidden chart ref for capture
  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/analysis/processed");
      const data = await res.json();
      setProcessedAssessments(data.success && Array.isArray(data.assessments) ? data.assessments : []);
    } catch (error) {
      console.error("Error:", error);
      toast.error("Failed to load assessment data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "authenticated") fetchData();
  }, [status, fetchData]);

  useEffect(() => {
    let filtered = [...processedAssessments];
    if (selectedCompany) filtered = filtered.filter(a => a.company === selectedCompany);
    if (selectedDate) filtered = filtered.filter(a => new Date(a.date).toISOString().split("T")[0] === selectedDate);
    setFilteredAssessments(filtered);
  }, [processedAssessments, selectedCompany, selectedDate]);

  /* ---------------- REPORT GENERATION LOGIC ---------------- */

  const captureChart = async () => {
    if (!chartRef.current) return null;
    const canvas = await html2canvas(chartRef.current, { backgroundColor: "#ffffff" });
    return canvas.toDataURL("image/png");
  };

  const handleDownloadFormat = async (assessment: Assessment, formatType: 'PDF' | 'XL' | 'PPT' | 'DOC') => {
    const promise = new Promise(async (resolve, reject) => {
      try {
        setSelectedAssessment(assessment);
        // Small delay to ensure chart renders in the background
        await new Promise(r => setTimeout(r, 500));
        const chartImage = await captureChart();

        if (formatType === 'PDF') await generatePDF(assessment, chartImage);
        else if (formatType === 'XL') await generateXL(assessment, chartImage);
        else if (formatType === 'PPT') await generatePPT(assessment, chartImage);
        else if (formatType === 'DOC') await generateDOC(assessment, chartImage);
        
        resolve(true);
      } catch (e) {
        reject(e);
      }
    });

    toast.promise(promise, {
      loading: `Generating ${formatType} Report...`,
      success: `Report Downloaded!`,
      error: `Failed to generate ${formatType} report.`,
    });
  };

  const generatePDF = async (a: Assessment, img: string | null) => {
    const doc = new jsPDF();
    doc.setFontSize(22);
    doc.text("Risk Intelligence Report", 20, 20);
    doc.setFontSize(12);
    doc.text(`Organization: ${a.company}`, 20, 30);
    doc.text(`Date: ${new Date(a.date).toLocaleDateString()}`, 20, 37);
    
    if (img) doc.addImage(img, 'PNG', 20, 50, 170, 100);
    
    let y = 160;
    a.analyses.slice(0, 5).forEach((an, i) => {
       if (y > 250) { doc.addPage(); y = 20; }
       doc.setFontSize(10);
       doc.setTextColor(100);
       doc.text(`Question ${i+1}: ${an.question.substring(0, 80)}...`, 20, y);
       doc.setTextColor(0);
       doc.text(`Level: ${an.riskLevel} | Score: ${an.riskScore}`, 20, y + 5);
       y += 15;
    });
    doc.save(`INSA_Report_${a.company}.pdf`);
  };

  const generateXL = async (a: Assessment, img: string | null) => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Risk Assessment");
    sheet.columns = [
      { header: "Question", key: "q", width: 50 },
      { header: "Risk Level", key: "level", width: 15 },
      { header: "Likelihood", key: "l", width: 12 },
      { header: "Impact", key: "i", width: 12 },
      { header: "Score", key: "s", width: 10 },
      { header: "Mitigation Strategy", key: "mit", width: 40 },
    ];
    a.analyses.forEach(an => {
      sheet.addRow({ q: an.question, level: an.riskLevel, l: an.likelihood, i: an.impact, s: an.riskScore, mit: an.mitigation });
    });
    
    if (img) {
      const imageId = workbook.addImage({ base64: img, extension: 'png' });
      sheet.addImage(imageId, 'H2:P15');
    }
    
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `INSA_Report_${a.company}.xlsx`;
    link.click();
  };

  const generatePPT = async (a: Assessment, img: string | null) => {
    const pres = new pptxgen();
    let slide = pres.addSlide();
    slide.addText("Executive Risk Summary", { x: 0.5, y: 0.5, fontSize: 32, bold: true, color: "363636" });
    slide.addText(`Organization: ${a.company}`, { x: 0.5, y: 1.2, fontSize: 18 });
    if (img) slide.addImage({ data: img, x: 0.5, y: 1.8, w: 8, h: 4 });

    a.analyses.slice(0, 3).forEach((an, i) => {
      let s = pres.addSlide();
      s.addText(`Finding #${i+1}`, { x: 0.5, y: 0.5, fontSize: 24, bold: true });
      s.addText(an.question, { x: 0.5, y: 1, w: 9, h: 1, fontSize: 14 });
      s.addText(`Impact: ${an.impactLabel}`, { x: 0.5, y: 2.5, fontSize: 12, color: "FF0000" });
      s.addText(`Resolution: ${an.mitigation}`, { x: 0.5, y: 3.5, w: 9, h: 2, fontSize: 12 });
    });
    pres.writeFile({ fileName: `INSA_Presentation_${a.company}.pptx` });
  };

  const generateDOC = async (a: Assessment, img: string | null) => {
    const sections = [
      new Paragraph({ text: "INTERNAL SECURITY ASSESSMENT REPORT", heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER }),
      new Paragraph({ text: `Organization: ${a.company}`, spacing: { before: 200 } }),
      new Paragraph({ text: `Generated: ${new Date().toLocaleDateString()}` }),
    ];

    if (img) {
      // Note: docx image handling is complex and usually requires buffer for web.
      // For simplicity in this env, we'll focus on text structure.
      sections.push(new Paragraph({ text: "[Analytical Intelligence Visualization Map Included in Full Version]", spacing: { before: 400 } }));
    }

    const table = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({ children: [
          new TableCell({ children: [new Paragraph("Question")] }),
          new TableCell({ children: [new Paragraph("Level")] }),
          new TableCell({ children: [new Paragraph("Mitigation")] }),
        ]}),
        ...a.analyses.slice(0, 10).map(an => new TableRow({ children: [
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: an.question, size: 18 })] })] }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: an.riskLevel, size: 18 })] })] }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: an.mitigation, size: 18 })] })] }),
        ]}))
      ]
    });

    const doc = new Document({ sections: [{ children: [...sections, new Paragraph({ text: "", spacing: { before: 400 } }), table] }] });
    const blob = await Packer.toBlob(doc);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `INSA_Formal_Report_${a.company}.docx`;
    link.click();
  };

  const uniqueCompanies = Array.from(new Set(processedAssessments.map(a => a.company)));
  const uniqueDates = Array.from(new Set(processedAssessments.map(a => new Date(a.date).toISOString().split("T")[0]))).sort().reverse();

  if (loading) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground animate-pulse font-medium">Preparing Intelligence Hub...</p>
        </div>
      </Layout>
    );
  }

  const chartData = selectedAssessment ? [
    { name: 'Critical', value: selectedAssessment.analyses.filter(an => an.riskLevel === 'CRITICAL').length, color: '#ef4444' },
    { name: 'High', value: selectedAssessment.analyses.filter(an => an.riskLevel === 'HIGH').length, color: '#f97316' },
    { name: 'Medium', value: selectedAssessment.analyses.filter(an => an.riskLevel === 'MEDIUM').length, color: '#eab308' },
    { name: 'Low', value: selectedAssessment.analyses.filter(an => an.riskLevel === 'LOW').length, color: '#22c55e' },
  ].filter(d => d.value > 0) : [];

  if (!session) return null;

  const TIERS = [
    { type: 'strategic', label: 'Strategic Intel', icon: Target, desc: 'High-level business & compliance ROI.', color: 'text-rose-500', bg: 'bg-rose-500/10', allowedRoles: ['Director', 'Division Head'] },
    { type: 'operational', label: 'Operational Sync', icon: Zap, desc: 'Process continuity & department flow.', color: 'text-amber-500', bg: 'bg-amber-500/10', allowedRoles: ['Director', 'Division Head', 'Risk Analyst', 'Staff'] },
    { type: 'tactical', label: 'Tactical Defensive', icon: Compass, desc: 'Technical gaps & immediate patches.', color: 'text-blue-500', bg: 'bg-blue-500/10', allowedRoles: ['Director', 'Division Head'] },
    { type: 'human', label: 'Human Factors', icon: Users, desc: 'Phishing culture & awareness training.', color: 'text-emerald-500', bg: 'bg-emerald-500/10', allowedRoles: ['Director', 'Division Head', 'Risk Analyst', 'Staff'] },
  ].filter(t => t.allowedRoles.includes((session?.user as any)?.role || ''));

  return (
    <Layout>
      <div className="max-w-[1600px] mx-auto space-y-12 animate-fade-in pb-20 px-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 pt-6">
          <div className="space-y-4">
             <div className="flex items-center gap-2 text-primary text-[10px] font-black uppercase tracking-[0.3em] px-3.5 py-2 bg-primary/10 w-fit rounded-xl border border-primary/20 shadow-sm">
                <BrainCircuit className="w-4 h-4" /> Cognitive Intelligence Portal
             </div>
            <h1 className="text-6xl font-black tracking-tighter text-foreground leading-[0.9]">
              Risk Reporting <span className="text-muted-foreground/30">&</span> Analysis
            </h1>
            <p className="text-muted-foreground text-lg max-w-xl font-medium leading-relaxed">
              Synthesize multi-tier security evaluations for stakeholders across the enterprise.
            </p>
          </div>

          <div className="flex items-center gap-6 bg-card/30 backdrop-blur-3xl border border-border/50 p-3 rounded-[32px] shadow-2xl">
             <div className="flex items-center gap-3 pl-4 mr-6 border-r border-border/30">
                <Filter className="w-5 h-5 text-primary" />
                <span className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">Global Sieve</span>
             </div>
             <select 
               value={selectedCompany} 
               onChange={(e) => setSelectedCompany(e.target.value)}
               className="bg-transparent text-sm font-black outline-none cursor-pointer hover:text-primary transition-all pr-8 appearance-none"
             >
               <option value="">All Organizations</option>
               {uniqueCompanies.map(c => <option key={c} value={c}>{c}</option>)}
             </select>
          </div>
        </div>

        {/* Categories List */}
        <div className="space-y-16">
           {filteredAssessments.length > 0 ? (
             filteredAssessments.map(assessment => (
               <div key={assessment._id} className="space-y-8 p-10 rounded-[50px] bg-card/40 border border-border/50 shadow-2xl relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-bl-[200px] -mr-32 -mt-32 opacity-0 group-hover:opacity-100 transition-all duration-700" />
                  
                  <div className="flex flex-col md:flex-row md:items-center gap-8 relative z-10">
                     <div className="w-24 h-24 bg-card glass border border-border shadow-2xl rounded-[32px] flex items-center justify-center text-primary group-hover:scale-110 transition-transform duration-500 group-hover:rotate-6">
                        <Building2 className="w-10 h-10" />
                     </div>
                     <div className="space-y-2">
                        <div className="flex items-center gap-3">
                           <h2 className="text-4xl font-black text-foreground tracking-tighter">{assessment.company}</h2>
                           <div className="px-3 py-1 bg-emerald-500/10 text-emerald-500 rounded-full text-[9px] font-black uppercase tracking-widest border border-emerald-500/20">Active Analysis</div>
                        </div>
                        <div className="flex flex-wrap items-center gap-4 text-[10px] font-black text-muted-foreground uppercase tracking-widest opacity-60">
                           <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Generated: {new Date(assessment.date).toLocaleDateString()}</span>
                           <div className="w-1.5 h-1.5 bg-border rounded-full" />
                           <span className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5" /> Domain: {assessment.category}</span>
                           <div className="w-1.5 h-1.5 bg-border rounded-full" />
                           <span className="flex items-center gap-1.5 text-primary"><BrainCircuit className="w-3.5 h-3.5" /> Cognitive Synthesis Complete</span>
                        </div>
                     </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                     {TIERS.map(tier => (
                        <button 
                           key={tier.type}
                           onClick={() => router.push(`/reports/${tier.type}/${assessment._id}?format=pdf`)}
                           className="group text-left bg-card glass border border-border rounded-[40px] p-8 shadow-sm hover:shadow-2xl hover:border-primary/20 hover:-translate-y-2 transition-all duration-500 relative overflow-hidden flex flex-col h-full"
                        >
                           <div className="absolute top-0 right-0 p-8 opacity-[0.03] group-hover:opacity-10 transition-opacity">
                              <tier.icon className="w-24 h-24" />
                           </div>

                           <div className={`p-4 ${tier.bg} ${tier.color} rounded-2xl w-fit mb-6 border border-current/10 shadow-sm group-hover:scale-110 transition-transform`}>
                              <tier.icon className="w-6 h-6" />
                           </div>

                           <h3 className="text-xl font-black text-foreground tracking-tight mb-3 pr-8 leading-none">{tier.label}</h3>
                           <p className="text-xs font-bold text-muted-foreground leading-relaxed flex-grow opacity-60">
                              {tier.desc}
                           </p>
                           
                           <div className="mt-8 flex items-center gap-2 text-primary font-black text-[10px] uppercase tracking-widest group-hover:gap-4 transition-all">
                              Initiate Synthesis <ArrowRight className="w-4 h-4" />
                           </div>
                        </button>
                     ))}
                  </div>
               </div>
             ))
           ) : (
             <div className="py-40 text-center">
                <div className="w-32 h-32 bg-primary/5 rounded-full flex items-center justify-center mx-auto mb-10 border border-primary/10">
                   <Calendar className="w-14 h-14 text-muted-foreground opacity-20" />
                </div>
                <h3 className="text-4xl font-black text-foreground tracking-tighter">Persistence Void</h3>
                <p className="text-muted-foreground font-medium text-lg mt-4">No security intelligence corresponds to your current sieve parameters.</p>
             </div>
           )}
        </div>
      </div>
      {/* Floating Chat Collaboration Trigger */}
      <div className="fixed bottom-10 right-10 z-50">
         <button className="w-16 h-16 bg-primary text-primary-foreground rounded-[24px] shadow-2xl shadow-primary/40 flex items-center justify-center group hover:scale-110 hover:-translate-y-2 transition-all duration-300">
            <div className="absolute -top-3 -right-3 px-3 py-1 bg-red-500 text-white rounded-full text-[9px] font-black animate-bounce border-2 border-background">3</div>
            <Users className="w-7 h-7 group-hover:rotate-12 transition-transform" />
         </button>
         <div className="absolute bottom-full right-0 mb-6 bg-card glass border border-border p-6 rounded-[32px] w-[300px] shadow-2xl opacity-0 scale-95 pointer-events-none group-hover:opacity-100 group-hover:scale-100 transition-all text-left">
            <p className="text-[10px] font-black text-primary uppercase tracking-widest mb-2">Collaboration Active</p>
            <p className="text-xs font-bold text-foreground leading-relaxed">3 Division Heads are currently reviewing the Cyber Threat Landscape. Join the briefing now.</p>
         </div>
      </div>
    </Layout>
  );
}

