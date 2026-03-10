import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Inbox, Send, ArrowLeft, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO } from "date-fns";

interface SubPortalInboxProps {
  subcontractorCompanyId: string;
}

interface InboxThread {
  project_id: string;
  customer_name: string;
  address: string;
  latest_message: string;
  latest_at: string;
  sender_name: string;
  sender_type: string;
  unread_count: number;
}

interface ThreadMessage {
  id: string;
  content: string;
  created_at: string;
  author_type: string;
  author_name: string;
}

export function SubPortalInbox({ subcontractorCompanyId }: SubPortalInboxProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [threads, setThreads] = useState<InboxThread[]>([]);
  const [selectedThread, setSelectedThread] = useState<InboxThread | null>(null);
  const [threadMessages, setThreadMessages] = useState<ThreadMessage[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    fetchThreads();
  }, [subcontractorCompanyId]);

  const fetchThreads = async () => {
    setLoading(true);
    try {
      // Get all projects for this subcontractor
      const { data: projectsData } = await supabase
        .from('projects')
        .select('id, address, city, state, customers!inner(first_name, last_name)')
        .eq('assigned_subcontractor_id', subcontractorCompanyId);

      const { data: eventProjects } = await supabase
        .from('project_events')
        .select('project_id, project:projects!inner(id, address, city, state, customers!inner(first_name, last_name))')
        .eq('assigned_subcontractor_company_id', subcontractorCompanyId);

      const projectMap = new Map<string, { id: string; customer_name: string; address: string }>();
      
      for (const p of projectsData || []) {
        const cust = Array.isArray(p.customers) ? p.customers[0] : p.customers;
        projectMap.set(p.id, {
          id: p.id,
          customer_name: cust ? `${cust.first_name} ${cust.last_name}` : 'Unknown',
          address: [p.address, p.city, p.state].filter(Boolean).join(', '),
        });
      }

      for (const e of eventProjects || []) {
        const proj = Array.isArray(e.project) ? e.project[0] : e.project;
        if (proj && !projectMap.has(proj.id)) {
          const cust = Array.isArray(proj.customers) ? proj.customers[0] : proj.customers;
          projectMap.set(proj.id, {
            id: proj.id,
            customer_name: cust ? `${cust.first_name} ${cust.last_name}` : 'Unknown',
            address: [proj.address, proj.city, proj.state].filter(Boolean).join(', '),
          });
        }
      }

      const projectIds = Array.from(projectMap.keys());
      if (projectIds.length === 0) {
        setThreads([]);
        setLoading(false);
        return;
      }

      // Get messages for all projects
      const { data: messagesData } = await supabase
        .from('project_messages')
        .select('*')
        .in('project_id', projectIds)
        .eq('is_visible_to_subcontractor', true)
        .order('created_at', { ascending: false });

      // Get read timestamps for current user
      const { data: reads } = await supabase
        .from('subcontractor_message_reads')
        .select('project_id, last_read_at')
        .eq('user_id', user?.id || '')
        .in('project_id', projectIds);

      const readMap = new Map<string, string>();
      for (const r of reads || []) {
        readMap.set(r.project_id, r.last_read_at);
      }

      // Get author profiles
      const authorIds = [...new Set((messagesData || []).map(m => m.author_id).filter(Boolean))];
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

      // Group by project — only show latest message NOT from the current user
      const threadMap = new Map<string, InboxThread>();
      // Count unread per project (messages not from user, after last_read_at)
      const unreadCounts = new Map<string, number>();

      for (const msg of messagesData || []) {
        if (msg.author_id !== user?.id) {
          const lastRead = readMap.get(msg.project_id);
          if (!lastRead || new Date(msg.created_at) > new Date(lastRead)) {
            unreadCounts.set(msg.project_id, (unreadCounts.get(msg.project_id) || 0) + 1);
          }
        }

        if (msg.author_id === user?.id) continue;
        if (!threadMap.has(msg.project_id)) {
          const proj = projectMap.get(msg.project_id);
          if (!proj) continue;
          threadMap.set(msg.project_id, {
            project_id: msg.project_id,
            customer_name: proj.customer_name,
            address: proj.address,
            latest_message: msg.content,
            latest_at: msg.created_at,
            sender_name: msg.author_id ? (profilesMap[msg.author_id] || 'Unknown') : 'Unknown',
            sender_type: msg.author_type,
            unread_count: unreadCounts.get(msg.project_id) || 0,
          });
        }
      }

      // Update unread counts on already-built threads
      for (const [pid, thread] of threadMap) {
        thread.unread_count = unreadCounts.get(pid) || 0;
      }

      setThreads(Array.from(threadMap.values()).sort((a, b) => 
        new Date(b.latest_at).getTime() - new Date(a.latest_at).getTime()
      ));
    } catch (error) {
      console.error('Error fetching inbox:', error);
    } finally {
      setLoading(false);
    }
  };

  const markThreadAsRead = async (projectId: string) => {
    if (!user) return;
    const now = new Date().toISOString();

    // Upsert the read record
    const { data: existing } = await supabase
      .from('subcontractor_message_reads')
      .select('id')
      .eq('user_id', user.id)
      .eq('project_id', projectId)
      .maybeSingle();

    if (existing) {
      await supabase
        .from('subcontractor_message_reads')
        .update({ last_read_at: now })
        .eq('id', existing.id);
    } else {
      await supabase
        .from('subcontractor_message_reads')
        .insert({ user_id: user.id, project_id: projectId, last_read_at: now });
    }

    // Update local thread state
    setThreads(prev => prev.map(t => 
      t.project_id === projectId ? { ...t, unread_count: 0 } : t
    ));
  };

  const openThread = async (thread: InboxThread) => {
    setSelectedThread(thread);
    setLoadingThread(true);

    // Mark as read
    markThreadAsRead(thread.project_id);

    try {
      const { data: msgs } = await supabase
        .from('project_messages')
        .select('*')
        .eq('project_id', thread.project_id)
        .eq('is_visible_to_subcontractor', true)
        .order('created_at', { ascending: true });

      const authorIds = [...new Set((msgs || []).map(m => m.author_id).filter(Boolean))];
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

      setThreadMessages((msgs || []).map(m => ({
        id: m.id,
        content: m.content,
        created_at: m.created_at,
        author_type: m.author_type,
        author_name: m.author_id ? (profilesMap[m.author_id] || 'Unknown') : 'Unknown',
      })));
    } catch (error) {
      console.error('Error loading thread:', error);
    } finally {
      setLoadingThread(false);
    }
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !user || !selectedThread) return;
    setSending(true);
    try {
      const { data, error } = await supabase
        .from('project_messages')
        .insert({
          project_id: selectedThread.project_id,
          author_id: user.id,
          author_type: 'subcontractor',
          content: newMessage.trim(),
          is_visible_to_subcontractor: true,
        })
        .select()
        .single();

      if (error) throw error;

      const { data: profile } = await supabase
        .from('profiles')
        .select('first_name, last_name')
        .eq('id', user.id)
        .single();

      const authorName = profile ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim() : 'You';

      setThreadMessages(prev => [...prev, {
        id: data.id,
        content: data.content,
        created_at: data.created_at,
        author_type: 'subcontractor',
        author_name: authorName,
      }]);
      setNewMessage("");

      // Update read timestamp after sending
      markThreadAsRead(selectedThread.project_id);
    } catch {
      toast({ title: "Error sending message", variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  if (selectedThread) {
    return (
      <div className="p-3 md:p-6 space-y-4">
        <Button variant="ghost" onClick={() => { setSelectedThread(null); fetchThreads(); }}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Inbox
        </Button>

        <div>
          <h2 className="text-lg font-bold text-foreground">{selectedThread.customer_name}</h2>
          <p className="text-sm text-muted-foreground">{selectedThread.address}</p>
        </div>

        <Card>
          <CardContent className="p-4 space-y-3">
            <ScrollArea className="h-[400px] pr-2">
              {loadingThread ? (
                <p className="text-muted-foreground text-sm animate-pulse">Loading messages...</p>
              ) : threadMessages.length === 0 ? (
                <p className="text-muted-foreground text-sm">No messages yet.</p>
              ) : (
                <div className="space-y-3">
                  {threadMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`p-3 rounded-lg text-sm ${
                        msg.author_type === 'subcontractor'
                          ? 'bg-valoa-orange/10 ml-8'
                          : 'bg-muted/50 mr-8'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium">{msg.author_name}</span>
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

            <div className="flex gap-2 pt-2 border-t border-border">
              <Textarea
                placeholder="Type a message..."
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                className="min-h-[50px] text-sm"
              />
              <Button
                onClick={handleSendMessage}
                disabled={!newMessage.trim() || sending}
                className="gradient-valoa"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-4 md:p-6">
        <div className="animate-pulse text-muted-foreground">Loading inbox...</div>
      </div>
    );
  }

  return (
    <div className="p-3 md:p-6 space-y-4">
      <h2 className="text-xl md:text-2xl font-bold text-foreground flex items-center gap-2">
        <Inbox className="w-6 h-6" />
        Inbox
      </h2>

      {threads.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <Inbox className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No messages yet.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {threads.map((thread) => (
            <Card
              key={thread.project_id}
              className={`cursor-pointer hover:border-valoa-orange/50 transition-colors ${
                thread.unread_count > 0 ? 'border-valoa-orange/40 bg-valoa-orange/5' : ''
              }`}
              onClick={() => openThread(thread)}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      {thread.unread_count > 0 && (
                        <div className="w-2 h-2 rounded-full bg-valoa-orange flex-shrink-0" />
                      )}
                      <p className={`text-sm truncate ${
                        thread.unread_count > 0 ? 'font-bold text-foreground' : 'font-semibold text-foreground'
                      }`}>
                        {thread.customer_name}
                      </p>
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 flex-shrink-0">
                        {thread.sender_type === 'subcontractor' ? 'You' : 'Admin'}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{thread.address}</p>
                    <p className={`text-xs line-clamp-2 break-words whitespace-normal ${
                      thread.unread_count > 0 ? 'text-foreground font-medium' : 'text-muted-foreground'
                    }`}>
                      <span className="font-medium text-foreground">{thread.sender_name}:</span>{" "}
                      {thread.latest_message}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {format(parseISO(thread.latest_at), "MMM d, h:mm a")}
                    </span>
                    {thread.unread_count > 0 && (
                      <Badge className="bg-valoa-orange text-white text-[10px] px-1.5 py-0 min-w-[20px] h-5 flex items-center justify-center">
                        {thread.unread_count}
                      </Badge>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
