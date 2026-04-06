"use client";

import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, Bell, CheckCheck, ExternalLink, ShieldAlert,
  BarChart3, ClipboardList, ScanSearch, Zap, Info, ChevronDown,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface Notification {
  id: string;
  type: "questionnaire" | "analysis" | "critical" | "asset" | "threat";
  severity: "critical" | "high" | "medium" | "low" | "info";
  title: string;
  message: string;
  link?: string;
  date: string;
  read: boolean;
}

// ── Config maps ───────────────────────────────────────────────────────────────

const SEVERITY_CONFIG: Record<string, {
  glow: string; bar: string; badge: string; dot: string; bg: string;
}> = {
  critical: {
    glow: "shadow-red-500/20",
    bar:  "bg-red-500",
    badge: "bg-red-500/15 text-red-400 border-red-500/25",
    dot:  "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]",
    bg:   "hover:bg-red-500/5",
  },
  high: {
    glow: "shadow-orange-500/15",
    bar:  "bg-orange-500",
    badge: "bg-orange-500/15 text-orange-400 border-orange-500/25",
    dot:  "bg-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.7)]",
    bg:   "hover:bg-orange-500/5",
  },
  medium: {
    glow: "shadow-yellow-500/10",
    bar:  "bg-yellow-400",
    badge: "bg-yellow-500/15 text-yellow-400 border-yellow-500/25",
    dot:  "bg-yellow-400",
    bg:   "hover:bg-yellow-500/5",
  },
  low: {
    glow: "",
    bar:  "bg-green-500",
    badge: "bg-green-500/15 text-green-400 border-green-500/25",
    dot:  "bg-green-500",
    bg:   "hover:bg-green-500/5",
  },
  info: {
    glow: "",
    bar:  "bg-blue-500",
    badge: "bg-blue-500/15 text-blue-400 border-blue-500/25",
    dot:  "bg-blue-400",
    bg:   "hover:bg-blue-500/5",
  },
};

const TYPE_CONFIG: Record<string, { label: string; Icon: React.ElementType; color: string }> = {
  critical:      { label: "Critical Risk",  Icon: ShieldAlert,    color: "text-red-400" },
  analysis:      { label: "Analysis",       Icon: BarChart3,      color: "text-primary" },
  questionnaire: { label: "Response",       Icon: ClipboardList,  color: "text-blue-400" },
  asset:         { label: "Asset Scan",     Icon: ScanSearch,     color: "text-purple-400" },
  threat:        { label: "Threat Alert",   Icon: Zap,            color: "text-orange-400" },
};

const FILTERS = ["all", "critical", "analysis", "questionnaire", "threat", "asset"] as const;

// ── Component ─────────────────────────────────────────────────────────────────

export default function NotificationPanel({ onClose, onCountChange }: {
  onClose: () => void;
  onCountChange?: (count: number) => void;
}) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications");
      const data = await res.json();
      if (Array.isArray(data)) {
        setNotifications(data);
        onCountChange?.(data.filter((n: Notification) => !n.read).length);
      }
    } catch { /* silent */ } finally {
      setLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => { fetchNotifications(); }, [fetchNotifications]);

  const markRead = async (id: string) => {
    await fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId: id }),
    });
    setNotifications(prev => {
      const next = prev.map(n => n.id === id ? { ...n, read: true } : n);
      onCountChange?.(next.filter(n => !n.read).length);
      return next;
    });
  };

  const markAllRead = async () => {
    await fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    onCountChange?.(0);
  };

  const filtered = filter === "all"
    ? notifications
    : notifications.filter(n => n.type === filter || n.severity === filter);

  const unread = notifications.filter(n => !n.read).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: -10, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.96 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      className="flex flex-col bg-card border border-border rounded-2xl shadow-2xl overflow-hidden"
      style={{ maxHeight: "82vh", width: "380px" }}
    >
      {/* ── Header ── */}
      <div className="relative px-5 pt-5 pb-4 bg-gradient-to-b from-muted/30 to-transparent border-b border-border/60">
        {/* Decorative glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent" />

        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                <Bell className="w-4 h-4 text-primary" />
              </div>
              {unread > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center ring-2 ring-card">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </div>
            <div>
              <p className="font-black text-sm text-foreground leading-none">Notifications</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {unread > 0 ? `${unread} unread` : "All caught up"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {unread > 0 && (
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={markAllRead}
                className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-black text-muted-foreground hover:text-primary bg-muted/40 hover:bg-primary/10 border border-border/50 hover:border-primary/30 rounded-xl transition-all"
              >
                <CheckCheck className="w-3 h-3" /> All read
              </motion.button>
            )}
            <button onClick={onClose}
              className="p-1.5 hover:bg-muted rounded-xl transition-all text-muted-foreground hover:text-foreground ml-1">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Stats row */}
        {notifications.length > 0 && (
          <div className="flex items-center gap-3 mt-4">
            {(["critical", "high", "medium"] as const).map(s => {
              const count = notifications.filter(n => n.severity === s && !n.read).length;
              if (!count) return null;
              const cfg = SEVERITY_CONFIG[s];
              return (
                <div key={s} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${cfg.badge} text-[10px] font-black`}>
                  <div className={`w-1.5 h-1.5 rounded-full ${cfg.bar}`} />
                  {count} {s}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Filter ── */}
      <div className="px-4 py-2.5 border-b border-border/50">
        <div className="relative">
          <select
            value={filter}
            onChange={e => setFilter(e.target.value)}
            className="w-full appearance-none bg-muted/30 border border-border/60 rounded-xl px-3 pr-8 h-9 text-[11px] font-black uppercase tracking-widest text-foreground outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer transition-all hover:bg-muted/50"
          >
            {FILTERS.map(f => {
              const count = f === "all"
                ? notifications.filter(n => !n.read).length
                : notifications.filter(n => (n.type === f || n.severity === f) && !n.read).length;
              return (
                <option key={f} value={f}>
                  {f.charAt(0).toUpperCase() + f.slice(1)}{count > 0 ? ` (${count})` : ""}
                </option>
              );
            })}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
        </div>
      </div>

      {/* ── List ── */}
      <div className="overflow-y-auto flex-1 py-1">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
            <p className="text-[11px] text-muted-foreground font-medium">Loading...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <div className="w-14 h-14 rounded-2xl bg-muted/40 border border-border flex items-center justify-center">
              <Bell className="w-6 h-6 text-muted-foreground opacity-30" />
            </div>
            <div className="text-center">
              <p className="text-sm font-black text-foreground">All clear</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">No notifications here</p>
            </div>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {filtered.map((n, i) => {
              const cfg = SEVERITY_CONFIG[n.severity] || SEVERITY_CONFIG.info;
              const typeCfg = TYPE_CONFIG[n.type] || { label: n.type, Icon: Info, color: "text-muted-foreground" };
              const TypeIcon = typeCfg.Icon;

              return (
                <motion.div
                  key={n.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 8 }}
                  transition={{ delay: i * 0.03 }}
                  onClick={() => {
                    if (!n.read) markRead(n.id);
                    if (n.link) window.location.href = n.link;
                  }}
                  className={`group relative flex gap-3 px-4 py-3.5 cursor-pointer transition-all border-b border-border/30 last:border-0 ${cfg.bg} ${n.read ? "opacity-45" : ""}`}
                >
                  {/* Severity bar */}
                  <div className={`absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full ${cfg.bar} ${!n.read ? "opacity-100" : "opacity-30"}`} />

                  {/* Icon */}
                  <div className={`shrink-0 w-8 h-8 rounded-xl border flex items-center justify-center mt-0.5 transition-all ${
                    n.read ? "bg-muted/20 border-border/30" : `bg-muted/40 border-border/60 group-hover:scale-110`
                  }`}>
                    <TypeIcon className={`w-3.5 h-3.5 ${n.read ? "text-muted-foreground" : typeCfg.color}`} />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-xs font-black leading-snug ${n.read ? "text-muted-foreground" : "text-foreground"}`}>
                        {n.title}
                      </p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {!n.read && (
                          <div className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                        )}
                        {n.link && (
                          <ExternalLink className="w-3 h-3 text-muted-foreground/40 group-hover:text-muted-foreground transition-colors" />
                        )}
                      </div>
                    </div>

                    <p className="text-[11px] text-muted-foreground leading-relaxed mt-0.5 line-clamp-2">
                      {n.message}
                    </p>

                    <div className="flex items-center gap-2 mt-1.5">
                      <span className={`text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-md border ${cfg.badge}`}>
                        {typeCfg.label}
                      </span>
                      <span className="text-[9px] text-muted-foreground/40 font-medium">
                        {formatDistanceToNow(new Date(n.date), { addSuffix: true })}
                      </span>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>

      {/* ── Footer ── */}
      {filtered.length > 0 && (
        <div className="px-4 py-3 border-t border-border/50 bg-muted/10 flex items-center justify-between">
          <p className="text-[10px] text-muted-foreground font-medium">
            {filtered.length} notification{filtered.length !== 1 ? "s" : ""}
          </p>
          <div className="w-16 h-1 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all"
              style={{ width: `${Math.round((notifications.filter(n => n.read).length / notifications.length) * 100)}%` }}
            />
          </div>
          <p className="text-[10px] text-muted-foreground font-medium">
            {Math.round((notifications.filter(n => n.read).length / notifications.length) * 100)}% read
          </p>
        </div>
      )}
    </motion.div>
  );
}
