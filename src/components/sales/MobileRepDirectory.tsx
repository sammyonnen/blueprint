import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";

interface SalesRep {
  id: string;
  name: string;
  email: string | null;
}

interface MobileRepDirectoryProps {
  reps: SalesRep[];
}

export function MobileRepDirectory({ reps }: MobileRepDirectoryProps) {
  const navigate = useNavigate();

  const handleClick = (rep: SalesRep) => {
    // Navigate to rep stats page (using email as identifier in URL param)
    navigate(`/sales?rep=${encodeURIComponent(rep.email || rep.name)}`);
  };

  return (
    <div className="space-y-1">
      {reps.map((rep) => (
        <button
          key={rep.id}
          onClick={() => handleClick(rep)}
          className="w-full text-left px-4 py-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors flex items-center justify-between"
        >
          <span className="font-medium text-sm">{rep.name}</span>
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        </button>
      ))}
      {reps.length === 0 && (
        <p className="text-center text-muted-foreground py-8">No sales reps found</p>
      )}
    </div>
  );
}
