"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Files,
  LayoutDashboard,
  LogOut,
  Shield,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV: {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
}[] = [
  { href: "/superadmin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/superadmin/users", label: "Utenti", icon: Users },
  { href: "/superadmin/files", label: "File", icon: Files },
];

export function AdminShell({
  children,
  email,
}: {
  children: React.ReactNode;
  email?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/superadmin/logout", { method: "POST" });
    router.replace("/superadmin/login");
    router.refresh();
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-sidebar-brand">
          <div className="admin-sidebar-mark" aria-hidden>
            <Shield size={16} strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <p>Control</p>
            <span title={email}>{email || "Superadmin"}</span>
          </div>
        </div>
        <nav aria-label="Navigazione superadmin">
          {NAV.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(active && "is-active")}
              >
                <item.icon size={15} strokeWidth={1.75} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="admin-sidebar-foot">
          <button
            type="button"
            className="admin-back"
            onClick={() => void logout()}
          >
            <LogOut size={14} strokeWidth={1.75} />
            Esci
          </button>
        </div>
      </aside>
      <div className="admin-main">{children}</div>
    </div>
  );
}
