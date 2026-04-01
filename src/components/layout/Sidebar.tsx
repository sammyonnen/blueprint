import { NavLink } from "@/components/NavLink";
import { useState, useEffect } from "react";
import { 
  LayoutDashboard,
  TrendingUp,
  FileText,
  Wrench,
  Headphones,
  DollarSign,
  Users,
  Settings,
  Calculator,
  LogOut,
  BarChart3,
  Calendar,
  FolderOpen,
  FileCheck,
  ClipboardCheck
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import sisuIcon from "@/assets/sisu_icon.png";

// page_key values must match what's stored in role_permissions table
const internalNavigation = [
  { name: "Dashboard", path: "/", icon: LayoutDashboard, roles: null, pageKey: null },
  { name: "Sales", path: "/sales", icon: TrendingUp, roles: null, pageKey: "sales" },
  { name: "Installs", path: "/installs", icon: Wrench, roles: null, pageKey: "installs" },
  { name: "Calendar", path: "/calendar", icon: Calendar, roles: null, pageKey: "calendar" },
  { name: "Permitting", path: "/permitting", icon: FileText, roles: null, pageKey: "permitting" },
  { name: "Funding", path: "/funding", icon: DollarSign, roles: null, pageKey: "funding" },
  { name: "CX", path: "/cx", icon: Headphones, roles: null, pageKey: "cx" },
  { name: "Service Cases", path: "/service-cases", icon: ClipboardCheck, roles: null, pageKey: "service_cases" },
  { name: "Subcontractors", path: "/subcontractors", icon: Users, roles: null, pageKey: "subcontractors" },
  { name: "Marketing", path: "/marketing-report", icon: BarChart3, roles: null, pageKey: "marketing" },
  { name: "Plan Set Generator", path: "/plan-set-generator", icon: FileCheck, roles: null, pageKey: "plan_set_generator" },
  { name: "Accounting", path: "/accounting", icon: Calculator, roles: ['accounting', 'admin'] as const, pageKey: "accounting" },
  
  { name: "Admin", path: "/admin", icon: Settings, roles: ['admin'] as const, pageKey: "admin" },
];

// Subcontractor portal navigation
const subcontractorNavigation = [
  { name: "Dashboard", path: "/portal/subcontractor", icon: LayoutDashboard },
  { name: "Projects", path: "/portal/subcontractor?tab=projects", icon: FolderOpen },
  { name: "Calendar", path: "/portal/subcontractor?tab=calendar", icon: Calendar },
  { name: "Proposals", path: "/portal/subcontractor?tab=proposals", icon: FileCheck },
];

export function Sidebar() {
  const { hasRole, hasAnyRole, isAdmin, signOut, profile, roles } = useAuth();
  const [permittedPageKeys, setPermittedPageKeys] = useState<string[] | null>(null);

  const isSubcontractor = hasRole('subcontractor') && !isAdmin();

  useEffect(() => {
    if (isSubcontractor || isAdmin() || roles.length === 0) return;
    supabase
      .from('role_permissions')
      .select('page_key, can_access, role')
      .in('role', roles)
      .then(({ data }) => {
        if (!data) return;
        const allowed = data.filter(p => p.can_access).map(p => p.page_key);
        setPermittedPageKeys(allowed);
      });
  }, [roles, isSubcontractor]);

  const visibleNav = isSubcontractor 
    ? subcontractorNavigation 
    : internalNavigation.filter(item => {
        if (item.roles) {
          return isAdmin() || hasAnyRole(item.roles as any);
        }
        if (!item.pageKey) return true;
        if (isAdmin()) return true;
        if (permittedPageKeys === null) return true;
        return permittedPageKeys.includes(item.pageKey);
      });

  return (
    <aside className="hidden lg:flex fixed left-0 top-0 h-screen w-64 bg-sidebar border-r border-sidebar-border flex-col">
      {/* Logo */}
      <div className="p-6 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <img src={sisuIcon} alt="Sisu" className="w-10 h-10" />
          <div>
            <h1 className="text-xl font-bold text-foreground tracking-tight">
              {isSubcontractor ? "Contractor Portal" : "Blueprint"}
            </h1>
            <p className="text-xs text-muted-foreground">by Sisu</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {visibleNav.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className="flex items-center gap-3 px-4 py-3 rounded-lg text-sidebar-foreground hover:bg-sidebar-accent transition-all duration-200 group"
            activeClassName="bg-sidebar-accent text-sisu-cyan glow-cyan"
          >
            <item.icon className={cn(
              "w-5 h-5 transition-colors",
              "group-hover:text-sisu-cyan"
            )} />
            <span className="font-medium">{item.name}</span>
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-sidebar-border space-y-3">
        {profile && (
          <div className="px-4 py-2">
            <p className="text-sm font-medium text-foreground">
              {profile.first_name} {profile.last_name}
            </p>
            <p className="text-xs text-muted-foreground">{profile.email}</p>
          </div>
        )}
        <Button 
          variant="ghost" 
          className="w-full justify-start text-muted-foreground hover:text-foreground"
          onClick={() => signOut()}
        >
          <LogOut className="w-4 h-4 mr-2" />
          Sign Out
        </Button>
        <div className="px-4 py-3 rounded-lg bg-sidebar-accent">
          <p className="text-xs text-muted-foreground">
            {isSubcontractor ? "Your partner portal" : "Powered by Sisu Home"}
          </p>
        </div>
      </div>
    </aside>
  );
}
