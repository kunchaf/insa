"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldAlert, RefreshCw, ExternalLink, Filter,
  AlertTriangle, Zap, Info, Radio, Clock,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import Layout from "../../components/Layout";

interface ThreatNewsItem {
  _id: string;
  externalId: string;
  source: "cisa" | "ai" | "virustotal";
  title: string;
  summary: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  category: string;
  affectedSystems: string[];
  actionRequired: string;
  originalUrl?: string;
  publishedAt: string;
}

const SEVERITY_CONFIG: Record<string, { bg: string; border: string; badge: string; bar: string; icon: React.ReactNode }> = {
  critical: {
    bg: "bg-red-500/5 hover:bg-red-500/10",
    border: "border-red-500/30",
    badge: "bg-red-500/15 text-red-400 border-red-500/25",
    bar: "bg-red-500",
    icon: <AlertTriangle className="w-4 h-4 text-red-400" />,
  },
  high: {
    bg: "bg-orange-500/5 hover:bg-orange-500/10",
    border: "border-orange-500/30",
    badge: "bg-orange-500/15 text-orange-400 border-orange-500/25",
    bar: "bg-orange-500",
    icon: <Zap className="w-4 h-4 text-orange-400" />,
  },
  medium: {
    bg: "bg-yellow-500/5 hover:bg-yellow-500/10",
    border: "border-yellow-500/20",
    badge: "bg-yellow-500/15 text-yellow-400 border-yellow-500/25",
    bar: "bg-yellow-400",
    icon: <ShieldAlert className="w-4 h-4 text-yellow-400" />,
  },
  low: {
    bg: "bg-green-500/5 hover:bg-green-500/10",
    border: "border-green-500/20",
    badge: "bg-green-500/15 text-green-400 border-green-500/25",
    bar: "bg-green-500",
    icon: <Info className="w-4 h-4 text-green-400" />,
  },
  info: {
    bg: "bg-blue-500/5 hover:bg-blue-500/10",
    border: "border-blue-500/20",
    badge: "bg-blue-500/15 text-blue-400 border-blue-500/25",
    bar: "bg-blue-500",
    icon: <Info className="w-4 h-4 text-blue-400" />,
  },
};

const SOURCE_LABEL: Record<string, string> = {
  cisa: "CISA KEV",
  virustotal: "VirusTotal",
  ai: "AI Intel",
};

export default function ThreatNewsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [news, setNews] = useState<ThreatNewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [severityFilter, setSeverityFilter] = useState("all");
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  const fetchNews = useCallback(async () => {
    try {
      const res = await fetch(`/api/threats/news?limit=30${severityFilter !== "all" ? `&severity=${severityFilter}` : ""}`);
      const data = await res.json();
      if (data.success) setNews(data.news);
    } catch { /* silent */ } finally {
      setLoading(false);
    }
  }, [severityFilter]);

  useEffect(() => { fetchNews(); }, [fetchNews]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await fetch("/api/threats/news", { method: "POST" });
      await fetchNews();
    } finally {
      setRefreshing(false);
    }
  };

  const counts = {
    critical: news.filter(n => n.severity === "critical").length,
    high: news.filter(n => n.severity === "high").length,
    medium: news.filter(n => n.severity === "medium").length,
    low: news.filter(n => n.severity === "low").length,
  };

  if (status === "loading" || loading) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground text-sm animate-pulse">Loading threat intelligence...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-[1100px] mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Radio className="w-4 h-4 text-red-400 animate-pulse" />
              <span className="text-[10px] font-black uppercase tracking-widest text-red-400">Live Feed</span>
            </div>
            <h1 className="text-3xl font-black tracking-tight text-foreground">Threat Intelligence</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Real-world cybersecurity threats and vulnerabilities you need to know about.
            </p>
          </div>
          <button
            onClick={refresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-4 py-2 bg-card border border-border rounded-xl text-sm font-bold hover:bg-muted transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Fetching..." : "Refresh Feed"}
          </button>
        </div>

        {/* Summary stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(["critical", "high", "medium", "low"] as const).map(s => {
            const cfg = SEVERITY_CONFIG[s];
            return (
              <motion.button
                key={s}
                whileHover={{ y: -2 }}
                onClick={() => setSeverityFilter(severityFilter === s ? "all" : s)}
                className={`p-4 rounded-2xl border text-left transition-all ${cfg.bg} ${cfg.border} ${severityFilter === s ? "ring-2 ring-primary/40" : ""}`}
              >
                <div className="flex items-center justify-between mb-2">
                  {cfg.icon}
                  <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border ${cfg.badge}`}>{s}</span>
                </div>
                <p className="text-2xl font-black text-foreground">{counts[s]}</p>
                <p className="text-[10px] text-muted-foreground font-medium mt-0.5">advisories</p>
              </motion.button>
            );
          })}
        </div>

        {/* Filter bar */}
        <div className="flex items-center gap-2 flex-wrap">
          <Filter className="w-3.5 h-3.5 text-muted-foreground" />
          {["all", "critical", "high", "medium", "low"].map(f => (
            <button key={f} onClick={() => setSeverityFilter(f)}
              className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                severityFilter === f ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20" : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}>
              {f}
            </button>
          ))}
          <span className="ml-auto text-[10px] text-muted-foreground font-medium">{news.length} advisories</span>
        </div>

        {/* News feed */}
        {news.length === 0 ? (
          <div className="bg-card border-2 border-dashed border-border rounded-2xl p-16 text-center">
            <ShieldAlert className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-30" />
            <p className="font-black text-foreground">No advisories yet</p>
            <p className="text-muted-foreground text-sm mt-1">Click "Refresh Feed" to fetch the latest threats.</p>
          </div>
        ) : (
          <div className="space-y-3">
            <AnimatePresence>
              {news.map((item, i) => {
                const cfg = SEVERITY_CONFIG[item.severity] || SEVERITY_CONFIG.info;
                const isExpanded = expanded === item._id;

                return (
                  <motion.div
                    key={item._id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.02 }}
                    className={`bg-card border rounded-2xl overflow-hidden transition-all cursor-pointer ${cfg.border} ${cfg.bg}`}
                    onClick={() => setExpanded(isExpanded ? null : item._id)}
                  >
                    {/* Severity bar */}
                    <div className={`h-0.5 w-full ${cfg.bar}`} />

                    <div className="p-5">
                      <div className="flex items-start gap-4">
                        {/* Icon */}
                        <div className={`shrink-0 w-9 h-9 rounded-xl border flex items-center justify-center ${cfg.badge}`}>
                          {cfg.icon}
                        </div>

                        <div className="flex-1 min-w-0">
                          {/* Title row */}
                          <div className="flex items-start justify-between gap-3 mb-1">
                            <p className="font-black text-sm text-foreground leading-snug">{item.title}</p>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${cfg.badge}`}>
                                {item.severity}
                              </span>
                              {item.originalUrl && (
                                <a
                                  href={item.originalUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={e => e.stopPropagation()}
                                  className="p-1 hover:bg-muted rounded-lg transition-all"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 text-muted-foreground" />
                                </a>
                              )}
                            </div>
                          </div>

                          {/* Meta */}
                          <div className="flex items-center gap-3 mb-2">
                            <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/60 bg-muted/40 px-2 py-0.5 rounded-md">
                              {SOURCE_LABEL[item.source] || item.source}
                            </span>
                            <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/60 bg-muted/40 px-2 py-0.5 rounded-md">
                              {item.category}
                            </span>
                            <span className="text-[9px] text-muted-foreground/40 flex items-center gap-1 ml-auto">
                              <Clock className="w-2.5 h-2.5" />
                              {formatDistanceToNow(new Date(item.publishedAt), { addSuffix: true })}
                            </span>
                          </div>

                          {/* Summary */}
                          <p className="text-sm text-muted-foreground leading-relaxed">{item.summary}</p>

                          {/* Expanded details */}
                          <AnimatePresence>
                            {isExpanded && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                className="overflow-hidden"
                              >
                                <div className="mt-4 space-y-3 pt-4 border-t border-border/50">
                                  {/* Affected systems */}
                                  {item.affectedSystems.length > 0 && (
                                    <div>
                                      <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-2">Affected Systems</p>
                                      <div className="flex flex-wrap gap-2">
                                        {item.affectedSystems.map(s => (
                                          <span key={s} className="text-[11px] font-bold px-2.5 py-1 bg-muted/40 border border-border rounded-lg text-foreground">
                                            {s}
                                          </span>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  {/* Action required */}
                                  {item.actionRequired && (
                                    <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
                                      <p className="text-[10px] font-black uppercase tracking-widest text-primary mb-1">What You Should Do</p>
                                      <p className="text-sm text-foreground font-medium leading-relaxed">{item.actionRequired}</p>
                                    </div>
                                  )}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </Layout>
  );
}
