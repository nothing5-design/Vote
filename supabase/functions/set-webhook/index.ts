import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  // Fetch all active bot tokens from database
  const { data: botTokens, error } = await supabase
    .from("bot_tokens")
    .select("id, token")
    .eq("is_active", true);

  if (error || !botTokens || botTokens.length === 0) {
    // Fallback to env var if no tokens in DB
    const fallbackToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
    if (!fallbackToken) {
      return new Response(JSON.stringify({ ok: false, description: "No bot tokens configured" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const webhookUrl = `${SUPABASE_URL}/functions/v1/telegram-webhook`;
    const res = await fetch(`https://api.telegram.org/bot${fallbackToken}/setWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: webhookUrl }),
    });
    const data = await res.json();
    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Set webhook for each bot token with token_id in query param
  const results = [];
  for (const bt of botTokens) {
    const webhookUrl = `${SUPABASE_URL}/functions/v1/telegram-webhook?token_id=${bt.id}`;
    try {
      const res = await fetch(`https://api.telegram.org/bot${bt.token}/setWebhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: webhookUrl }),
      });
      const data = await res.json();
      results.push({ id: bt.id, ok: data.ok, description: data.description });
    } catch (e) {
      results.push({ id: bt.id, ok: false, description: String(e) });
    }
  }

  return new Response(JSON.stringify({ ok: true, results }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
