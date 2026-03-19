import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function getAllBotTokens(): Promise<string[]> {
  const { data } = await supabase
    .from("bot_tokens")
    .select("token")
    .eq("is_active", true);
  
  const tokens = (data || []).map((t: any) => t.token);
  
  // Fallback to env var if no tokens in DB
  if (tokens.length === 0) {
    const fallback = Deno.env.get("TELEGRAM_BOT_TOKEN");
    if (fallback) tokens.push(fallback);
  }
  
  return tokens;
}

async function checkChannelMembership(botTokens: string[], userId: number, channelId: string): Promise<boolean> {
  // Try each bot token until one succeeds
  for (const token of botTokens) {
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/getChatMember`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: channelId, user_id: userId }),
      });
      const data = await res.json();
      if (data.ok) {
        return ["member", "administrator", "creator"].includes(data.result?.status);
      }
    } catch {
      continue;
    }
  }
  return false;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const botTokens = await getAllBotTokens();
    if (botTokens.length === 0) {
      return new Response(JSON.stringify({ message: "No bot tokens configured", removed: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Only check VOTER channels for vote removal
    const { data: channels } = await supabase
      .from("required_channels")
      .select("channel_id, channel_name")
      .eq("channel_type", "voter");

    if (!channels || channels.length === 0) {
      return new Response(JSON.stringify({ message: "No voter channels configured", removed: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: voters } = await supabase
      .from("votes")
      .select("telegram_user_id")
      .limit(1000);

    if (!voters || voters.length === 0) {
      return new Response(JSON.stringify({ message: "No votes to check", removed: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const uniqueUserIds = [...new Set(voters.map((v: any) => v.telegram_user_id))];
    let removedCount = 0;

    for (const userId of uniqueUserIds) {
      let leftChannel = false;
      for (const ch of channels) {
        const isMember = await checkChannelMembership(botTokens, userId as number, ch.channel_id);
        if (!isMember) {
          leftChannel = true;
          break;
        }
      }

      if (leftChannel) {
        await supabase.from("votes").delete().eq("telegram_user_id", userId);
        removedCount++;
        console.log(`Removed votes for user ${userId} (left required voter channel)`);
      }
    }

    return new Response(
      JSON.stringify({ message: "Channel membership check complete", usersChecked: uniqueUserIds.length, usersRemoved: removedCount }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Error:", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
