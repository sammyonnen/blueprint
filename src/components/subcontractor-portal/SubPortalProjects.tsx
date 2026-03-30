import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Search, 
  ChevronRight,
  MapPin,
  Calendar,
  Shield,
  ArrowUpDown
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SubPortalProjectDetail } from "./SubPortalProjectDetail";
import { format, parseISO } from "date-fns";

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
  inspection_required: boolean;
  is_sub_completed: boolean;
  created_at: string;
}

const STATUS_ORDER = ['Scheduled', 'In Progress', 'Install Complete', 'Inspection Passed', 'Correction Required'];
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
  'Install Complete': 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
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

function normalizeStatus(status: string): string {
  if (status === 'Ready for Inspection') return 'Install Complete';
  return status;
}

type SortOption = 'scheduled_asc' | 'scheduled_desc' | 'created_asc' | 'created_desc';

export function SubPortalProjects({ subcontractorCompanyId }: SubPortalProjectsProps) {
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<EventWithProject[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProject, setSelectedProject] = useState<{ projectId: string; eventId: string } | null>(null);
  const [filterType, setFilterType] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortOption>("scheduled_asc");
  const [acceptedProjectIds, setAcceptedProjectIds] = useState<Set<string>>(new Set());
  const [acceptedEventIds, setAcceptedEventIds] = useState<Set<string>>(new Set());
  const [rejectedOnlyEventIds, setRejectedOnlyEventIds] = useState<Set<string>>(new Set());
  const [eventsWithProposals, setEventsWithProposals] = useState<Set<string>>(new Set());
  const [projectsWithProposals, setProjectsWithProposals] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchEvents();
    fetchAcceptedProjects();
  }, [subcontractorCompanyId]);

  const fetchAcceptedProjects = async () => {
    try {
      const { data: proposals } = await supabase
        .from('pay_proposals')
        .select('project_id, status, effective_event_id')
        .eq('assigned_subcontractor_company_id', subcontractorCompanyId);

      if (proposals) {
        const withProposals = new Set(proposals.map(p => p.project_id));
        // Event-level sets
        const acceptedEvents = new Set<string>();
        const eventsWithAny = new Set<string>();
        // Project-level fallback for legacy proposals without effective_event_id
        const acceptedProjects = new Set<string>();

        for (const p of proposals) {
          if (p.effective_event_id) {
            eventsWithAny.add(p.effective_event_id);
            if (p.status === 'Accepted') {
              acceptedEvents.add(p.effective_event_id);
            }
          } else {
            // Legacy proposal without event link — fall back to project-level
            if (p.status === 'Accepted') {
              acceptedProjects.add(p.project_id);
            }
          }
        }

        // Build rejected-only event set
        const rejectedOnly = new Set<string>();
        // Group proposals by event
        const eventProposalMap = new Map<string, string[]>();
        for (const p of proposals) {
          if (p.effective_event_id) {
            const statuses = eventProposalMap.get(p.effective_event_id) || [];
            statuses.push(p.status);
            eventProposalMap.set(p.effective_event_id, statuses);
          }
        }
        for (const [eventId, statuses] of eventProposalMap) {
          if (statuses.every(s => s === 'Rejected')) {
            rejectedOnly.add(eventId);
          }
        }

        setAcceptedEventIds(acceptedEvents);
        setRejectedOnlyEventIds(rejectedOnly);
        setEventsWithProposals(eventsWithAny);
        setAcceptedProjectIds(acceptedProjects);
        setProjectsWithProposals(withProposals);
      }
    } catch (error) {
      console.error('Error fetching accepted projects:', error);
    }
  };

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const { data: eventData, error: eventError } = await supabase
        .from('project_events')
        .select(`
          id, event_type, status, scheduled_start, scheduled_end, project_id, inspection_required, is_sub_completed, created_at,
          project:projects!inner(
            address, city, state, system_size, panel_name,
            customers!inner(first_name, last_name)
          )
        `)
        .eq('assigned_subcontractor_company_id', subcontractorCompanyId)
        .order('scheduled_start', { ascending: true });

      if (eventError) throw eventError;

      const { data: projectEventData, error: projectEventError } = await supabase
        .from('project_events')
        .select(`
          id, event_type, status, scheduled_start, scheduled_end, project_id, inspection_required, is_sub_completed, created_at,
          project:projects!inner(
            address, city, state, system_size, panel_name, assigned_subcontractor_id,
            customers!inner(first_name, last_name)
          )
        `)
        .eq('project.assigned_subcontractor_id', subcontractorCompanyId)
        .order('scheduled_start', { ascending: true });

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
          status: normalizeStatus(e.status || 'Scheduled'),
          scheduled_start: e.scheduled_start,
          scheduled_end: e.scheduled_end,
          project_id: e.project_id,
          customer_name: custObj ? `${custObj.first_name} ${custObj.last_name}` : 'Unknown',
          address: proj?.address || '',
          city: proj?.city,
          state: proj?.state,
          system_size: proj?.system_size,
          panel_name: proj?.panel_name,
          inspection_required: e.inspection_required ?? false,
          is_sub_completed: e.is_sub_completed ?? false,
          created_at: e.created_at,
        });
      }

      setEvents(deduped);
    } catch (error) {
      console.error('Error fetching events:', error);
    } finally {
      setLoading(false);
    }
  };

  // Filter out completed events and events without accepted proposals
  const isStatusComplete = (status: string) => status.toLowerCase().includes('complete') || status.toLowerCase().includes('passed');
  
  const activeEvents = events.filter(e => {
    // Exclude completed events
    if (e.is_sub_completed || isStatusComplete(e.status)) return false;
    // Exclude events that have ONLY rejected proposals
    if (rejectedOnlyEventIds.has(e.id)) return false;
    // Check if THIS specific event has an accepted proposal
    const hasAcceptedEvent = acceptedEventIds.has(e.id);
    // Fallback: legacy proposals without effective_event_id — accept at project level
    // only if this event doesn't already have its own proposal
    const hasAcceptedProject = acceptedProjectIds.has(e.project_id) && !eventsWithProposals.has(e.id);
    // Events assigned to this subcontractor with NO proposal at all — still show in Projects
    const hasNoProposal = !eventsWithProposals.has(e.id) && !projectsWithProposals.has(e.project_id);
    if (!hasAcceptedEvent && !hasAcceptedProject && !hasNoProposal) return false;
    return true;
  });

  const filtered = activeEvents.filter(e => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = !term || 
      e.customer_name.toLowerCase().includes(term) ||
      e.address.toLowerCase().includes(term) ||
      (e.city || '').toLowerCase().includes(term);
    
    const matchesType = filterType === 'all' || normalizeEventType(e.event_type) === filterType;
    const matchesStatus = filterStatus === 'all' || e.status === filterStatus;
    
    return matchesSearch && matchesType && matchesStatus;
  });

  // Sort
  const sorted = [...filtered].sort((a, b) => {
    switch (sortBy) {
      case 'scheduled_asc': return new Date(a.scheduled_start).getTime() - new Date(b.scheduled_start).getTime();
      case 'scheduled_desc': return new Date(b.scheduled_start).getTime() - new Date(a.scheduled_start).getTime();
      case 'created_asc': return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      case 'created_desc': return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      default: return 0;
    }
  });

  // Group by event type, then by status
  const grouped: Record<string, Record<string, EventWithProject[]>> = {};
  for (const e of sorted) {
    const type = normalizeEventType(e.event_type);
    if (!grouped[type]) grouped[type] = {};
    const status = e.status || 'Scheduled';
    if (!grouped[type][status]) grouped[type][status] = [];
    grouped[type][status].push(e);
  }

  if (selectedProject) {
    return (
      <SubPortalProjectDetail 
        projectId={selectedProject.projectId}
        subcontractorCompanyId={subcontractorCompanyId}
        initialEventId={selectedProject.eventId}
        onBack={() => {
          setSelectedProject(null);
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

      {/* Filter & Sort Controls */}
      <div className="flex flex-wrap gap-2">
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Filter type..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {EVENT_TYPE_ORDER.map(type => (
              <SelectItem key={type} value={type}>{type}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Filter status..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {STATUS_ORDER.map(status => (
              <SelectItem key={status} value={status}>{status}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
          <SelectTrigger className="w-[180px]">
            <ArrowUpDown className="w-3 h-3 mr-1" />
            <SelectValue placeholder="Sort by..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="scheduled_asc">Scheduled ↑</SelectItem>
            <SelectItem value="scheduled_desc">Scheduled ↓</SelectItem>
            <SelectItem value="created_asc">Created ↑</SelectItem>
            <SelectItem value="created_desc">Created ↓</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {sorted.length === 0 ? (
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

            {[...STATUS_ORDER, ...Object.keys(grouped[type]).filter(s => !STATUS_ORDER.includes(s))].filter(status => grouped[type][status]).map(status => (
              <div key={status} className="space-y-2 ml-2">
                <p className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full inline-block ${
                    status === 'Scheduled' ? 'bg-blue-500' :
                    status === 'In Progress' ? 'bg-yellow-500' :
                    status === 'Install Complete' ? 'bg-emerald-500' :
                    status === 'Inspection Passed' ? 'bg-green-500' :
                    'bg-red-500'
                  }`} />
                  {status} ({grouped[type][status].length})
                </p>

                {grouped[type][status].map((event) => (
                  <Card
                    key={event.id}
                    className="cursor-pointer hover:border-valoa-orange/50 transition-colors ml-4"
                    onClick={() => setSelectedProject({ projectId: event.project_id, eventId: event.id })}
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
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Calendar className="w-3 h-3 flex-shrink-0" />
                            <span>{format(parseISO(event.scheduled_start), "MMM d, yyyy h:mm a")}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            <Badge className={`${EVENT_TYPE_COLORS[event.event_type] || 'bg-muted'} text-[10px] px-1 py-0 h-5`}>
                              {normalizeEventType(event.event_type)}
                            </Badge>
                            <Badge variant="outline" className="text-[10px] px-1 py-0 h-5 gap-0.5">
                              <Shield className="w-2.5 h-2.5" />
                              {event.inspection_required ? 'Yes' : 'No'}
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
