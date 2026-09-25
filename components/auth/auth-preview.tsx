import { ArrowUpRight, BookOpen, Check, Sparkles } from "lucide-react";

export function AuthPreview({ mode }: { mode: "login" | "signup" }) {
  return (
    <aside className="auth-preview">
      <div className="auth-preview-copy">
        <p className="auth-preview-kicker">IL PIACERE DI IMPARARE</p>
        <h2>{mode === "login" ? <>La tua prossima<br />scoperta <span>ti aspetta.</span></> : <>Una curiosità.<br /><span>Infinite possibilità.</span></>}</h2>
        <p>Metti insieme ciò che vuoi imparare. Video, appunti e un tutor con cui fare chiarezza, nel tuo spazio di studio.</p>
      </div>
      <div className="auth-study-illustration" aria-hidden="true">
        <div className="auth-study-book"><span>APPrendimy / STUDIO</span><BookOpen size={64} strokeWidth={1} /><strong>Da «vorrei»<br />a «lo so fare».</strong><div>Una lezione alla volta.<ArrowUpRight size={20} /></div></div>
        <div className="auth-study-outline"><p>IL TUO PERCORSO</p><div><Check size={15} /><span>Scopri qualcosa di nuovo</span></div><div><Check size={15} /><span>Comprendi, al tuo ritmo</span></div><div><span className="auth-study-dot" /><span>Metti in pratica</span></div><footer><Sparkles size={15} />Il tutor è qui per aiutarti.</footer></div>
      </div>
      <p className="auth-preview-caption">La conoscenza cresce quando la condividi.</p>
    </aside>
  );
}
