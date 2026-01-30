import { useState } from "react";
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
  BarChart3
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const navigation = [
  { name: "Dashboard", path: "/", icon: LayoutDashboard },
  { name: "Sales", path: "/sales", icon: TrendingUp },
  { name: "Installs", path: "/installs", icon: Wrench },
  { name: "Permitting", path: "/permitting", icon: FileText },
  { name: "Funding", path: "/funding", icon: DollarSign },
  { name: "CX", path: "/cx", icon: Headphones },
  { name: "Subcontractors", path: "/subcontractors", icon: Users },
  { name: "Marketing", path: "/marketing-report", icon: BarChart3 },
  { name: "Admin", path: "/admin", icon: Settings },
];

export function MobileNav() {
  const [open, setOpen] = useState(false);

  return (
    <div className="lg:hidden">
      {/* Mobile Header */}
      <header className="fixed top-0 left-0 right-0 h-16 bg-sidebar border-b border-sidebar-border flex items-center justify-between px-4 z-50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg gradient-valoa flex items-center justify-center">
            <Sun className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground">Blueprint</h1>
          </div>
        </div>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="text-foreground">
              <Menu className="w-6 h-6" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-72 bg-sidebar border-sidebar-border p-0">
            <div className="p-6 border-b border-sidebar-border">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg gradient-valoa flex items-center justify-center">
                  <Sun className="w-6 h-6 text-primary-foreground" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-foreground">Blueprint</h1>
                  <p className="text-xs text-muted-foreground">by Valoa</p>
                </div>
              </div>
            </div>

            <nav className="p-4 space-y-1">
              {navigation.map((item) => (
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

            <div className="absolute bottom-4 left-4 right-4">
              <div className="px-4 py-3 rounded-lg bg-sidebar-accent">
                <p className="text-xs text-muted-foreground">Solar energy, simplified.</p>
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
