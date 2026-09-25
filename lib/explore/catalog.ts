/**
 * Curated public Explore courses — only verified free YouTube lessons
 * (oEmbed-checked). Sources: freeCodeCamp, MIT OCW, 3Blue1Brown, CS50, etc.
 */

export type CatalogLesson = {
  title: string;
  youtubeId: string;
  author: string;
  description?: string;
};

export type CatalogCourse = {
  /** Stable key for idempotent seeding */
  key: string;
  title: string;
  summary: string;
  accentColor: string;
  lessons: CatalogLesson[];
};

export const EXPLORE_CATALOG: CatalogCourse[] = [
  {
    key: "js-beginners-fcc",
    title: "JavaScript da zero",
    summary:
      "Percorso gratuito freeCodeCamp: basi di JavaScript fino a scrivere i primi programmi.",
    accentColor: "#f7df1e",
    lessons: [
      {
        title: "Learn JavaScript — Full Course for Beginners",
        youtubeId: "PkZNo7MFNFg",
        author: "freeCodeCamp.org",
      },
      {
        title: "JavaScript Programming — Full Course",
        youtubeId: "jS4aFq5-91M",
        author: "freeCodeCamp.org",
      },
      {
        title: "JavaScript Course for Beginners",
        youtubeId: "W6NZfCO5SIk",
        author: "Programming with Mosh",
      },
    ],
  },
  {
    key: "python-beginners-fcc",
    title: "Python da zero",
    summary:
      "Tutorial completo freeCodeCamp per iniziare a programmare in Python.",
    accentColor: "#3776ab",
    lessons: [
      {
        title: "Learn Python — Full Course for Beginners",
        youtubeId: "rfscVS0vtbw",
        author: "freeCodeCamp.org",
      },
    ],
  },
  {
    key: "html-css-web",
    title: "HTML e CSS — costruisci il web",
    summary:
      "Corsi gratuiti su HTML e CSS per creare le tue prime pagine web.",
    accentColor: "#e34f26",
    lessons: [
      {
        title: "HTML Full Course — Build a Website",
        youtubeId: "pQN-pnXPaVg",
        author: "freeCodeCamp.org",
      },
      {
        title: "HTML Crash Course For Absolute Beginners",
        youtubeId: "UB1O30fR-EE",
        author: "Traversy Media",
      },
      {
        title: "CSS Tutorial — Zero to Hero",
        youtubeId: "1Rs2ND1ryYc",
        author: "freeCodeCamp.org",
      },
      {
        title: "HTML Tutorial for Beginners",
        youtubeId: "FQdaUv95mR8",
        author: "Kevin Stratvert",
      },
    ],
  },
  {
    key: "sql-databases-fcc",
    title: "SQL e database",
    summary:
      "Corso completo freeCodeCamp sui database relazionali e SQL.",
    accentColor: "#c8f06a",
    lessons: [
      {
        title: "SQL Tutorial — Full Database Course",
        youtubeId: "HXV3zeQKqGY",
        author: "freeCodeCamp.org",
      },
    ],
  },
  {
    key: "nodejs-express-fcc",
    title: "Node.js e Express",
    summary: "Backend JavaScript con Node.js ed Express — corso freeCodeCamp.",
    accentColor: "#68a063",
    lessons: [
      {
        title: "Node.js and Express.js — Full Course",
        youtubeId: "Oe421EPjeBE",
        author: "freeCodeCamp.org",
      },
    ],
  },
  {
    key: "react-beginners",
    title: "React — interfacce moderne",
    summary: "Tutorial React per principianti (Mosh + Web Dev Simplified).",
    accentColor: "#61dafb",
    lessons: [
      {
        title: "React JS — Tutorial for Beginners",
        youtubeId: "Ke90Tje7VS0",
        author: "Programming with Mosh",
      },
      {
        title: "Learn React In 30 Minutes",
        youtubeId: "hQAHSlTtcmY",
        author: "Web Dev Simplified",
      },
      {
        title: "React Native Tutorial for Beginners",
        youtubeId: "0-S5a0eXPoc",
        author: "Programming with Mosh",
      },
    ],
  },
  {
    key: "cpp-fcc",
    title: "C++ — beginner to advanced",
    summary: "Corso freeCodeCamp completo di C++.",
    accentColor: "#00599c",
    lessons: [
      {
        title: "C++ Programming Course — Beginner to Advanced",
        youtubeId: "8jLOx1hD3_o",
        author: "freeCodeCamp.org",
      },
    ],
  },
  {
    key: "java-mosh",
    title: "Java per principianti",
    summary: "Full course Java di Programming with Mosh.",
    accentColor: "#f89820",
    lessons: [
      {
        title: "Java Full Course for Beginners",
        youtubeId: "eIrMbAQSU34",
        author: "Programming with Mosh",
      },
    ],
  },
  {
    key: "cs-intro-fcc",
    title: "Introduzione a informatica e programmazione",
    summary:
      "Panoramica gratuita freeCodeCamp su programmazione e computer science.",
    accentColor: "#a3e635",
    lessons: [
      {
        title: "Introduction to Programming and Computer Science",
        youtubeId: "zOjov-2OZ0E",
        author: "freeCodeCamp.org",
      },
      {
        title: "Data structures: Introduction to Trees",
        youtubeId: "qH6yxkw0u78",
        author: "mycodeschool",
      },
    ],
  },
  {
    key: "harvard-cs50",
    title: "Harvard CS50 — Computer Science",
    summary:
      "Il corso universitario CS50 (Harvard) in versione completa su freeCodeCamp + lezione Scratch ufficiale.",
    accentColor: "#a51c30",
    lessons: [
      {
        title: "Harvard CS50 — Full Computer Science University Course",
        youtubeId: "8mAITcNt710",
        author: "freeCodeCamp.org",
      },
      {
        title: "CS50 2020 — Lecture 0 — Scratch",
        youtubeId: "YoXxevp1WRQ",
        author: "CS50",
      },
    ],
  },
  {
    key: "mit-1806-linear-algebra",
    title: "Algebra lineare — MIT 18.06 (Strang)",
    summary:
      "Prima lezione ufficiale MIT OCW del corso 18.06 + essenza visuale 3Blue1Brown.",
    accentColor: "#8b5cf6",
    lessons: [
      {
        title: "Lec 1 | MIT 18.06 Linear Algebra, Spring 2005",
        youtubeId: "ZK3O402wf1c",
        author: "MIT OpenCourseWare",
      },
      {
        title: "Essence of linear algebra — preview",
        youtubeId: "kjBOesZCoqc",
        author: "3Blue1Brown",
      },
      {
        title: "Vectors | Chapter 1, Essence of linear algebra",
        youtubeId: "fNk_zzaMoSs",
        author: "3Blue1Brown",
      },
      {
        title: "Linear combinations, span, and basis vectors",
        youtubeId: "k7RM-ot2NWY",
        author: "3Blue1Brown",
      },
      {
        title: "Eigenvectors and eigenvalues",
        youtubeId: "PFDu9oVAE-g",
        author: "3Blue1Brown",
      },
      {
        title: "Abstract vector spaces",
        youtubeId: "TgKwz5Ikpc8",
        author: "3Blue1Brown",
      },
    ],
  },
  {
    key: "calculus-3b1b",
    title: "Calcolo — l’essenza (3Blue1Brown)",
    summary:
      "Introduzione visuale al calcolo infinitesimale e alle equazioni differenziali.",
    accentColor: "#38bdf8",
    lessons: [
      {
        title: "The essence of calculus",
        youtubeId: "WUvTyaaNkzM",
        author: "3Blue1Brown",
      },
      {
        title: "But what is a partial differential equation?",
        youtubeId: "ly4S0oi3Yz8",
        author: "3Blue1Brown",
      },
      {
        title: "But what is a Fourier series?",
        youtubeId: "r6sGWTCMz2k",
        author: "3Blue1Brown",
      },
    ],
  },
  {
    key: "deep-learning-3b1b",
    title: "Deep learning — intuizione (3Blue1Brown)",
    summary:
      "Reti neurali, gradient descent e backpropagation spiegati in modo visuale.",
    accentColor: "#f472b6",
    lessons: [
      {
        title: "But what is a neural network?",
        youtubeId: "aircAruvnKk",
        author: "3Blue1Brown",
      },
      {
        title: "Gradient descent, how neural networks learn",
        youtubeId: "IHZwWFHWa-w",
        author: "3Blue1Brown",
      },
      {
        title: "Backpropagation, intuitively",
        youtubeId: "Ilg3gGewQ5U",
        author: "3Blue1Brown",
      },
      {
        title: "Backpropagation calculus",
        youtubeId: "tIeHLnjs5U8",
        author: "3Blue1Brown",
      },
    ],
  },
  {
    key: "ml-tensorflow-fcc",
    title: "Machine learning con TensorFlow",
    summary:
      "Corso freeCodeCamp TensorFlow 2.0 + overview ML (Edureka).",
    accentColor: "#ff6f00",
    lessons: [
      {
        title: "TensorFlow 2.0 Complete Course",
        youtubeId: "tPYj3fFJGjk",
        author: "freeCodeCamp.org",
      },
      {
        title: "Machine Learning Full Course",
        youtubeId: "GwIo3gDZCVQ",
        author: "edureka!",
      },
    ],
  },
  {
    key: "gpt-karpathy",
    title: "GPT e reti neurali — da zero (Karpathy)",
    summary:
      "Lezioni di Andrej Karpathy: micrograd e GPT costruiti in codice, passo dopo passo.",
    accentColor: "#22d3ee",
    lessons: [
      {
        title: "Intro to neural nets & backpropagation (micrograd)",
        youtubeId: "VMj-3S1tku0",
        author: "Andrej Karpathy",
      },
      {
        title: "Let's build GPT: from scratch, in code",
        youtubeId: "kCc8FmEb1nY",
        author: "Andrej Karpathy",
      },
    ],
  },
  {
    key: "php-traversy",
    title: "PHP per principianti",
    summary: "Corso PHP di Traversy Media per iniziare dal web server-side.",
    accentColor: "#777bb4",
    lessons: [
      {
        title: "PHP For Absolute Beginners",
        youtubeId: "2eebptXfEvw",
        author: "Traversy Media",
      },
    ],
  },
];

export const EXPLORE_CATALOG_VERSION = 1;
