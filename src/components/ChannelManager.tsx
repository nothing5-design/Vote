import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Hash, RefreshCw } from "lucide-react";
import { toast } from "sonner";

interface RequiredChannel {
  id: string;
  channel_id: string;
  channel_name: string;
  channel_type: string;
  invite_link: string | null;
  created_at: string;
}

const ChannelManager = () => {
  const [channels, setChannels] = useState<RequiredChannel[]>([]);
  const [newChannel, setNewChannel] = useState({ channel_name: "", channel_id: "", channel_type: "voter", invite_link: "" });
  const [loading, setLoading] = useState(false);

  const fetchChannels = useCallback(async () => {
    const { data } = await supabase
      .from("required_channels")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setChannels(data as RequiredChannel[]);
  }, []);

  useEffect(() => {
    fetchChannels();
  }, [fetchChannels]);

  const addChannel = async () => {
    if (!newChannel.channel_name.trim() || !newChannel.channel_id.trim() || !newChannel.invite_link.trim()) {
      toast.error("Channel name, ID, and invite link are all required");
      return;
    }

    setLoading(true);
    const { error } = await supabase.from("required_channels").insert({
      channel_name: newChannel.channel_name.trim(),
      channel_id: newChannel.channel_id.trim(),
      channel_type: newChannel.channel_type,
      invite_link: newChannel.invite_link.trim(),
    });

    if (error) {
      if (error.code === "23505") {
        toast.error("This channel ID is already added");
      } else {
        toast.error("Failed to add channel");
      }
    } else {
      toast.success("Channel added!");
      setNewChannel({ channel_name: "", channel_id: "", channel_type: "voter", invite_link: "" });
      fetchChannels();
    }
    setLoading(false);
  };

  const removeChannel = async (id: string) => {
    await supabase.from("required_channels").delete().eq("id", id);
    toast.success("Channel removed");
    fetchChannels();
  };

  const runChannelCheck = async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/check-channels`,
        { method: "POST" }
      );
      const data = await res.json();
      toast.success(`Checked ${data.usersChecked || 0} voters, removed ${data.usersRemoved || 0} who left channels`);
    } catch {
      toast.error("Failed to run channel check");
    }
    setLoading(false);
  };

  const voterChannels = channels.filter((c) => c.channel_type === "voter");
  const creatorChannels = channels.filter((c) => c.channel_type === "creator");

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Plus className="w-4 h-4" /> Add Force-Join Channel
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            <b>Voter channels:</b> Users must join all voter channels + the contest channel before voting.<br />
            <b>Creator channels:</b> Users must join all creator channels before creating a contest.
          </p>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="ch-name">Channel Name</Label>
              <Input
                id="ch-name"
                placeholder="My Channel"
                value={newChannel.channel_name}
                onChange={(e) => setNewChannel((p) => ({ ...p, channel_name: e.target.value }))}
              />
            </div>
            <div>
              <Label htmlFor="ch-id">Channel ID</Label>
              <Input
                id="ch-id"
                placeholder="-1001234567890 or @username"
                value={newChannel.channel_id}
                onChange={(e) => setNewChannel((p) => ({ ...p, channel_id: e.target.value }))}
              />
            </div>
            <div>
              <Label htmlFor="ch-link">Invite Link <span className="text-destructive">*</span></Label>
              <Input
                id="ch-link"
                placeholder="https://t.me/+abc123 or https://t.me/channel"
                value={newChannel.invite_link}
                onChange={(e) => setNewChannel((p) => ({ ...p, invite_link: e.target.value }))}
                required
              />
            </div>
            <div>
              <Label htmlFor="ch-type">Type</Label>
              <Select
                value={newChannel.channel_type}
                onValueChange={(v) => setNewChannel((p) => ({ ...p, channel_type: v }))}
              >
                <SelectTrigger id="ch-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="voter">🗳 Voter (must join to vote)</SelectItem>
                  <SelectItem value="creator">➕ Creator (must join to create contest)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={addChannel} disabled={loading}>
              <Plus className="w-4 h-4 mr-1" /> Add Channel
            </Button>
            <Button variant="outline" onClick={runChannelCheck} disabled={loading}>
              <RefreshCw className={`w-4 h-4 mr-1 ${loading ? "animate-spin" : ""}`} /> Check & Remove Leavers
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Voter Channels */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Hash className="w-4 h-4" /> Voter Channels ({voterChannels.length})
            <Badge variant="secondary" className="ml-2">Must join to vote</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {voterChannels.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              No voter channels. Voters only need to join the contest channel.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Channel ID</TableHead>
                  <TableHead>Invite Link</TableHead>
                  <TableHead>Added</TableHead>
                  <TableHead className="w-[60px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {voterChannels.map((ch) => (
                  <TableRow key={ch.id}>
                    <TableCell className="font-medium">{ch.channel_name}</TableCell>
                    <TableCell className="font-mono text-xs">{ch.channel_id}</TableCell>
                    <TableCell className="text-xs truncate max-w-[150px]">
                      {ch.invite_link ? (
                        <a href={ch.invite_link} target="_blank" rel="noopener noreferrer" className="text-primary underline">{ch.invite_link}</a>
                      ) : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(ch.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" onClick={() => removeChannel(ch.id)}>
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

      {/* Creator Channels */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Hash className="w-4 h-4" /> Creator Channels ({creatorChannels.length})
            <Badge variant="outline" className="ml-2">Must join to create contest</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {creatorChannels.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              No creator channels. Anyone can create contests.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Channel ID</TableHead>
                  <TableHead>Invite Link</TableHead>
                  <TableHead>Added</TableHead>
                  <TableHead className="w-[60px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {creatorChannels.map((ch) => (
                  <TableRow key={ch.id}>
                    <TableCell className="font-medium">{ch.channel_name}</TableCell>
                    <TableCell className="font-mono text-xs">{ch.channel_id}</TableCell>
                    <TableCell className="text-xs truncate max-w-[150px]">
                      {ch.invite_link ? (
                        <a href={ch.invite_link} target="_blank" rel="noopener noreferrer" className="text-primary underline">{ch.invite_link}</a>
                      ) : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(ch.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" onClick={() => removeChannel(ch.id)}>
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

export default ChannelManager;
