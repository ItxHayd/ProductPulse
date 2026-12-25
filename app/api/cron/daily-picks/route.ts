import { countTodayPicks, generateDailyPicks, publishDailyPicks } from "@/lib/pipeline/daily-picks";
import { PipelineError } from "@/lib/pipeline/llm";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Vercel Schedules "daily-picks" (path target, 00:00 UTC daily) — generates
 * and publishes the day's ten Daily Picks. The scheduler POSTs the path and
 * sends `Authorization: Bearer $CRON_SECRET` automatically; anything else
 * (or a missing secret) is rejected with 401. The route stays publicly
 * reachable, so the secret check is its only protection — keep it.
 * Re-running on the same day is a no-op once ten picks exist.
 */
export async function POST(req: Request) {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const supabase = await createClient();
    const existing = await countTodayPicks(supabase);
    if (existing >= 10) {
      return Response.json({ success: true, skipped: true, existing });
    }

    const products = await generateDailyPicks();
    const published = await publishDailyPicks(products);
    return Response.json({ success: true, published });
  } catch (e) {
    console.error("[productpulse:cron]", e);
    const message = e instanceof PipelineError ? e.message : "daily picks generation failed";
    return Response.json({ success: false, error: message }, { status: 500 });
  }
}
