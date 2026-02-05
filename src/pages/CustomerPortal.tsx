import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { CustomerPortalLayout } from "@/components/customer-portal/CustomerPortalLayout";
import { CustomerMilestoneRing } from "@/components/customer-portal/CustomerMilestoneRing";
import { CustomerScheduledEvents } from "@/components/customer-portal/CustomerScheduledEvents";
import { CustomerProjectDetails } from "@/components/customer-portal/CustomerProjectDetails";
import { CustomerServiceRequests } from "@/components/customer-portal/CustomerServiceRequests";
import { CustomerContactInfo } from "@/components/customer-portal/CustomerContactInfo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sun, Mail, Lock } from "lucide-react";
import { toast } from "sonner";

export default function CustomerPortal() {
  const { user, session, loading, signOut } = useAuth();
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [activeTab, setActiveTab] = useState("status");
  const [customer, setCustomer] = useState<any>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [events, setEvents] = useState<any[]>([]);
  const [serviceRequests, setServiceRequests] = useState<any[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  const selectedProject = projects.find(p => p.id === selectedProjectId);

  const fetchData = useCallback(async () => {
    if (!user) return;
    setDataLoading(true);
    try {
      // Fetch customer record linked to this auth user
      const { data: custData } = await supabase
        .from('customers')
        .select('*')
        .eq('auth_user_id', user.id)
        .maybeSingle();

      if (!custData) { setDataLoading(false); return; }
      setCustomer(custData);

      // Fetch projects
      const { data: projData } = await supabase
        .from('projects')
        .select('*')
        .eq('customer_id', custData.id)
        .order('created_at', { ascending: false });

      if (projData && projData.length > 0) {
        setProjects(projData);
        if (!selectedProjectId) setSelectedProjectId(projData[0].id);

        // Fetch events for all projects
        const projectIds = projData.map(p => p.id);
        const { data: eventsData } = await supabase
          .from('project_events')
          .select('id, event_type, scheduled_start, scheduled_end, status, notes')
          .in('project_id', projectIds);
        setEvents(eventsData || []);

        // Fetch service requests
        const { data: srData } = await supabase
          .from('service_requests')
          .select('*')
          .eq('customer_id', custData.id)
          .order('created_at', { ascending: false });
        setServiceRequests(srData || []);
      }
    } catch (err) {
      console.error('Error fetching portal data:', err);
    } finally {
      setDataLoading(false);
    }
  }, [user, selectedProjectId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password: loginPassword });
      if (error) throw error;
    } catch (error: any) {
      toast.error(error.message || "Sign in failed");
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  // Not logged in - show customer login
  if (!user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <div className="flex items-center justify-center gap-3">
              <div className="w-12 h-12 rounded-lg gradient-valoa flex items-center justify-center">
                <Sun className="w-7 h-7 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-foreground">Valoa</h1>
                <p className="text-xs text-muted-foreground">Customer Portal</p>
              </div>
            </div>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Sign In</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input id="email" type="email" placeholder="your@email.com" className="pl-10" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input id="password" type="password" placeholder="••••••••" className="pl-10" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} />
                  </div>
                </div>
                <Button type="submit" className="w-full gradient-valoa text-primary-foreground" disabled={isLoggingIn}>
                  {isLoggingIn ? "Signing in..." : "Sign In"}
                </Button>
              </form>
            </CardContent>
          </Card>
          <p className="text-center text-xs text-muted-foreground">© {new Date().getFullYear()} Valoa Solar</p>
        </div>
      </div>
    );
  }

  // Logged in but no customer record
  if (!dataLoading && !customer) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center space-y-4">
            <p className="text-muted-foreground">No customer account found for this login.</p>
            <Button variant="outline" onClick={signOut}>Sign Out</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (dataLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading your portal...</div>
      </div>
    );
  }

  const customerName = `${customer.first_name} ${customer.last_name}`;
  const projectEvents = events.filter(e => e.project_id === selectedProjectId || projects.some(p => p.id === selectedProjectId));

  return (
    <CustomerPortalLayout activeTab={activeTab} setActiveTab={setActiveTab} customerName={customerName} onSignOut={signOut}>
      {/* Project selector for multiple projects */}
      {projects.length > 1 && (
        <div className="p-4 border-b border-border bg-card">
          <Label className="text-xs text-muted-foreground mb-1 block">Select Property</Label>
          <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
            <SelectTrigger className="max-w-md">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {projects.map(p => (
                <SelectItem key={p.id} value={p.id}>
                  {p.address || customer.address}, {p.city || customer.city}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {selectedProject && activeTab === "status" && (
        <CustomerMilestoneRing
          installStatus={selectedProject.install_status}
          permittingStatus={selectedProject.permitting_status}
          lastStatusChange={selectedProject.last_status_change}
          scheduledSurveyDate={selectedProject.scheduled_survey_date}
          scheduledInstallDate={selectedProject.scheduled_install_date}
          customerEstimatedCompletion={selectedProject.customer_estimated_completion}
          customerName={customer.first_name}
        />
      )}

      {activeTab === "events" && (
        <CustomerScheduledEvents events={projectEvents} projectId={selectedProjectId} customerId={customer.id} />
      )}

      {selectedProject && activeTab === "details" && (
        <CustomerProjectDetails
          panelName={selectedProject.panel_name}
          panelCount={selectedProject.panel_count}
          inverterName={selectedProject.inverter_name}
          inverterCount={selectedProject.inverter_count}
          systemSize={selectedProject.system_size}
          designDocumentUrl={selectedProject.design_document_url}
        />
      )}

      {activeTab === "service" && (
        <CustomerServiceRequests serviceRequests={serviceRequests} customerId={customer.id} projectId={selectedProjectId} onRefresh={fetchData} />
      )}

      {activeTab === "contact" && (
        <CustomerContactInfo lender={selectedProject?.lender} />
      )}
    </CustomerPortalLayout>
  );
}
