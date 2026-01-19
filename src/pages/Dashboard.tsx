import { MainLayout } from "@/components/layout/MainLayout";
import { DepartmentCard } from "@/components/dashboard/DepartmentCard";
import { 
  FileText, 
  HardHat, 
  TrendingUp, 
  Headphones, 
  Settings 
} from "lucide-react";

const departments = [
  {
    title: "Sales",
    description: "Proposals, contracts, and customer data autofill tools",
    icon: TrendingUp,
    path: "/sales",
    accentColor: "gold" as const,
    stats: [
      { label: "Active Proposals", value: 24 },
      { label: "This Month", value: "$125K" },
    ],
  },
  {
    title: "Permitting",
    description: "Application templates, document generation, and status tracking",
    icon: FileText,
    path: "/permitting",
    accentColor: "teal" as const,
    stats: [
      { label: "Pending", value: 18 },
      { label: "Approved", value: 42 },
    ],
  },
  {
    title: "Field Ops",
    description: "Installation schedules, crew assignments, and site data",
    icon: HardHat,
    path: "/field-ops",
    accentColor: "orange" as const,
    stats: [
      { label: "Scheduled", value: 12 },
      { label: "Completed", value: 156 },
    ],
  },
  {
    title: "Customer Service",
    description: "Support tickets, customer lookup, and communication tools",
    icon: Headphones,
    path: "/customer-service",
    accentColor: "mint" as const,
    stats: [
      { label: "Open Tickets", value: 7 },
      { label: "Avg Response", value: "2h" },
    ],
  },
  {
    title: "Admin",
    description: "System settings, user management, and integrations",
    icon: Settings,
    path: "/admin",
    accentColor: "teal" as const,
    stats: [
      { label: "Users", value: 34 },
      { label: "Integrations", value: 8 },
    ],
  },
];

export default function Dashboard() {
  return (
    <MainLayout>
      <div className="p-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground">
            Welcome to <span className="text-gradient-valoa">Blueprint</span>
          </h1>
          <p className="text-muted-foreground mt-2">
            Your central hub for Valoa operations and resources
          </p>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-4 gap-4 mb-8">
          <div className="p-4 rounded-xl bg-card border border-border">
            <p className="text-3xl font-bold text-valoa-gold">247</p>
            <p className="text-sm text-muted-foreground">Total Projects</p>
          </div>
          <div className="p-4 rounded-xl bg-card border border-border">
            <p className="text-3xl font-bold text-valoa-teal">89%</p>
            <p className="text-sm text-muted-foreground">Completion Rate</p>
          </div>
          <div className="p-4 rounded-xl bg-card border border-border">
            <p className="text-3xl font-bold text-valoa-mint">12</p>
            <p className="text-sm text-muted-foreground">Active Crews</p>
          </div>
          <div className="p-4 rounded-xl bg-card border border-border">
            <p className="text-3xl font-bold text-valoa-orange">$2.4M</p>
            <p className="text-sm text-muted-foreground">Pipeline Value</p>
          </div>
        </div>

        {/* Departments Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-6">
          {departments.map((dept) => (
            <DepartmentCard key={dept.path} {...dept} />
          ))}
        </div>
      </div>
    </MainLayout>
  );
}
