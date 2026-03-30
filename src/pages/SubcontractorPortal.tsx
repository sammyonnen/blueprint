import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { SubPortalLayout } from "@/components/subcontractor-portal/SubPortalLayout";
import { SubPortalDashboard } from "@/components/subcontractor-portal/SubPortalDashboard";
import { SubPortalProjects } from "@/components/subcontractor-portal/SubPortalProjects";
import { SubPortalCalendar } from "@/components/subcontractor-portal/SubPortalCalendar";
import { SubPortalProposals } from "@/components/subcontractor-portal/SubPortalProposals";
import { SubPortalCompleted } from "@/components/subcontractor-portal/SubPortalCompleted";
import { SubPortalInbox } from "@/components/subcontractor-portal/SubPortalInbox";

export default function SubcontractorPortal() {
  const { user, loading, hasRole, profile } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [subcontractorCompany, setSubcontractorCompany] = useState<any>(null);
  const [loadingCompany, setLoadingCompany] = useState(true);

  useEffect(() => {
    if (!loading && (!user || !hasRole('subcontractor'))) {
      navigate('/auth');
    }
  }, [user, loading, hasRole, navigate]);

  useEffect(() => {
    const fetchCompany = async () => {
      if (!profile?.subcontractor_company_id) {
        setLoadingCompany(false);
        return;
      }

      const { data, error } = await supabase
        .from('subcontractors')
        .select('*')
        .eq('id', profile.subcontractor_company_id)
        .single();

      if (!error && data) {
        setSubcontractorCompany(data);
        // Redirect to onboarding if not complete
        if (!(data as any).onboarding_complete && !(data as any).access_override) {
          navigate('/portal/subcontractor/onboarding');
          return;
        }
      }
      setLoadingCompany(false);
    };

    if (profile) {
      fetchCompany();
    }
  }, [profile]);

  if (loading || loadingCompany) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!profile?.subcontractor_company_id) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <h1 className="text-xl font-bold text-foreground mb-2">Account Not Linked</h1>
          <p className="text-muted-foreground">
            Your account is not linked to a subcontractor company. Please contact administration for assistance.
          </p>
        </div>
      </div>
    );
  }

  return (
    <SubPortalLayout 
      activeTab={activeTab} 
      setActiveTab={setActiveTab}
      companyName={subcontractorCompany?.company_name || "Subcontractor Portal"}
      subcontractorCompanyId={profile.subcontractor_company_id}
    >
      {activeTab === "dashboard" && (
        <SubPortalDashboard 
          subcontractorCompanyId={profile.subcontractor_company_id} 
          setActiveTab={setActiveTab}
        />
      )}
      {activeTab === "projects" && (
        <SubPortalProjects subcontractorCompanyId={profile.subcontractor_company_id} />
      )}
      {activeTab === "inbox" && (
        <SubPortalInbox subcontractorCompanyId={profile.subcontractor_company_id} />
      )}
      {activeTab === "completed" && (
        <SubPortalCompleted subcontractorCompanyId={profile.subcontractor_company_id} />
      )}
      {activeTab === "calendar" && (
        <SubPortalCalendar subcontractorCompanyId={profile.subcontractor_company_id} userEmail={profile.email} />
      )}
      {activeTab === "proposals" && (
        <SubPortalProposals subcontractorCompanyId={profile.subcontractor_company_id} />
      )}
    </SubPortalLayout>
  );
}
