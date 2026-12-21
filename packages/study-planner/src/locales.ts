import type { PlanLocale, PlanModule, PlanVariant } from "./types.ts";

type Strings = {
  languageName: string;
  variantLabel: Record<PlanVariant, string>;
  summary(variant: string, topic: string, playlist?: string): string;
  teachers(names: string): string;
  quizTitle(topic: string): string;
  quizDescription: string;
  quizWhy: string;
  docDescription: string;
  docWhy: string;
  videoDescription(topic: string, playlist?: string): string;
  videoWhy: string;
  missingTitle(topic: string, part: number): string;
  missingDescription(topic: string): string;
  missingWhy: string;
  untitledModule: string;
  modules(topic: string): Record<PlanVariant, PlanModule[]>;
};

export const LOCALES: Record<PlanLocale, Strings> = {
  en: {
    languageName: "English",
    variantLabel: { quick: "Quick", balanced: "Balanced", deep: "In-depth" },
    summary: (variant, topic, playlist) =>
      playlist
        ? `${variant} path on ${topic}, based on “${playlist}”.`
        : `${variant} path on ${topic}, built from free resources.`,
    teachers: (names) => `Teachers: ${names}.`,
    quizTitle: (topic) => `Quiz: ${topic}`,
    quizDescription: "Check what you have learned",
    quizWhy: "Learning checkpoint",
    docDescription: "Free documentation or article",
    docWhy: "Supporting reading",
    videoDescription: (topic, playlist) =>
      playlist ? `Episode of “${playlist}”` : `Video about ${topic}`,
    videoWhy: "Selected from the search results",
    missingTitle: (topic, part) => `${topic}, part ${part}`,
    missingDescription: (topic) => `Look for a free video about ${topic}`,
    missingWhy: "No verified video was found",
    untitledModule: "Module",
    modules: (topic) => ({
      quick: [
        { title: "Foundations", description: `Basics of ${topic}`, estimatedHours: 4 },
        { title: "Practice", description: "Quick application", estimatedHours: 4 },
      ],
      balanced: [
        { title: "Basics", description: "Setup and concepts", estimatedHours: 6 },
        { title: "Going further", description: "Patterns and practice", estimatedHours: 8 },
        { title: "Project", description: "Put it into practice", estimatedHours: 6 },
      ],
      deep: [
        { title: "Complete foundations", description: "From zero, in depth", estimatedHours: 12 },
        { title: "Intermediate", description: "Real cases", estimatedHours: 14 },
        { title: "Advanced", description: "Mastery", estimatedHours: 14 },
      ],
    }),
  },
  it: {
    languageName: "Italian",
    variantLabel: { quick: "essenziale", balanced: "equilibrato", deep: "ampio" },
    summary: (variant, topic, playlist) =>
      playlist
        ? `Percorso ${variant} su ${topic}, basato su “${playlist}”.`
        : `Percorso ${variant} su ${topic} con risorse gratuite.`,
    teachers: (names) => `Insegnanti: ${names}.`,
    quizTitle: (topic) => `Quiz: ${topic}`,
    quizDescription: "Verifica quanto hai appreso",
    quizWhy: "Checkpoint di apprendimento",
    docDescription: "Documentazione o articolo gratuito",
    docWhy: "Lettura di supporto",
    videoDescription: (topic, playlist) =>
      playlist ? `Episodio della playlist “${playlist}”` : `Video su ${topic}`,
    videoWhy: "Selezionato dai risultati della ricerca",
    missingTitle: (topic, part) => `${topic} — parte ${part}`,
    missingDescription: (topic) => `Cercare un video gratis su: ${topic}`,
    missingWhy: "Nessun video verificato trovato automaticamente",
    untitledModule: "Modulo",
    modules: (topic) => ({
      quick: [
        { title: "Fondamenta", description: `Basi di ${topic}`, estimatedHours: 4 },
        { title: "Pratica", description: "Applicazione rapida", estimatedHours: 4 },
      ],
      balanced: [
        { title: "Basi", description: "Setup e concetti", estimatedHours: 6 },
        { title: "Approfondimento", description: "Pattern e pratica", estimatedHours: 8 },
        { title: "Progetto", description: "Metti in pratica", estimatedHours: 6 },
      ],
      deep: [
        { title: "Fondamenta complete", description: "Dal zero in profondità", estimatedHours: 12 },
        { title: "Intermedio", description: "Casi reali", estimatedHours: 14 },
        { title: "Avanzato", description: "Padronanza", estimatedHours: 14 },
      ],
    }),
  },
};
