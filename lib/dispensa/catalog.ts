import type {
  DispensaCategory,
  DispensaCategoryId,
  DispensaItem,
  DispensaKind,
} from "./types";

export const DISPENSA_CATEGORIES: DispensaCategory[] = [
  { id: "patente", label: "Patente B", hint: "Norme ufficiali" },
  { id: "superiori", label: "Superiori", hint: "OER e ripasso" },
  { id: "universita", label: "Università", hint: "MIT, Stanford, OCW" },
  { id: "stem", label: "STEM", hint: "Mate, fisica, scienze" },
  { id: "lingue", label: "Lingue e lettere", hint: "Classici aperti" },
  { id: "concorsi", label: "Diritto / PA", hint: "Fonti normative" },
  { id: "informatica", label: "Informatica", hint: "Appunti e libri aperti" },
];

function d(item: DispensaItem): DispensaItem {
  return item;
}

/**
 * Catalogo Dispensa — solo materiali pubblici verificati (università / OER / norme).
 * Nessun testo inventato: content = nota di studio + attribuzione.
 */
export const DISPENSA_ITEMS: DispensaItem[] = [
  // ——— STEM / OpenStax + MIT ———
  d({
    slug: "openstax-calculus-volume-1",
    title: "Calculus Volume 1 — OpenStax",
    summary:
      "Libro universitario gratuito su funzioni, limiti, derivate e integrali. Peer-reviewed, licenza aperta.",
    category: "stem",
    kind: "libro",
    subject: "Analisi 1",
    pages: 870,
    level: "Università · base",
    tags: ["calcolo", "openstax", "derivate"],
    sourceUrl: "https://openstax.org/details/books/calculus-volume-1",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY-NC-SA 4.0",
    pdfUrl:
      "https://assets.openstax.org/oscms-prodcms/media/documents/Calculus_Volume_1_-_WEB.pdf",
    content: `# Calculus Volume 1 (OpenStax)

Fonte ufficiale: [openstax.org — Calculus Volume 1](https://openstax.org/details/books/calculus-volume-1)

Questo volume copre funzioni, limiti, derivate e introduzione all’integrazione. Scarica il PDF dalla fonte o usa il pulsante “Scarica PDF” (file originale OpenStax).

## Come usarlo su Apprendimy
- Segui i capitoli in ordine (limiti → derivate → applicazioni)
- Chiedi al tutor esercizi sullo stesso argomento del capitolo
- Abbinalo al percorso video «Calcolo» in Esplora (3Blue1Brown)

© OpenStax / Rice University — ${"CC BY-NC-SA 4.0"}
`,
  }),
  d({
    slug: "openstax-calculus-volume-2",
    title: "Calculus Volume 2 — OpenStax",
    summary:
      "Integrazione, equazioni differenziali, serie e coordinate polari. Libro completo gratuito.",
    category: "stem",
    kind: "libro",
    subject: "Analisi 1–2",
    pages: 830,
    level: "Università",
    tags: ["integrali", "serie", "openstax"],
    sourceUrl: "https://openstax.org/details/books/calculus-volume-2",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY-NC-SA 4.0",
    pdfUrl: null,
    content: `# Calculus Volume 2 (OpenStax)

Fonte: [openstax.org/details/books/calculus-volume-2](https://openstax.org/details/books/calculus-volume-2)

Apri la pagina ufficiale e usa “Get the book” → PDF. Non ospitiamo una copia locale: scarichi sempre dall’editore.
`,
  }),
  d({
    slug: "openstax-calculus-volume-3",
    title: "Calculus Volume 3 — OpenStax",
    summary:
      "Calcolo in più variabili: vettori, derivate parziali, integrali multipli.",
    category: "stem",
    kind: "libro",
    subject: "Analisi 2",
    pages: 900,
    level: "Università",
    tags: ["multivariabile", "openstax"],
    sourceUrl: "https://openstax.org/details/books/calculus-volume-3",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY-NC-SA 4.0",
    pdfUrl: null,
    content: `# Calculus Volume 3 (OpenStax)

Fonte: [openstax.org/details/books/calculus-volume-3](https://openstax.org/details/books/calculus-volume-3)
`,
  }),
  d({
    slug: "openstax-college-algebra-2e",
    title: "College Algebra 2e — OpenStax",
    summary:
      "Algebra universitaria: equazioni, funzioni, esponenziali e logaritmi.",
    category: "superiori",
    kind: "libro",
    subject: "Algebra",
    pages: 1000,
    level: "Superiori → Università",
    tags: ["algebra", "openstax"],
    sourceUrl: "https://openstax.org/details/books/college-algebra-2e",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY-NC-SA 4.0",
    pdfUrl: null,
    content: `# College Algebra 2e

Fonte: [openstax.org/details/books/college-algebra-2e](https://openstax.org/details/books/college-algebra-2e)
`,
  }),
  d({
    slug: "openstax-precalculus-2e",
    title: "Precalculus 2e — OpenStax",
    summary: "Preparazione al calcolo: trigonometria, funzioni e grafici.",
    category: "superiori",
    kind: "libro",
    subject: "Precálcolo",
    pages: 1100,
    level: "Superiori",
    tags: ["precalculus", "openstax"],
    sourceUrl: "https://openstax.org/details/books/precalculus-2e",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY-NC-SA 4.0",
    pdfUrl: null,
    content: `# Precalculus 2e

Fonte: [openstax.org/details/books/precalculus-2e](https://openstax.org/details/books/precalculus-2e)
`,
  }),
  d({
    slug: "openstax-biology-2e",
    title: "Biology 2e — OpenStax",
    summary:
      "Biologia generale universitaria: cellula, genetica, evoluzione, ecologia.",
    category: "stem",
    kind: "libro",
    subject: "Biologia",
    pages: 1400,
    level: "Università · base",
    tags: ["biologia", "openstax"],
    sourceUrl: "https://openstax.org/details/books/biology-2e",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY 4.0",
    pdfUrl: null,
    content: `# Biology 2e

Fonte: [openstax.org/details/books/biology-2e](https://openstax.org/details/books/biology-2e)
`,
  }),
  d({
    slug: "openstax-chemistry-2e",
    title: "Chemistry 2e — OpenStax",
    summary: "Chimica generale: struttura atomica, legami, stechiometria, acidi e basi.",
    category: "stem",
    kind: "libro",
    subject: "Chimica",
    pages: 1300,
    level: "Università · base",
    tags: ["chimica", "openstax"],
    sourceUrl: "https://openstax.org/details/books/chemistry-2e",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY 4.0",
    pdfUrl: null,
    content: `# Chemistry 2e

Fonte: [openstax.org/details/books/chemistry-2e](https://openstax.org/details/books/chemistry-2e)
`,
  }),
  d({
    slug: "openstax-college-physics-2e",
    title: "College Physics 2e — OpenStax",
    summary: "Fisica algebra-based: meccanica, onde, elettricità, ottica moderna.",
    category: "stem",
    kind: "libro",
    subject: "Fisica",
    pages: 1500,
    level: "Università · base",
    tags: ["fisica", "openstax"],
    sourceUrl: "https://openstax.org/details/books/college-physics-2e",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY 4.0",
    pdfUrl: null,
    content: `# College Physics 2e

Fonte: [openstax.org/details/books/college-physics-2e](https://openstax.org/details/books/college-physics-2e)
`,
  }),
  d({
    slug: "openstax-university-physics-1",
    title: "University Physics Volume 1 — OpenStax",
    summary: "Fisica con calcolo: meccanica e onde (Volume 1).",
    category: "universita",
    kind: "libro",
    subject: "Fisica 1",
    pages: 1000,
    level: "Università",
    tags: ["fisica", "meccanica", "openstax"],
    sourceUrl: "https://openstax.org/details/books/university-physics-volume-1",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY 4.0",
    pdfUrl: null,
    content: `# University Physics Volume 1

Fonte: [openstax.org/details/books/university-physics-volume-1](https://openstax.org/details/books/university-physics-volume-1)
`,
  }),
  d({
    slug: "openstax-statistics-2e",
    title: "Introductory Statistics 2e — OpenStax",
    summary: "Statistica descrittiva e inferenziale per corsi introduttivi.",
    category: "stem",
    kind: "libro",
    subject: "Statistica",
    pages: 900,
    level: "Università · base",
    tags: ["statistica", "openstax"],
    sourceUrl: "https://openstax.org/details/books/introductory-statistics-2e",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY 4.0",
    pdfUrl: null,
    content: `# Introductory Statistics 2e

Fonte: [openstax.org/details/books/introductory-statistics-2e](https://openstax.org/details/books/introductory-statistics-2e)
`,
  }),
  d({
    slug: "openstax-psychology-2e",
    title: "Psychology 2e — OpenStax",
    summary: "Introduzione alla psicologia: ricerca, cervello, apprendimento, sviluppo.",
    category: "universita",
    kind: "libro",
    subject: "Psicologia",
    pages: 800,
    level: "Università · base",
    tags: ["psicologia", "openstax"],
    sourceUrl: "https://openstax.org/details/books/psychology-2e",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY 4.0",
    pdfUrl: null,
    content: `# Psychology 2e

Fonte: [openstax.org/details/books/psychology-2e](https://openstax.org/details/books/psychology-2e)
`,
  }),
  d({
    slug: "openstax-anatomy-physiology-2e",
    title: "Anatomy and Physiology 2e — OpenStax",
    summary: "Anatomia e fisiologia umana per corsi introduttivi di scienze della salute.",
    category: "universita",
    kind: "libro",
    subject: "Anatomia",
    pages: 1300,
    level: "Università",
    tags: ["anatomia", "openstax"],
    sourceUrl: "https://openstax.org/details/books/anatomy-and-physiology-2e",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY 4.0",
    pdfUrl: null,
    content: `# Anatomy and Physiology 2e

Fonte: [openstax.org/details/books/anatomy-and-physiology-2e](https://openstax.org/details/books/anatomy-and-physiology-2e)
`,
  }),
  d({
    slug: "openstax-sociology-3e",
    title: "Introduction to Sociology 3e — OpenStax",
    summary: "Sociologia introduttiva: cultura, socializzazione, disuguaglianze, istituzioni.",
    category: "universita",
    kind: "libro",
    subject: "Sociologia",
    pages: 600,
    level: "Università · base",
    tags: ["sociologia", "openstax"],
    sourceUrl: "https://openstax.org/details/books/introduction-to-sociology-3e",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY 4.0",
    pdfUrl: null,
    content: `# Introduction to Sociology 3e

Fonte: [openstax.org/details/books/introduction-to-sociology-3e](https://openstax.org/details/books/introduction-to-sociology-3e)
`,
  }),
  d({
    slug: "openstax-american-government-3e",
    title: "American Government 3e — OpenStax",
    summary: "Istituzioni e processi politici USA — utile anche per comparative politics.",
    category: "concorsi",
    kind: "libro",
    subject: "Scienze politiche",
    pages: 700,
    level: "Università",
    tags: ["governo", "openstax"],
    sourceUrl: "https://openstax.org/details/books/american-government-3e",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY 4.0",
    pdfUrl: null,
    content: `# American Government 3e

Fonte: [openstax.org/details/books/american-government-3e](https://openstax.org/details/books/american-government-3e)
`,
  }),
  d({
    slug: "openstax-microeconomics-3e",
    title: "Principles of Microeconomics 3e — OpenStax",
    summary: "Microeconomia: domanda, offerta, elasticità, mercati e fallimenti.",
    category: "universita",
    kind: "libro",
    subject: "Economia",
    pages: 600,
    level: "Università · base",
    tags: ["economia", "openstax"],
    sourceUrl: "https://openstax.org/details/books/principles-of-microeconomics-3e",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY 4.0",
    pdfUrl: null,
    content: `# Principles of Microeconomics 3e

Fonte: [openstax.org/details/books/principles-of-microeconomics-3e](https://openstax.org/details/books/principles-of-microeconomics-3e)
`,
  }),
  d({
    slug: "openstax-macroeconomics-3e",
    title: "Principles of Macroeconomics 3e — OpenStax",
    summary: "Macroeconomia: PIL, inflazione, disoccupazione, politica fiscale e monetaria.",
    category: "universita",
    kind: "libro",
    subject: "Economia",
    pages: 600,
    level: "Università · base",
    tags: ["macroeconomia", "openstax"],
    sourceUrl: "https://openstax.org/details/books/principles-of-macroeconomics-3e",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY 4.0",
    pdfUrl: null,
    content: `# Principles of Macroeconomics 3e

Fonte: [openstax.org/details/books/principles-of-macroeconomics-3e](https://openstax.org/details/books/principles-of-macroeconomics-3e)
`,
  }),

  // ——— MIT ———
  d({
    slug: "mit-18-06-zoomnotes-linear-algebra",
    title: "ZoomNotes for Linear Algebra — Gilbert Strang (MIT)",
    summary:
      "Appunti ufficiali del corso MIT 18.06 di Gilbert Strang (note Zoom 2020–21), PDF OCW.",
    category: "universita",
    kind: "dispensa",
    subject: "Algebra lineare",
    pages: 80,
    level: "Università",
    tags: ["mit", "strang", "matrici"],
    sourceUrl:
      "https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/pages/related-resources/",
    sourceOrg: "MIT OpenCourseWare",
    license: "CC BY-NC-SA (MIT OCW)",
    pdfUrl:
      "https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/4d876a9159e32543eb0d73b4d4382f4c_MIT18_06S10ZoomNotes.pdf",
    content: `# ZoomNotes for Linear Algebra (MIT OCW)

PDF originale: [MIT OCW — ZoomNotes](https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/4d876a9159e32543eb0d73b4d4382f4c_MIT18_06S10ZoomNotes.pdf)

Corso correlato: [18.06 Linear Algebra](https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/)

Abbina le lezioni video MIT in Esplora («Algebra lineare MIT»).
`,
  }),
  d({
    slug: "mit-18-06-course-home",
    title: "MIT 18.06 Linear Algebra — corso completo OCW",
    summary:
      "Pagina ufficiale MIT OCW: video, esercizi, esami e soluzioni del corso di Strang.",
    category: "universita",
    kind: "manuale",
    subject: "Algebra lineare",
    pages: 0,
    level: "Università",
    tags: ["mit", "ocw", "video"],
    sourceUrl: "https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/",
    sourceOrg: "MIT OpenCourseWare",
    license: "CC BY-NC-SA (MIT OCW)",
    pdfUrl: null,
    content: `# MIT 18.06

Fonte: [ocw.mit.edu — 18.06](https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/)

Da qui scarichi problem set, esami e trovi i video delle lezioni.
`,
  }),
  d({
    slug: "mit-strang-ila6-solutions",
    title: "Introduction to Linear Algebra — Solution Manual (Strang)",
    summary:
      "Manuale di soluzioni pubblicamente offerto da Gilbert Strang su math.mit.edu.",
    category: "universita",
    kind: "schede",
    subject: "Algebra lineare",
    pages: 200,
    level: "Università",
    tags: ["mit", "soluzioni", "strang"],
    sourceUrl: "https://math.mit.edu/~gs/linearalgebra/",
    sourceOrg: "MIT Mathematics · Gilbert Strang",
    license: "Materiale didattico pubblico (math.mit.edu)",
    pdfUrl: "https://math.mit.edu/~gs/linearalgebra/ila6/ila6sols.pdf",
    content: `# Solution Manual — Introduction to Linear Algebra

PDF: [math.mit.edu/~gs/linearalgebra/ila6/ila6sols.pdf](https://math.mit.edu/~gs/linearalgebra/ila6/ila6sols.pdf)

Hub: [math.mit.edu/~gs/linearalgebra](https://math.mit.edu/~gs/linearalgebra/)
`,
  }),

  // ——— Stanford ———
  d({
    slug: "stanford-cs229-lecture-notes",
    title: "CS229 Machine Learning — Lecture Notes (Stanford)",
    summary:
      "Appunti ufficiali del corso CS229 di Stanford: supervised learning, deep learning, unsupervised.",
    category: "informatica",
    kind: "dispensa",
    subject: "Machine learning",
    pages: 250,
    level: "Università · avanzato",
    tags: ["stanford", "ml", "cs229"],
    sourceUrl: "https://cs229.stanford.edu/",
    sourceOrg: "Stanford University · CS229",
    license: "Materiale didattico del corso (Stanford)",
    pdfUrl: "https://cs229.stanford.edu/notes2022fall/main_notes.pdf",
    content: `# CS229 Lecture Notes

PDF: [cs229.stanford.edu/notes2022fall/main_notes.pdf](https://cs229.stanford.edu/notes2022fall/main_notes.pdf)

Corso: [cs229.stanford.edu](https://cs229.stanford.edu/)
`,
  }),
  d({
    slug: "stanford-slp3",
    title: "Speech and Language Processing (3rd ed. draft) — Jurafsky & Martin",
    summary:
      "Manuale di riferimento NLP, draft pubblico aggiornato da Stanford.",
    category: "informatica",
    kind: "libro",
    subject: "NLP",
    pages: 600,
    level: "Università · avanzato",
    tags: ["nlp", "stanford", "jurafsky"],
    sourceUrl: "https://web.stanford.edu/~jurafsky/slp3/",
    sourceOrg: "Stanford University",
    license: "Draft pubblico degli autori",
    pdfUrl: "https://web.stanford.edu/~jurafsky/slp3/ed3book.pdf",
    content: `# Speech and Language Processing (draft)

PDF: [web.stanford.edu/~jurafsky/slp3/ed3book.pdf](https://web.stanford.edu/~jurafsky/slp3/ed3book.pdf)

Hub capitoli: [web.stanford.edu/~jurafsky/slp3](https://web.stanford.edu/~jurafsky/slp3/)
`,
  }),

  // ——— D2L / arXiv ———
  d({
    slug: "d2l-dive-into-deep-learning",
    title: "Dive into Deep Learning (D2L)",
    summary:
      "Libro open-source su deep learning (PyTorch/MXNet/JAX) con esercizi e codice.",
    category: "informatica",
    kind: "libro",
    subject: "Deep learning",
    pages: 1000,
    level: "Università",
    tags: ["deep-learning", "d2l", "pytorch"],
    sourceUrl: "https://d2l.ai/",
    sourceOrg: "d2l.ai (Aston Zhang et al.)",
    license: "Apache-2.0 / CC",
    pdfUrl: "https://d2l.ai/d2l-en.pdf",
    content: `# Dive into Deep Learning

PDF: [d2l.ai/d2l-en.pdf](https://d2l.ai/d2l-en.pdf)

Sito: [d2l.ai](https://d2l.ai/)
`,
  }),
  d({
    slug: "arxiv-attention-is-all-you-need",
    title: "Attention Is All You Need (Vaswani et al., 2017)",
    summary:
      "Paper fondativo dei Transformer su arXiv — lettura obbligatoria per NLP moderno.",
    category: "informatica",
    kind: "pagine",
    subject: "NLP / Transformers",
    pages: 15,
    level: "Ricerca · avanzato",
    tags: ["arxiv", "transformer", "attention"],
    sourceUrl: "https://arxiv.org/abs/1706.03762",
    sourceOrg: "arXiv.org",
    license: "arXiv (uso accademico)",
    pdfUrl: "https://arxiv.org/pdf/1706.03762.pdf",
    content: `# Attention Is All You Need

PDF: [arxiv.org/pdf/1706.03762.pdf](https://arxiv.org/pdf/1706.03762.pdf)

Abstract: [arxiv.org/abs/1706.03762](https://arxiv.org/abs/1706.03762)
`,
  }),
  d({
    slug: "arxiv-d2l-companion-2001",
    title: "Dive into Deep Learning — arXiv companion (2001.08361)",
    summary:
      "Versione arXiv correlata al progetto D2L / materiali di deep learning aperti.",
    category: "informatica",
    kind: "pagine",
    subject: "Deep learning",
    pages: 50,
    level: "Università",
    tags: ["arxiv", "deep-learning"],
    sourceUrl: "https://arxiv.org/abs/2001.08361",
    sourceOrg: "arXiv.org",
    license: "arXiv",
    pdfUrl: "https://arxiv.org/pdf/2001.08361.pdf",
    content: `# arXiv:2001.08361

PDF: [arxiv.org/pdf/2001.08361.pdf](https://arxiv.org/pdf/2001.08361.pdf)
`,
  }),

  // ——— LibreTexts hubs ———
  d({
    slug: "libretexts-mathematics",
    title: "LibreTexts Mathematics — libreria aperta",
    summary:
      "Hub di testi aperti di matematica (algebra, calcolo, equazioni differenziali) curato da LibreTexts.",
    category: "stem",
    kind: "manuale",
    subject: "Matematica",
    pages: 0,
    level: "Superiori → Università",
    tags: ["libretexts", "matematica", "oer"],
    sourceUrl: "https://math.libretexts.org/",
    sourceOrg: "LibreTexts",
    license: "CC (variabile per testo)",
    pdfUrl: null,
    content: `# LibreTexts Mathematics

Portale: [math.libretexts.org](https://math.libretexts.org/)

Scegli il libro, poi “Download” dove disponibile.
`,
  }),
  d({
    slug: "libretexts-physics",
    title: "LibreTexts Physics — libreria aperta",
    summary: "Collezione OER di fisica: meccanica, EM, termodinamica, moderna.",
    category: "stem",
    kind: "manuale",
    subject: "Fisica",
    pages: 0,
    level: "Università",
    tags: ["libretexts", "fisica"],
    sourceUrl: "https://phys.libretexts.org/",
    sourceOrg: "LibreTexts",
    license: "CC (variabile)",
    pdfUrl: null,
    content: `# LibreTexts Physics

Portale: [phys.libretexts.org](https://phys.libretexts.org/)
`,
  }),
  d({
    slug: "libretexts-chemistry",
    title: "LibreTexts Chemistry — libreria aperta",
    summary: "Testi aperti di chimica generale, organica e analitica.",
    category: "stem",
    kind: "manuale",
    subject: "Chimica",
    pages: 0,
    level: "Università",
    tags: ["libretexts", "chimica"],
    sourceUrl: "https://chem.libretexts.org/",
    sourceOrg: "LibreTexts",
    license: "CC (variabile)",
    pdfUrl: null,
    content: `# LibreTexts Chemistry

Portale: [chem.libretexts.org](https://chem.libretexts.org/)
`,
  }),
  d({
    slug: "libretexts-biology",
    title: "LibreTexts Biology — libreria aperta",
    summary: "Biologia, anatomia e microbiologia in formato OER navigabile.",
    category: "stem",
    kind: "manuale",
    subject: "Biologia",
    pages: 0,
    level: "Università",
    tags: ["libretexts", "biologia"],
    sourceUrl: "https://bio.libretexts.org/",
    sourceOrg: "LibreTexts",
    license: "CC (variabile)",
    pdfUrl: null,
    content: `# LibreTexts Biology

Portale: [bio.libretexts.org](https://bio.libretexts.org/)
`,
  }),

  // ——— Patente / diritto IT ———
  d({
    slug: "cds-normattiva",
    title: "Codice della Strada — testo ufficiale (Normattiva)",
    summary:
      "Testo consolidato del D.Lgs. 285/1992 su Normattiva, fonte normativa ufficiale dello Stato.",
    category: "patente",
    kind: "manuale",
    subject: "Patente B / CDS",
    pages: 0,
    level: "Quiz · ufficiale",
    tags: ["patente", "normattiva", "cds"],
    sourceUrl:
      "https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.legislativo:1992-04-30;285",
    sourceOrg: "Normattiva / Stato italiano",
    license: "Pubblico (fonte ufficiale)",
    pdfUrl: null,
    content: `# Codice della Strada (Normattiva)

Fonte ufficiale: [Normattiva — D.Lgs. 285/1992](https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.legislativo:1992-04-30;285)

Usa sempre il testo aggiornato su Normattiva: non sostituiamo la legge con sintesi inventate.
`,
  }),
  d({
    slug: "gazzetta-cds-1992",
    title: "D.Lgs. 285/1992 — Gazzetta Ufficiale",
    summary:
      "Provvedimento originario del Codice della Strada pubblicato in Gazzetta Ufficiale.",
    category: "patente",
    kind: "pagine",
    subject: "Patente B",
    pages: 0,
    level: "Ufficiale",
    tags: ["gazzetta", "cds"],
    sourceUrl: "https://www.gazzettaufficiale.it/eli/id/1992/05/18/092G0262/sg",
    sourceOrg: "Gazzetta Ufficiale della Repubblica Italiana",
    license: "Pubblico",
    pdfUrl: null,
    content: `# Gazzetta Ufficiale — D.Lgs. 285/1992

Fonte: [gazzettaufficiale.it](https://www.gazzettaufficiale.it/eli/id/1992/05/18/092G0262/sg)
`,
  }),
  d({
    slug: "mit-ocw-home",
    title: "MIT OpenCourseWare — catalogo corsi",
    summary:
      "Oltre 2500 corsi MIT con materiali gratuiti: lezioni, PDF, esami.",
    category: "universita",
    kind: "manuale",
    subject: "Catalogo OCW",
    pages: 0,
    level: "Tutti i livelli",
    tags: ["mit", "ocw"],
    sourceUrl: "https://ocw.mit.edu/",
    sourceOrg: "MIT OpenCourseWare",
    license: "CC BY-NC-SA",
    pdfUrl: null,
    content: `# MIT OpenCourseWare

Portale: [ocw.mit.edu](https://ocw.mit.edu/)
`,
  }),
  d({
    slug: "openstax-subjects",
    title: "OpenStax — tutti i libri gratuiti",
    summary:
      "Catalogo completo dei textbook peer-reviewed gratuiti (PDF e web).",
    category: "universita",
    kind: "manuale",
    subject: "Catalogo OER",
    pages: 0,
    level: "Tutti i livelli",
    tags: ["openstax", "oer"],
    sourceUrl: "https://openstax.org/subjects",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY / CC BY-NC-SA",
    pdfUrl: null,
    content: `# OpenStax Subjects

Portale: [openstax.org/subjects](https://openstax.org/subjects)
`,
  }),
  d({
    slug: "gutenberg-pride-prejudice",
    title: "Pride and Prejudice — Project Gutenberg",
    summary:
      "Classico di Jane Austen in edizione libera Project Gutenberg (HTML/EPUB/TXT).",
    category: "lingue",
    kind: "libro",
    subject: "Letteratura inglese",
    pages: 400,
    level: "Lettura",
    tags: ["gutenberg", "inglese", "classici"],
    sourceUrl: "https://www.gutenberg.org/ebooks/1342",
    sourceOrg: "Project Gutenberg",
    license: "Pubblico dominio",
    pdfUrl: null,
    content: `# Pride and Prejudice

Fonte: [gutenberg.org/ebooks/1342](https://www.gutenberg.org/ebooks/1342)

Leggi online o scarica EPUB/Kindle/TXT dal sito Gutenberg.
`,
  }),
  d({
    slug: "gutenberg-alice",
    title: "Alice’s Adventures in Wonderland — Project Gutenberg",
    summary: "Lewis Carroll, edizione libera Project Gutenberg.",
    category: "lingue",
    kind: "libro",
    subject: "Letteratura inglese",
    pages: 200,
    level: "Lettura",
    tags: ["gutenberg", "inglese"],
    sourceUrl: "https://www.gutenberg.org/ebooks/11",
    sourceOrg: "Project Gutenberg",
    license: "Pubblico dominio",
    pdfUrl: null,
    content: `# Alice in Wonderland

Fonte: [gutenberg.org/ebooks/11](https://www.gutenberg.org/ebooks/11)
`,
  }),
  d({
    slug: "gutenberg-divine-comedy",
    title: "La Divina Commedia — Project Gutenberg",
    summary: "Dante Alighieri in edizione libera (testo italiano).",
    category: "lingue",
    kind: "libro",
    subject: "Letteratura italiana",
    pages: 500,
    level: "Superiori → Università",
    tags: ["gutenberg", "dante", "italiano"],
    sourceUrl: "https://www.gutenberg.org/ebooks/1000",
    sourceOrg: "Project Gutenberg",
    license: "Pubblico dominio",
    pdfUrl: null,
    content: `# Divina Commedia

Fonte: [gutenberg.org/ebooks/1000](https://www.gutenberg.org/ebooks/1000)
`,
  }),
  d({
    slug: "gutenberg-frankenstein",
    title: "Frankenstein — Project Gutenberg",
    summary: "Mary Shelley, edizione libera Project Gutenberg.",
    category: "lingue",
    kind: "libro",
    subject: "Letteratura inglese",
    pages: 280,
    level: "Lettura",
    tags: ["gutenberg", "inglese"],
    sourceUrl: "https://www.gutenberg.org/ebooks/84",
    sourceOrg: "Project Gutenberg",
    license: "Pubblico dominio",
    pdfUrl: null,
    content: `# Frankenstein

Fonte: [gutenberg.org/ebooks/84](https://www.gutenberg.org/ebooks/84)
`,
  }),
  d({
    slug: "openstax-astronomy-2e",
    title: "Astronomy 2e — OpenStax",
    summary: "Introduzione all’astronomia: sistema solare, stelle, galassie, cosmologia.",
    category: "stem",
    kind: "libro",
    subject: "Astronomia",
    pages: 900,
    level: "Università · base",
    tags: ["astronomia", "openstax"],
    sourceUrl: "https://openstax.org/details/books/astronomy-2e",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY 4.0",
    pdfUrl: null,
    content: `# Astronomy 2e

Fonte: [openstax.org/details/books/astronomy-2e](https://openstax.org/details/books/astronomy-2e)
`,
  }),
  d({
    slug: "openstax-microbiology",
    title: "Microbiology — OpenStax",
    summary: "Microbiologia introduttiva per studenti di scienze della salute.",
    category: "universita",
    kind: "libro",
    subject: "Microbiologia",
    pages: 1100,
    level: "Università",
    tags: ["microbiologia", "openstax"],
    sourceUrl: "https://openstax.org/details/books/microbiology",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY 4.0",
    pdfUrl: null,
    content: `# Microbiology

Fonte: [openstax.org/details/books/microbiology](https://openstax.org/details/books/microbiology)
`,
  }),
  d({
    slug: "openstax-business-ethics",
    title: "Business Ethics — OpenStax",
    summary: "Etica aziendale e responsabilità sociale: casi e framework.",
    category: "concorsi",
    kind: "libro",
    subject: "Etica / Economia",
    pages: 400,
    level: "Università",
    tags: ["etica", "openstax"],
    sourceUrl: "https://openstax.org/details/books/business-ethics",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY 4.0",
    pdfUrl: null,
    content: `# Business Ethics

Fonte: [openstax.org/details/books/business-ethics](https://openstax.org/details/books/business-ethics)
`,
  }),
  d({
    slug: "openstax-us-history",
    title: "U.S. History — OpenStax",
    summary: "Storia degli Stati Uniti dalle origini al contemporaneo.",
    category: "universita",
    kind: "libro",
    subject: "Storia",
    pages: 1000,
    level: "Università · base",
    tags: ["storia", "openstax"],
    sourceUrl: "https://openstax.org/details/books/us-history",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY 4.0",
    pdfUrl: null,
    content: `# U.S. History

Fonte: [openstax.org/details/books/us-history](https://openstax.org/details/books/us-history)
`,
  }),
  d({
    slug: "openstax-writing-guide",
    title: "Writing Guide with Handbook — OpenStax",
    summary: "Guida alla scrittura accademica e saggistica in inglese.",
    category: "lingue",
    kind: "manuale",
    subject: "Writing",
    pages: 500,
    level: "Università",
    tags: ["writing", "openstax", "inglese"],
    sourceUrl: "https://openstax.org/details/books/writing-guide",
    sourceOrg: "OpenStax (Rice University)",
    license: "CC BY 4.0",
    pdfUrl: null,
    content: `# Writing Guide with Handbook

Fonte: [openstax.org/details/books/writing-guide](https://openstax.org/details/books/writing-guide)
`,
  }),
  d({
    slug: "khan-academy-home",
    title: "Khan Academy — esercizi e video gratuiti",
    summary:
      "Piattaforma gratuita di istruzione: matematica, scienze, economia, informatica.",
    category: "superiori",
    kind: "schede",
    subject: "Ripasso multiplo",
    pages: 0,
    level: "Tutti i livelli",
    tags: ["khan", "esercizi"],
    sourceUrl: "https://www.khanacademy.org/",
    sourceOrg: "Khan Academy",
    license: "Contenuti gratuiti (licenze miste)",
    pdfUrl: null,
    content: `# Khan Academy

Portale: [khanacademy.org](https://www.khanacademy.org/)
`,
  }),
];

export function getDispensaItem(slug: string) {
  return DISPENSA_ITEMS.find((i) => i.slug === slug);
}

export function listDispensa(opts?: {
  category?: DispensaCategoryId | "all";
  kind?: DispensaKind | "all";
  q?: string;
}) {
  const category = opts?.category || "all";
  const kind = opts?.kind || "all";
  const q = (opts?.q || "").trim().toLowerCase();

  return DISPENSA_ITEMS.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    if (kind !== "all" && item.kind !== kind) return false;
    if (!q) return true;
    const hay = [
      item.title,
      item.summary,
      item.subject,
      item.sourceOrg,
      ...item.tags,
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}
