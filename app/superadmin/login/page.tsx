import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/superadmin-auth";
import SuperadminLoginForm from "./login-form";

export default async function SuperadminLoginPage() {
  const admin = await requireSuperAdmin();
  if (admin) redirect("/superadmin");
  return <SuperadminLoginForm />;
}
