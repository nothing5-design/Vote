import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Bot, Globe } from "lucide-react";
import { toast } from "sonner";

interface BotToken {
  id: string;
  token: string;
  bot_name: string;
  bot_username: string | null;
  is_active: boolean;
  created_at: string;
}

const BotTokenManager = () => {
  const [tokens, setTokens] = useState<BotToken[]>([]);
  const [newToken, setNewToken] = useState({ token: "", bot_name: "" });
  const [loading, setLoading] = useState(false);

  const fetchTokens = useCallback(async () => {
    const { data } = await supabase
      .from("bot_tokens")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setTokens(data as BotToken[]);
  }, []);

  useEffect(() => {
    fetchTokens();
  }, [fetchTokens]);

  const addToken = async () => {
    if (!newToken.token.trim() || !newToken.bot_name.trim()) {
      toast.error("Both bot name and token are required");
      return;
    }

    setLoading(true);

    // Verify the token by calling getMe
    try {
      const res = await fetch(`https://api.telegram.org/bot${newToken.token.trim()}/getMe`);
      const data = await res.json();
      if (!data.ok) {
        toast.error("Invalid bot token — Telegram rejected it");
        setLoading(false);
        return;
      }

      const botUsername = data.result?.username || null;

      const { error } = await supabase.from("bot_tokens").insert({
        token: newToken.token.trim(),
        bot_name: newToken.bot_name.trim(),
        bot_username: botUsername,
      });

      if (error) {
        if (error.code === "23505") {
          toast.error("This token is already added");
        } else {
          toast.error("Failed to add token");
        }
      } else {
        toast.success(`Bot @${botUsername || "unknown"} added!`);
        setNewToken({ token: "", bot_name: "" });
        fetchTokens();
      }
    } catch {
      toast.error("Failed to verify token");
    }
    setLoading(false);
  };

  const removeToken = async (id: string) => {
    await supabase.from("bot_tokens").delete().eq("id", id);
    toast.success("Bot token removed");
    fetchTokens();
  };

  const setAllWebhooks = async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/set-webhook`,
        { method: "POST" }
      );
      const data = await res.json();
      if (data.results) {
        const success = data.results.filter((r: any) => r.ok).length;
        const failed = data.results.filter((r: any) => !r.ok).length;
        toast.success(`Webhooks set: ${success} success, ${failed} failed`);
      } else if (data.ok) {
        toast.success("Webhook set!");
      } else {
        toast.error("Failed to set webhooks");
      }
    } catch {
      toast.error("Error setting webhooks");
    }
    setLoading(false);
  };

  const maskedToken = (token: string) => {
    if (token.length <= 10) return "••••••••••";
    return token.slice(0, 5) + "•••••" + token.slice(-4);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Plus className="w-4 h-4" /> Add Bot Token
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Add multiple bot tokens here. All bots share the same contests, votes, and channels.
            When you set webhooks, all bots will be configured.
          </p>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="bot-name">Bot Name</Label>
              <Input
                id="bot-name"
                placeholder="My Contest Bot"
                value={newToken.bot_name}
                onChange={(e) => setNewToken((p) => ({ ...p, bot_name: e.target.value }))}
              />
            </div>
            <div>
              <Label htmlFor="bot-token">Bot Token</Label>
              <Input
                id="bot-token"
                type="password"
                placeholder="123456:ABC-DEF..."
                value={newToken.token}
                onChange={(e) => setNewToken((p) => ({ ...p, token: e.target.value }))}
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={addToken} disabled={loading}>
              <Plus className="w-4 h-4 mr-1" /> Add Bot
            </Button>
            <Button variant="outline" onClick={setAllWebhooks} disabled={loading}>
              <Globe className="w-4 h-4 mr-1" /> Set All Webhooks
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Bot className="w-4 h-4" /> Bot Tokens ({tokens.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {tokens.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              No bot tokens added yet. Add your first bot above.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Username</TableHead>
                  <TableHead>Token</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Added</TableHead>
                  <TableHead className="w-[60px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tokens.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{t.bot_name}</TableCell>
                    <TableCell className="text-sm">
                      {t.bot_username ? `@${t.bot_username}` : "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{maskedToken(t.token)}</TableCell>
                    <TableCell>
                      <Badge variant={t.is_active ? "secondary" : "destructive"} className="text-xs">
                        {t.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(t.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" onClick={() => removeToken(t.id)}>
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default BotTokenManager;
