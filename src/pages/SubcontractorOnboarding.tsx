import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, LogOut, AlertCircle } from "lucide-react";
import { OnboardingProgress } from "@/components/subcontractor-onboarding/OnboardingProgress";
import { OnboardingStep1 } from "@/components/subcontractor-onboarding/OnboardingStep1";
import { OnboardingStep2 } from "@/components/subcontractor-onboarding/OnboardingStep2";
import { OnboardingStep3 } from "@/components/subcontractor-onboarding/OnboardingStep3";
import { OnboardingStep4 } from "@/components/subcontractor-onboarding/OnboardingStep4";
import { OnboardingStep5 } from "@/components/subcontractor-onboarding/OnboardingStep5";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function SubcontractorOnboarding() {
  const { user, loading, hasRole, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [company, setCompany] = useState<any>(null);
  const [loadingCompany, setLoadingCompany] = useState(true);
  const [currentStep, setCurrentStep] = useState(1);
  const [accessRevoked, setAccessRevoked] = useState(false);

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
        setCompany(data);
        // Determine current step based on completion
        if ((data as any).onboarding_step4_complete) setCurrentStep(5);
        else if ((data as any).onboarding_step3_complete) setCurrentStep(4);
        else if ((data as any).onboarding_step2_complete) setCurrentStep(3);
        else if ((data as any).onboarding_step1_complete) setCurrentStep(2);
        else setCurrentStep(1);
      }
      setLoadingCompany(false);
    };

    if (profile) fetchCompany();
  }, [profile]);

  // Listen for access revocation in real-time
  useEffect(() => {
    if (!profile?.subcontractor_company_id) return;

    const channel = supabase
      .channel('access-check')
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'subcontractors',
        filter: `id=eq.${profile.subcontractor_company_id}`,
      }, (payload) => {
        const newData = payload.new as any;
        if (newData.portal_access_granted === false && !newData.onboarding_complete) {
          // Access has been revoked
          setAccessRevoked(true);
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [profile?.subcontractor_company_id]);

  const refreshCompany = async () => {
    if (!profile?.subcontractor_company_id) return;
    const { data } = await supabase
      .from('subcontractors')
      .select('*')
      .eq('id', profile.subcontractor_company_id)
      .single();
    if (data) {
      setCompany(data);
      if ((data as any).onboarding_complete) {
        navigate('/portal/subcontractor');
        return;
      }
    }
  };

  const advanceStep = async (stepNum: number) => {
    setCurrentStep(stepNum + 1);
    await refreshCompany();
  };

  if (loading || loadingCompany) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // Access revoked screen
  if (accessRevoked) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center max-w-md space-y-4">
          <AlertCircle className="w-12 h-12 text-destructive mx-auto" />
          <h1 className="text-xl font-bold text-foreground">Access Suspended</h1>
          <p className="text-muted-foreground">
            Your portal access has been suspended. Please contact your administrator.
          </p>
          <Button variant="outline" onClick={signOut} className="gap-2">
            <LogOut className="w-4 h-4" /> Sign Out
          </Button>
        </div>
      </div>
    );
  }

  if (!profile?.subcontractor_company_id) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <h1 className="text-xl font-bold text-foreground mb-2">Account Not Linked</h1>
          <p className="text-muted-foreground">
            Your account is not linked to a subcontractor company. Please contact administration.
          </p>
        </div>
      </div>
    );
  }

  const companyId = profile.subcontractor_company_id;
  const steps = [
    { num: 1, complete: company?.onboarding_step1_complete },
    { num: 2, complete: company?.onboarding_step2_complete },
    { num: 3, complete: company?.onboarding_step3_complete },
    { num: 4, complete: company?.onboarding_step4_complete },
    { num: 5, complete: company?.onboarding_step5_complete },
  ];

  // Check if current step is in draft state (not yet submitted)
  const currentStepComplete = steps.find(s => s.num === currentStep)?.complete;
  const isDraft = !currentStepComplete && currentStep <= 5;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card px-4 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-foreground">{company?.company_name || "Onboarding"}</h1>
          <p className="text-xs text-muted-foreground">Complete your onboarding to access the portal</p>
        </div>
        <Button variant="ghost" size="sm" onClick={signOut} className="gap-2">
          <LogOut className="w-4 h-4" />
          <span className="hidden sm:inline">Sign Out</span>
        </Button>
      </header>

      <div className={`${currentStep === 2 ? 'max-w-5xl' : 'max-w-2xl'} mx-auto px-4 py-8 space-y-8 transition-all duration-300`}>
        <OnboardingProgress steps={steps} currentStep={currentStep} />

        {isDraft && (
          <div className="flex items-center gap-2 justify-center">
            <Badge variant="outline" className="text-xs text-muted-foreground">
              Draft — not yet submitted
            </Badge>
          </div>
        )}

        {currentStep === 1 && (
          <OnboardingStep1 companyId={companyId} company={company} onComplete={() => advanceStep(1)} />
        )}
        {currentStep === 2 && (
          <OnboardingStep2 companyId={companyId} company={company} onComplete={() => advanceStep(2)} />
        )}
        {currentStep === 3 && (
          <OnboardingStep3 companyId={companyId} company={company} onComplete={() => advanceStep(3)} />
        )}
        {currentStep === 4 && (
          <OnboardingStep4 companyId={companyId} company={company} onComplete={() => advanceStep(4)} />
        )}
        {currentStep === 5 && (
          <OnboardingStep5 companyId={companyId} onComplete={async () => {
            await refreshCompany();
            navigate('/portal/subcontractor');
          }} />
        )}
      </div>
    </div>
  );
}
