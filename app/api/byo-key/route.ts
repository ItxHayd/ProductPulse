import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { encryptKey } from "@/lib/pipeline/key-crypto";
import type { ByoProvider } from "@/lib/pipeline/key-crypto";

export const dynamic = "force-dynamic";

type SettingsSel = {
  tier: string;
  daily_limit: number;
  searches_today: number;
  last_search_day: string | null;
  byo_provider: string | null;
};

function viewOf(s: SettingsSel) {
  const today = new Date().toISOString().slice(0, 10);
  const usedToday = s.last_search_day === today ? s.searches_today : 0;
  return {
    signedIn: true,
    hasKey: s.byo_provider !== null,
    provider: s.byo_provider as ByoProvider | null,
    tier: s.tier === "byo" ? "BYO tier" : "Free tier",
    limitToday: s.daily_limit,
    usedToday,
    remaining: Math.max(0, s.daily_limit - usedToday),
  };
}

async function loadSettings(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
): Promise<SettingsSel | null> {
  const { data } = await supabase
    .from("app_settings")
    .select("tier, daily_limit, searches_today, last_search_day, byo_provider")
    .eq("user_id", userId)
    .maybeSingle();
  return data as SettingsSel | null;
}

/**
 * POST /api/byo-key — encrypt and store the user's provider key.
 *
 * Body: { provider: "openai" | "anthropic" | "gemini", key: string }
 * 200 { ...view } — key saved (tier → byo, 10/day); the plaintext key
 *      never reaches the database, only the AES-256-GCM blob.
 * 401 not signed in · 400 bad body · 500 / 503 store or env failure
 */
export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Sign in required", { status: 401 });

  let body: { provider?: unknown; key?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
  }
  const provider =
    body.provider === "anthropic"
      ? "anthropic"
      : body.provider === "gemini"
        ? "gemini"
        : "openai";
  const key = String(body.key ?? "").trim();
  if (key.length < 8 || key.length > 512) {
    return NextResponse.json(
      { error: "key must be a valid provider API key (8–512 chars)" },
      { status: 400 }
    );
  }

  let encrypted: string;
  try {
    encrypted = encryptKey(key);
  } catch (e) {
    console.error("[productpulse:byo-key] encryption failed:", e);
    return NextResponse.json(
      { error: "BYO_KEY_ENCRYPTION_KEY is not configured — contact the operator" },
      { status: 503 }
    );
  }

  const { data: row, error } = await supabase
    .from("app_settings")
    .upsert(
      {
        user_id: user.id,
        tier: "byo",
        byo_provider: provider,
        byo_key_encrypted: encrypted,
        daily_limit: 10,
      },
      // Keep the live counter pair on a fresh upsert so a same-day
      // re-save of the key can't zero out searches_today.
      { onConflict: "user_id" }
    )
    .select("tier, daily_limit, searches_today, last_search_day, byo_provider")
    .single();
  if (error || !row) {
    console.error("[productpulse:byo-key] upsert failed:", error?.message);
    return NextResponse.json({ error: "could not save your key" }, { status: 500 });
  }

  return NextResponse.json(viewOf(row as unknown as SettingsSel));
}

/**
 * DELETE /api/byo-key — remove the stored key and drop back to the
 * free 3/day tier. 200 { ...view } · 401 not signed in
 */
export async function DELETE(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Sign in required", { status: 401 });

  // Preserve the day counters: null only the key fields + tier, keep
  // daily_limit/searches_today/last_search_day as-is on an update.
  const existing = await loadSettings(supabase, user.id);

  const { data: row, error } = await supabase
    .from("app_settings")
    .upsert(
      {
        user_id: user.id,
        tier: "free",
        byo_provider: null,
        byo_key_encrypted: null,
        daily_limit: 3,
        ...(existing ? { searches_today: existing.searches_today, last_search_day: existing.last_search_day } : {}),
      },
      { onConflict: "user_id" }
    )
    .select("tier, daily_limit, searches_today, last_search_day, byo_provider")
    .single();
  if (error || !row) {
    console.error("[productpulse:byo-key] clear failed:", error?.message);
    return NextResponse.json({ error: "could not remove your key" }, { status: 500 });
  }

  return NextResponse.json(viewOf(row as unknown as SettingsSel));
}
