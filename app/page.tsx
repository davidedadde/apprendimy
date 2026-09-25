import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/landing-page";

export const metadata: Metadata = {
  title: { absolute: "Apprendimy — Segui la curiosità. Impara gratis." },
  description:
    "Trasforma la tua curiosità in un percorso di studio. Risorse gratuite, video, riassunti, quiz e un tutor AI. Crea e condividi con la community, senza abbonamenti.",
  openGraph: {
    title: "Apprendimy — Segui la curiosità. Impara gratis.",
    description:
      "Il tuo spazio per imparare: percorsi su misura, tutor AI e una community con cui crescere. Oggi 100% gratuito.",
    siteName: "Apprendimy",
    locale: "it_IT",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Apprendimy — Segui la curiosità. Impara gratis.",
    description:
      "Percorsi di studio, risorse gratuite e una community con cui crescere. Nessun abbonamento.",
  },
};

export default function HomePage() {
  return <LandingPage />;
}
