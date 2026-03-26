import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { 
  Search, 
  ChevronRight,
  MapPin,
  Calendar,
  CheckCircle2
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SubPortalProjectDetail } from "./SubPortalProjectDetail";
import { format, parseISO } from "date-fns";

interface SubPortalCompletedProps {
  subcontractorCompanyId: string;
}

interface CompletedEvent {
  id: string;
  event_type: string;
  status: string;
  scheduled_start: string;
  project_id: string;
  customer_name: string;
  address: string;
  city: string | null;
}

const EVENT_TYPE_COLORS: Record<string, string> = {
  'Install': 'bg-valoa-teal text-white',
  'install': 'bg-valoa-teal text-white',
  'Site Survey': 'bg-valoa-gold text-black',
  'site_survey': 'bg-valoa-gold text-black',
  'Service': 'bg-blue-500 text-white',
  'service': 'bg-blue-500 text-white',
  'Correction': 'bg-red-500 text-white',
  'correction': 'bg-red-500 text-white',
  'Inspection': 'bg-purple-500 text-white',
  'inspection': 'bg-purple-500 text-white',
};

function normalizeEventType(type: string): string {
  const map: Record<string, string> = {
    'install': 'Install',
    'site_survey': 'Site Survey',
    'service': 'Service',
    'correction': 'Correction',
    'inspection': 'Inspection',
  };
  return map[type.toLowerCase()] || type;
}

export function SubPortalCompleted({ subcontractorCompanyId }: SubPortalCompletedProps) {
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<CompletedEvent[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTarget, setSelectedTarget] = useState<{ projectId: string; eventId: string } | null>(null);

  useEffect(() => {
    fetchCompleted();
  }, [subcontractorCompanyId]);

  const fetchCompleted = async () => {
    setLoading(true);
    try {
      // Fetch events marked as sub_completed OR with a status containing "Complete"/"Passed"
      const { data: eventData } = await supabase
        .from('project_events')
        .select(`
          id, event_type, status, scheduled_start, project_id,
          project:projects!inner(
            address, city, state,
            customers!inner(first_name, last_name)
          )
        `)
        .eq('assigned_subcontractor_company_id', subcontractorCompanyId)
        .order('scheduled_start', { ascending: false });

      const { data: projectEventData } = await supabase
        .from('project_events')
        .select(`
          id, event_type, status, scheduled_start, project_id,
          project:projects!inner(
            address, city, state, assigned_subcontractor_id,
            customers!inner(first_name, last_name)
          )
        `)
        .eq('project.assigned_subcontractor_id', subcontractorCompanyId)
        .order('scheduled_start', { ascending: false });

      const isComplete = (e: any) => 
        e.is_sub_completed || 
        (e.status && (e.status.toLowerCase().includes('complete') || e.status.toLowerCase().includes('passed')));

      const allEvents = [...(eventData || []), ...(projectEventData || [])];
      const seen = new Set<string>();
      const deduped: CompletedEvent[] = [];

      for (const e of allEvents) {
        if (seen.has(e.id)) continue;
        if (!isComplete(e)) continue; // Only include completed events
        seen.add(e.id);
        const proj = Array.isArray(e.project) ? e.project[0] : e.project;
        const cust = proj?.customers;
        const custObj = Array.isArray(cust) ? cust[0] : cust;
        deduped.push({
          id: e.id,
          event_type: e.event_type,
          status: e.status || 'Complete',
          scheduled_start: e.scheduled_start,
          project_id: e.project_id,
          customer_name: custObj ? `${custObj.first_name} ${custObj.last_name}` : 'Unknown',
          address: proj?.address || '',
          city: proj?.city,
        });
      }

      setEvents(deduped);
    } catch (error) {
      console.error('Error fetching completed:', error);
    } finally {
      setLoading(false);
    }
  };

  const filtered = events.filter(e => {
    const term = searchTerm.toLowerCase();
    return !term || 
      e.customer_name.toLowerCase().includes(term) ||
      e.address.toLowerCase().includes(term);
  });

  if (selectedTarget) {
    return (
      <SubPortalProjectDetail 
        projectId={selectedTarget.projectId}
        subcontractorCompanyId={subcontractorCompanyId}
        initialEventId={selectedTarget.eventId}
        onBack={() => {
          setSelectedTarget(null);
          fetchCompleted();
        }}
      />
    );
  }

  if (loading) {
    return <div className="p-4 md:p-6"><div className="animate-pulse text-muted-foreground">Loading completed...</div></div>;
  }

  return (
    <div className="p-3 md:p-6 space-y-4 w-full max-w-full overflow-x-hidden box-border">
      <h2 className="text-xl md:text-2xl font-bold text-foreground flex items-center gap-2">
        <CheckCircle2 className="w-6 h-6 text-green-500" />
        Completed
      </h2>

      <div className="relative w-full max-w-full">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10 w-full"
        />
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-muted-foreground">No completed projects.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((event) => (
            <Card
              key={event.id}
              className="cursor-pointer hover:border-valoa-orange/50 transition-colors"
              onClick={() => setSelectedTarget({ projectId: event.project_id, eventId: event.id })}
            >
              <CardContent className="p-3">
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="font-semibold text-foreground text-sm truncate">{event.customer_name}</p>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="w-3 h-3 flex-shrink-0" />
                      <span className="truncate">{event.address}{event.city ? `, ${event.city}` : ''}</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Calendar className="w-3 h-3 flex-shrink-0" />
                      <span>{format(parseISO(event.scheduled_start), "MMM d, yyyy")}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Badge className={`${EVENT_TYPE_COLORS[event.event_type] || 'bg-muted'} text-[10px] px-1 py-0 h-5`}>
                        {normalizeEventType(event.event_type)}
                      </Badge>
                      <Badge className="bg-green-500/20 text-green-400 border-green-500/30 text-[10px] px-1 py-0 h-5">
                        <CheckCircle2 className="w-2.5 h-2.5 mr-0.5" /> Completed
                      </Badge>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
