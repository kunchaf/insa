"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  ChevronRight, 
  LayoutDashboard, 
  ClipboardCheck, 
  ShieldAlert, 
  BarChart2, 
  Database, 
  CloudLightning, 
  Award, 
  User,
  Settings,
  ShieldCheck,
  Zap,
  BookOpen
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "./ui/sidebar";

// Navigation data structure updated to meet formal Risk Lifecycle requirements
const data = {
  user: {
    name: "Risk Analyst",
    email: "analyst@insa.gov",
    avatar: "/avatars/user.jpg",
  },
  navMain: [
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: LayoutDashboard,
      isActive: true,
    },
    {
      title: "Risk Management",
      url: "#",
      icon: ShieldAlert,
      isOpen: true, // Default open for core lifecycle
      items: [
        {
          title: "Identification",
          url: "/questionnaires", 
          description: "Automated vulnerability & gap ID"
        },
        {
          title: "Analysis",
          url: "/risk-analysis",
          description: "Qualitative/Quantitative scoring"
        },
        {
          title: "Evaluation",
          url: "/risk-evaluation",
          description: "Matrices & Treatment options"
        },
        {
          title: "Risk Register",
          url: "/risks",
          description: "Risk documentation ledger"
        },
      ],
    },
    {
      title: "Reports",
      url: "#",
      icon: BarChart2,
      items: [
        {
          title: "Strategic",
          url: "/reports/strategic",
          description: "High-level Executive summaries"
        },
        {
          title: "Tactical",
          url: "/reports/tactical",
          description: "Security Manager detailing"
        },
        {
          title: "Operational",
          url: "/reports/operational",
          description: "Technical action items"
        },
      ],
    },
    {
      title: "Human Awareness",
      url: "/awareness",
      icon: User,
    },
  ],
  secondary: [
    {
      title: "Compliance",
      url: "/certificates",
      icon: Award,
    },
    {
      title: "Profile",
      url: "/profile",
      icon: User,
    },
    {
      title: "Settings",
      url: "/settings",
      icon: Settings,
    },
  ],
};

export function AppSidebar() {
  const pathname = usePathname();
  const [openItems, setOpenItems] = React.useState<string[]>(["Risk Management"]);

  const toggleItem = (title: string) => {
    setOpenItems(prev => 
      prev.includes(title) ? prev.filter(i => i !== title) : [...prev, title]
    );
  };

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarContent>
        {/* Main Navigation */}
        <SidebarGroup>
          <SidebarGroupLabel>Main Menu</SidebarGroupLabel>
          <SidebarMenu>
            {data.navMain.map((item) => {
              const hasSubItems = item.items && item.items.length > 0;
              const isOpen = openItems.includes(item.title);
              const isSectionActive = hasSubItems 
                  ? item.items?.some(sub => pathname === sub.url)
                  : pathname === item.url;

              return (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton 
                    asChild={!hasSubItems} 
                    isActive={isSectionActive}
                    tooltip={item.title}
                    onClick={hasSubItems ? () => toggleItem(item.title) : undefined}
                    className="h-11"
                  >
                    {hasSubItems ? (
                      <div className="flex items-center w-full group cursor-pointer">
                        <item.icon className={`shrink-0 transition-colors ${isSectionActive ? 'text-primary' : ''}`} />
                        <span className="ml-3 font-bold text-sm">{item.title}</span>
                        <ChevronRight className={`ml-auto w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`} />
                      </div>
                    ) : (
                      <Link href={item.url} className="flex items-center w-full">
                        <item.icon className={isSectionActive ? 'text-primary' : ''} />
                        <span className="ml-3 font-bold text-sm">{item.title}</span>
                      </Link>
                    )}
                  </SidebarMenuButton>
                  
                  {hasSubItems && isOpen && (
                     <div className="pl-6 mt-1 space-y-1 border-l ml-4 border-sidebar-border animate-fade-in">
                        {item.items?.map((subItem) => {
                           const isSubActive = pathname === subItem.url;
                           return (
                             <Link
                                key={subItem.title}
                                href={subItem.url}
                                className={`flex flex-col h-auto py-2 rounded-lg px-3 transition-all hover:bg-sidebar-accent group/sub ${
                                   isSubActive 
                                      ? "bg-sidebar-accent/50 text-primary border-r-2 border-primary" 
                                      : "text-sidebar-foreground/70"
                                }`}
                             >
                                <span className={`text-[13px] font-bold ${isSubActive ? 'text-primary' : ''}`}>{subItem.title}</span>
                                {subItem.description && (
                                   <span className="text-[10px] opacity-50 font-medium truncate group-hover/sub:opacity-100 transition-opacity">
                                      {subItem.description}
                                   </span>
                                )}
                             </Link>
                           );
                        })}
                     </div>
                  )}
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroup>

        {/* Secondary Navigation */}
        <SidebarGroup className="mt-auto pb-6">
          <SidebarGroupLabel>System</SidebarGroupLabel>
          <SidebarMenu>
            {data.secondary.map((item) => (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton asChild isActive={pathname === item.url} tooltip={item.title} className="h-10">
                  <Link href={item.url}>
                    <item.icon className={pathname === item.url ? 'text-primary' : ''} />
                    <span className="font-bold text-sm">{item.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}

