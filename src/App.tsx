import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { ImpersonationBanner } from "@/components/admin/ImpersonationBanner";
import Dashboard from "./pages/Dashboard";
import Sales from "./pages/Sales";
import Installs from "./pages/Installs";
import Permitting from "./pages/Permitting";
import Funding from "./pages/Funding";
import CX from "./pages/CX";
import Subcontractors from "./pages/Subcontractors";
import Admin from "./pages/Admin";
import Accounting from "./pages/Accounting";
import ProjectDetail from "./pages/ProjectDetail";
import CustomerRecord from "./pages/CustomerRecord";
import CustomerPortal from "./pages/CustomerPortal";
import CustomerPortalSignup from "./pages/CustomerPortalSignup";
import SalesRepPortal from "./pages/SalesRepPortal";
import SubcontractorPortal from "./pages/SubcontractorPortal";
import SubcontractorOnboarding from "./pages/SubcontractorOnboarding";
import UserProfile from "./pages/UserProfile";
import Auth from "./pages/Auth";
import NotFound from "./pages/NotFound";
import Marketing from "./pages/MarketingReport";
import AccountingDetail from "./pages/AccountingDetail";
import CalendarPage from "./pages/Calendar";
import ServiceCases from "./pages/ServiceCases";
import ResetPassword from "./pages/ResetPassword";
import PublicJobSiteCheckout from "./pages/PublicJobSiteCheckout";
import PlanSetGenerator from "./pages/PlanSetGenerator";
import PublicOnboarding from "./pages/PublicOnboarding";
import NotificationSettings from "./pages/NotificationSettings";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <AuthProvider>
        <div className="dark">
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <ImpersonationBanner />
            <Routes>
              {/* Auth Routes */}
              <Route path="/auth" element={<Auth />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/public/job-site-checkout/:slug" element={<PublicJobSiteCheckout />} />
              <Route path="/public/onboarding/:slug" element={<PublicOnboarding />} />
              
              {/* Internal App Routes - Protected */}
              <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/sales" element={<ProtectedRoute><Sales /></ProtectedRoute>} />
              <Route path="/installs" element={<ProtectedRoute><Installs /></ProtectedRoute>} />
              <Route path="/calendar" element={<ProtectedRoute><CalendarPage /></ProtectedRoute>} />
              <Route path="/permitting" element={<ProtectedRoute><Permitting /></ProtectedRoute>} />
              <Route path="/funding" element={<ProtectedRoute><Funding /></ProtectedRoute>} />
              <Route path="/cx" element={<ProtectedRoute><CX /></ProtectedRoute>} />
              <Route path="/service-cases" element={<ProtectedRoute><ServiceCases /></ProtectedRoute>} />
              <Route path="/subcontractors" element={<ProtectedRoute><Subcontractors /></ProtectedRoute>} />
              <Route path="/admin" element={<ProtectedRoute requiredRoles={['admin']}><Admin /></ProtectedRoute>} />
              <Route path="/accounting" element={<ProtectedRoute requiredRoles={['accounting', 'admin']}><Accounting /></ProtectedRoute>} />
              <Route path="/accounting/:id" element={<ProtectedRoute requiredRoles={['accounting', 'admin']}><AccountingDetail /></ProtectedRoute>} />
              <Route path="/marketing-report" element={<ProtectedRoute><Marketing /></ProtectedRoute>} />
              <Route path="/plan-set-generator" element={<ProtectedRoute><PlanSetGenerator /></ProtectedRoute>} />
              <Route path="/projects/:id" element={<ProtectedRoute><ProjectDetail /></ProtectedRoute>} />
              <Route path="/customers/:id" element={<ProtectedRoute><CustomerRecord /></ProtectedRoute>} />
              <Route path="/profile" element={<ProtectedRoute><UserProfile /></ProtectedRoute>} />
              <Route path="/notification-settings" element={<ProtectedRoute><NotificationSettings /></ProtectedRoute>} />
              
              {/* Portal Routes */}
              <Route path="/portal/customer" element={<CustomerPortal />} />
              <Route path="/portal/customer/signup" element={<CustomerPortalSignup />} />
              <Route path="/portal/rep" element={
                <ProtectedRoute requiredRoles={['sales_rep', 'sales_admin', 'admin', 'sales_rep_manager', 'setter']}>
                  <SalesRepPortal />
                </ProtectedRoute>
              } />
              <Route path="/portal/subcontractor" element={
                <ProtectedRoute requiredRoles={['subcontractor']} allowSubcontractor={true}>
                  <SubcontractorPortal />
                </ProtectedRoute>
              } />
              <Route path="/portal/subcontractor/onboarding" element={
                <ProtectedRoute requiredRoles={['subcontractor']} allowSubcontractor={true}>
                  <SubcontractorOnboarding />
                </ProtectedRoute>
              } />
              
              <Route path="*" element={<NotFound />} />
            </Routes>
          </TooltipProvider>
        </div>
      </AuthProvider>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;
