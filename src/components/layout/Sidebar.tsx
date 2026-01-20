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
  Sun
} from "lucide-react";
import { cn } from "@/lib/utils";

const navigation = [
  { name: "Dashboard", path: "/", icon: LayoutDashboard },
  { name: "Sales", path: "/sales", icon: TrendingUp },
  { name: "Installs", path: "/installs", icon: Wrench },
  { name: "Permitting", path: "/permitting", icon: FileText },
  { name: "Funding", path: "/funding", icon: DollarSign },
  { name: "Customer Service", path: "/customer-service", icon: Headphones },
  { name: "Subcontractors", path: "/subcontractors", icon: Users },
  { name: "Admin", path: "/admin", icon: Settings },
];

export function Sidebar() {
  return (
    <aside className="hidden lg:flex fixed left-0 top-0 h-screen w-64 bg-sidebar border-r border-sidebar-border flex-col">
      {/* Logo */}
      <div className="p-6 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg gradient-valoa flex items-center justify-center">
            <Sun className="w-6 h-6 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground tracking-tight">Blueprint</h1>
            <p className="text-xs text-muted-foreground">by Valoa</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {navigation.map((item) => (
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
      <div className="p-4 border-t border-sidebar-border">
        <div className="px-4 py-3 rounded-lg bg-sidebar-accent">
          <p className="text-xs text-muted-foreground">Solar energy, simplified.</p>
        </div>
      </div>
    </aside>
  );
}
