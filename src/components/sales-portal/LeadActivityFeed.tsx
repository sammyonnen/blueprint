import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, Phone, Send, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO } from "date-fns";

interface LeadActivityFeedProps {
  customerId: string;
}

interface ActivityEntry {
  id: string;
  activity_type: string;
  content: string;
  created_at: string;
  metadata: any;
  user_id: string | null;
  profile?: { first_name: string | null; last_name: string | null; email: string } | null;
}

export function LeadActivityFeed({ customerId }: LeadActivityFeedProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [newNote, setNewNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loggingCall, setLoggingCall] = useState(false);

  const fetchActivities = async () => {
    const { data } = await supabase
      .from("activities")
      .select("id, activity_type, content, created_at, metadata, user_id")
      .eq("customer_id", customerId)
      .in("activity_type", ["lead_note", "call_attempt"])
      .order("created_at", { ascending: false });

    if (data && data.length > 0) {
      // Fetch profiles for user_ids
      const userIds = [...new Set(data.map(a => a.user_id).filter(Boolean))] as string[];
      let profileMap: Record<string, { first_name: string | null; last_name: string | null; email: string }> = {};
      if (userIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, first_name, last_name, email")
          .in("id", userIds);
        (profiles || []).forEach(p => {
          profileMap[p.id] = p;
        });
      }
      setActivities(data.map(a => ({ ...a, profile: a.user_id ? profileMap[a.user_id] || null : null })));
    } else {
      setActivities([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchActivities();
  }, [customerId]);

  const handleAddNote = async () => {
    if (!newNote.trim() || !user) return;
    setSubmitting(true);
    try {
      const { error } = await supabase.from("activities").insert({
        customer_id: customerId,
        user_id: user.id,
        activity_type: "lead_note",
        content: newNote.trim(),
      });
      if (error) throw error;
      setNewNote("");
      toast({ title: "Note added" });
      await fetchActivities();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogCallAttempt = async () => {
    if (!user) return;
    setLoggingCall(true);
    try {
      const { error } = await supabase.from("activities").insert({
        customer_id: customerId,
        user_id: user.id,
        activity_type: "call_attempt",
        content: "Call attempt logged",
      });
      if (error) throw error;
      toast({ title: "Call attempt logged" });
      await fetchActivities();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoggingCall(false);
    }
  };

  const getAuthorName = (entry: ActivityEntry) => {
    if (entry.profile) {
      const name = [entry.profile.first_name, entry.profile.last_name].filter(Boolean).join(" ");
      return name || entry.profile.email;
    }
    return "System";
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-primary" /> Activity Feed
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Add note input */}
        <div className="flex gap-2">
          <Textarea
            value={newNote}
            onChange={e => setNewNote(e.target.value)}
            placeholder="Add a note..."
            rows={2}
            className="flex-1"
            onKeyDown={e => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleAddNote();
              }
            }}
          />
          <div className="flex flex-col gap-2">
            <Button
              size="sm"
              onClick={handleAddNote}
              disabled={submitting || !newNote.trim()}
              className="gap-1"
            >
              {submitting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
              Note
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={handleLogCallAttempt}
              disabled={loggingCall}
              className="gap-1"
            >
              {loggingCall ? <Loader2 className="w-3 h-3 animate-spin" /> : <Phone className="w-3 h-3" />}
              Call
            </Button>
          </div>
        </div>

        {/* Activity list */}
        <ScrollArea className="max-h-[300px]">
          {loading ? (
            <div className="flex justify-center py-4">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : activities.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No activity yet</p>
          ) : (
            <div className="space-y-3">
              {activities.map(entry => (
                <div key={entry.id} className="flex gap-3 p-3 rounded-lg bg-muted/30">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                    entry.activity_type === "call_attempt" ? "bg-green-500/20" : "bg-primary/20"
                  }`}>
                    {entry.activity_type === "call_attempt" ? (
                      <Phone className="w-4 h-4 text-green-400" />
                    ) : (
                      <MessageSquare className="w-4 h-4 text-primary" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium">{getAuthorName(entry)}</span>
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                        {entry.activity_type === "call_attempt" ? "Call Attempt" : "Note"}
                      </Badge>
                    </div>
                    {entry.activity_type !== "call_attempt" && (
                      <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">{entry.content}</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      {format(parseISO(entry.created_at), "MMM d, yyyy 'at' h:mm a")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
