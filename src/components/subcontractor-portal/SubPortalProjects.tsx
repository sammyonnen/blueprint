import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  Collapsible, 
  CollapsibleContent, 
  CollapsibleTrigger 
} from "@/components/ui/collapsible";
import { 
  Search, 
  ChevronRight,
  ChevronDown,
  MapPin,
  Zap,
  Battery,
  Filter
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SubPortalProjectDetail } from "./SubPortalProjectDetail";
import type { Json } from "@/integrations/supabase/types";

interface SubPortalProjectsProps {
  subcontractorCompanyId: string;
}

interface Project {
  id: string;
  address: string | null;
  city: string | null;
  state: string | null;
  panel_name: string | null;
  panel_count: number | null;
  inverter_name: string | null;
  inverter_count: number | null;
  system_size: number | null;
  adders: Json | null;
  customers: {
    first_name: string;
    last_name: string;
  };
  events: any[];
}

const EVENT_TYPES = ['Install', 'Site Survey', 'Service', 'Correction', 'Inspection'];
const EVENT_TYPE_COLORS: Record<string, string> = {
  'Install': 'bg-valoa-teal text-white',
  'Site Survey': 'bg-valoa-gold text-black',
  'Service': 'bg-blue-500 text-white',
  'Correction': 'bg-red-500 text-white',
  'Inspection': 'bg-purple-500 text-white',
};

export function SubPortalProjects({ subcontractorCompanyId }: SubPortalProjectsProps) {
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState<Project[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedEventTypes, setSelectedEventTypes] = useState<string[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  useEffect(() => {
    fetchProjects();
  }, [subcontractorCompanyId]);

  const fetchProjects = async () => {
    setLoading(true);
    try {
      // First get all accepted proposals for this subcontractor to know which projects are visible
      const { data: acceptedProposals, error: proposalsError } = await supabase
        .from('pay_proposals')
        .select('project_id')
        .eq('assigned_subcontractor_company_id', subcontractorCompanyId)
        .eq('status', 'Accepted');

      if (proposalsError) throw proposalsError;

      const acceptedProjectIds = (acceptedProposals || []).map(p => p.project_id);
      
      if (acceptedProjectIds.length === 0) {
        setProjects([]);
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('projects')
        .select(`
          id,
          address,
          city,
          state,
          panel_name,
          panel_count,
          inverter_name,
          inverter_count,
          system_size,
          adders,
          customers!inner(first_name, last_name)
        `)
        .in('id', acceptedProjectIds);

      if (error) throw error;

      // Fetch events for each project (only for accepted proposals)
      const projectIds = data?.map(p => p.id) || [];
      const { data: events, error: eventsError } = await supabase
        .from('project_events')
        .select('*')
        .in('project_id', projectIds.length > 0 ? projectIds : ['00000000-0000-0000-0000-000000000000']);

      if (eventsError) throw eventsError;

      const projectsWithEvents = (data || []).map(project => ({
        ...project,
        events: (events || []).filter(e => e.project_id === project.id)
      }));

      setProjects(projectsWithEvents);
    } catch (error) {
      console.error('Error fetching projects:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredProjects = projects.filter(project => {
    const matchesSearch = 
      `${project.customers.first_name} ${project.customers.last_name}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      project.address?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      project.city?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesEventType = selectedEventTypes.length === 0 || 
      project.events.some(e => selectedEventTypes.includes(e.event_type));

    return matchesSearch && matchesEventType;
  });

  const toggleEventType = (type: string) => {
    setSelectedEventTypes(prev => 
      prev.includes(type) 
        ? prev.filter(t => t !== type)
        : [...prev, type]
    );
  };

  // Extract batteries from adders
  const getBatteryInfo = (adders: Json | null): string | null => {
    if (!adders || !Array.isArray(adders)) return null;
    const batteryAdder = (adders as any[]).find((a) => 
      a?.name?.toLowerCase()?.includes('battery') || 
      a?.name?.toLowerCase()?.includes('powerwall') ||
      a?.name?.toLowerCase()?.includes('q save')
    );
    return batteryAdder?.name || null;
  };

  // Get billable adders (non-battery)
  const getBillableAdders = (adders: Json | null): string[] => {
    if (!adders || !Array.isArray(adders)) return [];
    return (adders as any[])
      .filter((a: any) => 
        !a.name?.toLowerCase().includes('battery') && 
        !a.name?.toLowerCase().includes('powerwall') &&
        !a.name?.toLowerCase().includes('q save') &&
        !a.name?.toLowerCase().includes('monitoring')
      )
      .map((a: any) => a.name)
      .slice(0, 3);
  };

  if (selectedProjectId) {
    return (
      <SubPortalProjectDetail 
        projectId={selectedProjectId}
        subcontractorCompanyId={subcontractorCompanyId}
        onBack={() => {
          setSelectedProjectId(null);
          fetchProjects();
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

      {/* Search */}
      <div className="relative w-full max-w-full">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10 w-full"
        />
      </div>

      {/* Collapsible Filters */}
      <Collapsible open={filtersOpen} onOpenChange={setFiltersOpen}>
        <CollapsibleTrigger asChild>
          <Button variant="outline" size="sm" className="w-full justify-between">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4" />
              <span>Filters</span>
              {selectedEventTypes.length > 0 && (
                <Badge variant="secondary" className="text-xs">
                  {selectedEventTypes.length}
                </Badge>
              )}
            </div>
            <ChevronDown className={`w-4 h-4 transition-transform ${filtersOpen ? 'rotate-180' : ''}`} />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-3">
          <Card>
            <CardContent className="p-3">
              <p className="text-xs font-medium text-muted-foreground mb-2">Event Types</p>
              <div className="flex flex-wrap gap-2">
                {EVENT_TYPES.map((type) => (
                  <label key={type} className="flex items-center gap-1.5 cursor-pointer">
                    <Checkbox 
                      checked={selectedEventTypes.includes(type)}
                      onCheckedChange={() => toggleEventType(type)}
                    />
                    <span className="text-xs">{type}</span>
                  </label>
                ))}
              </div>
              {selectedEventTypes.length > 0 && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="mt-2 h-7 text-xs"
                  onClick={() => setSelectedEventTypes([])}
                >
                  Clear filters
                </Button>
              )}
            </CardContent>
          </Card>
        </CollapsibleContent>
      </Collapsible>

      {/* Project List */}
      <div className="space-y-3">
        {filteredProjects.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-muted-foreground">No projects found.</p>
            </CardContent>
          </Card>
        ) : (
          filteredProjects.map((project) => (
            <Card 
              key={project.id}
              className="cursor-pointer hover:border-valoa-orange/50 transition-colors"
              onClick={() => setSelectedProjectId(project.id)}
            >
              <CardContent className="p-3">
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <div className="flex-1 min-w-0 space-y-1">
                    {/* Customer Name */}
                    <p className="font-semibold text-foreground text-sm truncate">
                      {project.customers.first_name} {project.customers.last_name}
                    </p>

                    {/* Address */}
                    <div className="flex items-center gap-1 text-xs text-muted-foreground min-w-0">
                      <MapPin className="w-3 h-3 flex-shrink-0" />
                      <span className="truncate">
                        {project.address}, {project.city}
                      </span>
                    </div>

                    {/* Equipment Row - Simplified for mobile */}
                    <div className="flex flex-wrap items-center gap-1">
                      {project.system_size && (
                        <Badge variant="outline" className="gap-0.5 text-[10px] px-1 py-0 h-5">
                          <Zap className="w-2.5 h-2.5" />
                          {project.system_size}kW
                        </Badge>
                      )}
                      {project.panel_count && (
                        <Badge variant="outline" className="text-[10px] px-1 py-0 h-5">
                          {project.panel_count}p
                        </Badge>
                      )}
                      {getBatteryInfo(project.adders) && (
                        <Badge variant="outline" className="gap-0.5 border-valoa-teal text-valoa-teal text-[10px] px-1 py-0 h-5">
                          <Battery className="w-2.5 h-2.5" />
                          Batt
                        </Badge>
                      )}
                    </div>

                    {/* Event Types */}
                    <div className="flex flex-wrap gap-1">
                      {project.events.slice(0, 2).map((event) => (
                        <Badge 
                          key={event.id} 
                          className={`${EVENT_TYPE_COLORS[event.event_type] || 'bg-muted'} text-[10px] px-1 py-0 h-5`}
                        >
                          {event.event_type}
                        </Badge>
                      ))}
                      {project.events.length > 2 && (
                        <Badge variant="secondary" className="text-[10px] px-1 py-0 h-5">
                          +{project.events.length - 2}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
