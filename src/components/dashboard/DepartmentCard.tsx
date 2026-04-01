import { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

interface DepartmentCardProps {
  title: string;
  description: string;
  icon: LucideIcon;
  path: string;
  stats?: { label: string; value: string | number }[];
  accentColor?: "teal" | "gold" | "orange" | "mint";
}

const accentStyles = {
  teal: "border-sisu-blue/30 hover:border-sisu-blue/60 hover:glow-cyan",
  gold: "border-sisu-orange/30 hover:border-sisu-orange/60 hover:glow-orange",
  orange: "border-sisu-accent/30 hover:border-sisu-accent/60",
  mint: "border-sisu-cyan/30 hover:border-sisu-cyan/60",
};

const iconStyles = {
  teal: "text-sisu-blue",
  gold: "text-sisu-orange",
  orange: "text-sisu-accent",
  mint: "text-sisu-cyan",
};

export function DepartmentCard({
  title,
  description,
  icon: Icon,
  path,
  stats,
  accentColor = "teal",
}: DepartmentCardProps) {
  return (
    <Link
      to={path}
      className={cn(
        "block p-6 rounded-xl bg-card border-2 transition-all duration-300",
        "hover:bg-card/80 hover:translate-y-[-2px]",
        accentStyles[accentColor]
      )}
    >
      <div className="flex items-start gap-4">
        <div className={cn(
          "w-12 h-12 rounded-lg bg-secondary flex items-center justify-center",
          iconStyles[accentColor]
        )}>
          <Icon className="w-6 h-6" />
        </div>
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-foreground">{title}</h3>
          <p className="text-sm text-muted-foreground mt-1">{description}</p>
        </div>
      </div>
      
      {stats && stats.length > 0 && (
        <div className="mt-4 pt-4 border-t border-border grid grid-cols-2 gap-4">
          {stats.map((stat) => (
            <div key={stat.label}>
              <p className="text-2xl font-bold text-foreground">{stat.value}</p>
              <p className="text-xs text-muted-foreground">{stat.label}</p>
            </div>
          ))}
        </div>
      )}
    </Link>
  );
}
