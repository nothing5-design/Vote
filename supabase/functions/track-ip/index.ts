import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const FALLBACK_BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") || "";

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function getAllBotTokens(): Promise<string[]> {
  const { data } = await supabase.from("bot_tokens").select("token").eq("is_active", true);
  const tokens = (data || []).map((r: any) => r.token).filter(Boolean);
  if (tokens.length === 0 && FALLBACK_BOT_TOKEN) tokens.push(FALLBACK_BOT_TOKEN);
  return tokens;
}

async function getBotUsername(token: string): Promise<string> {
  const res = await fetch(`https://api.telegram.org/bot${token}/getMe`);
  const data = await res.json();
  return data.result?.username || "bot";
}

async function editMessageReplyMarkup(token: string, chatId: string | number, messageId: number, replyMarkup: any) {
  const res = await fetch(`https://api.telegram.org/bot${token}/editMessageReplyMarkup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, message_id: messageId, reply_markup: replyMarkup }),
  });
  return res.ok;
}

function getClientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    req.headers.get("cf-connecting-ip") ||
    "unknown"
  );
}

// Serve the web app HTML for GET requests
function serveWebApp(params: URLSearchParams): Response {
  const contestId = params.get("contest_id") || "";
  const userId = params.get("user_id") || "";
  const username = params.get("username") || "";
  const firstName = params.get("first_name") || "";
  const contestantId = params.get("contestant_id") || "";
  const contestantName = decodeURIComponent(params.get("contestant_name") || "");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Vote Verification</title>
  <script src="https://telegram.org/js/telegram-web-app.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: var(--tg-theme-bg-color, #1a1a2e);
      color: var(--tg-theme-text-color, #eee);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .card {
      background: var(--tg-theme-secondary-bg-color, #16213e);
      border-radius: 16px;
      padding: 32px 24px;
      max-width: 400px;
      width: 100%;
      text-align: center;
      box-shadow: 0 8px 32px rgba(0,0,0,0.3);
    }
    .emoji { font-size: 48px; margin-bottom: 16px; }
    h1 { font-size: 20px; margin-bottom: 8px; }
    .contestant { color: var(--tg-theme-link-color, #4fc3f7); font-size: 18px; font-weight: 600; margin-bottom: 24px; }
    .btn {
      background: var(--tg-theme-button-color, #0f3460);
      color: var(--tg-theme-button-text-color, #fff);
      border: none;
      border-radius: 12px;
      padding: 14px 32px;
      font-size: 16px;
      font-weight: 600;
      cursor: pointer;
      width: 100%;
      transition: opacity 0.2s;
    }
    .btn:hover { opacity: 0.9; }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .status { margin-top: 16px; font-size: 14px; }
    .success { color: #4caf50; }
    .error { color: #f44336; }
    .loading { display: none; margin: 16px auto; }
    .spinner {
      border: 3px solid rgba(255,255,255,0.1);
      border-top: 3px solid var(--tg-theme-button-color, #4fc3f7);
      border-radius: 50%;
      width: 32px; height: 32px;
      animation: spin 0.8s linear infinite;
      margin: 0 auto;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
  </style>
</head>
<body>
  <div class="card">
    <div class="emoji">🗳️</div>
    <h1>Confirm Your Vote</h1>
    <p class="contestant">${contestantName}</p>
    <button class="btn" id="voteBtn" onclick="submitVote()">
      ✅ Confirm Vote
    </button>
    <div class="loading" id="loading">
      <div class="spinner"></div>
    </div>
    <p class="status" id="status"></p>
  </div>

  <script>
    const tg = window.Telegram?.WebApp;
    if (tg) tg.expand();

    function getFingerprint() {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      ctx.textBaseline = 'top';
      ctx.font = '14px Arial';
      ctx.fillText('fingerprint', 2, 2);
      const canvasHash = canvas.toDataURL().slice(-50);

      const data = [
        navigator.userAgent,
        navigator.language,
        screen.width + 'x' + screen.height,
        screen.colorDepth,
        new Date().getTimezoneOffset(),
        navigator.hardwareConcurrency,
        navigator.platform,
        canvasHash
      ].join('|');

      let hash = 0;
      for (let i = 0; i < data.length; i++) {
        const char = data.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
      }
      return Math.abs(hash).toString(36);
    }

    async function submitVote() {
      const btn = document.getElementById('voteBtn');
      const loading = document.getElementById('loading');
      const status = document.getElementById('status');

      btn.disabled = true;
      btn.style.display = 'none';
      loading.style.display = 'block';

      const fingerprint = getFingerprint();
      const payload = {
        contest_id: '${contestId}',
        contestant_id: '${contestantId}',
        telegram_user_id: ${userId},
        telegram_username: '${username}',
        telegram_first_name: '${firstName}',
        fingerprint: fingerprint,
        screen_resolution: screen.width + 'x' + screen.height,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        language: navigator.language,
        platform: navigator.platform
      };

      try {
        const res = await fetch('${SUPABASE_URL}/functions/v1/track-ip', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();

        loading.style.display = 'none';

        if (data.success) {
          status.className = 'status success';
          status.innerHTML = '✅ Vote recorded successfully!<br><small>You can close this page now.</small>';
          if (tg) {
            try { setTimeout(() => tg.close(), 1500); } catch(e) {}
          }
        } else {
          status.className = 'status error';
          status.innerHTML = '❌ ' + (data.error || 'Failed to vote');
          btn.style.display = 'block';
          btn.disabled = false;
        }
      } catch (err) {
        loading.style.display = 'none';
        status.className = 'status error';
        status.innerHTML = '❌ Network error. Try again.';
        btn.style.display = 'block';
        btn.disabled = false;
      }
    }
  </script>
</body>
</html>`;

  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);

  // GET = serve the web app
  if (req.method === "GET") {
    return serveWebApp(url.searchParams);
  }

  // OPTIONS = CORS
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  // POST = record vote + IP
  try {
    const body = await req.json();
    const ipAddress = getClientIp(req);
    const userAgent = req.headers.get("user-agent") || "unknown";

    const {
      contest_id,
      contestant_id,
      telegram_user_id,
      telegram_username,
      telegram_first_name,
      fingerprint,
      screen_resolution,
      timezone,
      language,
      platform,
    } = body;

    if (!contest_id || !contestant_id || !telegram_user_id) {
      return new Response(JSON.stringify({ success: false, error: "Missing fields" }), {
        status: 400,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    // Validate contestant link (prevents stale/invalid button URLs from causing internal errors)
    const { data: contestant, error: contestantError } = await supabase
      .from("contestants")
      .select("id, contest_id")
      .eq("id", contestant_id)
      .maybeSingle();

    if (contestantError) throw contestantError;

    if (!contestant || contestant.contest_id !== contest_id) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "This vote link is outdated. Please reopen the contest and vote again.",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
        }
      );
    }

    // Log IP data
    const { error: ipLogError } = await supabase.from("ip_logs").insert({
      telegram_user_id,
      contest_id,
      ip_address: ipAddress,
      user_agent: userAgent,
      fingerprint,
      screen_resolution,
      timezone,
      language,
      platform,
    });

    if (ipLogError) throw ipLogError;

    // Strict IP check: one IP = one vote per contest
    const { data: ipVotes } = await supabase
      .from("ip_logs")
      .select("telegram_user_id")
      .eq("contest_id", contest_id)
      .eq("ip_address", ipAddress);

    // Block if this IP was already used by ANY user in this contest
    const existingIpUsers = ipVotes?.filter((v: any) => v.telegram_user_id !== telegram_user_id) || [];
    if (existingIpUsers.length > 0) {
      return new Response(
        JSON.stringify({ success: false, error: "This device/network has already been used to vote in this contest. One vote per device allowed!" }),
        { headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
      );
    }

    // Also block if same IP + same user already logged (re-vote attempt)
    const sameUserIp = ipVotes?.filter((v: any) => v.telegram_user_id === telegram_user_id) || [];
    // sameUserIp.length > 1 because we already inserted one log above
    
    let flagReason = "";
    const uniqueUsersFromIp = new Set(ipVotes?.map((v: any) => v.telegram_user_id) || []);
    if (uniqueUsersFromIp.size > 1) {
      flagReason = `IP ${ipAddress} used by ${uniqueUsersFromIp.size} different users`;
    }

    // Check fingerprint fraud
    if (fingerprint) {
      const { data: fpVotes } = await supabase
        .from("ip_logs")
        .select("telegram_user_id")
        .eq("contest_id", contest_id)
        .eq("fingerprint", fingerprint);

      const existingFpUsers = fpVotes?.filter((v: any) => v.telegram_user_id !== telegram_user_id) || [];
      if (existingFpUsers.length > 0) {
        return new Response(
          JSON.stringify({ success: false, error: "This device has already been used to vote. One vote per device allowed!" }),
          { headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
        );
      }

      if (new Set(fpVotes?.map((v: any) => v.telegram_user_id) || []).size > 1) {
        flagReason += (flagReason ? "; " : "") + `Fingerprint shared by multiple users`;
      }
    }
    
    const isFlagged = flagReason !== "";

    // Check existing vote
    const { data: existingVote } = await supabase
      .from("votes")
      .select("id")
      .eq("contest_id", contest_id)
      .eq("telegram_user_id", telegram_user_id)
      .maybeSingle();

    if (existingVote) {
      return new Response(
        JSON.stringify({ success: false, error: "You already voted in this contest!" }),
        { headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
      );
    }

    // Record vote
    const { error } = await supabase.from("votes").insert({
      contest_id,
      contestant_id,
      telegram_user_id,
      telegram_username,
      telegram_first_name,
      ip_address: ipAddress,
      user_agent: userAgent,
      fingerprint,
      is_flagged: isFlagged || (flagReason !== ""),
      flag_reason: flagReason || null,
    });

    if (error) {
      if (error.code === "23505") {
        return new Response(
          JSON.stringify({ success: false, error: "You already voted!" }),
          { headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
        );
      }
      if (error.code === "23503") {
        return new Response(
          JSON.stringify({ success: false, error: "This vote link is outdated. Please reopen and try again." }),
          { status: 400, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
        );
      }
      throw error;
    }

    // Best-effort: update the channel post Vote(x) button using all bot tokens
    try {
      const [{ data: contest }, { data: contestantRow }, tokens] = await Promise.all([
        supabase.from("contests").select("required_channel").eq("id", contest_id).maybeSingle(),
        supabase.from("contestants").select("channel_message_id").eq("id", contestant_id).maybeSingle(),
        getAllBotTokens(),
      ]);

      const channelId = contest?.required_channel;
      const channelMessageId = contestantRow?.channel_message_id;

      if (channelId && channelMessageId && tokens.length > 0) {
        const { count } = await supabase
          .from("votes")
          .select("*", { count: "exact", head: true })
          .eq("contest_id", contest_id)
          .eq("contestant_id", contestant_id)
          .eq("is_flagged", false);

        // Try each bot token until one succeeds (the bot that posted the message can edit it)
        for (const token of tokens) {
          const botUsername = await getBotUsername(token);
          const success = await editMessageReplyMarkup(token, channelId, channelMessageId, {
            inline_keyboard: [
              [{ text: `🗳 Vote (${count || 0})`, url: `https://t.me/${botUsername}?start=vote_${contest_id}` }],
            ],
          });
          if (success) break;
        }
      }
    } catch (e) {
      console.error("Failed to update channel vote button (track-ip):", e);
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  } catch (err) {
    console.error("Track-IP error:", err);
    return new Response(
      JSON.stringify({ success: false, error: "Internal error" }),
      { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  }
});
