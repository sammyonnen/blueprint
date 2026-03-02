import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AtSign, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";

interface Mention {
  id: string;
  content: string;
  created_at: string;
  project_id: string | null;
  customer_id: string | null;
  customer?: { id: string; first_name: string; last_name: string } | null;
}

export function MentionsCard() {
  const { user, profile } = useAuth();
  const [mentions, setMentions] = useState<Mention[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !profile) return;

    const fetchMentions = async () => {
      setLoading(true);
      try {
        // Build mention patterns to search for
        const patterns: string[] = [];
        const displayName = [profile.first_name, profile.last_name].filter(Boolean).join(" ");
        if (displayName) patterns.push(`@${displayName}`);
        if (profile.email) patterns.push(`@${profile.email}`);
        if (profile.first_name) patterns.push(`@${profile.first_name}`);

        if (patterns.length === 0) {
          setMentions([]);
          setLoading(false);
          return;
        }

        // Query activities of type 'comment' that contain mention patterns
        const { data, error } = await supabase
          .from("activities")
          .select(`
            id, content, created_at, project_id, customer_id,
            customer:customers(id, first_name, last_name)
          `)
          .in("activity_type", ["comment", "note"])
          .order("created_at", { ascending: false })
          .limit(50);

        if (error) throw error;

        // Client-side filter for mentions
        const lowerPatterns = patterns.map((p) => p.toLowerCase());
        const filtered = (data || [])
          .filter((a: any) =>
            lowerPatterns.some((p) => (a.content || "").toLowerCase().includes(p))
          )
          .slice(0, 10)
          .map((a: any) => ({
            ...a,
            customer: Array.isArray(a.customer) ? a.customer[0] : a.customer,
          }));

        setMentions(filtered);
      } catch (err) {
        console.error("Error fetching mentions:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchMentions();
  }, [user, profile]);

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <AtSign className="w-5 h-5 text-valoa-gold" />
          Mentions
          {!loading && <Badge variant="secondary" className="ml-auto">{mentions.length}</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : mentions.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">No recent mentions</p>
        ) : (
          <div className="space-y-2 max-h-[300px] overflow-y-auto">
            {mentions.map((m) => (
              <Link
                key={m.id}
                to={m.customer_id ? `/customers/${m.customer_id}` : "#"}
                className="block p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
              >
                <p className="text-sm line-clamp-2">{m.content}</p>
                <div className="flex items-center justify-between mt-1.5">
                  {m.customer && (
                    <span className="text-xs font-medium text-valoa-teal">
                      {m.customer.first_name} {m.customer.last_name}
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {format(new Date(m.created_at), "MMM d, h:mm a")}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
