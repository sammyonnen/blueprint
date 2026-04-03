import { Navigate, useLocation } from "react-router-dom";
import { useAuth, AppRole } from "@/hooks/useAuth";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRoles?: AppRole[];
  allowSubcontractor?: boolean;
}

export function ProtectedRoute({ children, requiredRoles, allowSubcontractor = false }: ProtectedRouteProps) {
  const { user, loading, hasRole, hasAnyRole, isAdmin, isImpersonating, realIsAdmin } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  // When an admin is impersonating, skip all portal redirects — let them see whichever page
  // the impersonated role would see, but don't force-redirect them away
  if (isImpersonating && realIsAdmin) {
    // Still check requiredRoles so they see the right content
    if (requiredRoles && requiredRoles.length > 0) {
      if (!isAdmin() && !hasAnyRole(requiredRoles)) {
        return <Navigate to="/" replace />;
      }
    }
    return <>{children}</>;
  }
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  // Subcontractors should be redirected to their portal for internal pages
  const isSubcontractor = hasRole('subcontractor');
  const isCustomer = hasRole('customer');
  const isOnSubPortalRoute = location.pathname.startsWith('/portal/subcontractor');
  const isOnCustomerPortalRoute = location.pathname.startsWith('/portal/customer');
  const isOnRepPortalRoute = location.pathname.startsWith('/portal/rep');
  
  // Customers should always be redirected to customer portal
  if (isCustomer && !isAdmin() && !isOnCustomerPortalRoute) {
    return <Navigate to="/portal/customer" replace />;
  }

  // Sales reps, sales rep managers, and setters (who are not admins) should always go to rep portal
  const isSalesRepOnly = (hasRole('sales_rep') || hasRole('sales_admin') || hasRole('sales_rep_manager') || hasRole('setter')) && !isAdmin() && !isSubcontractor && !isCustomer;
  const isManagerOnAllowedRoute = hasRole('sales_rep_manager') && location.pathname.startsWith('/marketing-report');
  if (isSalesRepOnly && !isOnRepPortalRoute && !isManagerOnAllowedRoute) {
    return <Navigate to="/portal/rep" replace />;
  }

  // If user is a subcontractor (and ONLY a subcontractor, not also an admin)
  // and this route doesn't allow subcontractors, redirect to portal
  if (isSubcontractor && !isAdmin() && !allowSubcontractor && !isOnSubPortalRoute) {
    return <Navigate to="/portal/subcontractor" replace />;
  }

  // If specific roles are required, check access
  if (requiredRoles && requiredRoles.length > 0) {
    // Admins always have access
    if (!isAdmin() && !hasAnyRole(requiredRoles)) {
      return <Navigate to="/" replace />;
    }
  }

  return <>{children}</>;
}
