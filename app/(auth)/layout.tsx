import { AuthProvider } from "@/components/auth-provider";
import "@/components/ui/app-ui.css";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AuthProvider>{children}</AuthProvider>;
}
