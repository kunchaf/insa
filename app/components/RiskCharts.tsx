"use client";

import { useRef, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import ExcelJS from "exceljs";
import html2canvas from "html2canvas";
import {
  Grid3X3, BarChart2, PieChart as PieIcon, TrendingUp,
  Activity, FileSpreadsheet, ShieldAlert, Radar, ChevronDown
} from "lucide-react";

// Nivo charts
import { ResponsiveBar } from "@nivo/bar";
import { ResponsivePie } from "@nivo/pie";
import { ResponsiveLine } from "@nivo/line";
import { ResponsiveRadar } from "@nivo/radar";

export interface RiskVisualizationData {
  level: string;
  count: number;
  color: string;
}

export type ChartType = "heatmap" | "bar" | "pie" | "line" | "radar";

interface AssessmentItem {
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
  category?: string;
  level?: string;
}

interface RiskChartsProps {
  data: RiskVisualizationData[];
  chartType: ChartType;
  companyName?: string;
  date?: string;
  assessmentData?: AssessmentItem[];
}

const RISK_COLORS: Record<string, string> = {
  CRITICAL: "#ef4444",
  HIGH: "#f97316",
  MEDIUM: "#eab308",
  LOW: "#22c55e",
  VERY_LOW: "#3b82f6",
  Critical: "#ef4444",
  High: "#f97316",
  Medium: "#eab308",
  Low: "#22c55e",
};

const NIVO_THEME = {
  background: "transparent",
  text: { fontSize: 11, fill: "hsl(var(--muted-foreground))", fontWeight: 700 },
  axis: {
    ticks: { text: { fontSize: 11, fill: "hsl(var(--muted-foreground))", fontWeight: 700 } },
    legend: { text: { fontSize: 12, fill: "hsl(var(--muted-foreground))" } },
  },
  grid: { line: { stroke: "hsl(var(--border))", strokeWidth: 1, strokeOpacity: 0.3 } },
  tooltip: {
    container: {
      background: "hsl(var(--card))",
      border: "1px solid hsl(var(--border))",
      borderRadius: "12px",
      boxShadow: "0 20px 40px rgba(0,0,0,0.4)",
      color: "hsl(var(--foreground))",
      fontSize: 12,
      fontWeight: 700,
      padding: "10px 14px",
    },
  },
  legends: { text: { fontSize: 11, fill: "hsl(var(--muted-foreground))", fontWeight: 700 } },
};

// ─── Heatmap (unchanged logic) ───────────────────────────────────────────────
function HeatmapChart({ assessmentData }: { assessmentData: AssessmentItem[] }) {
  const grid = useMemo(() => {
    const g = Array(5).fill(0).map(() => Array(5).fill(0));
    assessmentData.forEach(item => {
      const l = Math.max(0, Math.min(4, (item.likelihood || 1) - 1));
      const i = Math.max(0, Math.min(4, (item.impact || 1) - 1));
      g[i][l]++;
    });
    return g;
  }, [assessmentData]);

  return (
    <div className="h-full flex flex-col gap-2">
      <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">← Likelihood →</span>
        <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">↑ Impact ↑</span>
      </div>
      <div className="grid grid-cols-5 gap-2 flex-1">
        {grid.map((row, i) =>
          row.map((cell, l) => {
            const impact = 5 - i;
            const likelihood = l + 1;
            const score = impact * likelihood;
            let cls = "bg-green-500/15 border-green-500/30 text-green-400";
            if (score >= 15) cls = "bg-red-500 border-red-600 text-white shadow-xl shadow-red-500/40";
            else if (score >= 9) cls = "bg-orange-500 border-orange-600 text-white shadow-lg shadow-orange-500/30";
            else if (score >= 4) cls = "bg-yellow-400 border-yellow-500 text-black shadow-md";
            return (
              <motion.div
                key={`${i}-${l}`}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: (i * 5 + l) * 0.02 }}
                whileHover={{ scale: 1.12, zIndex: 30 }}
                className={`relative rounded-2xl border flex flex-col items-center justify-center cursor-help transition-all ${cls}`}
              >
                <span className="text-2xl font-black">{cell || "·"}</span>
                <span className="text-[9px] font-black opacity-50">{likelihood}×{impact}</span>
              </motion.div>
            );
          })
        )}
      </div>
      <div className="flex items-center justify-center gap-4 mt-2">
        {[
          { label: "Low (1-3)", cls: "bg-green-500/20 text-green-400 border-green-500/30" },
          { label: "Medium (4-8)", cls: "bg-yellow-400/20 text-yellow-400 border-yellow-500/30" },
          { label: "High (9-14)", cls: "bg-orange-500/20 text-orange-400 border-orange-500/30" },
          { label: "Critical (15+)", cls: "bg-red-500/20 text-red-400 border-red-500/30" },
        ].map(({ label, cls }) => (
          <div key={label} className={`px-3 py-1 rounded-full border text-[9px] font-black ${cls}`}>{label}</div>
        ))}
      </div>
    </div>
  );
}

// ─── Bar Chart: Risk count by category/level ─────────────────────────────────
function BarChartView({ assessmentData }: { assessmentData: AssessmentItem[] }) {
  const barData = useMemo(() => {
    const map: Record<string, Record<string, number>> = {};
    assessmentData.forEach(item => {
      const cat = item.level || item.category || "General";
      const lvl = (item.riskLevel || "LOW").replace("VERY_LOW", "Low").replace("CRITICAL", "Critical").replace("HIGH", "High").replace("MEDIUM", "Medium").replace("LOW", "Low");
      if (!map[cat]) map[cat] = { Critical: 0, High: 0, Medium: 0, Low: 0 };
      if (map[cat][lvl] !== undefined) map[cat][lvl]++;
    });
    return Object.entries(map).map(([id, vals]) => ({ id, ...vals }));
  }, [assessmentData]);

  if (!barData.length) return <EmptyState />;

  return (
    <ResponsiveBar
      data={barData}
      keys={["Critical", "High", "Medium", "Low"]}
      indexBy="id"
      margin={{ top: 20, right: 20, bottom: 50, left: 50 }}
      padding={0.35}
      groupMode="stacked"
      colors={({ id }) => RISK_COLORS[id as string] || "#888"}
      theme={NIVO_THEME}
      borderRadius={6}
      axisBottom={{ tickSize: 0, tickPadding: 10, legend: "Assessment Level", legendPosition: "middle", legendOffset: 40 }}
      axisLeft={{ tickSize: 0, tickPadding: 10, legend: "Count", legendPosition: "middle", legendOffset: -40 }}
      enableLabel={false}
      animate
      motionConfig="gentle"
      tooltip={({ id, value, color }) => (
        <div className="bg-card border border-border rounded-xl px-4 py-2 text-xs font-black shadow-2xl flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
          <span className="text-muted-foreground">{id}:</span>
          <span className="text-foreground">{value}</span>
        </div>
      )}
    />
  );
}

// ─── Pie Chart: Risk composition (proportional) ───────────────────────────────
function PieChartView({ data }: { data: RiskVisualizationData[] }) {
  const pieData = useMemo(() =>
    data.map(d => ({ id: d.level, label: d.level, value: d.count, color: d.color })),
    [data]
  );

  if (!pieData.length) return <EmptyState />;

  return (
    <ResponsivePie
      data={pieData}
      margin={{ top: 30, right: 80, bottom: 30, left: 80 }}
      innerRadius={0.55}
      padAngle={3}
      cornerRadius={8}
      colors={({ data }) => data.color}
      theme={NIVO_THEME}
      borderWidth={0}
      enableArcLinkLabels
      arcLinkLabelsSkipAngle={10}
      arcLinkLabelsTextColor="hsl(var(--muted-foreground))"
      arcLinkLabelsThickness={2}
      arcLinkLabelsColor={{ from: "color" }}
      arcLabelsSkipAngle={15}
      arcLabelsTextColor="#fff"
      animate
      motionConfig="gentle"
      tooltip={({ datum }) => (
        <div className="bg-card border border-border rounded-xl px-4 py-2 text-xs font-black shadow-2xl flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: datum.color }} />
          <span className="text-muted-foreground">{datum.label}:</span>
          <span className="text-foreground">{datum.value}</span>
        </div>
      )}
      legends={[{
        anchor: "bottom",
        direction: "row",
        justify: false,
        translateY: 20,
        itemWidth: 80,
        itemHeight: 18,
        itemTextColor: "hsl(var(--muted-foreground))",
        symbolSize: 10,
        symbolShape: "circle",
      }]}
    />
  );
}

// ─── Line Chart: Risk trend over time ────────────────────────────────────────
function LineChartView({ assessmentData }: { assessmentData: AssessmentItem[] }) {
  const [group, setGroup] = useState<"day" | "week" | "month">("day");

  const lineData = useMemo(() => {
    const map: Record<string, Record<string, number>> = {};
    assessmentData.forEach(item => {
      if (!item.date) return;
      const d = parseISO(item.date);
      const label = group === "day" ? format(d, "MMM d") : group === "week" ? `W${format(d, "w")}` : format(d, "MMM yy");
      if (!map[label]) map[label] = { Critical: 0, High: 0, Medium: 0, Low: 0 };
      const lvl = (item.riskLevel || "LOW").replace("VERY_LOW", "Low").replace("CRITICAL", "Critical").replace("HIGH", "High").replace("MEDIUM", "Medium").replace("LOW", "Low");
      if (map[label][lvl] !== undefined) map[label][lvl]++;
    });
    const sorted = Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
    return (["Critical", "High", "Medium", "Low"] as const).map(level => ({
      id: level,
      color: RISK_COLORS[level],
      data: sorted.map(([x, vals]) => ({ x, y: vals[level] || 0 })),
    }));
  }, [assessmentData, group]);

  if (!lineData[0]?.data.length) return <EmptyState />;

  return (
    <div className="h-full flex flex-col">
      <div className="flex justify-end mb-3">
        <div className="flex gap-1 p-1 bg-muted/20 rounded-xl border border-border/50">
          {(["day", "week", "month"] as const).map(g => (
            <button key={g} onClick={() => setGroup(g)}
              className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${group === g ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>
              {g}
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1">
        <ResponsiveLine
          data={lineData}
          margin={{ top: 10, right: 20, bottom: 50, left: 50 }}
          xScale={{ type: "point" }}
          yScale={{ type: "linear", min: 0, stacked: false }}
          colors={({ color }) => color}
          theme={NIVO_THEME}
          curve="monotoneX"
          lineWidth={3}
          pointSize={8}
          pointColor={{ from: "color" }}
          pointBorderWidth={2}
          pointBorderColor={{ from: "serieColor" }}
          enableArea
          areaOpacity={0.12}
          axisBottom={{ tickSize: 0, tickPadding: 10, tickRotation: -30 }}
          axisLeft={{ tickSize: 0, tickPadding: 10 }}
          enableGridX={false}
          animate
          motionConfig="gentle"
          tooltip={({ point }) => (
            <div className="bg-card border border-border rounded-xl px-4 py-2 text-xs font-black shadow-2xl flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: point.color }} />
              <span className="text-muted-foreground">{point.serieId} @ {point.data.xFormatted}:</span>
              <span className="text-foreground">{point.data.yFormatted}</span>
            </div>
          )}
          legends={[{
            anchor: "bottom",
            direction: "row",
            justify: false,
            translateY: 45,
            itemWidth: 70,
            itemHeight: 18,
            itemTextColor: "hsl(var(--muted-foreground))",
            symbolSize: 10,
            symbolShape: "circle",
          }]}
        />
      </div>
    </div>
  );
}

// ─── Radar Chart: Risk profile by assessment level ────────────────────────────
function RadarChartView({ assessmentData }: { assessmentData: AssessmentItem[] }) {
  const radarData = useMemo(() => {
    const levels = ["operational", "tactical", "strategic"];
    const riskLevels = ["Critical", "High", "Medium", "Low"];
    const map: Record<string, Record<string, number>> = {};
    levels.forEach(l => { map[l] = { Critical: 0, High: 0, Medium: 0, Low: 0 }; });
    assessmentData.forEach(item => {
      const lvl = (item.level || "operational").toLowerCase();
      const risk = (item.riskLevel || "LOW").replace("VERY_LOW", "Low").replace("CRITICAL", "Critical").replace("HIGH", "High").replace("MEDIUM", "Medium").replace("LOW", "Low");
      if (map[lvl] && map[lvl][risk] !== undefined) map[lvl][risk]++;
    });
    return riskLevels.map(risk => ({
      risk,
      ...Object.fromEntries(levels.map(l => [l.charAt(0).toUpperCase() + l.slice(1), map[l][risk] || 0])),
    }));
  }, [assessmentData]);

  if (!radarData.every(d => Object.values(d).slice(1).every(v => v === 0) === false)) return <EmptyState />;

  return (
    <ResponsiveRadar
      data={radarData}
      keys={["Operational", "Tactical", "Strategic"]}
      indexBy="risk"
      margin={{ top: 40, right: 80, bottom: 40, left: 80 }}
      valueFormat=">-.0f"
      theme={NIVO_THEME}
      colors={["#ef4444", "#f97316", "#3b82f6"]}
      fillOpacity={0.15}
      blendMode="normal"
      animate
      motionConfig="gentle"
      gridLabelOffset={16}
      dotSize={8}
      dotColor={{ from: "color" }}
      dotBorderWidth={2}
      dotBorderColor={{ from: "color" }}
      legends={[{
        anchor: "top-left",
        direction: "column",
        translateX: -50,
        translateY: -30,
        itemWidth: 80,
        itemHeight: 20,
        itemTextColor: "hsl(var(--muted-foreground))",
        symbolSize: 10,
        symbolShape: "circle",
      }]}
      tooltip={({ index, data }) => (
        <div className="bg-card border border-border rounded-xl px-4 py-2 text-xs font-black shadow-2xl">
          <p className="text-muted-foreground mb-1">{index}</p>
          {data.map((d: any) => (
            <div key={d.id} className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }} />
              <span>{d.id}: {d.value}</span>
            </div>
          ))}
        </div>
      )}
    />
  );
}

function EmptyState() {
  return (
    <div className="h-full flex flex-col items-center justify-center gap-4 opacity-40">
      <ShieldAlert className="w-10 h-10 text-muted-foreground" />
      <p className="text-xs font-black text-muted-foreground uppercase tracking-widest">No data available</p>
    </div>
  );
}

// ─── Chart metadata ───────────────────────────────────────────────────────────
export const CHART_META: Record<ChartType, { label: string; description: string; icon: React.ReactNode; color: string }> = {
  heatmap: {
    label: "Risk Matrix",
    description: "Likelihood vs Impact heatmap",
    icon: <Grid3X3 className="w-4 h-4" />,
    color: "bg-orange-500/10 text-orange-500 border-orange-500/20",
  },
  bar: {
    label: "Level Breakdown",
    description: "Risk count by assessment level",
    icon: <BarChart2 className="w-4 h-4" />,
    color: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  },
  pie: {
    label: "Composition",
    description: "Proportional risk distribution",
    icon: <PieIcon className="w-4 h-4" />,
    color: "bg-purple-500/10 text-purple-500 border-purple-500/20",
  },
  line: {
    label: "Trend Over Time",
    description: "Risk evolution across time periods",
    icon: <TrendingUp className="w-4 h-4" />,
    color: "bg-primary/10 text-primary border-primary/20",
  },
  radar: {
    label: "Risk Profile",
    description: "Operational vs Tactical vs Strategic",
    icon: <Activity className="w-4 h-4" />,
    color: "bg-green-500/10 text-green-500 border-green-500/20",
  },
};

// ─── Main RiskCharts component ────────────────────────────────────────────────
export const RiskCharts: React.FC<RiskChartsProps> = ({
  data,
  chartType,
  companyName = "All Companies",
  date = "",
  assessmentData = [],
}) => {
  const chartRef = useRef<HTMLDivElement>(null);
  const meta = CHART_META[chartType];

  const handleExport = async () => {
    if (!chartRef.current) return;
    const promise = (async () => {
      const canvas = await html2canvas(chartRef.current!, { backgroundColor: "#020617", useCORS: true, scale: 2 });
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Risk Report");
      ws.columns = [
        { header: "Question", width: 40, key: "question" },
        { header: "Likelihood", width: 12, key: "likelihood" },
        { header: "Impact", width: 12, key: "impact" },
        { header: "Risk Score", width: 12, key: "riskScore" },
        { header: "Risk Level", width: 14, key: "riskLevel" },
        { header: "Mitigation", width: 40, key: "mitigation" },
      ];
      assessmentData.forEach(item => ws.addRow(item));
      const buf = await wb.xlsx.writeBuffer();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      a.download = `Risk_Report_${companyName}.xlsx`;
      a.click();
    })();
    toast.promise(promise, { loading: "Exporting...", success: "Exported.", error: "Export failed." });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="bg-card border border-border rounded-[28px] overflow-hidden shadow-xl"
    >
      {/* Card Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border/50 bg-muted/10">
        <div className="flex items-center gap-3">
          <div className={`p-2.5 rounded-xl border ${meta.color}`}>{meta.icon}</div>
          <div>
            <p className="font-black text-sm text-foreground leading-none">{meta.label}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">{meta.description}</p>
          </div>
        </div>
        <button
          onClick={handleExport}
          className="flex items-center gap-2 px-4 py-2 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          Export
        </button>
      </div>

      {/* Chart Body */}
      <div ref={chartRef} className="p-6 h-[380px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={chartType}
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.3 }}
            className="h-full"
          >
            {chartType === "heatmap" && <HeatmapChart assessmentData={assessmentData} />}
            {chartType === "bar" && <BarChartView assessmentData={assessmentData} />}
            {chartType === "pie" && <PieChartView data={data} />}
            {chartType === "line" && <LineChartView assessmentData={assessmentData} />}
            {chartType === "radar" && <RadarChartView assessmentData={assessmentData} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
};
