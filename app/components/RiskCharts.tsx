"use client";

import {
  PieChart,
  Pie,
  BarChart,
  Bar,
  Cell,
  Legend,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  AreaChart,
  Area,
  Brush,
  ReferenceArea
} from "recharts";
import { useRef, useMemo, useState } from "react";
import html2canvas from "html2canvas";
import ExcelJS from "exceljs";
import { 
  Download, 
  PieChart as PieIcon, 
  BarChart2, 
  TrendingUp, 
  ShieldAlert, 
  FileSpreadsheet,
  Grid3X3,
  Calendar,
  History,
  Activity
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";

export interface RiskVisualizationData {
  level: string;
  count: number;
  color: string;
}

interface RiskChartsProps {
  data: RiskVisualizationData[];
  chartType: "pie" | "bar" | "area" | "trend" | "heatmap";
  companyName?: string;
  date?: string;
  assessmentData?: Array<{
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
    date?: string;
  }>;
}

export const RiskCharts: React.FC<RiskChartsProps> = ({
  data,
  chartType,
  companyName = "All Companies",
  date = "",
  assessmentData = [],
}) => {
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const [timeRange, setTimeRange] = useState<"7d" | "30d" | "3m" | "all">("all");
  const [timeGroup, setTimeGroup] = useState<"day" | "week" | "month" | "year">("day");
  const [legendState, setLegendState] = useState<Record<string, boolean>>({
    Critical: true, High: true, Medium: true, Low: true
  });

  // 1. Filter Data by Time Range
  const filteredAssessments = useMemo(() => {
    if (timeRange === 'all') return assessmentData;
    const now = new Date();
    const rangeMap = { '7d': 7, '30d': 30, '3m': 90 };
    const cutoff = new Date();
    cutoff.setDate(now.getDate() - rangeMap[timeRange as keyof typeof rangeMap]);
    return assessmentData.filter(item => item.date && parseISO(item.date) >= cutoff);
  }, [assessmentData, timeRange]);

  // 2. Prepare Trend Data (Dynamic Grouping)
  const trendData = useMemo(() => {
    const map: Record<string, any> = {};
    filteredAssessments.forEach(item => {
      const d = item.date ? parseISO(item.date) : new Date();
      let label = "";
      if (timeGroup === 'day') label = format(d, "MMM d");
      else if (timeGroup === 'week') label = `Week ${format(d, "w")}`;
      else if (timeGroup === 'month') label = format(d, "MMM yyyy");
      else if (timeGroup === 'year') label = format(d, "yyyy");

      if (!map[label]) map[label] = { label, Critical: 0, High: 0, Medium: 0, Low: 0, rawDate: d };
      const level = item.riskLevel || "Low";
      if (map[label][level] !== undefined) map[label][level]++;
    });
    return Object.values(map).sort((a, b) => a.rawDate.getTime() - b.rawDate.getTime());
  }, [filteredAssessments, timeGroup]);

  // 3. Prepare Heatmap Data
  const matrixData = useMemo(() => {
    const grid = Array(5).fill(0).map(() => Array(5).fill(0));
    filteredAssessments.forEach(item => {
      const l = Math.max(0, Math.min(4, (item.likelihood || 1) - 1));
      const i = Math.max(0, Math.min(4, (item.impact || 1) - 1));
      grid[i][l]++;
    });
    return grid;
  }, [filteredAssessments]);
  if (!data || data.length === 0) {
    return (
      <div className="bg-card/50 border-2 border-dashed border-border rounded-2xl p-16 text-center animate-pulse">
        <ShieldAlert className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-20" />
        <p className="text-foreground font-black text-xl mb-2">Intelligence Gap Detected</p>
        <p className="text-muted-foreground max-w-xs mx-auto text-sm font-medium">
          Insufficient data points to generate visual risk mapping. Please synchronize assessments.
        </p>
      </div>
    );
  }

  const totalRisks = data.reduce((sum, item) => sum + item.count, 0);

  const handleDownloadExcel = async () => {
    if (!chartContainerRef.current) return;
    try {
      const promise = new Promise(async (resolve, reject) => {
        try {
          const canvas = await html2canvas(chartContainerRef.current!, {
            backgroundColor: "#020617", useCORS: true, scale: 2,
          });
          const chartImageData = canvas.toDataURL("image/png");
          const workbook = new ExcelJS.Workbook();
          const worksheet = workbook.addWorksheet("INSA Risk Report");
          
          worksheet.columns = [
            { header: "Control Point", width: 40, key: "question" },
            { header: "Likelihood", width: 10, key: "likelihood" },
            { header: "Impact", width: 10, key: "impact" },
            { header: "Severity", width: 12, key: "riskLevel" },
            { header: "Mitigation", width: 30, key: "mitigation" },
          ];

          assessmentData.forEach(item => {
             worksheet.addRow({
                question: item.question,
                likelihood: item.likelihood,
                impact: item.impact,
                riskLevel: item.riskLevel,
                mitigation: item.mitigation
             });
          });

          const buffer = await workbook.xlsx.writeBuffer();
          const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
          const link = document.createElement("a");
          link.href = URL.createObjectURL(blob);
          link.download = `INSA_Risk_Map_${companyName}.xlsx`;
          link.click();
          resolve(true);
        } catch (e) {
          reject(e);
        }
      });
      toast.promise(promise, {
        loading: 'Compiling risk datasets...',
        success: 'Report exported to XLSX.',
        error: 'Export error.',
      });
    } catch (err) {}
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-card/95 backdrop-blur-md p-4 rounded-xl border border-border shadow-2xl">
          <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest mb-2">{label || payload[0].name}</p>
          <div className="space-y-2">
            {payload.map((p: any, i: number) => (
               <div key={i} className="flex items-center justify-between gap-6">
                 <div className="flex items-center gap-2">
                   <div className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                   <span className="text-xs font-bold text-foreground">{p.name}</span>
                 </div>
                 <span className="text-sm font-black text-primary">{p.value}</span>
               </div>
            ))}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Header Area */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6 bg-card/40 p-1.5 rounded-2xl border">
        <div className="flex items-center gap-4 px-4 py-2">
           <div className={`p-3 rounded-2xl border transition-all ${chartType === 'heatmap' ? 'bg-orange-500/10 text-orange-500 border-orange-500/20' : 'bg-primary/10 text-primary border-primary/20'}`}>
              {chartType === 'heatmap' ? <Grid3X3 className="w-5 h-5" /> : <Activity className="w-5 h-5" />}
           </div>
           <div>
              <h3 className="font-black text-lg text-foreground tracking-tight leading-none px-2 py-4">
                {chartType === 'heatmap' ? 'Interactive Risk Matrix' : 'Risk Analytical Mapping'}
              </h3>
           </div>
        </div>

        {/* Dynamic Controls Sub-Header */}
        <div className="flex items-center gap-4 px-4">
           {/* Time range buttons removed per user request */}

           <button
             onClick={handleDownloadExcel}
             className="flex items-center gap-3 px-6 h-12 bg-primary text-primary-foreground rounded-xl text-xs font-black shadow-xl shadow-primary/20 hover:scale-[1.03] active:scale-[0.97] transition-all group shrink-0"
           >
             <FileSpreadsheet className="w-4 h-4 group-hover:rotate-12 transition-transform" />
             Export Data
           </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Main Observation Container */}
        <div
          ref={chartContainerRef}
          className="lg:col-span-12 bg-card glass shadow-2xl border border-border rounded-[40px] p-10 overflow-hidden group/chart relative shrink-0 min-h-[520px]"
        >
          <div className="flex items-center justify-between mb-10 relative z-20">
             <div>
                <h4 className="text-foreground font-black text-2xl tracking-tighter">
                   {chartType === 'trend' ? 'Risk Load Trends' : 'Criticality Mapping'}
                </h4>
                <p className="text-muted-foreground text-xs font-medium">
                   {chartType === 'trend' ? `Periodic analysis across ${timeRange.toUpperCase()} dataset` : 'Systemic impact and likelihood vectors'}
                </p>
             </div>
             {chartType === 'trend' && (
                <div className="flex items-center gap-2 p-1.5 bg-muted/20 rounded-xl border border-border/50">
                   {(['day', 'week', 'month'] as const).map((g) => (
                      <button
                         key={g}
                         onClick={() => setTimeGroup(g)}
                         className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${timeGroup === g ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}
                      >
                         {g}
                      </button>
                   ))}
                </div>
             )}
          </div>

          <div className="relative z-10 h-[380px]">
             {chartType === "heatmap" ? (
                <div className="grid grid-cols-5 gap-3 h-full w-full max-w-4xl mx-auto">
                   {matrixData.map((row, i) => (
                      row.map((cell, l) => {
                         const impact = 5 - i;
                         const likelihood = l + 1;
                         const score = impact * likelihood;
                         let color = "bg-green-500/10 border-green-500/20 text-green-500";
                         if (score >= 15) color = "bg-red-500 text-white border-red-600 shadow-xl shadow-red-500/30";
                         else if (score >= 9) color = "bg-orange-500 text-white border-orange-600 shadow-lg";
                         else if (score >= 4) color = "bg-yellow-400 text-black border-yellow-500 shadow-md";

                         return (
                            <div key={`${i}-${l}`} className={`relative rounded-2xl border flex items-center justify-center transition-all duration-500 hover:scale-[1.1] hover:z-30 cursor-help ${color} group/cell`}>
                               <span className="text-3xl font-black">{cell || '0'}</span>
                               <div className="absolute bottom-2 right-2 text-[10px] font-black opacity-35 select-none">{likelihood}:{impact}</div>
                            </div>
                         );
                      })
                   ))}
                </div>
             ) : chartType === "pie" ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data}
                      dataKey="count"
                      nameKey="level"
                      cx="50%"
                      cy="50%"
                      innerRadius={110}
                      outerRadius={160}
                      paddingAngle={6}
                      stroke="none"
                    >
                      {data.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
             ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="colorCritical" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorHigh" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f97316" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorMedium" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#eab308" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#eab308" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorLow" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22c55e" stopOpacity={0.15}/>
                      <stop offset="95%" stopColor="#22c55e" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} opacity={0.1} />
                  <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={11} fontWeight="black" tickLine={false} axisLine={false} dy={10} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} fontWeight="black" tickLine={false} axisLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="Critical" stackId="1" stroke="#ef4444" fill="url(#colorCritical)" strokeWidth={3} hide={!legendState.Critical} />
                  <Area type="monotone" dataKey="High" stackId="1" stroke="#f97316" fill="url(#colorHigh)" strokeWidth={3} hide={!legendState.High} />
                  <Area type="monotone" dataKey="Medium" stackId="1" stroke="#eab308" fill="url(#colorMedium)" strokeWidth={3} hide={!legendState.Medium} />
                  <Area type="monotone" dataKey="Low" stackId="1" stroke="#22c55e" fill="url(#colorLow)" strokeWidth={3} hide={!legendState.Low} />
                  <Brush dataKey="label" height={30} stroke="hsl(var(--primary))" fill="hsl(var(--card))" />
                </AreaChart>
              </ResponsiveContainer>
             )}

          </div>
        </div>

        {/* Legend Control Toggles */}
        {(chartType === "trend" || chartType === "area") && (
           <div className="lg:col-span-12 flex flex-col md:flex-row items-center justify-between gap-6 py-6 px-10 bg-muted/20 rounded-[32px] border group">
              <div className="flex flex-wrap items-center gap-4">
                {Object.keys(legendState).map(level => {
                  const isActive = legendState[level];
                  const colors: Record<string, string> = { Critical: '#ef4444', High: '#f97316', Medium: '#eab308', Low: '#22c55e' };
                  return (
                      <button
                        key={level}
                        onClick={() => setLegendState(prev => ({ ...prev, [level]: !prev[level] }))}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-[10px] font-black transition-all ${
                            isActive ? 'bg-background border-primary/20 text-foreground shadow-sm' : 'bg-transparent border-border text-muted-foreground grayscale opacity-40'
                        }`}
                      >
                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: colors[level] }} />
                        {level.toUpperCase()}
                        <span className={`ml-1 px-1.5 py-0.5 rounded-md bg-muted text-[8px] ${isActive ? 'text-primary' : ''}`}>{isActive ? 'ACTIVE' : 'OFF'}</span>
                      </button>
                  );
                })}
              </div>
              
              <div className="flex items-center gap-8 pl-8 border-l border-border/50">
                 <div className="text-center">
                    <p className="text-[10px] font-black text-muted-foreground uppercase opacity-40 mb-1">Peak Intensity</p>
                    <p className="text-2xl font-black text-red-500">{Math.max(...trendData.map(d => d.Critical))}</p>
                 </div>
                 <div className="text-center">
                    <p className="text-[10px] font-black text-muted-foreground uppercase opacity-40 mb-1">Mean Volatility</p>
                    <p className="text-2xl font-black text-primary">{(totalRisks / trendData.length || 0).toFixed(1)}</p>
                 </div>
                 <div className="text-center">
                    <p className="text-[10px] font-black text-muted-foreground uppercase opacity-40 mb-1">System Health</p>
                    <p className="text-2xl font-black text-green-500">{(data.find(d => d.level === 'Low')?.count || 0)}</p>
                 </div>
              </div>
           </div>
        )}
      </div>
    </div>
  );
};



