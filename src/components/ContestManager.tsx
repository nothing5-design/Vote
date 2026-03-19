import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";

interface Contest {
  id: string;
  name: string;
  description: string | null;
  required_channel: string | null;
  is_active: boolean;
  multi_vote_detection: boolean;
  created_at: string;
}

interface Contestant {
  id: string;
  contest_id: string;
  name: string;
  description: string | null;
}

interface Props {
  contests: Contest[];
  contestants: Contestant[];
  onRefresh: () => void;
}

const ContestManager = ({ contests, contestants, onRefresh }: Props) => {
  const [newContest, setNewContest] = useState({ name: "", description: "", required_channel: "" });
  const [newContestant, setNewContestant] = useState<Record<string, { name: string; description: string }>>({});

  const createContest = async () => {
    if (!newContest.name.trim()) {
      toast.error("Contest name is required");
      return;
    }
    const { error } = await supabase.from("contests").insert({
      name: newContest.name.trim(),
      description: newContest.description.trim() || null,
      required_channel: newContest.required_channel.trim() || null,
    });
    if (error) {
      toast.error("Failed to create contest");
    } else {
      toast.success("Contest created!");
      setNewContest({ name: "", description: "", required_channel: "" });
      onRefresh();
    }
  };

  const toggleContest = async (id: string, isActive: boolean) => {
    await supabase.from("contests").update({ is_active: !isActive }).eq("id", id);
    onRefresh();
  };

  const deleteContest = async (id: string) => {
    await supabase.from("contests").delete().eq("id", id);
    toast.success("Contest deleted");
    onRefresh();
  };

  const addContestant = async (contestId: string) => {
    const data = newContestant[contestId];
    if (!data?.name.trim()) {
      toast.error("Contestant name required");
      return;
    }
    const { error } = await supabase.from("contestants").insert({
      contest_id: contestId,
      name: data.name.trim(),
      description: data.description.trim() || null,
    });
    if (error) {
      toast.error("Failed to add contestant");
    } else {
      toast.success("Contestant added!");
      setNewContestant((prev) => ({ ...prev, [contestId]: { name: "", description: "" } }));
      onRefresh();
    }
  };

  const deleteContestant = async (id: string) => {
    await supabase.from("contestants").delete().eq("id", id);
    toast.success("Contestant removed");
    onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Create Contest */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Plus className="w-4 h-4" /> New Contest
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                placeholder="Best Singer 2026"
                value={newContest.name}
                onChange={(e) => setNewContest((p) => ({ ...p, name: e.target.value }))}
              />
            </div>
            <div>
              <Label htmlFor="desc">Description</Label>
              <Input
                id="desc"
                placeholder="Vote for your favorite singer"
                value={newContest.description}
                onChange={(e) => setNewContest((p) => ({ ...p, description: e.target.value }))}
              />
            </div>
            <div>
              <Label htmlFor="channel">Required Channel (optional)</Label>
              <Input
                id="channel"
                placeholder="@mychannel"
                value={newContest.required_channel}
                onChange={(e) => setNewContest((p) => ({ ...p, required_channel: e.target.value }))}
              />
            </div>
          </div>
          <Button onClick={createContest}>Create Contest</Button>
        </CardContent>
      </Card>

      {/* Existing Contests */}
      {contests.map((contest) => {
        const contestContestants = contestants.filter((c) => c.contest_id === contest.id);
        const cd = newContestant[contest.id] || { name: "", description: "" };

        return (
          <Card key={contest.id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <CardTitle className="text-base">{contest.name}</CardTitle>
                  <Badge variant={contest.is_active ? "default" : "secondary"}>
                    {contest.is_active ? "Active" : "Inactive"}
                  </Badge>
                  {contest.required_channel && (
                    <Badge variant="outline" className="text-xs">
                      Channel: {contest.required_channel}
                    </Badge>
                  )}
                  {contest.multi_vote_detection && (
                    <Badge variant="outline" className="text-xs border-primary text-primary">
                      🛡 IP Detection
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Label htmlFor={`mvd-${contest.id}`} className="text-xs">IP Detection</Label>
                    <Switch
                      id={`mvd-${contest.id}`}
                      checked={contest.multi_vote_detection}
                      onCheckedChange={async () => {
                        await supabase.from("contests").update({ multi_vote_detection: !contest.multi_vote_detection }).eq("id", contest.id);
                        onRefresh();
                      }}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Label htmlFor={`toggle-${contest.id}`} className="text-xs">Active</Label>
                    <Switch
                      id={`toggle-${contest.id}`}
                      checked={contest.is_active}
                      onCheckedChange={() => toggleContest(contest.id, contest.is_active)}
                    />
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => deleteContest(contest.id)}>
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                </div>
              </div>
              {contest.description && (
                <p className="text-sm text-muted-foreground">{contest.description}</p>
              )}
              <p className="text-xs text-muted-foreground font-mono">
                Bot command: /vote_{contest.id.split("-")[0]}
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Users className="w-4 h-4" />
                Contestants ({contestContestants.length})
              </div>

              {contestContestants.map((c) => (
                <div key={c.id} className="flex items-center justify-between py-2 px-3 bg-muted rounded-lg">
                  <div>
                    <span className="font-medium text-sm">{c.name}</span>
                    {c.description && (
                      <span className="text-xs text-muted-foreground ml-2">{c.description}</span>
                    )}
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => deleteContestant(c.id)}>
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              ))}

              <div className="flex gap-2">
                <Input
                  placeholder="Contestant name"
                  value={cd.name}
                  onChange={(e) =>
                    setNewContestant((prev) => ({
                      ...prev,
                      [contest.id]: { ...cd, name: e.target.value },
                    }))
                  }
                  className="flex-1"
                />
                <Input
                  placeholder="Description (optional)"
                  value={cd.description}
                  onChange={(e) =>
                    setNewContestant((prev) => ({
                      ...prev,
                      [contest.id]: { ...cd, description: e.target.value },
                    }))
                  }
                  className="flex-1"
                />
                <Button size="sm" onClick={() => addContestant(contest.id)}>
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}

      {contests.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          No contests yet. Create one above!
        </div>
      )}
    </div>
  );
};

export default ContestManager;
