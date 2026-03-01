import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { 
  Search, 
  ChevronRight,
  MapPin,
  Zap
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SubPortalProjectDetail } from "./SubPortalProjectDetail";

interface SubPortalProjectsProps {
  subcontractorCompanyId: string;
}

interface EventWithProject {
  id: string;
  event_type: string;
  status: string;
  scheduled_start: string;
  scheduled_end: string;
  project_id: string;
  customer_name: string;
  address: string;
  city: string | null;
  state: string | null;
  system_size: number | null;
  panel_name: string | null;
}

const STATUS_ORDER = ['Scheduled', 'In Progress', 'Ready for Inspection', 'Inspection Passed', 'Correction Required'];
const EVENT_TYPE_ORDER = ['Install', 'Service', 'Site Survey', 'Correction', 'Inspection'];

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

const STATUS_COLORS: Record<string, string> = {
  'Scheduled': 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  'In Progress': 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  'Ready for Inspection': 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  'Inspection Passed': 'bg-green-500/20 text-green-400 border-green-500/30',
  'Correction Required': 'bg-red-500/20 text-red-400 border-red-500/30',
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

export function SubPortalProjects({ subcontractorCompanyId }: SubPortalProjectsProps) {
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<EventWithProject[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  useEffect(() => {
    fetchEvents();
  }, [subcontractorCompanyId]);

  const fetchEvents = async () => {
    setLoading(true);
    try {
      // Get events assigned to this subcontractor company
      const { data: eventData, error: eventError } = await supabase
        .from('project_events')
        .select(`
          id, event_type, status, scheduled_start, scheduled_end, project_id,
          project:projects!inner(
            address, city, state, system_size, panel_name,
            customers!inner(first_name, last_name)
          )
        `)
        .eq('assigned_subcontractor_company_id', subcontractorCompanyId)
        .order('scheduled_start', { ascending: true });

      if (eventError) throw eventError;

      // Also get events from projects assigned to this subcontractor
      const { data: projectEventData, error: projectEventError } = await supabase
        .from('project_events')
        .select(`
          id, event_type, status, scheduled_start, scheduled_end, project_id,
          project:projects!inner(
            address, city, state, system_size, panel_name, assigned_subcontractor_id,
            customers!inner(first_name, last_name)
          )
        `)
        .eq('project.assigned_subcontractor_id', subcontractorCompanyId)
        .order('scheduled_start', { ascending: true });

      // Merge and deduplicate
      const allEvents = [...(eventData || []), ...(projectEventError ? [] : projectEventData || [])];
      const seen = new Set<string>();
      const deduped: EventWithProject[] = [];

      for (const e of allEvents) {
        if (seen.has(e.id)) continue;
        seen.add(e.id);
        const proj = Array.isArray(e.project) ? e.project[0] : e.project;
        const cust = proj?.customers;
        const custObj = Array.isArray(cust) ? cust[0] : cust;
        deduped.push({
          id: e.id,
          event_type: e.event_type,
          status: e.status || 'Scheduled',
          scheduled_start: e.scheduled_start,
          scheduled_end: e.scheduled_end,
          project_id: e.project_id,
          customer_name: custObj ? `${custObj.first_name} ${custObj.last_name}` : 'Unknown',
          address: proj?.address || '',
          city: proj?.city,
          state: proj?.state,
          system_size: proj?.system_size,
          panel_name: proj?.panel_name,
        });
      }

      setEvents(deduped);
    } catch (error) {
      console.error('Error fetching events:', error);
    } finally {
      setLoading(false);
    }
  };

  const filtered = events.filter(e => {
    const term = searchTerm.toLowerCase();
    return !term || 
      e.customer_name.toLowerCase().includes(term) ||
      e.address.toLowerCase().includes(term) ||
      (e.city || '').toLowerCase().includes(term);
  });

  // Group by event type, then by status
  const grouped: Record<string, Record<string, EventWithProject[]>> = {};
  for (const e of filtered) {
    const type = normalizeEventType(e.event_type);
    if (!grouped[type]) grouped[type] = {};
    const status = e.status || 'Scheduled';
    if (!grouped[type][status]) grouped[type][status] = [];
    grouped[type][status].push(e);
  }

  if (selectedProjectId) {
    return (
      <SubPortalProjectDetail 
        projectId={selectedProjectId}
        subcontractorCompanyId={subcontractorCompanyId}
        onBack={() => {
          setSelectedProjectId(null);
          fetchEvents();
        }}
      />
    );
  }

  if (loading) {
    return (
      <div className="p-4 md:p-6">
        <div className="animate-pulse text-muted-foreground">Loading projects...</div>
      </div>
    );
  }

  return (
    <div className="p-3 md:p-6 space-y-4 w-full max-w-full overflow-x-hidden box-border">
      <h2 className="text-xl md:text-2xl font-bold text-foreground">Projects</h2>

      <div className="relative w-full max-w-full">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search by customer or address..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10 w-full"
        />
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-muted-foreground">No projects found.</p>
          </CardContent>
        </Card>
      ) : (
        EVENT_TYPE_ORDER.filter(type => grouped[type]).map(type => (
          <div key={type} className="space-y-3">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Badge className={`${EVENT_TYPE_COLORS[type] || 'bg-muted'} px-3 py-1`}>
                {type}
              </Badge>
              <span className="text-muted-foreground text-sm font-normal">
                ({Object.values(grouped[type]).flat().length})
              </span>
            </h3>

            {STATUS_ORDER.filter(status => grouped[type][status]).map(status => (
              <div key={status} className="space-y-2 ml-2">
                <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full inline-block ${
                    status === 'Scheduled' ? 'bg-blue-500' :
                    status === 'In Progress' ? 'bg-yellow-500' :
                    status === 'Ready for Inspection' ? 'bg-emerald-500' :
                    status === 'Inspection Passed' ? 'bg-green-500' :
                    'bg-red-500'
                  }`} />
                  {status} ({grouped[type][status].length})
                </p>

                {grouped[type][status].map((event) => (
                  <Card
                    key={event.id}
                    className="cursor-pointer hover:border-valoa-orange/50 transition-colors ml-4"
                    onClick={() => setSelectedProjectId(event.project_id)}
                  >
                    <CardContent className="p-3">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="flex-1 min-w-0 space-y-1">
                          <p className="font-semibold text-foreground text-sm truncate">
                            {event.customer_name}
                          </p>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground min-w-0">
                            <MapPin className="w-3 h-3 flex-shrink-0" />
                            <span className="truncate">{event.address}{event.city ? `, ${event.city}` : ''}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            {event.system_size && (
                              <Badge variant="outline" className="gap-0.5 text-[10px] px-1 py-0 h-5">
                                <Zap className="w-2.5 h-2.5" />
                                {event.system_size}kW
                              </Badge>
                            )}
                            {event.panel_name && (
                              <Badge variant="outline" className="text-[10px] px-1 py-0 h-5">
                                {event.panel_name}
                              </Badge>
                            )}
                            <Badge className={`${EVENT_TYPE_COLORS[event.event_type] || 'bg-muted'} text-[10px] px-1 py-0 h-5`}>
                              {normalizeEventType(event.event_type)}
                            </Badge>
                            <Badge variant="outline" className={`${STATUS_COLORS[event.status] || ''} text-[10px] px-1 py-0 h-5`}>
                              {event.status}
                            </Badge>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ))}
          </div>
        ))
      )}
    </div>
  );
}
