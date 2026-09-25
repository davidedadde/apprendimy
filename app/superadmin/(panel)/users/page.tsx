import { Suspense } from "react";
import { AdminUsers } from "@/components/admin/admin-users";

export default function SuperadminUsersPage() {
  return (
    <Suspense fallback={<div className="app-skeleton h-64 rounded-2xl" />}>
      <AdminUsers />
    </Suspense>
  );
}
