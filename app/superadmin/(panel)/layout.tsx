import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { requireSuperAdmin } from "@/lib/superadmin-auth";

export default async function SuperadminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireSuperAdmin();
  if (!admin) redirect("/superadmin/login");
  return <AdminShell email={admin.email}>{children}</AdminShell>;
}
