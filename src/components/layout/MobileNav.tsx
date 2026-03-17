import { useState, useEffect } from "react";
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
  Menu,
  BarChart3,
  Calendar,
  FolderOpen,
  FileCheck,
  LogOut,
  ClipboardCheck
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

const internalNavigation = [
  { name: "Dashboard", path: "/", icon: LayoutDashboard, pageKey: null },
  { name: "Sales", path: "/sales", icon: TrendingUp, pageKey: "sales" },
  { name: "Installs", path: "/installs", icon: Wrench, pageKey: "installs" },
  { name: "Calendar", path: "/calendar", icon: Calendar, pageKey: "calendar" },
  { name: "Permitting", path: "/permitting", icon: FileText, pageKey: "permitting" },
  { name: "Funding", path: "/funding", icon: DollarSign, pageKey: "funding" },
  { name: "CX", path: "/cx", icon: Headphones, pageKey: "cx" },
  { name: "Service Cases", path: "/service-cases", icon: ClipboardCheck, pageKey: "service_cases" },
  { name: "Subcontractors", path: "/subcontractors", icon: Users, pageKey: "subcontractors" },
  { name: "Marketing", path: "/marketing-report", icon: BarChart3, pageKey: "marketing" },
  { name: "Plan Set Generator", path: "/plan-set-generator", icon: FileCheck, pageKey: "plan_set_generator" },
  { name: "Admin", path: "/admin", icon: Settings, pageKey: "admin" },
];

// Subcontractor portal navigation
const subcontractorNavigation = [
  { name: "Dashboard", path: "/portal/subcontractor", icon: LayoutDashboard, pageKey: null },
  { name: "Projects", path: "/portal/subcontractor?tab=projects", icon: FolderOpen, pageKey: null },
  { name: "Calendar", path: "/portal/subcontractor?tab=calendar", icon: Calendar, pageKey: null },
  { name: "Proposals", path: "/portal/subcontractor?tab=proposals", icon: FileCheck, pageKey: null },
];

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const { hasRole, isAdmin, signOut, profile, roles } = useAuth();
  const [permittedPageKeys, setPermittedPageKeys] = useState<string[] | null>(null);

  // Check if user is a subcontractor (and not also an admin)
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
        if (!item.pageKey) return true; // Dashboard always shown
        if (isAdmin()) return true;
        if (permittedPageKeys === null) return true;
        return permittedPageKeys.includes(item.pageKey);
      });

  return (
    <div className="lg:hidden">
      {/* Mobile Header */}
      <header className="fixed top-0 left-0 right-0 h-16 bg-sidebar border-b border-sidebar-border flex items-center justify-between px-4 z-50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg gradient-valoa flex items-center justify-center">
            <Sun className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground">
              {isSubcontractor ? "Contractor Portal" : "Blueprint"}
            </h1>
          </div>
        </div>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="text-foreground">
              <Menu className="w-6 h-6" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-72 bg-sidebar border-sidebar-border p-0 flex flex-col">
            <div className="p-6 border-b border-sidebar-border">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg gradient-valoa flex items-center justify-center">
                  <Sun className="w-6 h-6 text-primary-foreground" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-foreground">
                    {isSubcontractor ? "Contractor Portal" : "Blueprint"}
                  </h1>
                  <p className="text-xs text-muted-foreground">by Valoa</p>
                </div>
              </div>
            </div>

            <nav className="flex-1 overflow-y-auto p-4 space-y-1">
              {visibleNav.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 rounded-lg text-sidebar-foreground hover:bg-sidebar-accent transition-all duration-200"
                  activeClassName="bg-sidebar-accent text-valoa-mint"
                >
                  <item.icon className="w-5 h-5" />
                  <span className="font-medium">{item.name}</span>
                </NavLink>
              ))}
            </nav>

            <div className="mt-auto p-4 space-y-3 border-t border-sidebar-border">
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
                onClick={() => {
                  signOut();
                  setOpen(false);
                }}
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
          </SheetContent>
        </Sheet>
      </header>

      {/* Spacer for fixed header */}
      <div className="h-16" />
    </div>
  );
}
