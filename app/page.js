import { getSupabaseClient } from "./lib/supabase";
import PortalClient from "./components/PortalClient";

export const dynamic = "force-dynamic";

export default async function Home() {
  const supabase = getSupabaseClient();
  const { data: articles } = await supabase
    .from("articles")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(60);

  return <PortalClient articles={articles || []} />;
}
