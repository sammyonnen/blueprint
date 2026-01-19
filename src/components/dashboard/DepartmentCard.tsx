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
  teal: "border-valoa-teal/30 hover:border-valoa-teal/60 hover:glow-teal",
  gold: "border-valoa-gold/30 hover:border-valoa-gold/60 hover:glow-gold",
  orange: "border-valoa-orange/30 hover:border-valoa-orange/60",
  mint: "border-valoa-mint/30 hover:border-valoa-mint/60",
};

const iconStyles = {
  teal: "text-valoa-teal",
  gold: "text-valoa-gold",
  orange: "text-valoa-orange",
  mint: "text-valoa-mint",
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
