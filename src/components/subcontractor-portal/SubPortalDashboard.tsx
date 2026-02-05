import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  AlertTriangle, 
  Calendar, 
  Wrench, 
  ClipboardList,
  ChevronRight,
  Clock,
  MapPin
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { format, isAfter, subHours, parseISO } from "date-fns";

interface SubPortalDashboardProps {
  subcontractorCompanyId: string;
  setActiveTab: (tab: string) => void;
}

interface ProjectWithEvents {
  id: string;
  customer_name: string;
  address: string;
  events: any[];
  hasActionNeeded: boolean;
  actionReason?: string;
}

const EVENT_TYPES = ['Install', 'Site Survey', 'Service', 'Correction', 'Inspection'];
const EVENT_TYPE_COLORS: Record<string, string> = {
  'Install': 'bg-valoa-teal text-white',
  'Site Survey': 'bg-valoa-gold text-black',
  'Service': 'bg-blue-500 text-white',
  'Correction': 'bg-red-500 text-white',
  'Inspection': 'bg-purple-500 text-white',
};

// Configurable constant for photos deadline (hours)
const PHOTOS_DEADLINE_HOURS = 48;
const INSPECTION_RESULT_DEADLINE_HOURS = 24;

export function SubPortalDashboard({ subcontractorCompanyId, setActiveTab }: SubPortalDashboardProps) {
  const [loading, setLoading] = useState(true);
  const [projectsAwaitingAction, setProjectsAwaitingAction] = useState<ProjectWithEvents[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<any[]>([]);
  const [eventTypeCounts, setEventTypeCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    fetchDashboardData();
  }, [subcontractorCompanyId]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      // First get all accepted proposals for this subcontractor
      const { data: acceptedProposals, error: proposalsError } = await supabase
        .from('pay_proposals')
        .select('project_id')
        .eq('assigned_subcontractor_company_id', subcontractorCompanyId)
        .eq('status', 'Accepted');

      if (proposalsError) throw proposalsError;

      const acceptedProjectIds = (acceptedProposals || []).map(p => p.project_id);
      
      if (acceptedProjectIds.length === 0) {
        setProjectsAwaitingAction([]);
        setUpcomingEvents([]);
        setEventTypeCounts({});
        setLoading(false);
        return;
      }

      // Fetch projects with accepted proposals
      const { data: projects, error: projectsError } = await supabase
        .from('projects')
        .select(`
          id,
          address,
          city,
          state,
          customers!inner(first_name, last_name)
        `)
        .in('id', acceptedProjectIds);

      if (projectsError) throw projectsError;

      // Fetch events for these projects
      const projectIds = projects?.map(p => p.id) || [];
      const { data: events, error: eventsError } = await supabase
        .from('project_events')
        .select('*')
        .in('project_id', projectIds.length > 0 ? projectIds : ['00000000-0000-0000-0000-000000000000'])
        .order('scheduled_start', { ascending: true });

      if (eventsError) throw eventsError;

      const now = new Date();
      
      // Process projects for action needed
      const projectsWithAction: ProjectWithEvents[] = [];
      const typeCounts: Record<string, number> = {};
      const upcoming: any[] = [];

      for (const project of projects || []) {
        const projectEvents = (events || []).filter(e => e.project_id === project.id);
        let hasActionNeeded = false;
        let actionReason = '';

        for (const event of projectEvents) {
          // Count event types
          typeCounts[event.event_type] = (typeCounts[event.event_type] || 0) + 1;

          // Check for upcoming events
          const scheduledStart = parseISO(event.scheduled_start);
          if (isAfter(scheduledStart, now)) {
            upcoming.push({
              ...event,
              project,
              customer_name: `${project.customers.first_name} ${project.customers.last_name}`
            });
          }

          // Check conditions for "awaiting action"
          const scheduledEnd = parseISO(event.scheduled_end);
          
          // Condition 1: Event end passed and no status update
          if (isAfter(now, scheduledEnd) && !event.status_updated_at && event.status === 'Scheduled') {
            hasActionNeeded = true;
            actionReason = 'Status update required';
          }

          // Condition 2: Photos not uploaded within deadline
          if (isAfter(now, scheduledEnd) && !event.photos_uploaded_at) {
            const deadline = subHours(now, PHOTOS_DEADLINE_HOURS);
            if (isAfter(deadline, scheduledEnd)) {
              hasActionNeeded = true;
              actionReason = 'Photos required';
            }
          }

          // Condition 3: Inspection result not posted
          if (event.event_type === 'Inspection' && 
              (event.status === 'Completed' || event.status === 'Correction Required') &&
              !event.inspection_result) {
            const resultDeadline = subHours(now, INSPECTION_RESULT_DEADLINE_HOURS);
            if (isAfter(resultDeadline, scheduledEnd)) {
              hasActionNeeded = true;
              actionReason = 'Inspection result required';
            }
          }
        }

        if (hasActionNeeded) {
          projectsWithAction.push({
            id: project.id,
            customer_name: `${project.customers.first_name} ${project.customers.last_name}`,
            address: `${project.address}, ${project.city}, ${project.state}`,
            events: projectEvents,
            hasActionNeeded: true,
            actionReason
          });
        }
      }

      setProjectsAwaitingAction(projectsWithAction);
      setUpcomingEvents(upcoming.slice(0, 5));
      setEventTypeCounts(typeCounts);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-4 md:p-6">
        <div className="animate-pulse text-muted-foreground">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6">
      <h2 className="text-xl md:text-2xl font-bold text-foreground">Dashboard</h2>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="cursor-pointer hover:border-valoa-orange/50 transition-colors" onClick={() => setActiveTab('projects')}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-red-500/20 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{projectsAwaitingAction.length}</p>
                <p className="text-xs text-muted-foreground">Awaiting Action</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:border-valoa-orange/50 transition-colors" onClick={() => setActiveTab('calendar')}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-valoa-teal/20 flex items-center justify-center">
                <Calendar className="w-5 h-5 text-valoa-teal" />
              </div>
              <div>
                <p className="text-2xl font-bold">{upcomingEvents.length}</p>
                <p className="text-xs text-muted-foreground">Upcoming Events</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:border-valoa-orange/50 transition-colors" onClick={() => setActiveTab('projects')}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-valoa-gold/20 flex items-center justify-center">
                <Wrench className="w-5 h-5 text-valoa-gold" />
              </div>
              <div>
                <p className="text-2xl font-bold">{eventTypeCounts['Install'] || 0}</p>
                <p className="text-xs text-muted-foreground">Installs</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:border-valoa-orange/50 transition-colors" onClick={() => setActiveTab('proposals')}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center">
                <ClipboardList className="w-5 h-5 text-purple-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{Object.values(eventTypeCounts).reduce((a, b) => a + b, 0)}</p>
                <p className="text-xs text-muted-foreground">Total Projects</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Event Type Breakdown */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Projects by Event Type</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {EVENT_TYPES.map((type) => (
              <Badge 
                key={type} 
                className={`${EVENT_TYPE_COLORS[type]} px-3 py-1`}
              >
                {type}: {eventTypeCounts[type] || 0}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Projects Awaiting Action */}
      {projectsAwaitingAction.length > 0 && (
        <Card className="border-red-500/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2 text-red-500">
              <AlertTriangle className="w-5 h-5" />
              Projects Awaiting Action
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {projectsAwaitingAction.slice(0, 5).map((project) => (
              <div 
                key={project.id}
                className="flex items-center justify-between p-3 bg-muted/50 rounded-lg cursor-pointer hover:bg-muted transition-colors"
                onClick={() => setActiveTab('projects')}
              >
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-foreground truncate">{project.customer_name}</p>
                  <p className="text-sm text-muted-foreground truncate">{project.address}</p>
                  <Badge variant="destructive" className="mt-1 text-xs">
                    {project.actionReason}
                  </Badge>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground flex-shrink-0" />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Upcoming Events */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Calendar className="w-5 h-5 text-valoa-teal" />
            Upcoming Events
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {upcomingEvents.length === 0 ? (
            <p className="text-muted-foreground text-sm">No upcoming events scheduled.</p>
          ) : (
            upcomingEvents.map((event) => (
              <div 
                key={event.id}
                className="flex items-center gap-4 p-3 bg-muted/50 rounded-lg"
              >
                <div className="flex-shrink-0">
                  <Badge className={EVENT_TYPE_COLORS[event.event_type] || 'bg-muted'}>
                    {event.event_type}
                  </Badge>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-foreground truncate">{event.customer_name}</p>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    {format(parseISO(event.scheduled_start), "MMM d, h:mm a")}
                  </div>
                </div>
              </div>
            ))
          )}
          {upcomingEvents.length > 0 && (
            <Button 
              variant="ghost" 
              className="w-full text-valoa-orange hover:text-valoa-orange/80"
              onClick={() => setActiveTab('calendar')}
            >
              View Full Calendar
              <ChevronRight className="w-4 h-4 ml-2" />
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
