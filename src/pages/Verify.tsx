import { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";

declare global {
  interface Window {
    Telegram?: {
      WebApp: {
        initData: string;
        initDataUnsafe: {
          user?: {
            id: number;
            username?: string;
            first_name?: string;
          };
          start_param?: string;
        };
        expand: () => void;
        close: () => void;
        ready: () => void;
        themeParams: Record<string, string>;
      };
    };
  }
}

function getFingerprint(): string {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.textBaseline = "top";
    ctx.font = "14px Arial";
    ctx.fillText("fingerprint", 2, 2);
  }
  const canvasHash = canvas.toDataURL().slice(-50);

  const data = [
    navigator.userAgent,
    navigator.language,
    screen.width + "x" + screen.height,
    screen.colorDepth,
    new Date().getTimezoneOffset(),
    navigator.hardwareConcurrency,
    navigator.platform,
    canvasHash,
  ].join("|");

  let hash = 0;
  for (let i = 0; i < data.length; i++) {
    const char = data.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

const Verify = () => {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const contestId = searchParams.get("contest_id") || "";
  const contestantId = searchParams.get("contestant_id") || "";
  const contestantName = decodeURIComponent(searchParams.get("contestant_name") || "");

  // Fallback user info from query params (set by the bot)
  const qpUserId = searchParams.get("user_id");
  const qpUsername = searchParams.get("username") || "";
  const qpFirstName = searchParams.get("first_name") || "";

  const tg = window.Telegram?.WebApp;

  useEffect(() => {
    if (tg) {
      tg.ready();
      tg.expand();
    }
  }, [tg]);

  const tgUser = tg?.initDataUnsafe?.user;

  // Build a unified user object from TG SDK or query params
  const user = tgUser
    ? { id: tgUser.id, username: tgUser.username || qpUsername, first_name: tgUser.first_name || qpFirstName }
    : qpUserId
      ? { id: Number(qpUserId), username: qpUsername, first_name: qpFirstName }
      : null;

  const submitVote = useCallback(async () => {
    if (!user) {
      setStatus("error");
      setErrorMsg("Unable to identify your Telegram account. Please try voting again from the bot.");
      return;
    }

    setStatus("loading");

    const fingerprint = getFingerprint();
    const payload = {
      contest_id: contestId,
      contestant_id: contestantId,
      telegram_user_id: user.id,
      telegram_username: user.username || "",
      telegram_first_name: user.first_name || "",
      fingerprint,
      screen_resolution: screen.width + "x" + screen.height,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      language: navigator.language,
      platform: navigator.platform,
    };

    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/track-ip`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (data.success) {
        setStatus("success");
        if (tg) {
          try {
            setTimeout(() => tg.close(), 1500);
          } catch {}
        }
      } else {
        setStatus("error");
        setErrorMsg(data.error || "Failed to vote");
      }
    } catch {
      setStatus("error");
      setErrorMsg("Network error. Try again.");
    }
  }, [contestId, contestantId, user, tg]);

  // Telegram theme CSS variables
  const bgColor = "var(--tg-theme-bg-color, #1a1a2e)";
  const secondaryBg = "var(--tg-theme-secondary-bg-color, #16213e)";
  const textColor = "var(--tg-theme-text-color, #eee)";
  const linkColor = "var(--tg-theme-link-color, #4fc3f7)";
  const buttonColor = "var(--tg-theme-button-color, #0f3460)";
  const buttonTextColor = "var(--tg-theme-button-text-color, #fff)";

  return (
    <div
      style={{
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        background: bgColor,
        color: textColor,
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
        margin: 0,
      }}
    >
      <div
        style={{
          background: secondaryBg,
          borderRadius: "16px",
          padding: "32px 24px",
          maxWidth: "400px",
          width: "100%",
          textAlign: "center",
          boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
        }}
      >
        <div style={{ fontSize: "48px", marginBottom: "16px" }}>🗳️</div>
        <h1 style={{ fontSize: "20px", marginBottom: "8px" }}>Confirm Your Vote</h1>
        <p style={{ color: linkColor, fontSize: "18px", fontWeight: 600, marginBottom: "24px" }}>
          {contestantName}
        </p>

        {status === "idle" && (
          <button
            onClick={submitVote}
            style={{
              background: buttonColor,
              color: buttonTextColor,
              border: "none",
              borderRadius: "12px",
              padding: "14px 32px",
              fontSize: "16px",
              fontWeight: 600,
              cursor: "pointer",
              width: "100%",
              transition: "opacity 0.2s",
            }}
          >
            ✅ Confirm Vote
          </button>
        )}

        {status === "loading" && (
          <div style={{ margin: "16px auto" }}>
            <div
              style={{
                border: "3px solid rgba(255,255,255,0.1)",
                borderTop: `3px solid ${linkColor}`,
                borderRadius: "50%",
                width: "32px",
                height: "32px",
                animation: "tg-spin 0.8s linear infinite",
                margin: "0 auto",
              }}
            />
            <style>{`@keyframes tg-spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        )}

        {status === "success" && (
          <p style={{ marginTop: "16px", fontSize: "14px", color: "#4caf50" }}>
            ✅ Vote recorded successfully!
            <br />
            <small>You can close this page now.</small>
          </p>
        )}

        {status === "error" && (
          <>
            <p style={{ marginTop: "16px", fontSize: "14px", color: "#f44336" }}>
              ❌ {errorMsg}
            </p>
            <button
              onClick={() => {
                setStatus("idle");
                setErrorMsg("");
              }}
              style={{
                marginTop: "12px",
                background: buttonColor,
                color: buttonTextColor,
                border: "none",
                borderRadius: "12px",
                padding: "14px 32px",
                fontSize: "16px",
                fontWeight: 600,
                cursor: "pointer",
                width: "100%",
              }}
            >
              🔄 Try Again
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default Verify;
