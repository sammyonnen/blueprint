import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Calendar, 
  Wrench, 
  ClipboardList,
  ChevronRight,
  Clock,
  Link2,
  Copy,
  Check
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { format, isAfter, parseISO, startOfWeek, endOfWeek } from "date-fns";

interface SubPortalDashboardProps {
  subcontractorCompanyId: string;
  setActiveTab: (tab: string) => void;
}

const EVENT_TYPES = ['Install', 'Site Survey', 'Service', 'Correction', 'Inspection'];
const EVENT_TYPE_COLORS: Record<string, string> = {
  'Install': 'bg-valoa-teal text-white',
  'Site Survey': 'bg-valoa-gold text-black',
  'Service': 'bg-blue-500 text-white',
  'Correction': 'bg-red-500 text-white',
  'Inspection': 'bg-purple-500 text-white',
};

function formatEventType(type: string) {
  return type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function SubPortalDashboard({ subcontractorCompanyId, setActiveTab }: SubPortalDashboardProps) {
  const [loading, setLoading] = useState(true);
  const [thisWeekEvents, setThisWeekEvents] = useState<any[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<any[]>([]);
  const [eventTypeCounts, setEventTypeCounts] = useState<Record<string, number>>({});
  const [checkoutLink, setCheckoutLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchDashboardData();
    fetchCheckoutLink();
  }, [subcontractorCompanyId]);

  const fetchCheckoutLink = async () => {
    const { data } = await supabase
      .from('subcontractors')
      .select('slug, public_token')
      .eq('id', subcontractorCompanyId)
      .single();
    if (data?.slug && data?.public_token) {
      const origin = window.location.origin;
      setCheckoutLink(`${origin}/public/job-site-checkout/${data.slug}?token=${data.public_token}`);
    }
  };

  const handleCopyLink = () => {
    if (!checkoutLink) return;
    navigator.clipboard.writeText(checkoutLink);
    setCopied(true);
    toast({ title: "Link copied!", description: "Public checkout link copied to clipboard." });
    setTimeout(() => setCopied(false), 2000);
  };

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      // Get events assigned to this subcontractor company directly
      const { data: directEvents, error: directError } = await supabase
        .from('project_events')
        .select(`
          *,
          project:projects!inner(
            id, address, city, state,
            customers!inner(first_name, last_name)
          )
        `)
        .eq('assigned_subcontractor_company_id', subcontractorCompanyId)
        .order('scheduled_start', { ascending: true });

      if (directError) throw directError;

      // Also get events from projects assigned to this subcontractor
      const { data: projectEvents, error: projectError } = await supabase
        .from('project_events')
        .select(`
          *,
          project:projects!inner(
            id, address, city, state, assigned_subcontractor_id,
            customers!inner(first_name, last_name)
          )
        `)
        .eq('project.assigned_subcontractor_id', subcontractorCompanyId)
        .order('scheduled_start', { ascending: true });

      // Merge and deduplicate
      const allEvents = [...(directEvents || []), ...(projectError ? [] : projectEvents || [])];
      const seen = new Set<string>();
      const events: any[] = [];
      for (const e of allEvents) {
        if (seen.has(e.id)) continue;
        seen.add(e.id);
        const proj = Array.isArray(e.project) ? e.project[0] : e.project;
        const cust = proj?.customers;
        const custObj = Array.isArray(cust) ? cust[0] : cust;
        events.push({ ...e, project: proj, customer_name: custObj ? `${custObj.first_name} ${custObj.last_name}` : 'Unknown' });
      }

      const now = new Date();
      const weekStart = startOfWeek(now, { weekStartsOn: 1 });
      const weekEnd = endOfWeek(now, { weekStartsOn: 1 });
      const typeCounts: Record<string, number> = {};
      const upcoming: any[] = [];
      const weekEvents: any[] = [];

      for (const event of events) {
        // Normalize type for counting
        const normalType = event.event_type.charAt(0).toUpperCase() + event.event_type.slice(1).replace('_', ' ');
        typeCounts[normalType] = (typeCounts[normalType] || 0) + 1;

        const scheduledStart = parseISO(event.scheduled_start);
        
        // This week events
        if (scheduledStart >= weekStart && scheduledStart <= weekEnd) {
          weekEvents.push(event);
        }

        if (isAfter(scheduledStart, now)) {
          upcoming.push(event);
        }
      }

      setThisWeekEvents(weekEvents);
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
        <Card className="cursor-pointer hover:border-valoa-orange/50 transition-colors" onClick={() => setActiveTab('calendar')}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-valoa-mint/20 flex items-center justify-center">
                <Calendar className="w-5 h-5 text-valoa-mint" />
              </div>
              <div>
                <p className="text-2xl font-bold">{thisWeekEvents.length}</p>
                <p className="text-xs text-muted-foreground">This Week</p>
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
                <p className="text-xs text-muted-foreground">Total Events</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Public Job Site Checkout Link */}
      {checkoutLink && (
        <Card className="border-valoa-teal/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Link2 className="w-5 h-5 text-valoa-teal" />
              Public Job Site Checkout Link
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-3">
              Share this link with your crew so they can submit job site checkouts without logging in.
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-xs bg-muted px-3 py-2 rounded-md truncate select-all">
                {checkoutLink}
              </code>
              <Button size="sm" variant="outline" onClick={handleCopyLink} className="flex-shrink-0">
                {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Events by Type</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {EVENT_TYPES.map((type) => (
              <Badge key={type} className={`${EVENT_TYPE_COLORS[type]} px-3 py-1`}>
                {type}: {eventTypeCounts[type] || 0}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* This Week */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Calendar className="w-5 h-5 text-valoa-mint" />
            This Week
            <Badge variant="secondary" className="ml-auto">{thisWeekEvents.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {thisWeekEvents.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No events this week</p>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {thisWeekEvents.map((event) => (
                <div
                  key={event.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors cursor-pointer"
                  onClick={() => setActiveTab('projects')}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge className={`${EVENT_TYPE_COLORS[formatEventType(event.event_type)] || 'bg-muted'} text-xs`}>
                        {formatEventType(event.event_type)}
                      </Badge>
                      {event.status && event.status !== "Scheduled" && (
                        <Badge variant="secondary" className="text-xs">{event.status}</Badge>
                      )}
                    </div>
                    <p className="text-sm font-medium mt-1 truncate">{event.customer_name}</p>
                  </div>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {format(parseISO(event.scheduled_start), "EEE, MMM d")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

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
              <div key={event.id} className="flex items-center gap-4 p-3 bg-muted/50 rounded-lg">
                <Badge className={EVENT_TYPE_COLORS[event.event_type] || 'bg-muted'}>{event.event_type}</Badge>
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
            <Button variant="ghost" className="w-full text-valoa-orange hover:text-valoa-orange/80" onClick={() => setActiveTab('calendar')}>
              View Full Calendar
              <ChevronRight className="w-4 h-4 ml-2" />
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
