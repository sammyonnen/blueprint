import { MainLayout } from "@/components/layout/MainLayout";
import { Construction } from "lucide-react";

interface ComingSoonProps {
  department: string;
}

export default function ComingSoon({ department }: ComingSoonProps) {
  return (
    <MainLayout>
      <div className="flex flex-col items-center justify-center min-h-[80vh] p-8">
        <div className="w-20 h-20 rounded-2xl gradient-valoa flex items-center justify-center mb-6 glow-teal">
          <Construction className="w-10 h-10 text-primary-foreground" />
        </div>
        <h1 className="text-3xl font-bold text-foreground mb-2">{department}</h1>
        <p className="text-muted-foreground text-center max-w-md">
          This department is coming soon. We're building out the tools and integrations for {department.toLowerCase()}.
        </p>
      </div>
    </MainLayout>
  );
}
