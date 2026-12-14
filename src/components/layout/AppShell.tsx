"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { jsPDF } from "jspdf";
import {
  Activity,
  FileDown,
  Filter,
  Hexagon,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Sliders,
  Users,
  X,
  Zap,
} from "lucide-react";
import { useDashboard } from "@/components/layout/DashboardContext";
import {
  MARKETPLACE_DATA,
  TIME_SLICE_MODIFIERS,
  getSliceMetrics,
  type CityKey,
  type TimeSliceKey,
} from "@/lib/dashboard-data";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const DASHBOARD_NAV: NavItem[] = [
  { label: "Executive", href: "/dashboard/executive", icon: LayoutDashboard },
  { label: "Funnel", href: "/dashboard/funnel", icon: Filter },
  { label: "Spatial & H3", href: "/dashboard/spatial", icon: Hexagon },
  { label: "Captain Economics", href: "/dashboard/captain-economics", icon: Users },
  { label: "Policy Sandbox", href: "/dashboard/policy-sandbox", icon: Sliders },
  { label: "Data Pipeline", href: "/dashboard/pipeline", icon: Activity },
];

const ADMIN_NAV: NavItem[] = [
  { label: "User Management", href: "/admin/users", icon: ShieldCheck },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { city, setCity, timeSlice, setTimeSlice, repositionedHexes, liveSummary } =
    useDashboard();

  function handleExportPdf() {
    const metrics = getSliceMetrics(city, timeSlice, repositionedHexes, liveSummary);
    const doc = new jsPDF({ unit: "pt", format: "a4" });

    let y = 48;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42);
    doc.text("HyperRide Pulse — Executive Brief", 40, y);

    y += 22;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(71, 85, 105);
    doc.text(`City: ${metrics.cityLabel}   |   Time Slice: ${metrics.timeLabel}`, 40, y);

    y += 16;
    doc.setFontSize(9);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 40, y);

    y += 24;
    doc.setDrawColor(203, 213, 225);
    doc.line(40, y, 555, y);

    y += 24;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text("Marketplace KPIs", 40, y);

    const kpis: Array<[string, string]> = [
      ["Ride Completion Rate (RCR)", `${metrics.rcr}%`],
      ["Avg ETA P-Delta", `+${metrics.etaDelta} min`],
      ["Captain Earnings / Hr", `INR ${metrics.earningsHr}`],
      ["30-Day Captain Churn", `${metrics.churn30}%`],
      ["Demand Multiplier", `${metrics.demandMult}x`],
      ["Repositioned Hexes", `${repositionedHexes.size}`],
    ];

    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    for (const [label, value] of kpis) {
      y += 20;
      doc.setTextColor(51, 65, 85);
      doc.text(label, 48, y);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 23, 42);
      doc.text(value, 260, y);
      doc.setFont("helvetica", "normal");
    }

    y += 30;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text("H3 Hex Cluster Breakdown", 40, y);

    y += 20;
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text("Cluster", 48, y);
    doc.text("Demand", 220, y);
    doc.text("Supply", 290, y);
    doc.text("Ratio", 360, y);
    doc.text("Stress", 430, y);
    doc.text("Cancel %", 500, y);

    y += 8;
    doc.line(40, y, 555, y);

    doc.setFont("helvetica", "normal");
    for (const hex of metrics.hexes) {
      y += 18;
      doc.setTextColor(15, 23, 42);
      doc.text(hex.name + (hex.boosted ? " *" : ""), 48, y);
      doc.text(String(hex.demand), 220, y);
      doc.text(String(hex.supply), 290, y);
      doc.text(String(hex.ratio), 360, y);
      doc.text(`${hex.stress}%`, 430, y);
      doc.text(`${hex.cancelRate}%`, 500, y);
    }

    doc.save("hyperride_executive_brief.pdf");
  }

  function isActive(href: string) {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#121826] border-r border-[#253047]">
      <div className="flex items-center justify-between px-5 py-4 border-b border-[#253047]">
        <Link
          href="/dashboard/executive"
          onClick={() => setMobileNavOpen(false)}
          className="flex items-center gap-3"
        >
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-amber-500 text-[#0b0f17] shadow-sm shadow-amber-500/20">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-[#e6edf7]">
              HyperRide Pulse
            </div>
            <div className="text-[11px] text-[#8b9bb4]">Marketplace Intelligence</div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation"
          className="rounded-lg p-1.5 text-[#8b9bb4] hover:bg-[#192235] hover:text-[#e6edf7] lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div>
          <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#64748b]">
            Dashboards
          </div>
          <ul className="space-y-1">
            {DASHBOARD_NAV.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileNavOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors border ${
                      active
                        ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
                        : "text-[#8b9bb4] border-transparent hover:bg-[#192235] hover:text-[#e6edf7]"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-amber-400" : "text-[#64748b]"
                      }`}
                    />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        <div>
          <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#64748b]">
            Administration
          </div>
          <ul className="space-y-1">
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileNavOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors border ${
                      active
                        ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
                        : "text-[#8b9bb4] border-transparent hover:bg-[#192235] hover:text-[#e6edf7]"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-amber-400" : "text-[#64748b]"
                      }`}
                    />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      <div className="border-t border-[#253047] px-4 py-3 text-[11px] text-[#64748b]">
        <div className="flex items-center justify-between">
          <span>Telemetry Slice</span>
          <span className="font-mono text-amber-400">LIVE</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0b0f17] text-[#e6edf7] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b border-[#253047] bg-[#121826]/95 backdrop-blur px-4 sm:px-6 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation"
                className="rounded-lg border border-[#253047] bg-[#0b0f17] p-2 text-[#8b9bb4] hover:border-amber-500 hover:text-[#e6edf7] lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="flex flex-wrap items-center gap-2.5">
                <label className="flex items-center gap-2 text-xs text-[#8b9bb4]">
                  <span className="hidden sm:inline font-medium">City</span>
                  <select
                    aria-label="Select city"
                    value={city}
                    onChange={(e) => setCity(e.target.value as CityKey)}
                    className="rounded-lg border border-[#253047] bg-[#0b0f17] px-2.5 py-1.5 text-xs font-medium text-[#e6edf7] focus:border-amber-500 focus:outline-none"
                  >
                    {(Object.keys(MARKETPLACE_DATA) as CityKey[]).map((key) => (
                      <option key={key} value={key}>
                        {MARKETPLACE_DATA[key].label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center gap-2 text-xs text-[#8b9bb4]">
                  <span className="hidden sm:inline font-medium">Time Slice</span>
                  <select
                    aria-label="Select time slice"
                    value={timeSlice}
                    onChange={(e) => setTimeSlice(e.target.value as TimeSliceKey)}
                    className="rounded-lg border border-[#253047] bg-[#0b0f17] px-2.5 py-1.5 text-xs font-medium text-[#e6edf7] focus:border-amber-500 focus:outline-none"
                  >
                    {(Object.keys(TIME_SLICE_MODIFIERS) as TimeSliceKey[]).map((key) => (
                      <option key={key} value={key}>
                        {TIME_SLICE_MODIFIERS[key].label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-[#0b0f17] hover:bg-amber-400 transition-colors cursor-pointer"
              >
                <FileDown className="h-3.5 w-3.5" />
                <span>Export PDF Brief</span>
              </button>

              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#253047] bg-[#0b0f17] px-3 py-1.5 text-xs font-medium text-[#8b9bb4] hover:border-amber-500/60 hover:text-[#e6edf7] transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </form>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
