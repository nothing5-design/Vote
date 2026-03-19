import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Shield, Users, AlertTriangle, Trophy, RefreshCw, Globe, Fingerprint, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import ContestManager from "@/components/ContestManager";
import ChannelManager from "@/components/ChannelManager";
import BotTokenManager from "@/components/BotTokenManager";

const CHART_COLORS = [
  "hsl(210, 100%, 50%)",
  "hsl(262, 83%, 58%)",
  "hsl(142, 72%, 42%)",
  "hsl(38, 92%, 50%)",
  "hsl(0, 84%, 60%)",
  "hsl(180, 70%, 45%)",
];

interface Contest {
  id: string;
  name: string;
  description: string | null;
  required_channel: string | null;
  is_active: boolean;
  multi_vote_detection: boolean;
  created_at: string;
}

interface Vote {
  id: string;
  contest_id: string;
  contestant_id: string;
  telegram_user_id: number;
  telegram_username: string | null;
  telegram_first_name: string | null;
  ip_address: string | null;
  fingerprint: string | null;
  is_flagged: boolean;
  flag_reason: string | null;
  created_at: string;
}

interface IpLog {
  id: string;
  telegram_user_id: number;
  contest_id: string | null;
  ip_address: string;
  fingerprint: string | null;
  screen_resolution: string | null;
  timezone: string | null;
  language: string | null;
  platform: string | null;
  created_at: string;
}

interface Contestant {
  id: string;
  contest_id: string;
  name: string;
  description: string | null;
}

const Index = () => {
  const [contests, setContests] = useState<Contest[]>([]);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [ipLogs, setIpLogs] = useState<IpLog[]>([]);
  const [contestants, setContestants] = useState<Contestant[]>([]);
  const [loading, setLoading] = useState(true);
  const [webhookStatus, setWebhookStatus] = useState<string>("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [contestsRes, votesRes, ipLogsRes, contestantsRes] = await Promise.all([
      supabase.from("contests").select("*").order("created_at", { ascending: false }),
      supabase.from("votes").select("*").order("created_at", { ascending: false }),
      supabase.from("ip_logs").select("*").order("created_at", { ascending: false }),
      supabase.from("contestants").select("*"),
    ]);

    if (contestsRes.data) setContests(contestsRes.data as Contest[]);
    if (votesRes.data) setVotes(votesRes.data as Vote[]);
    if (ipLogsRes.data) setIpLogs(ipLogsRes.data as IpLog[]);
    if (contestantsRes.data) setContestants(contestantsRes.data as Contestant[]);
    setLoading(false);
  }, []);

  const refreshVotesAndIps = useCallback(async () => {
    const [votesRes, ipLogsRes] = await Promise.all([
      supabase.from("votes").select("*").order("created_at", { ascending: false }),
      supabase.from("ip_logs").select("*").order("created_at", { ascending: false }),
    ]);

    if (votesRes.data) setVotes(votesRes.data as Vote[]);
    if (ipLogsRes.data) setIpLogs(ipLogsRes.data as IpLog[]);
  }, []);

  const liveRefreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fetchData();

    const scheduleRefresh = () => {
      if (liveRefreshTimeoutRef.current) clearTimeout(liveRefreshTimeoutRef.current);
      liveRefreshTimeoutRef.current = setTimeout(() => {
        refreshVotesAndIps();
      }, 400);
    };

    const channel = supabase
      .channel("live-vote-guard")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "votes" },
        () => scheduleRefresh()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "ip_logs" },
        () => scheduleRefresh()
      )
      .subscribe();

    // Fallback polling in case realtime is temporarily unavailable
    const pollId = window.setInterval(() => {
      refreshVotesAndIps();
    }, 15000);

    return () => {
      if (liveRefreshTimeoutRef.current) clearTimeout(liveRefreshTimeoutRef.current);
      window.clearInterval(pollId);
      supabase.removeChannel(channel);
    };
  }, [fetchData, refreshVotesAndIps]);

  const setWebhook = async () => {
    try {
      setWebhookStatus("Setting webhook...");
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/set-webhook`,
        { method: "POST" }
      );
      const data = await res.json();
      if (data.ok) {
        setWebhookStatus("✅ Webhook set successfully!");
        toast.success("Telegram webhook configured!");
      } else {
        setWebhookStatus(`❌ ${data.description || "Failed"}`);
        toast.error("Failed to set webhook");
      }
    } catch {
      setWebhookStatus("❌ Error setting webhook");
      toast.error("Error setting webhook");
    }
  };

  const flaggedVotes = votes.filter((v) => v.is_flagged);
  const cleanVotes = votes.filter((v) => !v.is_flagged);
  const uniqueVoters = new Set(votes.map((v) => v.telegram_user_id)).size;
  const uniqueIps = new Set(ipLogs.map((l) => l.ip_address)).size;

  const getContestantName = (id: string) => contestants.find((c) => c.id === id)?.name || "Unknown";
  const getContestName = (id: string) => contests.find((c) => c.id === id)?.name || "Unknown";

  // Chart data
  const votesByContestant = contestants.map((c) => ({
    name: c.name,
    votes: votes.filter((v) => v.contestant_id === c.id && !v.is_flagged).length,
    flagged: votes.filter((v) => v.contestant_id === c.id && v.is_flagged).length,
  }));

  const ipDistribution = Object.entries(
    ipLogs.reduce((acc: Record<string, number>, log) => {
      acc[log.ip_address] = (acc[log.ip_address] || 0) + 1;
      return acc;
    }, {})
  )
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10)
    .map(([ip, count]) => ({ ip: ip.length > 15 ? ip.slice(0, 15) + "…" : ip, count }));

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
              <Shield className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold">VoteGuard</h1>
              <p className="text-xs text-muted-foreground">Anti-Fraud Contest Voting</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={fetchData} disabled={loading}>
              <RefreshCw className={`w-4 h-4 mr-1 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button size="sm" onClick={setWebhook}>
              Set Webhook
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6">
        {webhookStatus && (
          <div className="p-3 rounded-lg bg-muted text-sm">{webhookStatus}</div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Trophy className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{contests.length}</p>
                  <p className="text-xs text-muted-foreground">Contests</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                  <Users className="w-5 h-5 text-success" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{cleanVotes.length}</p>
                  <p className="text-xs text-muted-foreground">Valid Votes</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-warning/10 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-warning" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{flaggedVotes.length}</p>
                  <p className="text-xs text-muted-foreground">Flagged</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
                  <Globe className="w-5 h-5 text-accent" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{uniqueIps}</p>
                  <p className="text-xs text-muted-foreground">Unique IPs</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="overview">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="votes">Votes ({votes.length})</TabsTrigger>
            <TabsTrigger value="flagged">Flagged ({flaggedVotes.length})</TabsTrigger>
            <TabsTrigger value="ip-logs">IP Logs ({ipLogs.length})</TabsTrigger>
            <TabsTrigger value="contests">Manage Contests</TabsTrigger>
            <TabsTrigger value="channels">Force-Join Channels</TabsTrigger>
            <TabsTrigger value="bots">Bot Tokens</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Votes by Contestant</CardTitle>
                </CardHeader>
                <CardContent>
                  {votesByContestant.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={votesByContestant}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="votes" fill="hsl(210, 100%, 50%)" name="Valid" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="flagged" fill="hsl(0, 84%, 60%)" name="Flagged" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-muted-foreground text-sm text-center py-12">No data yet</p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Top IPs by Activity</CardTitle>
                </CardHeader>
                <CardContent>
                  {ipDistribution.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={ipDistribution} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis type="number" tick={{ fontSize: 12 }} />
                        <YAxis type="category" dataKey="ip" width={120} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="hsl(262, 83%, 58%)" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-muted-foreground text-sm text-center py-12">No data yet</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="votes">
            <Card>
              <CardContent className="pt-6">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Contest</TableHead>
                      <TableHead>Contestant</TableHead>
                      <TableHead>IP</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {votes.slice(0, 100).map((v) => (
                      <TableRow key={v.id}>
                        <TableCell>
                          <div>
                            <span className="font-medium">{v.telegram_first_name || "Unknown"}</span>
                            {v.telegram_username && (
                              <span className="text-muted-foreground text-xs ml-1">@{v.telegram_username}</span>
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground">ID: {v.telegram_user_id}</span>
                        </TableCell>
                        <TableCell className="text-sm">{getContestName(v.contest_id)}</TableCell>
                        <TableCell className="text-sm">{getContestantName(v.contestant_id)}</TableCell>
                        <TableCell className="text-xs font-mono">{v.ip_address || "—"}</TableCell>
                        <TableCell>
                          {v.is_flagged ? (
                            <Badge variant="destructive" className="text-xs">Flagged</Badge>
                          ) : (
                            <Badge variant="secondary" className="text-xs bg-success/10 text-success border-0">Clean</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(v.created_at).toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))}
                    {votes.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                          No votes yet
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="flagged">
            <Card>
              <CardContent className="pt-6">
                {flaggedVotes.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Shield className="w-12 h-12 mx-auto mb-3 opacity-30" />
                    <p>No flagged votes — all clear!</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>User</TableHead>
                        <TableHead>IP</TableHead>
                        <TableHead>Fingerprint</TableHead>
                        <TableHead>Reason</TableHead>
                        <TableHead>Time</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {flaggedVotes.map((v) => (
                        <TableRow key={v.id}>
                          <TableCell>
                            <span className="font-medium">{v.telegram_first_name || "Unknown"}</span>
                            <br />
                            <span className="text-xs text-muted-foreground">ID: {v.telegram_user_id}</span>
                          </TableCell>
                          <TableCell className="text-xs font-mono">{v.ip_address}</TableCell>
                          <TableCell className="text-xs font-mono">{v.fingerprint || "—"}</TableCell>
                          <TableCell className="text-xs text-destructive max-w-[200px] truncate">
                            {v.flag_reason}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {new Date(v.created_at).toLocaleString()}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="ip-logs">
            <Card>
              <CardContent className="pt-6 space-y-4">
                {ipLogs.length > 0 && (
                  <div className="flex justify-end">
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={async () => {
                        const { error } = await supabase.from("ip_logs").delete().neq("id", "00000000-0000-0000-0000-000000000000");
                        if (error) {
                          toast.error("Failed to clear IP logs");
                        } else {
                          toast.success("IP logs cleared!");
                          setIpLogs([]);
                        }
                      }}
                    >
                      <Trash2 className="w-4 h-4 mr-1" /> Clear All IP Logs
                    </Button>
                  </div>
                )}
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Telegram User</TableHead>
                      <TableHead>IP Address</TableHead>
                      <TableHead>Fingerprint</TableHead>
                      <TableHead>Platform</TableHead>
                      <TableHead>Resolution</TableHead>
                      <TableHead>Timezone</TableHead>
                      <TableHead>Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ipLogs.slice(0, 100).map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="text-sm">{log.telegram_user_id}</TableCell>
                        <TableCell className="text-xs font-mono">{log.ip_address}</TableCell>
                        <TableCell className="text-xs font-mono">{log.fingerprint || "—"}</TableCell>
                        <TableCell className="text-xs">{log.platform || "—"}</TableCell>
                        <TableCell className="text-xs">{log.screen_resolution || "—"}</TableCell>
                        <TableCell className="text-xs">{log.timezone || "—"}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(log.created_at).toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))}
                    {ipLogs.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                          No IP logs yet
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="contests">
            <ContestManager contests={contests} contestants={contestants} onRefresh={fetchData} />
          </TabsContent>

          <TabsContent value="channels">
            <ChannelManager />
          </TabsContent>

          <TabsContent value="bots">
            <BotTokenManager />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default Index;
