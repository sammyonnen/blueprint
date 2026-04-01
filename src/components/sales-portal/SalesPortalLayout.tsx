import { ReactNode, useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { 
  Users, 
  Calendar,
  ExternalLink,
  Briefcase,
  DollarSign,
  LogOut,
  Menu,
  X,
  Sun,
  LayoutDashboard,
  BarChart3,
  UserCog,
  MessageSquare,
  TrendingUp
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface SalesPortalLayoutProps {
  children: ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  repName: string;
  onSignOut: () => void;
  isManager?: boolean;
  isRep?: boolean;
  isSetter?: boolean;
}

// Quick Links - external tools
const quickLinksItems = [
  { id: "proposal", label: "New Proposal", icon: ExternalLink, isExternal: true, externalUrl: "https://app.subcontractorhub.com/valoa-solar-llc/home" },
  { id: "teams", label: "Microsoft Teams", icon: MessageSquare, isExternal: true, externalUrl: "https://teams.microsoft.com/v2/" },
];

const setterQuickLinksItems = [
  { id: "bookings", label: "Bookings", icon: ExternalLink, isExternal: true, externalUrl: "https://outlook.office.com/book/EnergyProgramConsultation1@valoasolar.com/" },
  { id: "teams", label: "Microsoft Teams", icon: MessageSquare, isExternal: true, externalUrl: "https://teams.microsoft.com/v2/" },
];

const setterNavItems = [
  { id: "setter-dashboard", label: "Setter Dashboard", icon: LayoutDashboard },
  { id: "all-leads", label: "All Leads", icon: Users },
];

const repNavItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "leads", label: "Leads", icon: Users },
  { id: "appointments", label: "Appointments", icon: Calendar },
  { id: "projects", label: "Active Projects", icon: Briefcase },
  { id: "commissions", label: "Commissions", icon: DollarSign },
];

const managerOverviewItems = [
  { id: "manager-leads", label: "All Leads", icon: Users },
  { id: "manager-appointments", label: "All Appointments", icon: Calendar },
  { id: "manager-calendar", label: "Team Calendar", icon: Calendar },
  { id: "manager-marketing", label: "Marketing", icon: Sun, isInternal: true, internalUrl: "/marketing-report" },
];

const managerRepsItems = [
  { id: "manager-dashboard", label: "Team Dashboard", icon: BarChart3 },
  { id: "manager-tasks", label: "Team Tasks", icon: UserCog },
  { id: "manager-reassign", label: "Assign Appointments", icon: UserCog },
];

const managerSettersItems = [
  { id: "manager-setter-activity", label: "Setter Activity", icon: Users },
];

const managerNavItems = [...managerOverviewItems, ...managerRepsItems, ...managerSettersItems];

export function SalesPortalLayout({ 
  children, 
  activeTab, 
  setActiveTab,
  repName,
  onSignOut,
  isManager = false,
  isRep = true,
  isSetter = false,
}: SalesPortalLayoutProps) {
  const { user } = useAuth();
  const [taskCount, setTaskCount] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Fetch open task count for notification badge
  useEffect(() => {
    if (!user) return;
    const fetchTaskCount = async () => {
      const { count } = await supabase
        .from('project_tasks')
        .select('id', { count: 'exact', head: true })
        .eq('assigned_to_id', user.id)
        .in('status', ['open', 'in_progress']);
      setTaskCount(count || 0);
    };
    fetchTaskCount();
  }, [user]);

  const handleNavClick = (item: { id: string; isExternal?: boolean; externalUrl?: string; isInternal?: boolean; internalUrl?: string }) => {
    if (item.isExternal && item.externalUrl) {
      window.open(item.externalUrl, "_blank", "noopener,noreferrer");
      return;
    }
    if (item.isInternal && item.internalUrl) {
      window.location.href = item.internalUrl;
      return;
    }
    setActiveTab(item.id);
    setMobileMenuOpen(false);
  };

  const currentQuickLinks = isSetter ? setterQuickLinksItems : quickLinksItems;

  // Build nav items based on roles
  const allNavItems = [
    ...(isSetter ? setterNavItems : []),
    ...(isRep && !isSetter ? repNavItems : []),
    ...(isManager ? managerNavItems : []),
  ];

  // For bottom nav on mobile, show a condensed set
  const bottomNavItems = [
    ...(isSetter ? setterNavItems : []),
    ...(isRep && !isSetter ? repNavItems : []),
    ...(isManager ? managerNavItems.filter(i => i.id !== 'manager-reassign') : []),
  ];

  return (
    <div className="min-h-screen bg-background flex w-full overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 flex-shrink-0 flex-col bg-card border-r border-border">
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg gradient-sisu flex items-center justify-center flex-shrink-0">
              <Sun className="w-6 h-6 text-primary-foreground" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-lg text-foreground">Sisu</h1>
              <p className="text-xs text-muted-foreground">
                {isManager && isRep ? 'Sales Portal' : isManager ? 'Manager Portal' : 'Sales Portal'}
              </p>
            </div>
          </div>
        </div>
        
        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          {/* Quick Links */}
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest px-3 pb-1">Quick Links</p>
          {currentQuickLinks.map((item) => (
            <Button
              key={item.id}
              variant="ghost"
              className="w-full justify-start gap-3"
              onClick={() => handleNavClick(item)}
            >
              <item.icon className="w-5 h-5" />
              {item.label}
              <ExternalLink className="w-3 h-3 ml-auto opacity-50" />
            </Button>
          ))}

          <Separator className="my-3" />

          {/* Setter or Rep section */}
          {isSetter && (
            <>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest px-3 pb-1">Setter</p>
              {setterNavItems.map((item) => (
                <Button
                  key={item.id}
                  variant={activeTab === item.id ? "secondary" : "ghost"}
                  className={cn(
                    "w-full justify-start gap-3",
                    activeTab === item.id && "bg-sisu-orange/10 text-sisu-orange hover:bg-sisu-orange/20"
                  )}
                  onClick={() => handleNavClick(item)}
                >
                  <item.icon className="w-5 h-5" />
                  {item.label}
                </Button>
              ))}
            </>
          )}
          {isRep && !isSetter && (
            <>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest px-3 pb-1">Rep</p>
              {repNavItems.map((item) => (
                <Button
                  key={item.id}
                  variant={activeTab === item.id ? "secondary" : "ghost"}
                  className={cn(
                    "w-full justify-start gap-3 relative",
                    activeTab === item.id && "bg-sisu-orange/10 text-sisu-orange hover:bg-sisu-orange/20"
                  )}
                  onClick={() => handleNavClick(item)}
                >
                  <item.icon className="w-5 h-5" />
                  {item.label}
                  {item.id === "dashboard" && taskCount > 0 && (
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 min-w-5 h-5 rounded-full bg-destructive text-destructive-foreground text-xs flex items-center justify-center px-1 font-semibold">
                      {taskCount}
                    </span>
                  )}
                </Button>
              ))}
            </>
          )}

          {isManager && (
            <>
              <Separator className="my-3" />
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest px-3 pb-1">Manager</p>

              <p className="text-[9px] font-medium text-muted-foreground/60 uppercase tracking-wider px-3 pt-2 pb-0.5">Overview</p>
              {managerOverviewItems.map((item) => (
                <Button key={item.id} variant={activeTab === item.id ? "secondary" : "ghost"} className={cn("w-full justify-start gap-3", activeTab === item.id && "bg-sisu-orange/10 text-sisu-orange hover:bg-sisu-orange/20")} onClick={() => handleNavClick(item)}>
                  <item.icon className="w-5 h-5" /> {item.label}
                </Button>
              ))}

              <p className="text-[9px] font-medium text-muted-foreground/60 uppercase tracking-wider px-3 pt-2 pb-0.5">Reps</p>
              {managerRepsItems.map((item) => (
                <Button key={item.id} variant={activeTab === item.id ? "secondary" : "ghost"} className={cn("w-full justify-start gap-3", activeTab === item.id && "bg-sisu-orange/10 text-sisu-orange hover:bg-sisu-orange/20")} onClick={() => handleNavClick(item)}>
                  <item.icon className="w-5 h-5" /> {item.label}
                </Button>
              ))}

              <p className="text-[9px] font-medium text-muted-foreground/60 uppercase tracking-wider px-3 pt-2 pb-0.5">Setters</p>
              {managerSettersItems.map((item) => (
                <Button key={item.id} variant={activeTab === item.id ? "secondary" : "ghost"} className={cn("w-full justify-start gap-3", activeTab === item.id && "bg-sisu-orange/10 text-sisu-orange hover:bg-sisu-orange/20")} onClick={() => handleNavClick(item)}>
                  <item.icon className="w-5 h-5" /> {item.label}
                </Button>
              ))}
            </>
          )}
        </nav>

        <div className="p-4 border-t border-border">
          <div className="text-xs text-muted-foreground mb-2 truncate">
            {repName}
          </div>
          <Button variant="ghost" className="w-full justify-start gap-3" onClick={onSignOut}>
            <LogOut className="w-5 h-5" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="flex-1 flex flex-col min-h-0 min-w-0 w-full">
        <header className="md:hidden flex items-center justify-between p-4 bg-card border-b border-border">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg gradient-sisu flex items-center justify-center flex-shrink-0">
              <Sun className="w-5 h-5 text-primary-foreground" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-foreground">Sisu</h1>
              <p className="text-xs text-muted-foreground">Sales Portal</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="flex-shrink-0">
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </Button>
        </header>

        {/* Mobile Menu Overlay */}
        {mobileMenuOpen && (
          <div className="md:hidden fixed inset-0 z-50 bg-background/95 backdrop-blur-sm">
            <div className="flex flex-col h-full">
              <div className="flex items-center justify-between p-4 border-b border-border">
                <h1 className="font-bold text-foreground">Sisu</h1>
                <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(false)}>
                  <X className="w-6 h-6" />
                </Button>
              </div>
              <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
                {/* Quick Links */}
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest px-3 py-2">Quick Links</p>
                {currentQuickLinks.map((item) => (
                  <Button
                    key={item.id}
                    variant="ghost"
                    className="w-full justify-start gap-3 text-lg py-6"
                    onClick={() => handleNavClick(item)}
                  >
                    <item.icon className="w-6 h-6" />
                    {item.label}
                    <ExternalLink className="w-4 h-4 ml-auto opacity-50" />
                  </Button>
                ))}

                <Separator className="my-3" />

                {/* Setter or Rep */}
                {isSetter && (
                  <>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest px-3 py-2">Setter</p>
                    {setterNavItems.map((item) => (
                      <Button
                        key={item.id}
                        variant={activeTab === item.id ? "secondary" : "ghost"}
                        className={cn(
                          "w-full justify-start gap-3 text-lg py-6",
                          activeTab === item.id && "bg-sisu-orange/10 text-sisu-orange"
                        )}
                        onClick={() => handleNavClick(item)}
                      >
                        <item.icon className="w-6 h-6" />
                        {item.label}
                      </Button>
                    ))}
                  </>
                )}
                {isRep && !isSetter && repNavItems.map((item) => (
                  <Button
                    key={item.id}
                    variant={activeTab === item.id ? "secondary" : "ghost"}
                    className={cn(
                      "w-full justify-start gap-3 text-lg py-6 relative",
                      activeTab === item.id && "bg-sisu-orange/10 text-sisu-orange"
                    )}
                    onClick={() => handleNavClick(item)}
                  >
                    <item.icon className="w-6 h-6" />
                    {item.label}
                    {item.id === "dashboard" && taskCount > 0 && (
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 min-w-6 h-6 rounded-full bg-destructive text-destructive-foreground text-sm flex items-center justify-center px-1 font-semibold">
                        {taskCount}
                      </span>
                    )}
                  </Button>
                ))}
                {isManager && (
                  <>
                    <Separator className="my-3" />
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest px-3 py-2">Manager</p>

                    <p className="text-[10px] font-medium text-muted-foreground/60 uppercase tracking-wider px-3 pt-1 pb-0.5">Overview</p>
                    {managerOverviewItems.map((item) => (
                      <Button key={item.id} variant={activeTab === item.id ? "secondary" : "ghost"} className={cn("w-full justify-start gap-3 text-lg py-6", activeTab === item.id && "bg-sisu-orange/10 text-sisu-orange")} onClick={() => handleNavClick(item)}>
                        <item.icon className="w-6 h-6" /> {item.label}
                      </Button>
                    ))}

                    <p className="text-[10px] font-medium text-muted-foreground/60 uppercase tracking-wider px-3 pt-1 pb-0.5">Reps</p>
                    {managerRepsItems.map((item) => (
                      <Button key={item.id} variant={activeTab === item.id ? "secondary" : "ghost"} className={cn("w-full justify-start gap-3 text-lg py-6", activeTab === item.id && "bg-sisu-orange/10 text-sisu-orange")} onClick={() => handleNavClick(item)}>
                        <item.icon className="w-6 h-6" /> {item.label}
                      </Button>
                    ))}

                    <p className="text-[10px] font-medium text-muted-foreground/60 uppercase tracking-wider px-3 pt-1 pb-0.5">Setters</p>
                    {managerSettersItems.map((item) => (
                      <Button key={item.id} variant={activeTab === item.id ? "secondary" : "ghost"} className={cn("w-full justify-start gap-3 text-lg py-6", activeTab === item.id && "bg-sisu-orange/10 text-sisu-orange")} onClick={() => handleNavClick(item)}>
                        <item.icon className="w-6 h-6" /> {item.label}
                      </Button>
                    ))}
                  </>
                )}
              </nav>
              <div className="p-4 border-t border-border">
                <div className="text-sm text-muted-foreground mb-3">
                  Signed in as {repName}
                </div>
                <Button variant="ghost" className="w-full justify-start gap-3" onClick={onSignOut}>
                  <LogOut className="w-5 h-5" />
                  Sign Out
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 overflow-auto min-h-0 w-full">
          {children}
        </main>

      </div>
    </div>
  );
}
