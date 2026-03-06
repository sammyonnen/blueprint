import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { CustomerPortalLayout } from "@/components/customer-portal/CustomerPortalLayout";
import { CustomerMilestoneRing } from "@/components/customer-portal/CustomerMilestoneRing";
import { CustomerScheduledEvents } from "@/components/customer-portal/CustomerScheduledEvents";
import { CustomerProjectDetails } from "@/components/customer-portal/CustomerProjectDetails";
import { CustomerServiceRequests } from "@/components/customer-portal/CustomerServiceRequests";
import { CustomerContactInfo } from "@/components/customer-portal/CustomerContactInfo";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNavigate } from "react-router-dom";

export default function CustomerPortal() {
  const { user, session, loading, signOut } = useAuth();
  const navigate = useNavigate();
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
      const { data: custData } = await supabase
        .from('customers')
        .select('*')
        .eq('auth_user_id', user.id)
        .maybeSingle();

      if (!custData) { setDataLoading(false); return; }
      setCustomer(custData);

      const { data: projData } = await supabase
        .from('projects')
        .select('*')
        .eq('customer_id', custData.id)
        .order('created_at', { ascending: false });

      if (projData && projData.length > 0) {
        setProjects(projData);
        if (!selectedProjectId) setSelectedProjectId(projData[0].id);

        const projectIds = projData.map(p => p.id);
        const { data: eventsData } = await supabase
          .from('project_events')
          .select('id, event_type, scheduled_start, scheduled_end, status, notes')
          .in('project_id', projectIds);
        setEvents(eventsData || []);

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

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!user) {
    navigate('/auth');
    return null;
  }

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

  // Determine if there's a design awaiting approval on the selected project
  const hasDesignPendingApproval = selectedProject?.design_document_url && 
    (selectedProject?.design_approval_status === 'pending' || !selectedProject?.design_approval_status);

  // Find the install event date from project_events as a fallback for scheduled_install_date
  const installEvent = events.find(e => e.event_type === 'install' && e.status !== 'Cancelled');
  const installEventDate = installEvent?.scheduled_start || null;

  return (
    <CustomerPortalLayout activeTab={activeTab} setActiveTab={setActiveTab} customerName={customerName} onSignOut={signOut} hasDesignPendingApproval={hasDesignPendingApproval}>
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

      {/* Project Status */}
      {activeTab === "status" && selectedProject && (
        <CustomerMilestoneRing
          installStatus={selectedProject.install_status}
          permittingStatus={selectedProject.permitting_status}
          lastStatusChange={selectedProject.last_status_change}
          scheduledSurveyDate={selectedProject.scheduled_survey_date}
          scheduledInstallDate={selectedProject.scheduled_install_date}
          customerEstimatedCompletion={selectedProject.customer_estimated_completion}
          customerName={customer.first_name}
          installEventDate={installEventDate}
        />
      )}

      {/* Scheduled Events */}
      {activeTab === "events" && (
        <CustomerScheduledEvents events={events} projectId={selectedProjectId} customerId={customer.id} />
      )}

      {/* Project Details */}
      {activeTab === "details" && selectedProject && (
        <CustomerProjectDetails
          projectId={selectedProject.id}
          customerId={customer.id}
          panelName={selectedProject.panel_name}
          panelCount={selectedProject.panel_count}
          inverterName={selectedProject.inverter_name}
          inverterCount={selectedProject.inverter_count}
          systemSize={selectedProject.system_size}
          designDocumentUrl={selectedProject.design_document_url}
          designApprovalStatus={selectedProject.design_approval_status}
          designRejectionReason={selectedProject.design_rejection_reason}
          customerName={customer ? `${customer.first_name} ${customer.last_name}` : ''}
          customerAddress={customer ? [customer.address, customer.city, customer.state, customer.zip].filter(Boolean).join(', ') : ''}
          onRefresh={fetchData}
        />
      )}

      {/* Service Requests */}
      {activeTab === "service" && (
        <CustomerServiceRequests serviceRequests={serviceRequests} customerId={customer.id} projectId={selectedProjectId} onRefresh={fetchData} />
      )}

      {/* Contact */}
      {activeTab === "contact" && (
        <CustomerContactInfo lender={selectedProject?.lender} />
      )}
    </CustomerPortalLayout>
  );
}
