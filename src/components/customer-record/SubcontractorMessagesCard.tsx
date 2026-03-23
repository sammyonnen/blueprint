import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageSquare, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO } from "date-fns";

interface SubcontractorMessagesCardProps {
  projectId: string;
  customerId: string;
  customerName: string;
  eventId?: string;
}

interface ProjectMessage {
  id: string;
  content: string;
  created_at: string;
  author_type: string;
  author_id: string | null;
  author_name: string;
}

export function SubcontractorMessagesCard({ projectId, customerId, customerName, eventId }: SubcontractorMessagesCardProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [messages, setMessages] = useState<ProjectMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMessages();

    // Realtime subscription
    const channel = supabase
      .channel(`sub-messages-${projectId}-${eventId || 'all'}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'project_messages',
        filter: `project_id=eq.${projectId}`,
      }, async (payload) => {
        const msg = payload.new as any;
        // If filtering by event, only show messages for this event
        if (eventId && msg.event_id && msg.event_id !== eventId) return;
        if (msg.is_visible_to_subcontractor) {
          let authorName = 'Unknown';
          if (msg.author_id) {
            const { data: profile } = await supabase
              .from('profiles')
              .select('first_name, last_name')
              .eq('id', msg.author_id)
              .single();
            if (profile) authorName = `${profile.first_name || ''} ${profile.last_name || ''}`.trim();
          }
          setMessages(prev => {
            if (prev.some(m => m.id === msg.id)) return prev;
            return [...prev, { ...msg, author_name: authorName }];
          });
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [projectId, eventId]);

  const fetchMessages = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('project_messages')
        .select('*')
        .eq('project_id', projectId)
        .eq('is_visible_to_subcontractor', true)
        .order('created_at', { ascending: true });

      // If eventId provided, filter by it (also include messages with null event_id for backwards compat)
      if (eventId) {
        query = query.or(`event_id.eq.${eventId},event_id.is.null`);
      }

      const { data: msgs } = await query;

      const authorIds = [...new Set((msgs || []).map(m => m.author_id).filter(Boolean))] as string[];
      let profilesMap: Record<string, string> = {};
      if (authorIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, first_name, last_name')
          .in('id', authorIds);
        for (const p of profiles || []) {
          profilesMap[p.id] = `${p.first_name || ''} ${p.last_name || ''}`.trim() || 'Unknown';
        }
      }

      setMessages((msgs || []).map(m => ({
        id: m.id,
        content: m.content,
        created_at: m.created_at,
        author_type: m.author_type,
        author_id: m.author_id,
        author_name: m.author_id ? (profilesMap[m.author_id] || 'Unknown') : 'Unknown',
      })));
    } catch (error) {
      console.error('Error fetching sub messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async () => {
    if (!newMessage.trim() || !user) return;
    setSending(true);
    try {
      const { error } = await supabase
        .from('project_messages')
        .insert({
          project_id: projectId,
          author_id: user.id,
          author_type: 'internal',
          content: newMessage.trim(),
          is_visible_to_subcontractor: true,
          ...(eventId ? { event_id: eventId } : {}),
        });

      if (error) throw error;
      setNewMessage("");
      // Realtime will pick it up, but also refetch
      fetchMessages();
    } catch {
      toast({ title: "Error sending message", variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2 pt-3 px-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <MessageSquare className="w-4 h-4" />
          Subcontractor Messages
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-3 space-y-3">
        <ScrollArea className="h-[250px] pr-2 border rounded-lg p-2">
          {loading ? (
            <p className="text-muted-foreground text-xs animate-pulse p-2">Loading...</p>
          ) : messages.length === 0 ? (
            <p className="text-muted-foreground text-xs p-2">No messages with subcontractor yet.</p>
          ) : (
            <div className="space-y-2">
              {[...messages].reverse().map((msg) => (
                <div
                  key={msg.id}
                  className={`p-2 rounded-lg text-sm ${
                    msg.author_type === 'subcontractor'
                      ? 'bg-valoa-orange/10 mr-6'
                      : 'bg-muted/50 ml-6'
                  }`}
                >
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-xs font-medium">
                      {msg.author_name}
                      {msg.author_type === 'subcontractor' && (
                        <span className="text-muted-foreground ml-1">(Sub)</span>
                      )}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {format(parseISO(msg.created_at), "MMM d, h:mm a")}
                    </span>
                  </div>
                  <p className="text-xs whitespace-pre-wrap">{msg.content}</p>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>

        <div className="flex gap-2">
          <Textarea
            placeholder="Message subcontractor..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            className="min-h-[50px] text-sm"
          />
          <Button
            onClick={handleSend}
            disabled={!newMessage.trim() || sending}
            className="gradient-valoa"
          >
            <Send className="w-3 h-3" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
