import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { format, startOfWeek, endOfWeek, parseISO } from "date-fns";

interface UpcomingEvent {
  id: string;
  event_type: string;
  scheduled_start: string;
  scheduled_end: string;
  status: string | null;
  notes: string | null;
  project_id: string;
  customer?: { id: string; first_name: string; last_name: string } | null;
}

const EVENT_TYPE_COLORS: Record<string, string> = {
  install: "bg-valoa-teal/20 text-valoa-teal",
  site_survey: "bg-valoa-gold/20 text-valoa-gold",
  service: "bg-valoa-orange/20 text-valoa-orange",
  inspection: "bg-valoa-mint/20 text-valoa-mint",
  correction: "bg-destructive/20 text-destructive",
};

function formatEventType(type: string) {
  return type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function UpcomingEventsCard() {
  const [events, setEvents] = useState<UpcomingEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchEvents = async () => {
      setLoading(true);
      try {
        const now = new Date();
        const weekStart = startOfWeek(now, { weekStartsOn: 1 });
        const weekEnd = endOfWeek(now, { weekStartsOn: 1 });

        const { data, error } = await supabase
          .from("project_events")
          .select(`
            id, event_type, scheduled_start, scheduled_end, status, notes, project_id,
            project:projects(customer_id, customer:customers(id, first_name, last_name))
          `)
          .gte("scheduled_start", weekStart.toISOString())
          .lte("scheduled_start", weekEnd.toISOString())
          .order("scheduled_start", { ascending: true })
          .limit(15);

        if (error) throw error;

        setEvents(
          (data || []).map((e: any) => {
            const project = Array.isArray(e.project) ? e.project[0] : e.project;
            const customer = project?.customer
              ? Array.isArray(project.customer) ? project.customer[0] : project.customer
              : null;
            return { ...e, project: undefined, customer };
          })
        );
      } catch (err) {
        console.error("Error fetching events:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchEvents();
  }, []);

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Calendar className="w-5 h-5 text-valoa-mint" />
          This Week
          {!loading && <Badge variant="secondary" className="ml-auto">{events.length}</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : events.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">No events this week</p>
        ) : (
          <div className="space-y-2 max-h-[300px] overflow-y-auto">
            {events.map((event) => (
              <Link
                key={event.id}
                to={event.customer ? `/customers/${event.customer.id}` : "#"}
                className="block p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={EVENT_TYPE_COLORS[event.event_type] || ""}>
                        {formatEventType(event.event_type)}
                      </Badge>
                      {event.status && event.status !== "Scheduled" && (
                        <Badge variant="secondary" className="text-xs">{event.status}</Badge>
                      )}
                    </div>
                    {event.customer && (
                      <p className="text-sm font-medium mt-1">
                        {event.customer.first_name} {event.customer.last_name}
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {format(parseISO(event.scheduled_start), "EEE, MMM d")}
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
