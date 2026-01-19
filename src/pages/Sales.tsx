import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  FileText, 
  User, 
  Calculator, 
  Send, 
  Database,
  FileSpreadsheet,
  ClipboardList,
  Zap
} from "lucide-react";

const salesTools = [
  {
    title: "Proposal Generator",
    description: "Auto-fill proposal templates with customer and system data",
    icon: FileText,
    status: "ready",
  },
  {
    title: "Customer Lookup",
    description: "Search and retrieve customer information from CRM",
    icon: User,
    status: "ready",
  },
  {
    title: "System Designer",
    description: "Calculate system size and generate equipment lists",
    icon: Calculator,
    status: "ready",
  },
  {
    title: "Contract Builder",
    description: "Generate contracts with pre-filled customer details",
    icon: ClipboardList,
    status: "ready",
  },
  {
    title: "Quote Calculator",
    description: "Pricing calculations with financing options",
    icon: FileSpreadsheet,
    status: "ready",
  },
  {
    title: "Lead Import",
    description: "Import leads from external sources and APIs",
    icon: Database,
    status: "coming",
  },
  {
    title: "Email Templates",
    description: "Pre-built email templates with merge fields",
    icon: Send,
    status: "ready",
  },
  {
    title: "Instant Quote",
    description: "Quick quotes from address and utility bill",
    icon: Zap,
    status: "coming",
  },
];

export default function Sales() {
  return (
    <MainLayout>
      <div className="p-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-valoa-gold/20 flex items-center justify-center">
              <Zap className="w-5 h-5 text-valoa-gold" />
            </div>
            <h1 className="text-3xl font-bold text-foreground">Sales</h1>
          </div>
          <p className="text-muted-foreground">
            Tools and resources for the sales team to streamline customer acquisition
          </p>
        </div>

        {/* Quick Actions */}
        <div className="flex gap-3 mb-8">
          <Button className="gradient-accent text-accent-foreground font-semibold">
            <FileText className="w-4 h-4 mr-2" />
            New Proposal
          </Button>
          <Button variant="outline">
            <User className="w-4 h-4 mr-2" />
            Add Customer
          </Button>
          <Button variant="outline">
            <Calculator className="w-4 h-4 mr-2" />
            Quick Quote
          </Button>
        </div>

        {/* Tools Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {salesTools.map((tool) => (
            <Card 
              key={tool.title}
              className={`
                cursor-pointer transition-all duration-300 hover:translate-y-[-2px]
                ${tool.status === 'coming' 
                  ? 'opacity-60 border-dashed' 
                  : 'hover:border-valoa-gold/50 hover:glow-gold'
                }
              `}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className={`
                    w-10 h-10 rounded-lg flex items-center justify-center
                    ${tool.status === 'coming' 
                      ? 'bg-muted text-muted-foreground' 
                      : 'bg-valoa-gold/20 text-valoa-gold'
                    }
                  `}>
                    <tool.icon className="w-5 h-5" />
                  </div>
                  {tool.status === 'coming' && (
                    <span className="text-xs px-2 py-1 rounded-full bg-muted text-muted-foreground">
                      Coming Soon
                    </span>
                  )}
                </div>
                <CardTitle className="text-base mt-3">{tool.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>{tool.description}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Recent Activity */}
        <div className="mt-8">
          <h2 className="text-xl font-semibold text-foreground mb-4">Recent Activity</h2>
          <Card>
            <CardContent className="p-0">
              <div className="divide-y divide-border">
                {[
                  { action: "Proposal sent", customer: "Johnson Residence", time: "2 hours ago", value: "$28,500" },
                  { action: "Contract signed", customer: "Martinez Family", time: "4 hours ago", value: "$32,000" },
                  { action: "Quote generated", customer: "Thompson Solar", time: "Yesterday", value: "$45,000" },
                  { action: "Customer added", customer: "Williams Home", time: "Yesterday", value: "-" },
                ].map((item, i) => (
                  <div key={i} className="flex items-center justify-between p-4 hover:bg-muted/50 transition-colors">
                    <div>
                      <p className="font-medium text-foreground">{item.action}</p>
                      <p className="text-sm text-muted-foreground">{item.customer}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-valoa-gold">{item.value}</p>
                      <p className="text-xs text-muted-foreground">{item.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}
