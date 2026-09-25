import { AppShell } from "@/components/app-shell";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  return (
    <AppShell
      user={
        user
          ? {
              id: user.id,
              name: user.name || null,
              email: user.email || "",
            }
          : null
      }
    >
      {children}
    </AppShell>
  );
}
