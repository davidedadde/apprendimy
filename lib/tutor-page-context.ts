/**
 * App-wide page awareness for the Tutor dock.
 * Study/course context stays in tutor-study-context.ts;
 * this module covers settings, dashboard, explore, dispensa, …
 */

export type TutorAppSurface =
  | "study"
  | "watch"
  | "practice"
  | "dashboard"
  | "explore"
  | "dispensa"
  | "settings"
  | "settings_storage"
  | "settings_ai"
  | "settings_account"
  | "settings_security"
  | "tutor"
  | "other"
  | "none";

export type TutorPageSnapshot = {
  surface: TutorAppSurface;
  pathname: string;
  tab: string | null;
  title: string;
  label: string;
  helpTopic: string;
  suggestions: string[];
  /** Compact playbook injected into the system prompt. */
  playbook: string;
};

const SETTINGS_TABS: Record<
  string,
  { title: string; helpTopic: string; suggestions: string[]; playbook: string }
> = {
  overview: {
    title: "Impostazioni · Panoramica",
    helpTopic: "navigazione impostazioni",
    suggestions: [
      "Cosa posso cambiare da qui?",
      "Dove collego lo storage R2?",
      "Come scelgo il modello AI?",
    ],
    playbook: `L'utente è sulla panoramica Impostazioni. Può saltare a account, studio, player, AI, spazio dati, notifiche, sicurezza.`,
  },
  account: {
    title: "Impostazioni · Account",
    helpTopic: "profilo e account",
    suggestions: [
      "Come cambio nome o email?",
      "Dove vedo da quanto sono iscritto?",
    ],
    playbook: `L'utente è su Account: nome visualizzato e email. La password si cambia nella tab Sicurezza.`,
  },
  studio: {
    title: "Impostazioni · Studio",
    helpTopic: "preferenze di studio",
    suggestions: [
      "Cosa fanno queste preferenze?",
      "Come imposto l'obiettivo settimanale?",
    ],
    playbook: `Preferenze di studio (obiettivi, stile). Non riguardano storage o API keys.`,
  },
  player: {
    title: "Impostazioni · Player",
    helpTopic: "player video",
    suggestions: [
      "Come imposto velocità e sottotitoli di default?",
    ],
    playbook: `Preferenze del player video (velocità, sottotitoli).`,
  },
  ai: {
    title: "Impostazioni · Intelligenza AI",
    helpTopic: "modelli AI Groq",
    suggestions: [
      "Quale modello mi consigli?",
      "A cosa serve la chiave OpenAI Whisper?",
      "Cos'è il failover tra modelli?",
    ],
    playbook: `AI su Apprendimy usa solo Groq (GPT-OSS 120B/20B e Qwen) con GROQ_API_KEY della piattaforma.
L'utente può scegliere il modello preferito e collegare opzionalmente OpenAI solo per Whisper (trascrizione non-YouTube).
Non c'è più Gemini.`,
  },
  storage: {
    title: "Impostazioni · Spazio dati",
    helpTopic: "storage privato R2/S3",
    suggestions: [
      "Come creo un bucket su Cloudflare R2?",
      "Quali campi compilo per collegare R2?",
      "A cosa serve l'URL pubblico / CDN?",
      "Posso caricare videocorsi privati?",
    ],
    playbook: `L'utente è su Spazio dati. Qui collega uno storage S3-compatibile (consigliato Cloudflare R2) per ospitare video privati, copertine e file.

GUIDA R2 (spiega passo-passo se chiede aiuto):
1. Account Cloudflare → R2 Object Storage → Create bucket (es. apprendimy-media).
2. Imposta accesso: per riprodurre video senza firmare ogni volta, abilita un dominio pubblico sul bucket (Custom Domains / R2.dev) e usa quell'URL come «URL pubblico / CDN» in Apprendimy. Se il bucket resta privato, Apprendimy genera URL firmati in riproduzione.
3. Manage R2 API Tokens → Create API token con permessi Object Read & Write sul bucket (o account).
4. Copia Account ID. L'endpoint è: https://<ACCOUNT_ID>.r2.cloudflarestorage.com
5. In Apprendimy compila:
   - Provider: Cloudflare R2
   - Endpoint: https://<ACCOUNT_ID>.r2.cloudflarestorage.com
   - Bucket: nome del bucket
   - Region: auto
   - Access Key ID + Secret Access Key del token
   - URL pubblico (opzionale ma consigliato): https://pub-….r2.dev oppure il tuo dominio custom
   - Quota dichiarata (GB): numero che usi solo per il meter (R2 non espone la quota via API)
6. «Collega e verifica» fa un HeadBucket e prova a impostare CORS sul bucket.
7. Se l'upload dal browser fallisce con errore CORS: in Spazio dati clicca «Abilita CORS», oppure in R2 → Settings → CORS aggiungi AllowedOrigins *, AllowedMethods GET PUT HEAD, AllowedHeaders *.
8. Copertine e file piccoli salgono via server Apprendimy (CORS non serve). I video grandi usano un PUT diretto al bucket (CORS obbligatorio).
9. Con storage OK, in un corso personalizzato → Aggiungi lezione → «Carica file» per upload video sul percorso apprendimy/<userId>/video/…

Spazio piattaforma = metadata leggeri (percorsi, appunti). Spazio bucket = file reali sul loro R2.`,
  },
  notifications: {
    title: "Impostazioni · Notifiche",
    helpTopic: "notifiche",
    suggestions: [
      "Cosa sono le ore silenziose?",
      "Come disattivo il digest settimanale?",
    ],
    playbook: `Preferenze notifiche (promemoria studio, digest, novità, ore silenziose).`,
  },
  security: {
    title: "Impostazioni · Sicurezza",
    helpTopic: "password e sicurezza",
    suggestions: [
      "Come cambio la password?",
      "I miei dati sono al sicuro?",
    ],
    playbook: `Cambio password e note su privacy. Chiavi API e storage sono cifrate con APP_ENCRYPTION_KEY.`,
  },
};

function settingsSnapshot(tab: string | null): TutorPageSnapshot {
  const key = tab && SETTINGS_TABS[tab] ? tab : "overview";
  const meta = SETTINGS_TABS[key];
  const surface: TutorAppSurface =
    key === "storage"
      ? "settings_storage"
      : key === "ai"
        ? "settings_ai"
        : key === "account"
          ? "settings_account"
          : key === "security"
            ? "settings_security"
            : "settings";
  return {
    surface,
    pathname: "/settings",
    tab: key,
    title: meta.title,
    label: meta.title,
    helpTopic: meta.helpTopic,
    suggestions: meta.suggestions,
    playbook: meta.playbook,
  };
}

export function resolveTutorPageSnapshot(
  pathname: string,
  search?: string | URLSearchParams | null
): TutorPageSnapshot {
  const path = pathname || "/";
  const params =
    typeof search === "string"
      ? new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
      : search instanceof URLSearchParams
        ? search
        : new URLSearchParams();

  if (path.startsWith("/settings")) {
    return settingsSnapshot(params.get("tab"));
  }

  if (path.startsWith("/dashboard") || path === "/") {
    return {
      surface: "dashboard",
      pathname: path,
      tab: null,
      title: "Studio · Dashboard",
      label: "Dashboard corsi",
      helpTopic: "dashboard e percorsi",
      suggestions: [
        "Come creo un nuovo percorso?",
        "Differenza tra corso personalizzato e generato?",
        "Dove trovo i miei appunti?",
      ],
      playbook: `L'utente è sulla dashboard Studio: elenco corsi, nuovo percorso, accesso a studio/lezioni.`,
    };
  }

  if (path.startsWith("/explore")) {
    return {
      surface: "explore",
      pathname: path,
      tab: null,
      title: "Esplora",
      label: "Esplora corsi community",
      helpTopic: "esplora",
      suggestions: [
        "Come aggiungo un corso da Esplora?",
        "Cosa significa votare un corso?",
      ],
      playbook: `Pagina Esplora: corsi pubblici della community. Può clonare/iscriversi e votare.`,
    };
  }

  if (path.startsWith("/dispensa")) {
    const slug = path.match(/^\/dispensa\/([^/?#]+)/)?.[1];
    return {
      surface: "dispensa",
      pathname: path,
      tab: slug || params.get("mode") || null,
      title: slug ? "Dispensa · documento" : "Dispensa",
      label: slug ? "Dispensa · materiale" : "Dispensa",
      helpTopic: "dispensa e materiali",
      suggestions: [
        "Cos'è la Dispensa?",
        "Come uso un PDF con il tutor?",
        "Dove sono i miei appunti privati?",
      ],
      playbook: `Dispensa: catalogo materiali OER/PDF e archivio appunti privati. Il tutor può aiutare a studiare un materiale o a navigare la sezione.`,
    };
  }

  if (path.startsWith("/study/")) {
    return {
      surface: "study",
      pathname: path,
      tab: null,
      title: "Corso",
      label: "Pagina corso",
      helpTopic: "pagina corso",
      suggestions: [
        "Come aggiungo una lezione?",
        "Come condivido il corso?",
        "Come segno una lezione come completata?",
      ],
      playbook: `L'utente è sulla hub di un corso (syllabus, progresso, gestione). Contesto corso/lezione arriva dal blocco studio se disponibile.`,
    };
  }

  if (path.startsWith("/watch/")) {
    return {
      surface: "watch",
      pathname: path,
      tab: null,
      title: "Lezione",
      label: "Player lezione",
      helpTopic: "guardare una lezione",
      suggestions: [
        "Spiegami questo concetto",
        "Fammi un riassunto breve",
        "Quiz lampo su questa lezione",
      ],
      playbook: `L'utente sta guardando una lezione (player + transcript/riassunto). Usa il contesto di studio per corso/lezione.`,
    };
  }

  if (path.startsWith("/practice/")) {
    return {
      surface: "practice",
      pathname: path,
      tab: null,
      title: "Quiz",
      label: "Quiz lezione",
      helpTopic: "quiz",
      suggestions: [
        "Aiutami a capire questa domanda",
        "Spiega la risposta corretta",
      ],
      playbook: `L'utente è sul quiz di una lezione.`,
    };
  }

  if (path.startsWith("/tutor")) {
    return {
      surface: "tutor",
      pathname: path,
      tab: null,
      title: "Tutor",
      label: "Tutor a schermo intero",
      helpTopic: "uso del tutor",
      suggestions: [
        "Come ti uso al meglio?",
        "Puoi aiutarmi anche fuori dai corsi?",
      ],
      playbook: `Chat tutor a schermo intero. Aiuta su studio e anche sull'uso di Apprendimy.`,
    };
  }

  return {
    surface: "other",
    pathname: path,
    tab: null,
    title: "Apprendimy",
    label: "Apprendimy",
    helpTopic: "navigazione app",
    suggestions: [
      "Come funziona Apprendimy?",
      "Dove collego lo storage per i video?",
      "Come genero un percorso di studio?",
    ],
    playbook: `L'utente è su una pagina generica di Apprendimy. Aiuta a orientarsi nell'app.`,
  };
}

export function formatTutorAppPagePrompt(page: TutorPageSnapshot): string {
  return [
    "",
    "CONTESTO PAGINA APPRENDIMY (già noto — NON chiedere «dove sei?»):",
    `- Pagina: ${page.title}`,
    `- Percorso: ${page.pathname}${page.tab ? `?tab=${page.tab}` : ""}`,
    `- Argomento UI: ${page.helpTopic}`,
    "",
    "COSA PUOI FARE QUI (istruzioni operative per aiutare l'utente):",
    page.playbook,
    "",
    "- Se l'utente chiede «come si fa», «spiegami», «aiutami a collegare» riferito a questa schermata, guida passo-passo con i campi esatti dell'UI.",
    "- Se è su Spazio dati / R2, dai istruzioni concrete Cloudflare → campi Apprendimy, senza inventare menu inesistenti.",
    "- Resta in italiano, tono coach, frasi corte.",
  ].join("\n");
}

export const DEFAULT_TUTOR_SUGGESTIONS = [
  "Spiegami questo concetto",
  "Fammi un esempio semplice",
  "Quiz lampo su quello che sto studiando",
  "Trova un video gratis su YouTube",
];
