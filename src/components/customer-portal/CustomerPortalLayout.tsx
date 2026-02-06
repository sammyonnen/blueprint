import { ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { 
  LayoutDashboard, 
  Calendar,
  FileText,
  Wrench,
  Phone,
  LogOut,
  Menu,
  X,
  Sun
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CustomerPortalLayoutProps {
  children: ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  customerName: string;
  onSignOut: () => void;
  hasDesignPendingApproval?: boolean;
}

const navItems = [
  { id: "status", label: "Project Status", icon: LayoutDashboard },
  { id: "events", label: "Scheduled Events", icon: Calendar },
  { id: "details", label: "Project Details", icon: FileText },
  { id: "service", label: "Service Request", icon: Wrench },
  { id: "contact", label: "Contact", icon: Phone },
];

export function CustomerPortalLayout({ 
  children, 
  activeTab, 
  setActiveTab,
  customerName,
  onSignOut,
  hasDesignPendingApproval
}: CustomerPortalLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (tabId: string) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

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
              <p className="text-xs text-muted-foreground">Customer Portal</p>
            </div>
          </div>
        </div>
        
        <nav className="flex-1 p-4 space-y-2">
          {navItems.map((item) => (
            <Button
              key={item.id}
              variant={activeTab === item.id ? "secondary" : "ghost"}
              className={cn(
                "w-full justify-start gap-3 relative",
                activeTab === item.id && "bg-valoa-gold/10 text-valoa-gold hover:bg-valoa-gold/20"
              )}
              onClick={() => handleNavClick(item.id)}
            >
              <item.icon className="w-5 h-5" />
              {item.label}
              {item.id === 'details' && hasDesignPendingApproval && (
                <span className="ml-auto w-2.5 h-2.5 rounded-full bg-valoa-orange animate-pulse" />
              )}
            </Button>
          ))}
        </nav>

        <div className="p-4 border-t border-border">
          <div className="text-xs text-muted-foreground mb-2 truncate">
            {customerName}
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
              <p className="text-xs text-muted-foreground">Customer Portal</p>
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
              <nav className="flex-1 p-4 space-y-2">
                {navItems.map((item) => (
                  <Button
                    key={item.id}
                    variant={activeTab === item.id ? "secondary" : "ghost"}
                    className={cn(
                      "w-full justify-start gap-3 text-lg py-6",
                      activeTab === item.id && "bg-valoa-gold/10 text-valoa-gold"
                    )}
                    onClick={() => handleNavClick(item.id)}
                  >
                    <item.icon className="w-6 h-6" />
                    {item.label}
                  </Button>
                ))}
              </nav>
              <div className="p-4 border-t border-border">
                <div className="text-sm text-muted-foreground mb-3">
                  Signed in as {customerName}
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
          {navItems.map((item) => (
            <Button
              key={item.id}
              variant="ghost"
              size="sm"
              className={cn(
                "flex-col gap-1 h-auto py-2 px-1 min-w-0 flex-1 relative",
                activeTab === item.id && "text-valoa-gold"
              )}
              onClick={() => handleNavClick(item.id)}
            >
              <div className="relative">
                <item.icon className="w-5 h-5" />
                {item.id === 'details' && hasDesignPendingApproval && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-valoa-orange animate-pulse" />
                )}
              </div>
              <span className="text-[9px] leading-tight text-center whitespace-normal max-w-full">{item.label}</span>
            </Button>
          ))}
        </nav>
      </div>
    </div>
  );
}
