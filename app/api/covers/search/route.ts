import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const limited = rateLimit(`cover-search:${user.id}`, 30);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Troppe ricerche. Riprova tra un minuto." },
      { status: 429 }
    );
  }

  const q = new URL(req.url).searchParams.get("q")?.trim() || "";
  if (q.length < 2) {
    return NextResponse.json({ error: "Query troppo corta" }, { status: 400 });
  }

  try {
    const url = new URL("https://api.openverse.org/v1/images/");
    url.searchParams.set("q", q.slice(0, 80));
    url.searchParams.set("page_size", "12");
    url.searchParams.set("license", "cc0,pdm,by,by-sa");
    const res = await fetch(url.toString(), {
      headers: { "User-Agent": "Apprendimy/1.0 (cover search)" },
      next: { revalidate: 3600 },
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: "Servizio immagini non disponibile" },
        { status: 502 }
      );
    }
    const data = (await res.json()) as {
      results?: {
        id?: string;
        url?: string;
        thumbnail?: string;
        title?: string;
      }[];
    };

    const results = (data.results || [])
      .map((r, i) => {
        const imageUrl = r.url || r.thumbnail;
        if (!imageUrl || !/^https?:\/\//i.test(imageUrl)) return null;
        return {
          id: r.id || `img-${i}`,
          url: imageUrl,
          thumb: r.thumbnail || imageUrl,
          title: (r.title || "").slice(0, 120),
        };
      })
      .filter(Boolean);

    return NextResponse.json({ results });
  } catch {
    return NextResponse.json(
      { error: "Ricerca immagini fallita" },
      { status: 502 }
    );
  }
}
