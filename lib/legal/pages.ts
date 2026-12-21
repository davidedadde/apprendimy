import { appBaseUrl } from "@/lib/utils";

/** Public site / legal constants for Apprendimy. */
export const LEGAL = {
  brand: "Apprendimy",
  projectOf: "Dadde",
  productUrl: process.env.NEXT_PUBLIC_APP_URL
    ? appBaseUrl()
    : "https://apprendimy.vercel.app",
  supportEmail: "yoodadde@gmail.com",
  privacyEmail: "yoodadde@gmail.com",
  legalEmail: "yoodadde@gmail.com",
  lastUpdated: "21 dicembre 2026",
  lastUpdatedIso: "2026-12-21",
} as const;

export type LegalSlug =
  | "funzionalita"
  | "privacy"
  | "cookie"
  | "termini"
  | "copyright"
  | "dati"
  | "contatti";

export type LegalSection = {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
};

export type LegalPage = {
  slug: LegalSlug;
  title: string;
  navLabel: string;
  description: string;
  eyebrow: string;
  sections: LegalSection[];
};

export const LEGAL_PAGES: LegalPage[] = [
  {
    slug: "funzionalita",
    title: "Funzionalità",
    navLabel: "Funzionalità",
    eyebrow: "Prodotto",
    description:
      "Tutto ciò che Apprendimy offre per trasformare la curiosità in uno studio concreto, gratis.",
    sections: [
      {
        heading: "Percorsi di studio su misura",
        paragraphs: [
          "Descrivi cosa vuoi imparare e Apprendimy costruisce un piano di lezioni con risorse selezionate, ordinato in moduli chiari. Puoi seguire il percorso, modificarlo e riprenderlo quando vuoi.",
        ],
        bullets: [
          "Piani generati a partire dalla tua curiosità",
          "Moduli e lezioni organizzati passo dopo passo",
          "Avanzamento salvato sul tuo account",
        ],
      },
      {
        heading: "Video, trascrizioni e riassunti",
        paragraphs: [
          "Guarda lezioni video con player pensato per lo studio: trascrizione cercabile, riassunto esportabile in PDF, Word e PowerPoint, e note private collegate a ogni lezione.",
        ],
        bullets: [
          "Trascrizione sincronizzata con il video",
          "Riassunti da scaricare o copiare",
          "Appunti ricchi con timestamp dal player",
        ],
      },
      {
        heading: "Tutor AI e pratica",
        paragraphs: [
          "Il tutor ti aiuta a chiarire i concetti, preparare quiz e ripassare. Puoi caricare materiali di supporto e continuare la conversazione sul tuo percorso.",
        ],
      },
      {
        heading: "Dispensa e community",
        paragraphs: [
          "Nella Dispensa trovi materiali didattici pubblici e l’archivio privato dei tuoi appunti. Esplora corsi condivisi dalla community, clona ciò che ti serve e vota i percorsi utili.",
        ],
      },
      {
        heading: "Sempre gratuito",
        paragraphs: [
          "Apprendimy è pensato per restare accessibile: niente abbonamenti obbligatori né paywall sul nucleo dello studio. Funzionalità e limiti possono evolvere; ti avviseremo in piattaforma in caso di cambiamenti rilevanti.",
        ],
      },
    ],
  },
  {
    slug: "privacy",
    title: "Informativa privacy",
    navLabel: "Privacy",
    eyebrow: "Legale",
    description:
      "Come raccogliamo, usiamo e proteggiamo i tuoi dati personali quando usi Apprendimy.",
    sections: [
      {
        heading: "1. Titolare del trattamento",
        paragraphs: [
          `Il titolare del trattamento dei dati personali è il progetto ${LEGAL.brand} (iniziativa ${LEGAL.projectOf}). Per richieste relative alla privacy puoi scrivere a ${LEGAL.privacyEmail}.`,
        ],
      },
      {
        heading: "2. Dati che trattiamo",
        paragraphs: [
          "Trattiamo solo i dati necessari a fornire il servizio di studio:",
        ],
        bullets: [
          "Dati di account: email, nome visualizzato, credenziali (password in forma hash)",
          "Dati di utilizzo: percorsi creati, progresso lezioni, preferenze, interazioni con tutor e materiali",
          "Contenuti che carichi o generi: appunti, allegati al tutor, corsi personalizzati",
          "Dati tecnici: log di sicurezza, indirizzo IP, user-agent, cookie e identificatori simili",
        ],
      },
      {
        heading: "3. Finalità e basi giuridiche",
        bullets: [
          "Erogazione del servizio e gestione dell’account (esecuzione del contratto / art. 6.1.b GDPR)",
          "Sicurezza, prevenzione abusi e miglioramento tecnico (legittimo interesse / art. 6.1.f GDPR)",
          "Adempimenti di legge, se richiesti (obbligo legale / art. 6.1.c GDPR)",
          "Comunicazioni operative sul servizio (es. reset password, avvisi importanti)",
        ],
      },
      {
        heading: "4. Conservazione",
        paragraphs: [
          "Conserviamo i dati per il tempo necessario agli scopi indicati e, dopo la chiusura dell’account, per eventuali obblighi di legge o tutela legale. Puoi chiedere la cancellazione dell’account e dei contenuti associati, nei limiti tecnici e legali.",
        ],
      },
      {
        heading: "5. Destinatari e trasferimenti",
        paragraphs: [
          "Possiamo avvalerci di fornitori tecnici (hosting, database, email, modelli AI) che trattano dati per nostro conto secondo istruzioni e contratti adeguati. Se i dati vengono trasferiti fuori dallo Spazio Economico Europeo, adottiamo garanzie appropriate (es. clausole contrattuali standard).",
        ],
      },
      {
        heading: "6. I tuoi diritti",
        paragraphs: [
          "Hai diritto di accesso, rettifica, cancellazione, limitazione, portabilità e opposizione, oltre al diritto di proporre reclamo all’autorità di controllo competente (in Italia: Garante per la protezione dei dati personali). Per esercitare i diritti: " +
            LEGAL.privacyEmail +
            ".",
        ],
      },
      {
        heading: "7. Aggiornamenti",
        paragraphs: [
          `Questa informativa può essere aggiornata. La data dell’ultimo aggiornamento è ${LEGAL.lastUpdated}. Le modifiche rilevanti saranno rese visibili su questa pagina.`,
        ],
      },
    ],
  },
  {
    slug: "cookie",
    title: "Cookie e tecnologie simili",
    navLabel: "Cookie",
    eyebrow: "Legale",
    description:
      "Quali cookie e strumenti di memorizzazione usiamo, perché e come gestirli.",
    sections: [
      {
        heading: "1. Cosa sono i cookie",
        paragraphs: [
          "I cookie sono piccoli file salvati sul tuo dispositivo. Usiamo anche tecnologie simili (localStorage, session storage) per far funzionare l’app e ricordare le tue preferenze di studio.",
        ],
      },
      {
        heading: "2. Cookie e storage essenziali",
        paragraphs: [
          "Necessari al funzionamento del servizio. Senza di essi non potresti autenticarti o mantenere le sessioni in modo sicuro.",
        ],
        bullets: [
          "Sessione e autenticazione",
          "Protezione CSRF / sicurezza delle richieste",
          "Preferenze essenziali (es. velocità player, sottotitoli) salvate in locale",
          "Appunti e bozze temporanee sul dispositivo, se non ancora sincronizzati",
        ],
      },
      {
        heading: "3. Cookie analitici o di marketing",
        paragraphs: [
          "Al momento Apprendimy non usa cookie di profilazione pubblicitaria di terze parti. Se in futuro introducessimo strumenti di misurazione non strettamente necessari, chiederemo il consenso dove richiesto e aggiorneremo questa pagina.",
        ],
      },
      {
        heading: "4. Come gestirli",
        paragraphs: [
          "Puoi cancellare o bloccare i cookie dalle impostazioni del browser. Disabilitare i cookie essenziali può impedire l’accesso all’account o alcune funzioni. Per le preferenze salvate in localStorage puoi azzerare i dati del sito dal browser.",
        ],
      },
      {
        heading: "5. Contatti",
        paragraphs: [
          `Domande sui cookie: ${LEGAL.privacyEmail}. Ultimo aggiornamento: ${LEGAL.lastUpdated}.`,
        ],
      },
    ],
  },
  {
    slug: "termini",
    title: "Termini e condizioni",
    navLabel: "Termini",
    eyebrow: "Legale",
    description:
      "Le regole d’uso di Apprendimy: account, contenuti, limiti e responsabilità.",
    sections: [
      {
        heading: "1. Accettazione",
        paragraphs: [
          `Usando Apprendimy accetti questi Termini. Se non sei d’accordo, non utilizzare il servizio. Il servizio è offerto dal progetto ${LEGAL.brand} (${LEGAL.projectOf}).`,
        ],
      },
      {
        heading: "2. Il servizio",
        paragraphs: [
          "Apprendimy fornisce strumenti di studio digitali (piani, video, riassunti, quiz, tutor AI, community). Funzionalità e disponibilità possono cambiare. Il servizio è attualmente offerto in forma gratuita; eventuali modifiche commerciali saranno comunicate in modo chiaro.",
        ],
      },
      {
        heading: "3. Account",
        bullets: [
          "Sei responsabile della sicurezza delle tue credenziali",
          "Devi fornire informazioni veritiere in fase di registrazione",
          "Puoi richiedere la chiusura dell’account in qualsiasi momento",
          "Possiamo sospendere account in caso di abuso, frode o violazione dei Termini",
        ],
      },
      {
        heading: "4. Contenuti dell’utente",
        paragraphs: [
          "Rimani titolare dei contenuti che carichi o crei (appunti, corsi, messaggi). Ci concedi una licenza limitata per ospitarli, elaborarli e mostrarli al fine di erogare il servizio. Non pubblicare contenuti illeciti, offensivi, che violino diritti di terzi o che contengano malware.",
        ],
      },
      {
        heading: "5. Contenuti di terzi e AI",
        paragraphs: [
          "Alcune lezioni e materiali provengono da fonti esterne (es. video pubblici). I riassunti e le risposte del tutor sono generati o assistiti da modelli di intelligenza artificiale e possono contenere errori: vanno usati come supporto allo studio, non come fonte ufficiale o consulenza professionale.",
        ],
      },
      {
        heading: "6. Uso corretto",
        bullets: [
          "Vietato tentare di accedere a sistemi o dati altrui senza autorizzazione",
          "Vietato abusare delle API, del tutor o delle risorse di generazione",
          "Vietato rivendere il servizio o automatizzare scrapi massivi non autorizzati",
        ],
      },
      {
        heading: "7. Limitazione di responsabilità",
        paragraphs: [
          "Il servizio è fornito «così com’è». Nei limiti consentiti dalla legge, non siamo responsabili per danni indiretti, perdita di dati non imputabile a nostra negligenza grave, o interruzioni dovute a cause di forza maggiore o fornitori terzi.",
        ],
      },
      {
        heading: "8. Legge applicabile",
        paragraphs: [
          `Salvo norme inderogabili a tutela del consumatore, si applica la legge italiana. Contatti: ${LEGAL.legalEmail}. Ultimo aggiornamento: ${LEGAL.lastUpdated}.`,
        ],
      },
    ],
  },
  {
    slug: "copyright",
    title: "Copyright e proprietà intellettuale",
    navLabel: "Copyright",
    eyebrow: "Legale",
    description:
      "Diritti su marchio, interfaccia, contenuti Apprendimy e materiali di terzi.",
    sections: [
      {
        heading: "1. Diritti di Apprendimy",
        paragraphs: [
          `Il marchio ${LEGAL.brand}, il logo e i testi di prodotto sono protetti dalle normative applicabili. Il codice sorgente è open source, distribuito con licenza MIT su github.com/davidedadde/apprendimy. © ${new Date().getFullYear()} ${LEGAL.brand} · Progetto ${LEGAL.projectOf}.`,
        ],
      },
      {
        heading: "2. Uso consentito",
        paragraphs: [
          "Puoi usare il servizio per scopi personali di studio. Puoi usare, modificare e distribuire il codice sorgente secondo la licenza MIT. La licenza non comprende il nome e il logo: non usarli in modo da generare confusione.",
        ],
      },
      {
        heading: "3. Contenuti di terzi",
        paragraphs: [
          "Video, dispense e risorse collegate possono appartenere a terzi. Li mostriamo o li organizziamo per finalità didattiche; i diritti restano dei rispettivi titolari. Se ritieni che un contenuto violi i tuoi diritti, scrivi a " +
            LEGAL.legalEmail +
            " con dettagli sufficienti a identificarlo.",
        ],
      },
      {
        heading: "4. I tuoi contenuti",
        paragraphs: [
          "Conservi i diritti su appunti e corsi che crei. Condividendoli nella community dichiari di avere i diritti necessari e di non violare la legge o i Termini.",
        ],
      },
      {
        heading: "5. Segnalazioni",
        paragraphs: [
          `Per segnalazioni di copyright o richieste di rimozione: ${LEGAL.legalEmail}. Ultimo aggiornamento: ${LEGAL.lastUpdated}.`,
        ],
      },
    ],
  },
  {
    slug: "dati",
    title: "Dati e diritti GDPR",
    navLabel: "Dati",
    eyebrow: "Legale",
    description:
      "Come esercitare i tuoi diritti sui dati personali e cosa puoi richiederci.",
    sections: [
      {
        heading: "1. Panoramica",
        paragraphs: [
          "Questa pagina completa l’Informativa privacy e spiega in pratica come gestire i tuoi dati su Apprendimy, in conformità al Regolamento (UE) 2016/679 (GDPR).",
        ],
      },
      {
        heading: "2. Diritti che puoi esercitare",
        bullets: [
          "Accesso: ottenere conferma e copia dei dati che trattiamo su di te",
          "Rettifica: correggere dati inesatti o incompleti",
          "Cancellazione: chiedere la cancellazione nei casi previsti",
          "Limitazione e opposizione: in determinate condizioni",
          "Portabilità: ricevere i dati in formato strutturato, dove applicabile",
        ],
      },
      {
        heading: "3. Come fare richiesta",
        paragraphs: [
          `Invia una email a ${LEGAL.privacyEmail} dall’indirizzo associato al tuo account, indicando: tipo di richiesta, descrizione e eventuali allegati utili. Potremmo chiederti una verifica di identità per proteggere i tuoi dati.`,
        ],
      },
      {
        heading: "4. Tempi di risposta",
        paragraphs: [
          "Rispondiamo di norma entro 30 giorni dalla ricezione di una richiesta completa, prorogabili nei casi previsti dal GDPR. Se non possiamo evadere la richiesta, te ne spiegheremo il motivo.",
        ],
      },
      {
        heading: "5. Sicurezza",
        paragraphs: [
          "Adottiamo misure tecniche e organizzative proporzionate (accesso autenticato, hashing password, isolamento dati per utente, limitazioni di rate). Nessun sistema è immune al rischio: ti invitiamo a usare password uniche e a segnalare attività sospette.",
        ],
      },
      {
        heading: "6. Autorità di controllo",
        paragraphs: [
          "Hai il diritto di proporre reclamo al Garante per la protezione dei dati personali (www.garanteprivacy.it). Preferiamo però risolverli prima: scrivici e cercheremo una soluzione.",
        ],
      },
    ],
  },
  {
    slug: "contatti",
    title: "Contatti",
    navLabel: "Contatti",
    eyebrow: "Supporto",
    description:
      "Come raggiungerci per supporto, privacy, legale e collaborazioni.",
    sections: [
      {
        heading: "Supporto prodotto",
        paragraphs: [
          `Per aiuto sull’account, bug o domande d’uso: ${LEGAL.supportEmail}. Descrivi il problema e, se possibile, il browser e la pagina coinvolta.`,
        ],
      },
      {
        heading: "Privacy e dati",
        paragraphs: [
          `Per esercitare i diritti GDPR o domande sul trattamento: ${LEGAL.privacyEmail}.`,
        ],
      },
      {
        heading: "Legale e copyright",
        paragraphs: [
          `Per termini, segnalazioni IP e richieste formali: ${LEGAL.legalEmail}.`,
        ],
      },
      {
        heading: "Progetto",
        paragraphs: [
          `${LEGAL.brand} è un progetto ${LEGAL.projectOf}. Lavoriamo per uno studio digitale sobrio, utile e accessibile. Grazie per la fiducia.`,
        ],
      },
    ],
  },
];

export function getLegalPage(slug: string): LegalPage | undefined {
  return LEGAL_PAGES.find((p) => p.slug === slug);
}

export const LEGAL_SLUGS = LEGAL_PAGES.map((p) => p.slug);
