"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { History, KeyRound, Users } from "lucide-react";

const ADMIN_TABS = [
  { label: "Users", href: "/admin/users", icon: Users },
  { label: "Roles", href: "/admin/roles", icon: KeyRound },
  { label: "Audit Log", href: "/admin/audit-log", icon: History },
] as const;

export function AdminSubNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Admin navigation"
      className="flex flex-wrap items-center gap-2 border-b border-[#253047] pb-3"
    >
      {ADMIN_TABS.map((tab) => {
        const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        const Icon = tab.icon;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
              active
                ? "border-amber-500/40 bg-amber-500/15 text-amber-400"
                : "border-[#253047] bg-[#121826] text-[#8b9bb4] hover:border-[#364666] hover:text-[#e6edf7]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
