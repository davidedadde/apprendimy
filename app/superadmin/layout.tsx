import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Superadmin · Apprendimy",
  robots: { index: false, follow: false },
};

export default function SuperadminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="app-workspace admin-workspace">{children}</div>;
}
