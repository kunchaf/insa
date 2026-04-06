"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { 
  Bell, 
  User, 
  Search,
  LogOut,
  Sun,
  Moon,
} from "lucide-react";

import { SidebarProvider, SidebarInset, SidebarTrigger } from "./ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import NotificationPanel from "./NotificationPanel";
import CriticalRiskToast from "./CriticalRiskToast";

export default function Layout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [showNotifications, setShowNotifications] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [isDark, setIsDark] = React.useState(true);
  const [notifKey, setNotifKey] = React.useState(0); // forces panel to re-fetch

  React.useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "light") {
      setIsDark(false);
      document.documentElement.classList.remove("dark");
    } else {
      setIsDark(true);
      document.documentElement.classList.add("dark");
    }
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  };

  // Fetch initial count
  const fetchCount = React.useCallback(() => {
    fetch("/api/notifications/count")
      .then(r => r.json())
      .then(d => setUnreadCount(d.count || 0))
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    fetchCount();
  }, [fetchCount]);

  // Single SSE connection for the whole app — updates badge and panel
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    let es: EventSource | null = null;
    let retryTimeout: ReturnType<typeof setTimeout>;

    const connect = () => {
      es = new EventSource("/api/notifications/stream");

      es.addEventListener("notification", () => {
        fetchCount();
        // If panel is open, force it to re-fetch
        setNotifKey(k => k + 1);
      });

      es.onerror = () => {
        es?.close();
        es = null;
        // Reconnect after 5s
        retryTimeout = setTimeout(connect, 5000);
      };
    };

    connect();
    return () => {
      es?.close();
      clearTimeout(retryTimeout);
    };
  }, [fetchCount]);

  // Periodic threat digest — checks for new external/internal threats every 5 minutes
  React.useEffect(() => {
    const runDigest = () => {
      fetch("/api/threats/digest").catch(() => {});
    };
    // Run once after 30s on mount, then every 5 minutes
    const initial = setTimeout(runDigest, 30_000);
    const interval = setInterval(runDigest, 5 * 60_000);
    return () => { clearTimeout(initial); clearInterval(interval); };
  }, []);

  // Periodic threat news fetch — pulls CISA + AI intel every 30 minutes
  React.useEffect(() => {
    const runNewsFetch = () => {
      fetch("/api/threats/news", { method: "POST" }).catch(() => {});
    };
    // First run after 60s (let app settle), then every 30 minutes
    const initial = setTimeout(runNewsFetch, 60_000);
    const interval = setInterval(runNewsFetch, 30 * 60_000);
    return () => { clearTimeout(initial); clearInterval(interval); };
  }, []);

  return (
    <SidebarProvider defaultOpen={true}>
      <div className="flex h-svh w-full bg-background">
        <AppSidebar />
        
        <SidebarInset>
          {/* Main Content Area */}
          <div className="flex flex-col h-full overflow-hidden hero-gradient">
            {/* Top Navigation Bar */}
            <header className="h-14 border-b border-sidebar-border bg-background/50 backdrop-blur-sm flex items-center justify-between px-6 shrink-0 z-40">
              <div className="flex items-center gap-4">
                <SidebarTrigger className="text-muted-foreground hover:bg-sidebar-accent transition-colors" />
                <div className="h-4 w-px bg-sidebar-border mx-1" />
                <div className="text-xs font-bold text-muted-foreground uppercase tracking-widest hidden sm:block">
                   Internal Security Assessment
                </div>
              </div>

              <div className="flex items-center gap-2">
                 {/* Theme Toggle */}
                 <div className="relative group mr-1">
                   <button 
                     onClick={toggleTheme}
                     className="p-2 text-muted-foreground hover:bg-sidebar-accent rounded-lg transition-all"
                     title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
                   >
                     {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                   </button>
                 </div>

                 {/* Notifications */}
                 <div className="relative mr-2">
                   <button 
                     onClick={() => setShowNotifications(!showNotifications)}
                     className="p-2 text-muted-foreground hover:bg-sidebar-accent rounded-lg transition-all relative"
                     title="Notifications"
                   >
                      <Bell className="w-5 h-5" />
                      {unreadCount > 0 && (
                        <span className="absolute top-1.5 right-1.5 bg-primary text-primary-foreground text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center ring-2 ring-background">
                          {unreadCount > 9 ? "9+" : unreadCount}
                        </span>
                      )}
                   </button>
                   {showNotifications && (
                      <div className="absolute right-0 top-full mt-2 w-96 z-50">
                        <NotificationPanel
                          key={notifKey}
                          onClose={() => setShowNotifications(false)}
                          onCountChange={setUnreadCount}
                        />
                      </div>
                   )}
                </div>

                <div className="flex items-center gap-3 pl-2 border-l border-sidebar-border">
                   <div className="text-right hidden md:block">
                      <p className="text-sm font-bold leading-none text-foreground">Risk Analyst</p>
                      <p className="text-[10px] font-medium text-muted-foreground mt-1 uppercase tracking-tighter">INSA Official</p>
                   </div>
                   <button 
                      onClick={() => signOut({ callbackUrl: "/login" })}
                      className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/5 transition-all group"
                      title="Sign Out"
                   >
                      <LogOut className="w-5 h-5 group-hover:scale-110 transition-transform" />
                   </button>
                </div>
              </div>
            </header>

            {/* Scrollable Content Container */}
            <div className="flex-1 overflow-y-auto px-6 py-8 md:px-10 lg:px-12">
               {children}
            </div>
          </div>
        </SidebarInset>
      </div>
      <CriticalRiskToast />
    </SidebarProvider>
  );
}



