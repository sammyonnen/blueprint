import { Navigate, useLocation } from "react-router-dom";
import { useAuth, AppRole } from "@/hooks/useAuth";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRoles?: AppRole[];
  allowSubcontractor?: boolean;
}

export function ProtectedRoute({ children, requiredRoles, allowSubcontractor = false }: ProtectedRouteProps) {
  const { user, loading, hasRole, hasAnyRole, isAdmin } = useAuth();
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
  
  // Customers should always be redirected to customer portal
  if (isCustomer && !isAdmin() && !isOnCustomerPortalRoute) {
    return <Navigate to="/portal/customer" replace />;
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
