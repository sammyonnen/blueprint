import { ReactNode, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  LayoutDashboard, 
  FolderKanban, 
  Calendar, 
  FileText, 
  LogOut,
  Menu,
  X,
  CheckCircle2,
  Inbox
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { OnboardingNotificationBell } from "@/components/shared/OnboardingNotificationBell";

interface SubPortalLayoutProps {
  children: ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  companyName: string;
  subcontractorCompanyId: string;
}

const navItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "projects", label: "Projects", icon: FolderKanban },
  { id: "inbox", label: "Inbox", icon: Inbox },
  { id: "completed", label: "Completed", icon: CheckCircle2 },
  { id: "calendar", label: "Calendar", icon: Calendar },
  { id: "proposals", label: "Proposals", icon: FileText },
];

export function SubPortalLayout({ 
  children, 
  activeTab, 
  setActiveTab,
  companyName,
  subcontractorCompanyId
}: SubPortalLayoutProps) {
  const { signOut, profile, user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingProposalsCount, setPendingProposalsCount] = useState(0);
  const [unreadInboxCount, setUnreadInboxCount] = useState(0);

  useEffect(() => {
    const fetchPendingCount = async () => {
      if (!subcontractorCompanyId) return;
      
      const { count, error } = await supabase
        .from('pay_proposals')
        .select('*', { count: 'exact', head: true })
        .eq('assigned_subcontractor_company_id', subcontractorCompanyId)
        .in('status', ['Proposed', 'Revised']);
      
      if (!error && count !== null) {
        setPendingProposalsCount(count);
      }
    };

    fetchPendingCount();
    const interval = setInterval(fetchPendingCount, 30000);
    return () => clearInterval(interval);
  }, [subcontractorCompanyId]);

  useEffect(() => {
    const fetchUnreadCount = async () => {
      if (!subcontractorCompanyId || !user) return;

      // Get project IDs for this subcontractor
      const { data: projectsData } = await supabase
        .from('projects')
        .select('id')
        .eq('assigned_subcontractor_id', subcontractorCompanyId);

      const { data: eventProjects } = await supabase
        .from('project_events')
        .select('project_id')
        .eq('assigned_subcontractor_company_id', subcontractorCompanyId);

      const projectIds = new Set<string>();
      for (const p of projectsData || []) projectIds.add(p.id);
      for (const e of eventProjects || []) projectIds.add(e.project_id);

      if (projectIds.size === 0) {
        setUnreadInboxCount(0);
        return;
      }

      const ids = Array.from(projectIds);

      // Get read timestamps
      const { data: reads } = await supabase
        .from('subcontractor_message_reads')
        .select('project_id, last_read_at')
        .eq('user_id', user.id)
        .in('project_id', ids);

      const readMap = new Map<string, string>();
      for (const r of reads || []) {
        readMap.set(r.project_id, r.last_read_at);
      }

      // Get messages not from this user that are visible to subcontractor
      const { data: messages } = await supabase
        .from('project_messages')
        .select('project_id, created_at')
        .in('project_id', ids)
        .eq('is_visible_to_subcontractor', true)
        .neq('author_id', user.id);

      // Count projects with unread messages
      const unreadProjects = new Set<string>();
      for (const msg of messages || []) {
        const lastRead = readMap.get(msg.project_id);
        if (!lastRead || new Date(msg.created_at) > new Date(lastRead)) {
          unreadProjects.add(msg.project_id);
        }
      }

      setUnreadInboxCount(unreadProjects.size);
    };

    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 15000);

    // Also listen for realtime inserts
    const channel = supabase
      .channel('inbox-unread-count')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'project_messages',
      }, () => {
        fetchUnreadCount();
      })
      .subscribe();

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [subcontractorCompanyId, user]);

  const getBadgeCount = (itemId: string) => {
    if (itemId === 'proposals') return pendingProposalsCount;
    if (itemId === 'inbox') return unreadInboxCount;
    return 0;
  };

  const handleNavClick = (tabId: string) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 flex-col bg-card border-r border-border">
        <div className="p-4 border-b border-border">
          <h1 className="font-bold text-lg text-foreground truncate">{companyName}</h1>
          <p className="text-xs text-muted-foreground">Subcontractor Portal</p>
        </div>
        
        <nav className="flex-1 p-4 space-y-2">
          {navItems.map((item) => {
            const badgeCount = getBadgeCount(item.id);
            return (
              <Button
                key={item.id}
                variant={activeTab === item.id ? "secondary" : "ghost"}
                className={cn(
                  "w-full justify-start gap-3 relative",
                  activeTab === item.id && "bg-valoa-orange/10 text-valoa-orange hover:bg-valoa-orange/20"
                )}
                onClick={() => handleNavClick(item.id)}
              >
                <item.icon className="w-5 h-5" />
                {item.label}
                {badgeCount > 0 && (
                  <Badge className="absolute right-2 bg-red-500 text-white text-xs px-1.5 py-0.5 min-w-[20px] h-5">
                    {badgeCount}
                  </Badge>
                )}
              </Button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border">
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs text-muted-foreground truncate">
              {profile?.first_name} {profile?.last_name}
            </div>
            <OnboardingNotificationBell />
          </div>
          <Button variant="ghost" className="w-full justify-start gap-3" onClick={signOut}>
            <LogOut className="w-5 h-5" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="flex-1 flex flex-col min-h-0">
        <header className="md:hidden flex items-center justify-between p-4 bg-card border-b border-border">
          <div>
            <h1 className="font-bold text-foreground truncate max-w-[200px]">{companyName}</h1>
            <p className="text-xs text-muted-foreground">Subcontractor Portal</p>
          </div>
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </Button>
        </header>

        {/* Mobile Menu Overlay */}
        {mobileMenuOpen && (
          <div className="md:hidden fixed inset-0 z-50 bg-background/95 backdrop-blur-sm">
            <div className="flex flex-col h-full">
              <div className="flex items-center justify-between p-4 border-b border-border">
                <h1 className="font-bold text-foreground">{companyName}</h1>
                <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(false)}>
                  <X className="w-6 h-6" />
                </Button>
              </div>
              <nav className="flex-1 p-4 space-y-2">
                {navItems.map((item) => {
                  const badgeCount = getBadgeCount(item.id);
                  return (
                    <Button
                      key={item.id}
                      variant={activeTab === item.id ? "secondary" : "ghost"}
                      className={cn(
                        "w-full justify-start gap-3 text-lg py-6 relative",
                        activeTab === item.id && "bg-valoa-orange/10 text-valoa-orange"
                      )}
                      onClick={() => handleNavClick(item.id)}
                    >
                      <item.icon className="w-6 h-6" />
                      {item.label}
                      {badgeCount > 0 && (
                        <Badge className="absolute right-4 bg-red-500 text-white text-xs px-1.5 py-0.5 min-w-[20px] h-5">
                          {badgeCount}
                        </Badge>
                      )}
                    </Button>
                  );
                })}
              </nav>
              <div className="p-4 border-t border-border">
                <div className="text-sm text-muted-foreground mb-3">
                  Signed in as {profile?.first_name} {profile?.last_name}
                </div>
                <Button variant="ghost" className="w-full justify-start gap-3" onClick={signOut}>
                  <LogOut className="w-5 h-5" />
                  Sign Out
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 overflow-auto min-h-0">
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="md:hidden flex items-center justify-around p-2 bg-card border-t border-border safe-area-pb">
          {navItems.map((item) => {
            const badgeCount = getBadgeCount(item.id);
            return (
              <Button
                key={item.id}
                variant="ghost"
                size="sm"
                className={cn(
                  "flex-col gap-1 h-auto py-2 px-2 relative",
                  activeTab === item.id && "text-valoa-orange"
                )}
                onClick={() => handleNavClick(item.id)}
              >
                <div className="relative">
                  <item.icon className="w-5 h-5" />
                  {badgeCount > 0 && (
                    <Badge className="absolute -top-2 -right-2 bg-red-500 text-white text-[10px] px-1 py-0 min-w-[16px] h-4 flex items-center justify-center">
                      {badgeCount}
                    </Badge>
                  )}
                </div>
                <span className="text-[10px]">{item.label}</span>
              </Button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
