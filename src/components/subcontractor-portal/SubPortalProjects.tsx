import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Search, 
  ChevronRight,
  MapPin,
  Zap,
  Battery,
  Package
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

const EVENT_TYPES = ['All', 'Install', 'Site Survey', 'Service', 'Correction', 'Inspection'];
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
  const [activeEventType, setActiveEventType] = useState("All");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  useEffect(() => {
    fetchProjects();
  }, [subcontractorCompanyId]);

  const fetchProjects = async () => {
    setLoading(true);
    try {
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
        .eq('assigned_subcontractor_id', subcontractorCompanyId);

      if (error) throw error;

      // Fetch events for each project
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

    const matchesEventType = activeEventType === 'All' || 
      project.events.some(e => e.event_type === activeEventType);

    return matchesSearch && matchesEventType;
  });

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
    <div className="p-4 md:p-6 space-y-4">
      <h2 className="text-xl md:text-2xl font-bold text-foreground">Projects</h2>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search by name, address, or city..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Event Type Tabs */}
      <Tabs value={activeEventType} onValueChange={setActiveEventType} className="w-full">
        <TabsList className="w-full overflow-x-auto flex-nowrap justify-start h-auto p-1 bg-muted/50">
          {EVENT_TYPES.map((type) => (
            <TabsTrigger 
              key={type} 
              value={type}
              className="flex-shrink-0 data-[state=active]:bg-valoa-orange data-[state=active]:text-white"
            >
              {type}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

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
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0 space-y-2">
                    {/* Customer Name */}
                    <p className="font-semibold text-foreground">
                      {project.customers.first_name} {project.customers.last_name}
                    </p>

                    {/* Address */}
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <MapPin className="w-3 h-3 flex-shrink-0" />
                      <span className="truncate">
                        {project.address}, {project.city}, {project.state}
                      </span>
                    </div>

                    {/* Equipment Row */}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {project.panel_name && project.panel_count && (
                        <Badge variant="outline" className="gap-1">
                          <Zap className="w-3 h-3" />
                          {project.panel_count}x {project.panel_name}
                        </Badge>
                      )}
                      {project.inverter_name && (
                        <Badge variant="outline" className="gap-1">
                          <Package className="w-3 h-3" />
                          {project.inverter_count || 1}x {project.inverter_name}
                        </Badge>
                      )}
                      {getBatteryInfo(project.adders) && (
                        <Badge variant="outline" className="gap-1 border-valoa-teal text-valoa-teal">
                          <Battery className="w-3 h-3" />
                          {getBatteryInfo(project.adders)}
                        </Badge>
                      )}
                    </div>

                    {/* Billable Adders */}
                    {getBillableAdders(project.adders).length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {getBillableAdders(project.adders).map((adder, idx) => (
                          <Badge key={idx} variant="secondary" className="text-xs">
                            {adder}
                          </Badge>
                        ))}
                      </div>
                    )}

                    {/* Event Types */}
                    <div className="flex flex-wrap gap-1 pt-1">
                      {project.events.map((event) => (
                        <Badge 
                          key={event.id} 
                          className={`${EVENT_TYPE_COLORS[event.event_type] || 'bg-muted'} text-xs`}
                        >
                          {event.event_type}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <ChevronRight className="w-5 h-5 text-muted-foreground flex-shrink-0 mt-1" />
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
