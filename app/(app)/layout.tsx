import { AppShell } from "@/components/app-shell";
import { AuthProvider } from "@/components/auth-provider";
import { requireUser } from "@/lib/auth";
import "@/components/ui/app-ui.css";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  return (
    <AuthProvider>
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
    </AuthProvider>
  );
}
