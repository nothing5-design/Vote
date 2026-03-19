import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const RAW_WEB_APP_URL = (Deno.env.get("WEB_APP_URL") || "").trim();
const NORMALIZED_WEB_APP_URL = RAW_WEB_APP_URL.replace(/\/+$/, "");
const VERIFY_WEB_APP_BASE = NORMALIZED_WEB_APP_URL
  ? (NORMALIZED_WEB_APP_URL.endsWith("/verify")
      ? NORMALIZED_WEB_APP_URL
      : `${NORMALIZED_WEB_APP_URL}/verify`)
  : `${SUPABASE_URL}/functions/v1/track-ip`;

// ─── Dynamic BOT_TOKEN resolution ───

async function resolveBotToken(req: Request): Promise<string> {
  const url = new URL(req.url);
  const tokenId = url.searchParams.get("token_id");
  
  if (tokenId) {
    const { data } = await supabase
      .from("bot_tokens")
      .select("token")
      .eq("id", tokenId)
      .eq("is_active", true)
      .maybeSingle();
    if (data?.token) return data.token;
  }
  
  // Fallback to env var
  return Deno.env.get("TELEGRAM_BOT_TOKEN") || "";
}

function buildVerifyVoteUrl(params: {
  contestId: string;
  contestantId: string;
  contestantName: string;
  userId?: number;
  username?: string;
  firstName?: string;
}) {
  const query = new URLSearchParams({
    contest_id: params.contestId,
    contestant_id: params.contestantId,
    contestant_name: params.contestantName,
  });

  if (params.userId) query.set("user_id", String(params.userId));
  if (params.username) query.set("username", params.username);
  if (params.firstName) query.set("first_name", params.firstName);

  return `${VERIFY_WEB_APP_BASE}?${query.toString()}`;
}

// ─── Telegram API helpers (token-parameterized) ───

async function sendMessage(botToken: string, chatId: number, text: string, opts: any = {}) {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", ...opts }),
  });
  return await res.json();
}

async function answerCallbackQuery(botToken: string, cbId: string, text?: string) {
  await fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ callback_query_id: cbId, text }),
  });
}

async function editMessageCaption(botToken: string, chatId: number, messageId: number, caption: string, opts: any = {}) {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/editMessageCaption`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, message_id: messageId, caption, parse_mode: "HTML", ...opts }),
  });
  return await res.json();
}

async function editMessageText(botToken: string, chatId: number, messageId: number, text: string, opts: any = {}) {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/editMessageText`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, message_id: messageId, text, parse_mode: "HTML", ...opts }),
  });

  const data = await res.json();
  if (data?.ok) return data;

  const description = String(data?.description || "").toLowerCase();
  if (description.includes("there is no text in the message to edit")) {
    return await editMessageCaption(botToken, chatId, messageId, text, opts);
  }

  console.error("editMessageText failed:", data);
  return data;
}

async function editMessageReplyMarkup(botToken: string, chatId: string | number, messageId: number, replyMarkup: any) {
  await fetch(`https://api.telegram.org/bot${botToken}/editMessageReplyMarkup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, message_id: messageId, reply_markup: replyMarkup }),
  });
}

async function sendPhoto(botToken: string, chatId: number, photo: string, caption: string, opts: any = {}) {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, photo, caption, parse_mode: "HTML", has_spoiler: true, ...opts }),
  });
  return await res.json();
}

async function deleteMessage(botToken: string, chatId: number, messageId: number) {
  await fetch(`https://api.telegram.org/bot${botToken}/deleteMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, message_id: messageId }),
  });
}

async function sendChannelPhoto(botToken: string, channelId: string, photo: string, caption: string, opts: any = {}) {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: channelId, photo, caption, parse_mode: "HTML", has_spoiler: true, ...opts }),
  });
  return await res.json();
}

const VOTEX_LOGO_URL = "https://xtymaeugedixrrexhvrp.supabase.co/storage/v1/object/public/assets/votex-logo.jpg";
const BOT_FOOTER = `✈ ━━━━ V O T E X ━━━━ ✈\n⚡ 𝐏𝐎𝐖𝐄𝐑𝐄𝐃 : <b>IMMORTAL DEVELOPER</b> ✅\n✈ 𝐒𝐔𝐏𝐏𝐎𝐑𝐓 :- <b>PSYCHO</b> ✅`;

async function getBotUsername(botToken: string): Promise<string> {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/getMe`);
  const data = await res.json();
  return data.result?.username || "bot";
}

async function checkChannelMembership(botToken: string, userId: number, channelId: string): Promise<boolean> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/getChatMember`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: channelId, user_id: userId }),
    });
    const data = await res.json();
    if (!data.ok) return false;
    return ["member", "administrator", "creator"].includes(data.result?.status);
  } catch {
    return false;
  }
}

// ─── Force-Join Channels helpers (by type) ───

async function getRequiredChannelsByType(type: string): Promise<{ channel_id: string; channel_name: string; invite_link: string | null }[]> {
  const { data } = await supabase
    .from("required_channels")
    .select("channel_id, channel_name, invite_link")
    .eq("channel_type", type);
  return (data as any[]) || [];
}

async function checkChannelsByType(botToken: string, userId: number, type: string): Promise<{ passed: boolean; missingChannels: { channel_id: string; channel_name: string; invite_link: string | null }[] }> {
  const channels = await getRequiredChannelsByType(type);
  if (channels.length === 0) return { passed: true, missingChannels: [] };

  const missingChannels: { channel_id: string; channel_name: string; invite_link: string | null }[] = [];
  for (const ch of channels) {
    const isMember = await checkChannelMembership(botToken, userId, ch.channel_id);
    if (!isMember) missingChannels.push(ch);
  }
  return { passed: missingChannels.length === 0, missingChannels };
}

function buildForceJoinMessageAndKeyboard(missingChannels: { channel_id: string; channel_name: string; invite_link: string | null }[]): { text: string; reply_markup: any } {
  let text = `⚠️ <b>YOU MUST JOIN THESE CHANNELS FIRST:</b>\n\n`;
  const buttons: any[][] = [];
  for (const ch of missingChannels) {
    const link = ch.invite_link
      || (ch.channel_id.startsWith("@") ? `https://t.me/${ch.channel_id.replace("@", "")}` : null);
    if (link) {
      text += `• <b>${ch.channel_name}</b>\n`;
      buttons.push([{ text: `📢 ${ch.channel_name}`, url: link }]);
    } else {
      text += `• <b>${ch.channel_name}</b> (${ch.channel_id})\n`;
    }
  }
  text += `\nJoin all channels above, then tap the button below to verify.`;
  buttons.push([{ text: "✅ I've Joined All Channels", callback_data: "check:joined_channels" }]);
  return { text, reply_markup: { inline_keyboard: buttons } };
}

async function enforceChannelMembership(botToken: string, userId: number): Promise<void> {
  const { passed } = await checkChannelsByType(botToken, userId, "voter");
  if (!passed) {
    await supabase.from("votes").delete().eq("telegram_user_id", userId);
  }
}

async function sendChannelMessage(botToken: string, channelId: string, text: string, opts: any = {}) {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: channelId, text, parse_mode: "HTML", ...opts }),
  });
  return await res.json();
}

async function getChat(botToken: string, chatId: string) {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/getChat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId }),
  });
  return await res.json();
}

// ─── Session helpers ───

async function getSession(userId: number, chatId: number) {
  const { data } = await supabase
    .from("bot_sessions")
    .select("*")
    .eq("telegram_user_id", userId)
    .eq("chat_id", chatId)
    .maybeSingle();
  return data;
}

async function setSession(userId: number, chatId: number, state: string, data: any = {}) {
  await supabase
    .from("bot_sessions")
    .upsert(
      { telegram_user_id: userId, chat_id: chatId, state, data, updated_at: new Date().toISOString() },
      { onConflict: "telegram_user_id,chat_id" }
    );
}

async function clearSession(userId: number, chatId: number) {
  await setSession(userId, chatId, "idle", {});
}

// ─── /start - Main Menu or Deep Link ───

async function handleStart(botToken: string, chatId: number, userId: number, username: string, firstName: string, payload?: string) {
  if (payload && payload.startsWith("participate_")) {
    const contestId = payload.replace("participate_", "");
    await handleParticipateConfirm(botToken, chatId, userId, username, firstName, contestId);
    return;
  }

  if (payload && payload.startsWith("vote_")) {
    const contestId = payload.replace("vote_", "");
    await handleDeepLinkVote(botToken, chatId, userId, username, firstName, contestId);
    return;
  }

  const caption =
    `🎁 <b>V O T E X   B O T !</b> 🗳\n\n` +
    `<blockquote>⭐ FULLY AUTOMATED & FAIR\nCONTEST VOTING SYSTEM ✅\n⚡ FAST & TRANSPARENT WINNER\nSELECTION ✅\n🛡 SECURE, RELIABLE & EASY TO USE\n✅\n🏆 HOST CONTESTS WITH A PREMIUM\nEXPERIENCE ✅</blockquote>\n\n` +
    `<blockquote>》TAP ➕ <b>NEW CONTEST</b> BUTTON\nTO CREATE A CONTEST. 🌟</blockquote>\n\n` +
    `<blockquote>》TAP 📋 <b>MY CONTESTS</b> BUTTON\nTO VIEW YOUR CONTESTS. 📊</blockquote>\n\n` +
    `${BOT_FOOTER}`;

  const keyboard = {
    inline_keyboard: [
      [
        { text: "🎁 New Contest", callback_data: "menu:new_contest" },
        { text: "🏆 My Contests", callback_data: "menu:my_contests" },
      ],
      [{ text: "🗳 Vote Now", callback_data: "menu:vote" }],
      [{ text: "📊 Results", callback_data: "menu:results" }],
      [
        { text: "➕ Add Channel", callback_data: "menu:add_channel" },
        { text: "➕ Add Group", callback_data: "menu:add_group" },
      ],
      [{ text: "🎓 How to Use", callback_data: "menu:help" }],
    ],
  };

  await sendPhoto(botToken, chatId, VOTEX_LOGO_URL, caption, { reply_markup: keyboard });
}

// ─── Participation Flow ───

async function handleParticipateConfirm(botToken: string, chatId: number, userId: number, username: string, firstName: string, contestId: string) {
  const { data: contest } = await supabase
    .from("contests")
    .select("*")
    .eq("id", contestId)
    .maybeSingle();

  if (!contest || !contest.is_active) {
    await sendMessage(botToken, chatId, "❌ This contest is not available or inactive.");
    return;
  }

  const { data: existingParticipant } = await supabase
    .from("contestants")
    .select("id")
    .eq("contest_id", contestId)
    .eq("telegram_user_id", userId)
    .maybeSingle();

  if (existingParticipant) {
    await sendMessage(botToken, chatId, "⚠️ You have already participated in this contest!");
    return;
  }

  if (contest.required_channel) {
    const isMember = await checkChannelMembership(botToken, userId, contest.required_channel);
    if (!isMember) {
      const channelInfo = await getChat(botToken, contest.required_channel);
      const channelTitle = channelInfo.result?.title || contest.required_channel;
      await sendMessage(botToken, chatId,
        `⚠️ <b>ONLY CHANNEL SUBSCRIBERS CAN PARTICIPATE</b>\n\n` +
        `You must be a member of <b>${channelTitle}</b> to participate.\n\n` +
        `Join the channel and click the link again.`
      );
      return;
    }
  }

  await sendMessage(botToken, chatId,
    `🏆 <b>${contest.name}</b>\n` +
    (contest.description ? `📝 ${contest.description}\n\n` : "\n") +
    `🎟 <b>Confirm your participation?</b>\n\n` +
    `👤 User: <b>${firstName}</b>\n` +
    (username ? `🔗 Username: @${username}\n` : "") +
    `🆔 User ID: <code>${userId}</code>\n\n` +
    `Tap ✅ to confirm your participation.`,
    {
      reply_markup: {
        inline_keyboard: [
          [{ text: "✅ Confirm Participation", callback_data: `confirm_participate:${contestId}` }],
          [{ text: "❌ Cancel", callback_data: "menu:back_main" }],
        ],
      },
    }
  );
}

async function handleConfirmParticipation(botToken: string, chatId: number, messageId: number, userId: number, username: string, firstName: string, contestId: string, cbId: string) {
  const { data: contest } = await supabase
    .from("contests")
    .select("*")
    .eq("id", contestId)
    .maybeSingle();

  if (!contest || !contest.is_active) {
    await answerCallbackQuery(botToken, cbId, "Contest not available");
    return;
  }

  const { data: existingParticipant } = await supabase
    .from("contestants")
    .select("id")
    .eq("contest_id", contestId)
    .eq("telegram_user_id", userId)
    .maybeSingle();

  if (existingParticipant) {
    await answerCallbackQuery(botToken, cbId, "Already participated!");
    return;
  }

  if (contest.required_channel) {
    const isMember = await checkChannelMembership(botToken, userId, contest.required_channel);
    if (!isMember) {
      await answerCallbackQuery(botToken, cbId, "Join the required channel first!");
      return;
    }
  }

  const { data: contestant, error: contestantError } = await supabase.from("contestants").insert({
    contest_id: contestId,
    name: firstName,
    description: username ? `@${username}` : null,
    telegram_user_id: userId,
  }).select().single();

  if (contestantError) {
    await answerCallbackQuery(botToken, cbId, "Failed to register participation");
    return;
  }

  const { count: participantCount } = await supabase
    .from("contestants")
    .select("*", { count: "exact", head: true })
    .eq("contest_id", contestId);

  await answerCallbackQuery(botToken, cbId, "✅ Participation confirmed!");

  await editMessageText(botToken, chatId, messageId,
    `✅ <b>Participation Confirmed!</b>\n\n` +
    `You are now registered in <b>${contest.name}</b>.\n\n` +
    `👤 ${firstName}${username ? ` (@${username})` : ""}\n` +
    `🎟 Participant #${participantCount || 1}\n\n` +
    `Good luck! 🍀`,
    { reply_markup: { inline_keyboard: [[{ text: "🏠 Main Menu", callback_data: "menu:back_main" }]] } }
  );

  if (contest.required_channel) {
    const channelId = contest.required_channel;
    const botUsername = await getBotUsername(botToken);

    const { count: voteCount } = await supabase
      .from("votes")
      .select("*", { count: "exact", head: true })
      .eq("contest_id", contestId)
      .eq("contestant_id", contestant.id)
      .eq("is_flagged", false);

    const channelCaption =
      `🍾 <b>PARTICIPANT DETAILS</b>\n\n` +
      `<blockquote>▸ <b><u>USER</u></b>: ${firstName}\n` +
      `<b><i>#${contest.name.replace(/\s+/g, "_").toUpperCase()}</i></b>\n` +
      `▸ <b><u>USER-ID</u></b>: ${userId}\n` +
      (username ? `▸ <b><u>USERNAME</u></b>: @${username}` : `▸ <b><u>USERNAME</u></b>: N/A`) +
      `</blockquote>\n\n` +
      `<blockquote>⚠️ <b>NOTE</b>: <b>ONLY CHANNEL SUBSCRIBERS CAN VOTE</b></blockquote>\n\n` +
      `${BOT_FOOTER}`;

    const voteButton = { text: `🗳 Vote (${voteCount || 0})`, url: `https://t.me/${botUsername}?start=vote_${contestId}` };

    const channelMsg = await sendChannelPhoto(botToken, channelId, VOTEX_LOGO_URL, channelCaption, {
      reply_markup: {
        inline_keyboard: [[voteButton]],
      },
    });

    const channelMessageId = channelMsg?.result?.message_id;
    if (channelMsg?.ok && channelMessageId) {
      await supabase.from("contestants").update({ channel_message_id: channelMessageId }).eq("id", contestant.id);
    }
  }
}

// ─── Deep Link Vote (from channel post) ───

async function handleDeepLinkVote(botToken: string, chatId: number, userId: number, username: string, firstName: string, contestId: string) {
  const { data: contest } = await supabase
    .from("contests")
    .select("*")
    .eq("id", contestId)
    .maybeSingle();

  if (!contest || !contest.is_active) {
    await sendMessage(botToken, chatId, "❌ This contest is not available or inactive.");
    return;
  }

  const { passed: voterPassed, missingChannels } = await checkChannelsByType(botToken, userId, "voter");
  if (!voterPassed) {
    const { text, reply_markup } = buildForceJoinMessageAndKeyboard(missingChannels);
    await sendMessage(botToken, chatId, text, { disable_web_page_preview: true, reply_markup });
    return;
  }

  if (contest.required_channel) {
    const isMember = await checkChannelMembership(botToken, userId, contest.required_channel);
    if (!isMember) {
      const channelInfo = await getChat(botToken, contest.required_channel);
      const channelTitle = channelInfo.result?.title || contest.required_channel;
      await sendMessage(botToken, chatId,
        `⚠️ <b>ONLY CHANNEL SUBSCRIBERS CAN VOTE</b>\n\nYou must be a member of <b>${channelTitle}</b> to vote.\n\nJoin the channel and try again.`
      );
      return;
    }
  }

  const { data: existingVote } = await supabase
    .from("votes")
    .select("id")
    .eq("contest_id", contestId)
    .eq("telegram_user_id", userId)
    .maybeSingle();

  if (existingVote) {
    await sendMessage(botToken, chatId, "⚠️ You have already voted in this contest!");
    return;
  }

  const { data: contestants } = await supabase
    .from("contestants")
    .select("*")
    .eq("contest_id", contestId);

  if (!contestants || contestants.length === 0) {
    await sendMessage(botToken, chatId, "❌ No contestants in this contest yet.");
    return;
  }

  const contestShortId = contestId.split("-")[0];

  let keyboard: any;
  if (contest.multi_vote_detection) {
    keyboard = {
      inline_keyboard: [
        ...contestants.map((c: any) => [{
          text: `🗳 ${c.name}`,
          web_app: {
            url: buildVerifyVoteUrl({
              contestId,
              contestantId: c.id,
              contestantName: c.name,
              userId,
              username,
              firstName,
            }),
          },
        }]),
        [{ text: "🏠 Main Menu", callback_data: "menu:back_main" }],
      ],
    };
  } else {
    keyboard = {
      inline_keyboard: [
        ...contestants.map((c: any) => [{ text: `🗳 ${c.name}`, callback_data: `vote:${contestShortId}:${String(c.id).split("-")[0]}` }]),
        [{ text: "🏠 Main Menu", callback_data: "menu:back_main" }],
      ],
    };
  }

  let voteText = `🏆 <b>${contest.name}</b>\n\nChoose your contestant:\n\n`;
  for (const c of contestants) {
    voteText += `• ${c.name}${c.description ? ` — ${c.description}` : ""}\n`;
  }
  if (contest.multi_vote_detection) voteText += `\n🛡 <i>IP verification enabled</i>`;

  await sendMessage(botToken, chatId, voteText, { reply_markup: keyboard });
}

// ─── Menu handlers ───

async function handleMenuCallback(botToken: string, chatId: number, messageId: number, userId: number, username: string, firstName: string, action: string) {
  switch (action) {
    case "new_contest":
      await handleNewContest(botToken, chatId, messageId, userId);
      break;
    case "my_contests":
      await handleMyContests(botToken, chatId, messageId, userId);
      break;
    case "vote":
      await handleVoteMenu(botToken, chatId, messageId, userId, username, firstName);
      break;
    case "results":
      await handleResultsMenu(botToken, chatId, messageId);
      break;
    case "add_channel":
      await handleAddChannel(botToken, chatId, messageId, userId);
      break;
    case "add_group":
      await handleAddGroup(botToken, chatId, messageId, userId);
      break;
    case "help":
      await handleHelp(botToken, chatId, messageId);
      break;
    case "back_main":
      await handleBackToMain(botToken, chatId, messageId);
      break;
    default:
      break;
  }
}

async function handleBackToMain(botToken: string, chatId: number, messageId: number) {
  // Delete the old message and send a fresh photo message for main menu
  try {
    await deleteMessage(botToken, chatId, messageId);
  } catch (_) { /* ignore if already deleted */ }

  const caption =
    `🎁 <b>V O T E X   B O T !</b> 🗳\n\n` +
    `<blockquote>⭐ FULLY AUTOMATED & FAIR\nCONTEST VOTING SYSTEM ✅\n⚡ FAST & TRANSPARENT WINNER\nSELECTION ✅\n🛡 SECURE, RELIABLE & EASY TO USE\n✅\n🏆 HOST CONTESTS WITH A PREMIUM\nEXPERIENCE ✅</blockquote>\n\n` +
    `<blockquote>》TAP ➕ <b>NEW CONTEST</b> BUTTON\nTO CREATE A CONTEST. 🌟</blockquote>\n\n` +
    `<blockquote>》TAP 📋 <b>MY CONTESTS</b> BUTTON\nTO VIEW YOUR CONTESTS. 📊</blockquote>\n\n` +
    `${BOT_FOOTER}`;

  const keyboard = {
    inline_keyboard: [
      [
        { text: "🎁 New Contest", callback_data: "menu:new_contest" },
        { text: "🏆 My Contests", callback_data: "menu:my_contests" },
      ],
      [{ text: "🗳 Vote Now", callback_data: "menu:vote" }],
      [{ text: "📊 Results", callback_data: "menu:results" }],
      [
        { text: "➕ Add Channel", callback_data: "menu:add_channel" },
        { text: "➕ Add Group", callback_data: "menu:add_group" },
      ],
      [{ text: "🎓 How to Use", callback_data: "menu:help" }],
    ],
  };

  await sendPhoto(botToken, chatId, VOTEX_LOGO_URL, caption, { reply_markup: keyboard });
}

// ─── New Contest Flow ───

async function handleNewContest(botToken: string, chatId: number, messageId: number, userId: number) {
  const { passed, missingChannels } = await checkChannelsByType(botToken, userId, "creator");
  if (!passed) {
    const { text, reply_markup } = buildForceJoinMessageAndKeyboard(missingChannels);
    // Add try again and back buttons to the existing inline keyboard
    reply_markup.inline_keyboard.push([{ text: "🔄 Try Again", callback_data: "menu:new_contest" }]);
    await editMessageText(botToken, chatId, messageId, text, {
      disable_web_page_preview: true,
      reply_markup,
    });
    return;
  }

  await setSession(userId, chatId, "create_contest_channel_id", {});
  await editMessageText(botToken, chatId, messageId,
    `➕ <b>Create New Contest</b>\n\n` +
    `📢 Send me the <b>Channel ID</b> where the contest will be posted:\n\n` +
    `<i>Example: -1001234567890</i>\n\n` +
    `💡 To get your channel ID, forward a message from your channel to @userinfobot`,
    { reply_markup: { inline_keyboard: [[{ text: "⏭ Skip (No Channel)", callback_data: "session:skip_channel_id" }], [{ text: "❌ Cancel", callback_data: "menu:back_main" }]] } }
  );
}

async function handleCreateContestChannelId(botToken: string, chatId: number, userId: number, text: string) {
  const channelId = text.trim();
  
  const chatInfo = await getChat(botToken, channelId);
  let channelTitle = channelId;
  if (chatInfo.ok) {
    channelTitle = chatInfo.result.title || channelId;
  } else {
    await sendMessage(botToken, chatId,
      `⚠️ Could not find that channel. Make sure:\n` +
      `1. The bot is added as an <b>admin</b> to the channel\n` +
      `2. The channel ID is correct\n\n` +
      `Send the Channel ID again or tap Skip.`,
      { reply_markup: { inline_keyboard: [[{ text: "⏭ Skip", callback_data: "session:skip_channel_id" }], [{ text: "❌ Cancel", callback_data: "menu:back_main" }]] } }
    );
    return;
  }

  await setSession(userId, chatId, "create_contest_desc", { required_channel: channelId, channel_title: channelTitle });
  await sendMessage(botToken, chatId,
    `✅ Channel: <b>${channelTitle}</b>\n\n` +
    `📝 Now send me the <b>contest description</b>:\n\n` +
    `<i>Or tap Skip to skip</i>`,
    { reply_markup: { inline_keyboard: [[{ text: "⏭ Skip", callback_data: "session:skip_desc" }], [{ text: "❌ Cancel", callback_data: "menu:back_main" }]] } }
  );
}

async function handleCreateContestDesc(botToken: string, chatId: number, userId: number, text: string) {
  const session = await getSession(userId, chatId);
  const data = session?.data || {};
  const desc = text === "/skip" ? null : text;
  await setSession(userId, chatId, "create_contest_ip_mode", { ...data, description: desc });
  await sendMessage(botToken, chatId,
    `🛡 <b>Multi-Vote Detection (IP Protection)</b>\n\n` +
    `Enable IP-based fraud detection?\n` +
    `• <b>ON</b> - Each IP can only vote once (opens web verification)\n` +
    `• <b>OFF</b> - Standard mode (Telegram user ID only)`,
    {
      reply_markup: {
        inline_keyboard: [
          [
            { text: "🛡 ON", callback_data: "session:ip_on" },
            { text: "📋 OFF", callback_data: "session:ip_off" },
          ],
          [{ text: "❌ Cancel", callback_data: "menu:back_main" }],
        ],
      },
    }
  );
}

async function handleCreateContestIpMode(botToken: string, chatId: number, userId: number, ipOn: boolean) {
  const session = await getSession(userId, chatId);
  const data = session?.data || {};
  await setSession(userId, chatId, "create_contest_contestants", { ...data, multi_vote_detection: ipOn, contestants: [] });
  await sendMessage(botToken, chatId,
    `👥 <b>Add Contestants</b>\n\n` +
    `Send me contestant names <b>one by one</b>.\n` +
    `When you're done, tap <b>✅ Finish</b>.\n\n` +
    `<i>Example: John Smith</i>`,
    { reply_markup: { inline_keyboard: [[{ text: "✅ Finish & Create", callback_data: "session:finish_contest" }], [{ text: "❌ Cancel", callback_data: "menu:back_main" }]] } }
  );
}

async function handleAddContestant(botToken: string, chatId: number, userId: number, text: string) {
  const session = await getSession(userId, chatId);
  const data = session?.data || {};
  const contestants = data.contestants || [];
  contestants.push(text);
  await setSession(userId, chatId, "create_contest_contestants", { ...data, contestants });

  const list = contestants.map((c: string, i: number) => `${i + 1}. ${c}`).join("\n");
  await sendMessage(botToken, chatId,
    `✅ Added: <b>${text}</b>\n\n` +
    `👥 <b>Contestants so far:</b>\n${list}\n\n` +
    `Send another name or tap <b>✅ Finish</b>.`,
    { reply_markup: { inline_keyboard: [[{ text: "✅ Finish & Create", callback_data: "session:finish_contest" }], [{ text: "❌ Cancel", callback_data: "menu:back_main" }]] } }
  );
}

async function handleFinishContest(botToken: string, chatId: number, userId: number) {
  const session = await getSession(userId, chatId);
  const data = session?.data || {};

  const channelTitle = data.channel_title || "Contest";
  const autoName = `${channelTitle} Contest #${Date.now().toString(36).slice(-4).toUpperCase()}`;

  const { data: contest, error } = await supabase.from("contests").insert({
    name: autoName,
    description: data.description || null,
    required_channel: data.required_channel || null,
    multi_vote_detection: data.multi_vote_detection || false,
    is_active: true,
  }).select().single();

  if (error || !contest) {
    await sendMessage(botToken, chatId, "❌ Failed to create contest. Try again.");
    await clearSession(userId, chatId);
    return;
  }

  if (data.contestants && data.contestants.length > 0) {
    const contestantRows = data.contestants.map((name: string) => ({
      contest_id: contest.id,
      name,
    }));
    await supabase.from("contestants").insert(contestantRows);
  }

  await clearSession(userId, chatId);

  const botUsername = await getBotUsername(botToken);
  const participateLink = `https://t.me/${botUsername}?start=participate_${contest.id}`;

  const modeLabel = data.multi_vote_detection ? "🛡 IP Protection ON" : "📋 Standard Mode";
  let text =
    `✅ <b>Contest Created Successfully!</b>\n\n` +
    `📋 <b>${contest.name}</b>\n` +
    (data.description ? `📝 ${data.description}\n` : "") +
    (data.required_channel ? `📢 Channel: ${data.channel_title || data.required_channel}\n` : "") +
    `${modeLabel}\n\n`;

  if (data.contestants && data.contestants.length > 0) {
    text += `👥 <b>Contestants:</b>\n`;
    data.contestants.forEach((c: string, i: number) => {
      text += `  ${i + 1}. ${c}\n`;
    });
    text += "\n";
  }

  text += `🔗 <b>Participation Link:</b>\n${participateLink}\n\n`;
  text += `📣 Share this link for people to participate!`;

  await sendMessage(botToken, chatId, text, {
    reply_markup: {
      inline_keyboard: [
        [{ text: "🔗 Share Participation Link", url: participateLink }],
        [{ text: "🏠 Main Menu", callback_data: "menu:back_main" }],
      ],
    },
  });

  if (data.required_channel) {
    const channelCaption =
      `🏆 <b>NEW CONTEST CREATED!</b>\n\n` +
      `📋 <b>${contest.name}</b>\n` +
      (data.description ? `📝 ${data.description}\n\n` : "\n") +
      `<blockquote>⚠️ <b>NOTE</b>: <b>ONLY CHANNEL SUBSCRIBERS CAN PARTICIPATE</b></blockquote>\n\n` +
      `${BOT_FOOTER}`;

    await sendChannelPhoto(botToken, data.required_channel, VOTEX_LOGO_URL, channelCaption, {
      reply_markup: {
        inline_keyboard: [
          [{ text: "🎟 Participate (0)", url: participateLink }],
        ],
      },
    });
  }
}

// ─── My Contests ───

async function handleMyContests(botToken: string, chatId: number, messageId: number, userId: number) {
  const { data: contests } = await supabase
    .from("contests")
    .select("*")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (!contests || contests.length === 0) {
    await editMessageText(botToken, chatId, messageId,
      `📋 <b>My Contests</b>\n\nNo active contests found.\n\nTap ➕ New Contest to create one!`,
      { reply_markup: { inline_keyboard: [[{ text: "🏠 Back", callback_data: "menu:back_main" }]] } }
    );
    return;
  }

  let text = `📋 <b>Active Contests</b>\n\n`;
  const buttons: any[] = [];

  for (const c of contests) {
    const { count } = await supabase
      .from("votes")
      .select("*", { count: "exact", head: true })
      .eq("contest_id", c.id)
      .eq("is_flagged", false);

    const modeLabel = c.multi_vote_detection ? "🛡" : "📋";
    text += `${modeLabel} <b>${c.name}</b> — ${count || 0} participants\n`;
    buttons.push([{ text: `📊 ${c.name}`, callback_data: `contest:${c.id}` }]);
  }

  buttons.push([{ text: "🏠 Back", callback_data: "menu:back_main" }]);
  await editMessageText(botToken, chatId, messageId, text, { reply_markup: { inline_keyboard: buttons } });
}

// ─── Contest Detail ───

async function handleContestDetail(botToken: string, chatId: number, messageId: number, contestId: string) {
  const { data: contest } = await supabase
    .from("contests")
    .select("*")
    .eq("id", contestId)
    .maybeSingle();

  if (!contest) return;

  const { data: contestants } = await supabase
    .from("contestants")
    .select("*")
    .eq("contest_id", contestId);

  const botUsername = await getBotUsername(botToken);
  const participateLink = `https://t.me/${botUsername}?start=participate_${contestId}`;

  let text = `📊 <b>${contest.name}</b>\n`;
  if (contest.description) text += `📝 ${contest.description}\n`;
  if (contest.required_channel) text += `📢 Channel: ${contest.required_channel}\n`;
  text += contest.multi_vote_detection ? `🛡 IP Protection ON\n` : `📋 Standard Mode\n`;
  text += `\n🔗 <b>Participation Link:</b>\n${participateLink}\n`;
  text += `\n<b>Participants (${contestants?.length || 0}):</b>\n`;

  if (contestants) {
    for (const c of contestants) {
      text += `  • ${c.name}${c.description ? ` (${c.description})` : ""}\n`;
    }
  }

  await editMessageText(botToken, chatId, messageId, text, {
    reply_markup: {
      inline_keyboard: [
        [{ text: "🔗 Share Link", url: participateLink }],
        [
          { text: contest.is_active ? "⏸ Deactivate" : "▶️ Activate", callback_data: `toggle:${contestId}` },
          { text: "🗑 Delete", callback_data: `delete:${contestId}` },
        ],
        [{ text: "🏠 Back", callback_data: "menu:my_contests" }],
      ],
    },
  });
}

// ─── Toggle / Delete Contest ───

async function handleToggleContest(botToken: string, chatId: number, messageId: number, contestId: string, cbId: string) {
  const { data: contest } = await supabase
    .from("contests")
    .select("is_active")
    .eq("id", contestId)
    .maybeSingle();

  if (!contest) return;

  await supabase.from("contests").update({ is_active: !contest.is_active }).eq("id", contestId);
  await answerCallbackQuery(botToken, cbId, contest.is_active ? "Contest deactivated" : "Contest activated");
  await handleContestDetail(botToken, chatId, messageId, contestId);
}

async function handleDeleteContest(botToken: string, chatId: number, messageId: number, contestId: string, cbId: string) {
  await supabase.from("votes").delete().eq("contest_id", contestId);
  await supabase.from("contestants").delete().eq("contest_id", contestId);
  await supabase.from("contests").delete().eq("id", contestId);
  await answerCallbackQuery(botToken, cbId, "Contest deleted!");
  await editMessageText(botToken, chatId, messageId, "🗑 Contest deleted successfully.", {
    reply_markup: { inline_keyboard: [[{ text: "🏠 Main Menu", callback_data: "menu:back_main" }]] },
  });
}

// ─── Vote Menu ───

async function handleVoteMenu(botToken: string, chatId: number, messageId: number, userId: number, username: string, firstName: string) {
  const { data: contests } = await supabase
    .from("contests")
    .select("*")
    .eq("is_active", true);

  if (!contests || contests.length === 0) {
    await editMessageText(botToken, chatId, messageId,
      `🗳 <b>Vote</b>\n\nNo active contests right now. Check back later!`,
      { reply_markup: { inline_keyboard: [[{ text: "🏠 Back", callback_data: "menu:back_main" }]] } }
    );
    return;
  }

  let text = `🗳 <b>Active Contests</b>\n\nSelect a contest to vote:\n\n`;
  const buttons: any[] = [];

  for (const c of contests) {
    const modeLabel = c.multi_vote_detection ? "🛡" : "📋";
    text += `${modeLabel} <b>${c.name}</b>\n`;
    const shortId = c.id.split("-")[0];
    buttons.push([{ text: `🗳 ${c.name}`, callback_data: `startvote:${shortId}` }]);
  }

  buttons.push([{ text: "🏠 Back", callback_data: "menu:back_main" }]);
  await editMessageText(botToken, chatId, messageId, text, { reply_markup: { inline_keyboard: buttons } });
}

// ─── Start Vote for a Contest ───

async function handleStartVote(botToken: string, chatId: number, messageId: number, userId: number, username: string, firstName: string, contestShortId: string, cbId: string) {
  const { data: contests } = await supabase
    .from("contests")
    .select("*")
    .eq("is_active", true);

  const contest = contests?.find((c: any) => c.id.startsWith(contestShortId));
  if (!contest) {
    await answerCallbackQuery(botToken, cbId, "Contest not found!");
    return;
  }

  const { passed: voterPassed, missingChannels } = await checkChannelsByType(botToken, userId, "voter");
  if (!voterPassed) {
    await answerCallbackQuery(botToken, cbId, "Join required channels first!");
    const { text, reply_markup } = buildForceJoinMessageAndKeyboard(missingChannels);
    reply_markup.inline_keyboard.push([{ text: "🔄 Try Again", callback_data: `startvote:${contestShortId}` }]);
    await editMessageText(botToken, chatId, messageId, text, {
      disable_web_page_preview: true,
      reply_markup,
    });
    return;
  }

  if (contest.required_channel) {
    const isMember = await checkChannelMembership(botToken, userId, contest.required_channel);
    if (!isMember) {
      await answerCallbackQuery(botToken, cbId, "Join the required channel first!");
      await editMessageText(botToken, chatId, messageId,
        `⚠️ You must join the required channel before voting!\n\nJoin and try again.`,
        { reply_markup: { inline_keyboard: [[{ text: "🔄 Try Again", callback_data: `startvote:${contestShortId}` }], [{ text: "🏠 Back", callback_data: "menu:back_main" }]] } }
      );
      return;
    }
  }

  const { data: existingVote } = await supabase
    .from("votes")
    .select("id")
    .eq("contest_id", contest.id)
    .eq("telegram_user_id", userId)
    .maybeSingle();

  if (existingVote) {
    await answerCallbackQuery(botToken, cbId, "You already voted!");
    return;
  }

  const { data: contestants } = await supabase
    .from("contestants")
    .select("*")
    .eq("contest_id", contest.id);

  if (!contestants || contestants.length === 0) {
    await answerCallbackQuery(botToken, cbId, "No contestants yet!");
    return;
  }

  let keyboard: any;
  if (contest.multi_vote_detection) {
    keyboard = {
      inline_keyboard: [
        ...contestants.map((c: any) => [{
          text: `🗳 ${c.name}`,
          web_app: {
            url: buildVerifyVoteUrl({
              contestId: contest.id,
              contestantId: c.id,
              contestantName: c.name,
              userId,
              username: username || "",
              firstName: firstName || "",
            }),
          },
        }]),
        [{ text: "🏠 Back", callback_data: "menu:vote" }],
      ],
    };
  } else {
    keyboard = {
      inline_keyboard: [
        ...contestants.map((c: any) => [{ text: `🗳 ${c.name}`, callback_data: `vote:${contestShortId}:${String(c.id).split("-")[0]}` }]),
        [{ text: "🏠 Back", callback_data: "menu:vote" }],
      ],
    };
  }

  let voteText = `🏆 <b>${contest.name}</b>\n\nChoose your contestant:\n\n`;
  for (const c of contestants) {
    voteText += `• ${c.name}${c.description ? ` — ${c.description}` : ""}\n`;
  }
  if (contest.multi_vote_detection) voteText += `\n🛡 <i>IP verification enabled</i>`;

  await editMessageText(botToken, chatId, messageId, voteText, { reply_markup: keyboard });
}

// ─── Callback Vote (standard mode) ───

async function handleCallbackVote(
  botToken: string,
  chatId: number,
  messageId: number,
  userId: number,
  username: string,
  firstName: string,
  contestShortId: string,
  contestantShortId: string,
  cbId: string
) {
  const { data: contests } = await supabase.from("contests").select("*").eq("is_active", true);
  const contest = contests?.find((c: any) => String(c.id).startsWith(contestShortId));

  if (!contest) {
    await answerCallbackQuery(botToken, cbId, "❌ Contest not found");
    return;
  }

  if (contest.multi_vote_detection) {
    await answerCallbackQuery(botToken, cbId, "🛡 Verification required for this contest");
    return;
  }

  const { passed: voterPassed } = await checkChannelsByType(botToken, userId, "voter");
  if (!voterPassed) {
    await answerCallbackQuery(botToken, cbId, "Join required channels first!");
    return;
  }

  if (contest.required_channel) {
    const isMember = await checkChannelMembership(botToken, userId, contest.required_channel);
    if (!isMember) {
      await answerCallbackQuery(botToken, cbId, "Join the required channel first!");
      return;
    }
  }

  const { data: contestants } = await supabase
    .from("contestants")
    .select("id,name")
    .eq("contest_id", contest.id);

  const contestant = contestants?.find((c: any) => String(c.id).startsWith(contestantShortId));
  if (!contestant) {
    await answerCallbackQuery(botToken, cbId, "❌ Contestant not found");
    return;
  }

  const { data: existingVote } = await supabase
    .from("votes")
    .select("id")
    .eq("contest_id", contest.id)
    .eq("telegram_user_id", userId)
    .maybeSingle();

  if (existingVote) {
    await answerCallbackQuery(botToken, cbId, "⚠️ You already voted!");
    return;
  }

  const { error } = await supabase.from("votes").insert({
    contest_id: contest.id,
    contestant_id: contestant.id,
    telegram_user_id: userId,
    telegram_username: username,
    telegram_first_name: firstName,
    is_flagged: false,
  });

  if (error) {
    if (error.code === "23505") {
      await answerCallbackQuery(botToken, cbId, "⚠️ You already voted!");
    } else {
      await answerCallbackQuery(botToken, cbId, "❌ Error recording vote");
    }
    return;
  }

  await updateContestantChannelVoteButton(botToken, contest.id, contestant.id);

  await answerCallbackQuery(botToken, cbId, "✅ Vote recorded!");
  await editMessageText(botToken,
    chatId,
    messageId,
    `✅ Your vote for <b>${contestant.name || "your choice"}</b> has been recorded!\n\nThank you for voting! 🎉`,
    { reply_markup: { inline_keyboard: [[{ text: "🏠 Main Menu", callback_data: "menu:back_main" }]] } }
  );
}

async function updateContestantChannelVoteButton(botToken: string, contestId: string, contestantId: string) {
  try {
    const [{ data: contest }, { data: contestant }, botUsername] = await Promise.all([
      supabase.from("contests").select("id, required_channel").eq("id", contestId).maybeSingle(),
      supabase.from("contestants").select("id, channel_message_id").eq("id", contestantId).maybeSingle(),
      getBotUsername(botToken),
    ]);

    const channelId = contest?.required_channel;
    const channelMessageId = contestant?.channel_message_id;

    if (!channelId || !channelMessageId) return;

    const { count } = await supabase
      .from("votes")
      .select("*", { count: "exact", head: true })
      .eq("contest_id", contestId)
      .eq("contestant_id", contestantId)
      .eq("is_flagged", false);

    await editMessageReplyMarkup(botToken, channelId, channelMessageId, {
      inline_keyboard: [
        [{ text: `🗳 Vote (${count || 0})`, url: `https://t.me/${botUsername}?start=vote_${contestId}` }],
      ],
    });
  } catch (e) {
    console.error("Failed to update channel vote button:", e);
  }
}

// ─── Results Menu ───

async function handleResultsMenu(botToken: string, chatId: number, messageId: number) {
  const { data: contests } = await supabase
    .from("contests")
    .select("*")
    .eq("is_active", true);

  if (!contests || contests.length === 0) {
    await editMessageText(botToken, chatId, messageId, `📊 <b>Results</b>\n\nNo active contests.`,
      { reply_markup: { inline_keyboard: [[{ text: "🏠 Back", callback_data: "menu:back_main" }]] } });
    return;
  }

  let text = `📊 <b>Current Results</b>\n\n`;
  for (const contest of contests) {
    const { data: contestants } = await supabase.from("contestants").select("*").eq("contest_id", contest.id);
    text += `🏆 <b>${contest.name}</b>\n`;
    if (contestants) {
      for (const c of contestants) {
        const { count } = await supabase.from("votes").select("*", { count: "exact", head: true }).eq("contestant_id", c.id).eq("is_flagged", false);
        text += `  • ${c.name}: <b>${count || 0}</b> votes\n`;
      }
    }
    text += "\n";
  }

  await editMessageText(botToken, chatId, messageId, text, {
    reply_markup: { inline_keyboard: [[{ text: "🏠 Back", callback_data: "menu:back_main" }]] },
  });
}

// ─── Add Channel / Group ───

async function handleAddChannel(botToken: string, chatId: number, messageId: number, userId: number) {
  await setSession(userId, chatId, "add_channel", {});
  await editMessageText(botToken, chatId, messageId,
    `➕ <b>Add Channel</b>\n\n` +
    `1️⃣ Add this bot as an <b>admin</b> to your channel\n` +
    `2️⃣ Send me the <b>Channel ID</b>\n\n` +
    `<i>Example: -1001234567890</i>\n\n` +
    `💡 To get your channel ID, forward a message from your channel to @userinfobot`,
    { reply_markup: { inline_keyboard: [[{ text: "❌ Cancel", callback_data: "menu:back_main" }]] } }
  );
}

async function handleAddGroup(botToken: string, chatId: number, messageId: number, userId: number) {
  await setSession(userId, chatId, "add_group", {});
  await editMessageText(botToken, chatId, messageId,
    `➕ <b>Add Group</b>\n\n` +
    `1️⃣ Add this bot to your group\n` +
    `2️⃣ Send me the <b>Group ID</b>\n\n` +
    `<i>Example: -1001234567890</i>`,
    { reply_markup: { inline_keyboard: [[{ text: "❌ Cancel", callback_data: "menu:back_main" }]] } }
  );
}

async function handleChannelGroupInput(botToken: string, chatId: number, userId: number, text: string, type: string) {
  await clearSession(userId, chatId);
  await sendMessage(botToken, chatId,
    `✅ <b>${type === "add_channel" ? "Channel" : "Group"} noted!</b>\n\n` +
    `${text} has been registered.\nYou can now use it when creating contests.`,
    { reply_markup: { inline_keyboard: [[{ text: "🏠 Main Menu", callback_data: "menu:back_main" }]] } }
  );
}

// ─── Help ───

async function handleHelp(botToken: string, chatId: number, messageId: number) {
  const text =
    `❓ <b>How to Use</b>\n\n` +
    `<b>🏆 Creating a Contest:</b>\n` +
    `1. Tap ➕ <b>New Contest</b>\n` +
    `2. Enter your channel ID\n` +
    `3. Add description (optional)\n` +
    `4. Choose IP protection mode\n` +
    `5. Add contestants (optional)\n` +
    `6. Tap ✅ Finish to create!\n\n` +
    `<b>🎟 Participation:</b>\n` +
    `Share the participation link with your community.\n` +
    `When someone clicks it, they confirm participation and the bot posts their details on your channel.\n\n` +
    `<b>🗳 Voting:</b>\n` +
    `1. Tap 🗳 <b>Vote Now</b>\n` +
    `2. Select a contest\n` +
    `3. Tap your choice\n\n` +
    `<b>📊 Results:</b>\n` +
    `Tap 📊 <b>Results</b> to see live standings\n\n` +
    `<b>🛡 IP Protection:</b>\n` +
    `When enabled, each IP address can only vote once.\n\n` +
    `<b>📢 Required Channel:</b>\n` +
    `Force participants to join a channel before they can participate.`;

  await editMessageText(botToken, chatId, messageId, text, {
    reply_markup: { inline_keyboard: [[{ text: "🏠 Back", callback_data: "menu:back_main" }]] },
  });
}

// ─── Main handler ───

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const botToken = await resolveBotToken(req);
    if (!botToken) {
      console.error("No bot token resolved");
      return new Response("ok", { headers: corsHeaders });
    }

    const update = await req.json();

    // Handle callback queries
    if (update.callback_query) {
      const cb = update.callback_query;
      const chatId = cb.message?.chat?.id;
      const messageId = cb.message?.message_id;
      const userId = cb.from.id;
      const username = cb.from.username || "";
      const firstName = cb.from.first_name || "";
      const data = cb.data || "";

      if (data.startsWith("menu:")) {
        await handleMenuCallback(botToken, chatId, messageId, userId, username, firstName, data.replace("menu:", ""));
        await answerCallbackQuery(botToken, cb.id);
      } else if (data.startsWith("confirm_participate:")) {
        const contestId = data.replace("confirm_participate:", "");
        await handleConfirmParticipation(botToken, chatId, messageId, userId, username, firstName, contestId, cb.id);
      } else if (data.startsWith("vote:")) {
        const parts = data.split(":");
        await handleCallbackVote(botToken, chatId, messageId, userId, username, firstName, parts[1], parts[2], cb.id);
      } else if (data.startsWith("startvote:")) {
        await handleStartVote(botToken, chatId, messageId, userId, username, firstName, data.replace("startvote:", ""), cb.id);
      } else if (data.startsWith("contest:")) {
        await handleContestDetail(botToken, chatId, messageId, data.replace("contest:", ""));
        await answerCallbackQuery(botToken, cb.id);
      } else if (data.startsWith("toggle:")) {
        await handleToggleContest(botToken, chatId, messageId, data.replace("toggle:", ""), cb.id);
      } else if (data.startsWith("delete:")) {
        await handleDeleteContest(botToken, chatId, messageId, data.replace("delete:", ""), cb.id);
      } else if (data === "session:skip_desc") {
        const prevSession = await getSession(userId, chatId);
        const sessionData = prevSession?.data || {};
        await setSession(userId, chatId, "create_contest_ip_mode", { ...sessionData, description: null });
        await sendMessage(botToken, chatId,
          `🛡 <b>Multi-Vote Detection (IP Protection)</b>\n\nEnable IP-based fraud detection?\n• <b>ON</b> - Each IP can only vote once\n• <b>OFF</b> - Standard mode`,
          { reply_markup: { inline_keyboard: [[{ text: "🛡 ON", callback_data: "session:ip_on" }, { text: "📋 OFF", callback_data: "session:ip_off" }], [{ text: "❌ Cancel", callback_data: "menu:back_main" }]] } }
        );
        await answerCallbackQuery(botToken, cb.id);
      } else if (data === "session:skip_channel_id") {
        await setSession(userId, chatId, "create_contest_desc", { required_channel: null, channel_title: null });
        await sendMessage(botToken, chatId,
          `📝 Send me the <b>contest description</b>:\n\n<i>Or tap Skip</i>`,
          { reply_markup: { inline_keyboard: [[{ text: "⏭ Skip", callback_data: "session:skip_desc" }], [{ text: "❌ Cancel", callback_data: "menu:back_main" }]] } }
        );
        await answerCallbackQuery(botToken, cb.id);
      } else if (data === "session:ip_on" || data === "session:ip_off") {
        await handleCreateContestIpMode(botToken, chatId, userId, data === "session:ip_on");
        await answerCallbackQuery(botToken, cb.id);
      } else if (data === "session:finish_contest") {
        await handleFinishContest(botToken, chatId, userId);
        await answerCallbackQuery(botToken, cb.id);
      } else if (data === "check:joined_channels") {
        const { passed, missingChannels } = await checkChannelsByType(botToken, userId, "voter");
        if (passed) {
          await answerCallbackQuery(botToken, cb.id, "✅ All channels joined!");
          await editMessageText(botToken, chatId, messageId,
            "✅ <b>Great!</b> You've joined all required channels.\n\nYou can now proceed!",
            { reply_markup: { inline_keyboard: [[{ text: "🏠 Main Menu", callback_data: "menu:back_main" }]] } }
          );
        } else {
          await answerCallbackQuery(botToken, cb.id, "❌ You haven't joined all channels yet!");
          const { text: fjText, reply_markup } = buildForceJoinMessageAndKeyboard(missingChannels);
          await editMessageText(botToken, chatId, messageId, fjText, { disable_web_page_preview: true, reply_markup });
        }
      } else {
        await answerCallbackQuery(botToken, cb.id);
      }

      return new Response("ok", { headers: corsHeaders });
    }

    // Handle text messages
    const message = update.message;
    if (!message?.text) {
      return new Response("ok", { headers: corsHeaders });
    }

    const chatId = message.chat.id;
    const userId = message.from.id;
    const username = message.from.username || "";
    const firstName = message.from.first_name || "";
    const text = message.text.trim();

    if (text.startsWith("/start")) {
      await clearSession(userId, chatId);
      const payload = text.split(" ")[1];
      await handleStart(botToken, chatId, userId, username, firstName, payload);
      return new Response("ok", { headers: corsHeaders });
    }

    if (text.startsWith("/vote_")) {
      await clearSession(userId, chatId);
      const contestShortId = text.replace("/vote_", "");
      const { data: contests } = await supabase.from("contests").select("*").eq("is_active", true);
      const contest = contests?.find((c: any) => c.id.startsWith(contestShortId));
      if (!contest) {
        await sendMessage(botToken, chatId, "❌ Contest not found or inactive.");
        return new Response("ok", { headers: corsHeaders });
      }
      const { passed: fjPassed, missingChannels: fjMissing } = await checkChannelsByType(botToken, userId, "voter");
      if (!fjPassed) {
        const { text: fjMsg, reply_markup: fjMarkup } = buildForceJoinMessageAndKeyboard(fjMissing);
        await sendMessage(botToken, chatId, fjMsg, { disable_web_page_preview: true, reply_markup: fjMarkup });
        return new Response("ok", { headers: corsHeaders });
      }
      if (contest.required_channel) {
        const isMember = await checkChannelMembership(botToken, userId, contest.required_channel);
        if (!isMember) {
          await sendMessage(botToken, chatId, `⚠️ You must join the required channel before voting!`);
          return new Response("ok", { headers: corsHeaders });
        }
      }
      const { data: existingVote } = await supabase.from("votes").select("id").eq("contest_id", contest.id).eq("telegram_user_id", userId).maybeSingle();
      if (existingVote) {
        await sendMessage(botToken, chatId, "⚠️ You have already voted in this contest!");
        return new Response("ok", { headers: corsHeaders });
      }
      const { data: contestants } = await supabase.from("contestants").select("*").eq("contest_id", contest.id);
      if (!contestants || contestants.length === 0) {
        await sendMessage(botToken, chatId, "❌ No contestants yet.");
        return new Response("ok", { headers: corsHeaders });
      }
      let keyboard: any;
      if (contest.multi_vote_detection) {
        keyboard = {
          inline_keyboard: contestants.map((c: any) => [{
            text: `🗳 ${c.name}`,
            web_app: {
              url: buildVerifyVoteUrl({
                contestId: contest.id,
                contestantId: c.id,
                contestantName: c.name,
                userId,
                username,
                firstName,
              }),
            },
          }]),
        };
      } else {
        const cShortId = String(contest.id).split("-")[0];
        keyboard = { inline_keyboard: contestants.map((c: any) => [{ text: `🗳 ${c.name}`, callback_data: `vote:${cShortId}:${String(c.id).split("-")[0]}` }]) };
      }
      let voteText = `🏆 <b>${contest.name}</b>\n\nChoose your contestant:\n\n`;
      for (const c of contestants) {
        voteText += `• ${c.name}${c.description ? ` — ${c.description}` : ""}\n`;
      }
      if (contest.multi_vote_detection) voteText += `\n🛡 <i>IP verification enabled</i>`;
      await sendMessage(botToken, chatId, voteText, { reply_markup: keyboard });
      return new Response("ok", { headers: corsHeaders });
    }

    if (text === "/results") {
      await clearSession(userId, chatId);
      const { data: contests } = await supabase.from("contests").select("*").eq("is_active", true);
      if (!contests || contests.length === 0) {
        await sendMessage(botToken, chatId, "No active contests.");
        return new Response("ok", { headers: corsHeaders });
      }
      let rText = "📊 <b>Current Results</b>\n\n";
      for (const contest of contests) {
        const { data: contestants } = await supabase.from("contestants").select("*").eq("contest_id", contest.id);
        rText += `🏆 <b>${contest.name}</b>\n`;
        if (contestants) {
          for (const c of contestants) {
            const { count } = await supabase.from("votes").select("*", { count: "exact", head: true }).eq("contestant_id", c.id).eq("is_flagged", false);
            rText += `  • ${c.name}: <b>${count || 0}</b> votes\n`;
          }
        }
        rText += "\n";
      }
      await sendMessage(botToken, chatId, rText, { reply_markup: { inline_keyboard: [[{ text: "🏠 Main Menu", callback_data: "menu:back_main" }]] } });
      return new Response("ok", { headers: corsHeaders });
    }

    if (text === "/help") {
      await sendMessage(botToken, chatId, `❓ <b>Bot Commands</b>\n\n/start - Main menu\n/results - See results\n/help - Show this help`);
      return new Response("ok", { headers: corsHeaders });
    }

    // Handle session-based input
    const session = await getSession(userId, chatId);
    if (session && session.state !== "idle") {
      switch (session.state) {
        case "create_contest_channel_id":
          await handleCreateContestChannelId(botToken, chatId, userId, text);
          break;
        case "create_contest_desc":
          await handleCreateContestDesc(botToken, chatId, userId, text);
          break;
        case "create_contest_contestants":
          await handleAddContestant(botToken, chatId, userId, text);
          break;
        case "add_channel":
        case "add_group":
          await handleChannelGroupInput(botToken, chatId, userId, text, session.state);
          break;
        default:
          break;
      }
      return new Response("ok", { headers: corsHeaders });
    }

    return new Response("ok", { headers: corsHeaders });
  } catch (err) {
    console.error("Webhook error:", err);
    return new Response("ok", { headers: corsHeaders });
  }
});
