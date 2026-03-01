import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { X, CheckSquare, AtSign, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatDistanceToNow, format } from "date-fns";

interface NotificationItem {
  id: string;
  type: "task" | "mention";
  title: string;
  subtitle?: string;
  linkTo: string;
  timestamp: string;
}

interface NotificationPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NotificationPanel({ open, onOpenChange }: NotificationPanelProps) {
  const { user, profile } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!open || !user || !profile) return;

    const fetchNotifications = async () => {
      setLoading(true);
      const notifications: NotificationItem[] = [];

      // Fetch tasks
      const { data: tasks } = await supabase
        .from("project_tasks")
        .select("id, title, status, created_at, customer_id, customer:customers(id, first_name, last_name)")
        .eq("assigned_to_id", user.id)
        .in("status", ["open", "in_progress"])
        .order("created_at", { ascending: false })
        .limit(20);

      (tasks || []).forEach((t: any) => {
        const cust = Array.isArray(t.customer) ? t.customer[0] : t.customer;
        notifications.push({
          id: `task-${t.id}`,
          type: "task",
          title: t.title,
          subtitle: cust ? `${cust.first_name} ${cust.last_name}` : undefined,
          linkTo: t.customer_id ? `/customers/${t.customer_id}` : "#",
          timestamp: t.created_at,
        });
      });

      // Fetch mentions
      const patterns: string[] = [];
      const displayName = [profile.first_name, profile.last_name].filter(Boolean).join(" ");
      if (displayName) patterns.push(`@${displayName}`);
      if (profile.email) patterns.push(`@${profile.email}`);
      if (profile.first_name) patterns.push(`@${profile.first_name}`);

      if (patterns.length > 0) {
        const { data: activities } = await supabase
          .from("activities")
          .select("id, content, created_at, customer_id, customer:customers(id, first_name, last_name)")
          .eq("activity_type", "comment")
          .order("created_at", { ascending: false })
          .limit(50);

        const lowerPatterns = patterns.map((p) => p.toLowerCase());
        (activities || [])
          .filter((a: any) => lowerPatterns.some((p) => (a.content || "").toLowerCase().includes(p)))
          .slice(0, 15)
          .forEach((a: any) => {
            const cust = Array.isArray(a.customer) ? a.customer[0] : a.customer;
            notifications.push({
              id: `mention-${a.id}`,
              type: "mention",
              title: a.content.length > 80 ? a.content.slice(0, 80) + "…" : a.content,
              subtitle: cust ? `${cust.first_name} ${cust.last_name}` : undefined,
              linkTo: a.customer_id ? `/customers/${a.customer_id}` : "#",
              timestamp: a.created_at,
            });
          });
      }

      // Sort by timestamp descending
      notifications.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setItems(notifications);
      setLoading(false);
    };

    fetchNotifications();
  }, [open, user, profile]);

  const visibleItems = items.filter((i) => !dismissed.has(i.id));

  const dismiss = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDismissed((prev) => new Set(prev).add(id));
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:w-[400px] p-0">
        <SheetHeader className="p-4 pb-3 border-b border-border">
          <SheetTitle className="flex items-center justify-between">
            Notifications
            <Badge variant="secondary">{visibleItems.length}</Badge>
          </SheetTitle>
        </SheetHeader>

        <div className="overflow-y-auto h-[calc(100vh-80px)]">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : visibleItems.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-12">All caught up!</p>
          ) : (
            <div className="divide-y divide-border">
              {visibleItems.map((item) => (
                <Link
                  key={item.id}
                  to={item.linkTo}
                  onClick={() => onOpenChange(false)}
                  className="flex items-start gap-3 p-4 hover:bg-muted/50 transition-colors group"
                >
                  <div className="mt-0.5 shrink-0">
                    {item.type === "task" ? (
                      <CheckSquare className="w-4 h-4 text-valoa-teal" />
                    ) : (
                      <AtSign className="w-4 h-4 text-valoa-gold" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm line-clamp-2">{item.title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      {item.subtitle && (
                        <span className="text-xs font-medium text-muted-foreground">{item.subtitle}</span>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(item.timestamp), { addSuffix: true })}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6"
                    onClick={(e) => dismiss(item.id, e)}
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              ))}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
