import { createClient } from "@supabase/supabase-js";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function Home() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const { data: articles } = await supabase
    .from("articles")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(20);

  return (
    <main className="min-h-screen max-w-4xl mx-auto px-4 py-8">
      <header className="flex items-center justify-between border-b border-slate-800 pb-5 mb-8">
        <div>
          <h1 className="text-2xl font-bold tracking-wider text-white">GEOPOLITICA</h1>
          <p className="text-xs text-slate-400 uppercase tracking-widest">The World, Decoded</p>
        </div>
        <Link
          href="/brief-scroll"
          className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-4 py-2 rounded-full transition"
        >
          ⚡ Brief Scroll
        </Link>
      </header>

      <div className="space-y-6">
        {(articles || []).map((item) => (
          <article key={item.id} className="bg-slate-900/70 border border-slate-800 rounded-2xl overflow-hidden">
            {item.image_url && (
              <img src={item.image_url} alt={item.title} className="w-full h-56 object-cover" />
            )}
            <div className="p-5">
              <div className="flex items-center gap-2 text-xs text-emerald-400 font-semibold uppercase mb-2">
                <span>{item.category || "Global"}</span>
                <span className="text-slate-600">•</span>
                <span className="text-slate-400">{item.source_name}</span>
              </div>
              <h2 className="text-xl font-bold text-white mb-2">{item.title}</h2>
              <p className="text-slate-300 text-sm leading-relaxed mb-4">{item.summary}</p>
              {Array.isArray(item.takeaways) && item.takeaways.length > 0 && (
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4">
                  <p className="text-xs font-bold text-slate-400 uppercase mb-2">5 Strategic Takeaways</p>
                  <ul className="list-disc list-inside space-y-1 text-xs text-slate-300">
                    {item.takeaways.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
