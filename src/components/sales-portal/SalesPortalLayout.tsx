import { ReactNode, useState } from "react";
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
  UserCog
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";

interface SalesPortalLayoutProps {
  children: ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  repName: string;
  onSignOut: () => void;
  isManager?: boolean;
  isRep?: boolean;
}

const repNavItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "leads", label: "Leads", icon: Users },
  { id: "appointments", label: "Appointments", icon: Calendar },
  { id: "proposal", label: "New Proposal", icon: ExternalLink, isExternal: true },
  { id: "projects", label: "Active Projects", icon: Briefcase },
  { id: "commissions", label: "Commissions", icon: DollarSign },
];

const managerNavItems = [
  { id: "manager-dashboard", label: "Team Dashboard", icon: BarChart3 },
  { id: "manager-calendar", label: "Team Calendar", icon: Calendar },
  { id: "manager-reassign", label: "Assign Appointments", icon: UserCog },
];

export function SalesPortalLayout({ 
  children, 
  activeTab, 
  setActiveTab,
  repName,
  onSignOut,
  isManager = false,
  isRep = true,
}: SalesPortalLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (item: { id: string; isExternal?: boolean }) => {
    if (item.isExternal) {
      window.open("https://subhub.valoasolar.com", "_blank");
      return;
    }
    setActiveTab(item.id);
    setMobileMenuOpen(false);
  };

  // Build nav items based on roles
  const allNavItems = [
    ...(isRep ? repNavItems : []),
    ...(isManager && isRep ? [{ id: "__separator", label: "", icon: Users }] : []),
    ...(isManager ? managerNavItems : []),
  ];

  // For bottom nav on mobile, show a condensed set
  const bottomNavItems = [
    ...(isRep ? repNavItems.filter(i => !i.isExternal) : []),
    ...(isManager ? managerNavItems.filter(i => i.id !== 'manager-reassign') : []),
  ];

  return (
    <div className="min-h-screen bg-background flex w-full overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 flex-shrink-0 flex-col bg-card border-r border-border">
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg gradient-valoa flex items-center justify-center flex-shrink-0">
              <Sun className="w-6 h-6 text-primary-foreground" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-lg text-foreground">Valoa</h1>
              <p className="text-xs text-muted-foreground">
                {isManager && isRep ? 'Sales Portal' : isManager ? 'Manager Portal' : 'Sales Portal'}
              </p>
            </div>
          </div>
        </div>
        
        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          {isRep && (
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest px-3 pb-1">Rep</p>
          )}
          {repNavItems.map((item) => isRep && (
            <Button
              key={item.id}
              variant={activeTab === item.id ? "secondary" : "ghost"}
              className={cn(
                "w-full justify-start gap-3",
                activeTab === item.id && "bg-valoa-gold/10 text-valoa-gold hover:bg-valoa-gold/20"
              )}
              onClick={() => handleNavClick(item)}
            >
              <item.icon className="w-5 h-5" />
              {item.label}
              {item.isExternal && <ExternalLink className="w-3 h-3 ml-auto opacity-50" />}
            </Button>
          ))}

          {isManager && (
            <>
              {isRep && <Separator className="my-3" />}
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest px-3 pb-1">Manager</p>
              {managerNavItems.map((item) => (
                <Button
                  key={item.id}
                  variant={activeTab === item.id ? "secondary" : "ghost"}
                  className={cn(
                    "w-full justify-start gap-3",
                    activeTab === item.id && "bg-valoa-gold/10 text-valoa-gold hover:bg-valoa-gold/20"
                  )}
                  onClick={() => handleNavClick(item)}
                >
                  <item.icon className="w-5 h-5" />
                  {item.label}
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
            <div className="w-8 h-8 rounded-lg gradient-valoa flex items-center justify-center flex-shrink-0">
              <Sun className="w-5 h-5 text-primary-foreground" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-foreground">Valoa</h1>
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
                <h1 className="font-bold text-foreground">Valoa</h1>
                <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(false)}>
                  <X className="w-6 h-6" />
                </Button>
              </div>
              <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
                {isRep && repNavItems.map((item) => (
                  <Button
                    key={item.id}
                    variant={activeTab === item.id ? "secondary" : "ghost"}
                    className={cn(
                      "w-full justify-start gap-3 text-lg py-6",
                      activeTab === item.id && "bg-valoa-gold/10 text-valoa-gold"
                    )}
                    onClick={() => handleNavClick(item)}
                  >
                    <item.icon className="w-6 h-6" />
                    {item.label}
                    {item.isExternal && <ExternalLink className="w-4 h-4 ml-auto opacity-50" />}
                  </Button>
                ))}
                {isManager && (
                  <>
                    {isRep && <Separator className="my-3" />}
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest px-3 py-2">Manager</p>
                    {managerNavItems.map((item) => (
                      <Button
                        key={item.id}
                        variant={activeTab === item.id ? "secondary" : "ghost"}
                        className={cn(
                          "w-full justify-start gap-3 text-lg py-6",
                          activeTab === item.id && "bg-valoa-gold/10 text-valoa-gold"
                        )}
                        onClick={() => handleNavClick(item)}
                      >
                        <item.icon className="w-6 h-6" />
                        {item.label}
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

        {/* Mobile Bottom Navigation */}
        <nav className="md:hidden flex items-center justify-around p-2 bg-card border-t border-border safe-area-pb">
          {bottomNavItems.map((item) => (
            <Button
              key={item.id}
              variant="ghost"
              size="sm"
              className={cn(
                "flex-col gap-1 h-auto py-2 px-1 min-w-0 flex-1",
                activeTab === item.id && "text-valoa-gold"
              )}
              onClick={() => handleNavClick(item)}
            >
              <item.icon className="w-5 h-5" />
              <span className="text-[9px] leading-tight text-center whitespace-normal max-w-full">{item.label}</span>
            </Button>
          ))}
        </nav>
      </div>
    </div>
  );
}
