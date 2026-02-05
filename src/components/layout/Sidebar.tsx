import { NavLink } from "@/components/NavLink";
import { 
  LayoutDashboard,
  TrendingUp,
  FileText,
  Wrench,
  Headphones,
  DollarSign,
  Users,
  Settings,
  Sun,
  Calculator,
  LogOut,
  BarChart3,
  Calendar,
  FolderOpen,
  FileCheck
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";

// Internal navigation for regular staff
const internalNavigation = [
  { name: "Dashboard", path: "/", icon: LayoutDashboard, roles: null },
  { name: "Sales", path: "/sales", icon: TrendingUp, roles: null },
  { name: "Installs", path: "/installs", icon: Wrench, roles: null },
  { name: "Calendar", path: "/calendar", icon: Calendar, roles: null },
  { name: "Permitting", path: "/permitting", icon: FileText, roles: null },
  { name: "Funding", path: "/funding", icon: DollarSign, roles: null },
  { name: "CX", path: "/cx", icon: Headphones, roles: null },
  { name: "Subcontractors", path: "/subcontractors", icon: Users, roles: null },
  { name: "Marketing", path: "/marketing-report", icon: BarChart3, roles: null },
  { name: "Accounting", path: "/accounting", icon: Calculator, roles: ['accounting', 'admin'] as const },
  { name: "Admin", path: "/admin", icon: Settings, roles: ['admin'] as const },
];

// Subcontractor portal navigation
const subcontractorNavigation = [
  { name: "Dashboard", path: "/portal/subcontractor", icon: LayoutDashboard },
  { name: "Projects", path: "/portal/subcontractor?tab=projects", icon: FolderOpen },
  { name: "Calendar", path: "/portal/subcontractor?tab=calendar", icon: Calendar },
  { name: "Proposals", path: "/portal/subcontractor?tab=proposals", icon: FileCheck },
];

export function Sidebar() {
  const { hasRole, hasAnyRole, isAdmin, signOut, profile } = useAuth();

  // Check if user is a subcontractor (and not also an admin)
  const isSubcontractor = hasRole('subcontractor') && !isAdmin();

  // Use appropriate navigation based on user type
  const navigation = isSubcontractor ? subcontractorNavigation : internalNavigation;

  const visibleNav = isSubcontractor 
    ? subcontractorNavigation 
    : internalNavigation.filter(item => {
        if (!item.roles) return true;
        return isAdmin() || hasAnyRole(item.roles as any);
      });

  return (
    <aside className="hidden lg:flex fixed left-0 top-0 h-screen w-64 bg-sidebar border-r border-sidebar-border flex-col">
      {/* Logo */}
      <div className="p-6 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg gradient-valoa flex items-center justify-center">
            <Sun className="w-6 h-6 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground tracking-tight">
              {isSubcontractor ? "Contractor Portal" : "Blueprint"}
            </h1>
            <p className="text-xs text-muted-foreground">by Valoa</p>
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
            activeClassName="bg-sidebar-accent text-valoa-mint glow-teal"
          >
            <item.icon className={cn(
              "w-5 h-5 transition-colors",
              "group-hover:text-valoa-teal"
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
            {isSubcontractor ? "Your partner portal" : "Solar energy, simplified."}
          </p>
        </div>
      </div>
    </aside>
  );
}
