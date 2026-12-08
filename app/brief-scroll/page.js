import { createClient } from "@supabase/supabase-js";
import Link from "next/link";

export const revalidate = 60;

export default async function BriefScroll() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const { data: articles } = await supabase
    .from("articles")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(30);

  return (
    <div className="h-screen w-full overflow-y-scroll snap-y snap-mandatory bg-black">
      <Link
        href="/"
        className="fixed top-4 left-4 z-50 bg-slate-900/80 backdrop-blur border border-slate-700 text-xs px-3 py-1.5 rounded-full text-white"
      >
        ← Full Portal
      </Link>
      {(articles || []).map((item) => (
        <section
          key={item.id}
          className="h-screen w-full snap-start flex flex-col justify-between max-w-md mx-auto bg-slate-950 border-x border-slate-900"
        >
          <div className="h-2/5 w-full relative">
            <img src={item.image_url} alt={item.title} className="w-full h-full object-cover" />
            <span className="absolute bottom-3 left-4 bg-emerald-500 text-slate-950 text-xs font-bold px-2.5 py-1 rounded">
              {item.category || "Intel"}
            </span>
          </div>
          <div className="p-6 flex-1 flex flex-col justify-between">
            <div>
              <h2 className="text-xl font-bold text-white leading-snug mb-3">{item.title}</h2>
              <p className="text-slate-300 text-sm leading-relaxed">{item.summary}</p>
            </div>
            <div className="flex items-center justify-between pt-4 border-t border-slate-800 text-xs text-slate-400">
              <span>Source: {item.source_name}</span>
              <a
                href={`https://whatsapp.com{encodeURIComponent(item.title + " — Read more on our portal")}`}
                target="_blank"
                className="bg-emerald-600 text-white font-semibold px-3 py-1.5 rounded-lg"
              >
                Share on WhatsApp
              </a>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
