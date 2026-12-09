import { createClient } from "@supabase/supabase-js";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function BriefScroll() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const { data: articles } = await supabase
    .from("articles")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(40);

  const waHost = ["https://api", "whatsapp", "com/send?text="].join(".");

  return (
    <div className="h-[100dvh] w-full overflow-y-scroll snap-y snap-mandatory bg-zinc-950">
      <div className="fixed top-3 left-0 right-0 z-50 max-w-md mx-auto px-4 flex items-center justify-between">
        <Link
          href="/"
          className="bg-white/95 backdrop-blur text-zinc-950 font-mono text-[11px] font-bold px-3.5 py-1.5 rounded-full border border-zinc-300 shadow-md"
        >
          ← PORTAL
        </Link>
        <span className="bg-yellow-400 text-zinc-950 font-mono text-[10px] font-extrabold px-3 py-1 rounded-full border border-zinc-900 shadow-md">
          ⚡ GEOPOLITIC.IN BRIEF
        </span>
      </div>

      {(articles || []).map((item, idx) => (
        <section
          key={item.id}
          className="h-[100dvh] w-full snap-start flex flex-col justify-between max-w-md mx-auto bg-white text-zinc-950 border-x border-zinc-200 overflow-hidden"
        >
          <div className="h-[42%] w-full relative bg-zinc-900">
            <img src={item.image_url} alt={item.title} className="w-full h-full object-cover" />
            <div className="absolute bottom-3 left-4 flex items-center gap-1.5">
              <span className="bg-red-600 text-white font-mono text-[10px] font-bold px-2.5 py-1 uppercase">
                {item.theater || "GLOBAL"}
              </span>
              <span className="bg-zinc-950/90 text-white font-mono text-[10px] font-bold px-2.5 py-1 uppercase">
                {item.category || "INTEL"}
              </span>
            </div>
            <span className="absolute bottom-3 right-4 bg-white/90 text-zinc-900 font-mono text-[10px] font-bold px-2 py-0.5">
              {idx + 1} / {(articles || []).length}
            </span>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between">
            <div>
              <p className="font-mono text-[10px] text-red-600 font-bold uppercase mb-1.5">
                ■ GEOPOLITIC.IN INTELLIGENCE DESK
              </p>
              <h2 className="font-serif text-xl sm:text-2xl font-bold leading-snug text-zinc-950 mb-3">
                {item.title}
              </h2>
              <p className="text-zinc-700 text-sm leading-relaxed">{item.summary}</p>
            </div>

            <div className="pt-3 border-t border-zinc-200 flex items-center justify-between font-mono text-[11px]">
              <span className="text-zinc-500">Swipe up for next ↑</span>
              <a
                href={`${waHost}${encodeURIComponent(item.title + " — Read on GEOPOLITIC.IN")}`}
                target="_blank"
                rel="noreferrer"
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3.5 py-1.5 rounded-full"
              >
                Share Brief ↗
              </a>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
