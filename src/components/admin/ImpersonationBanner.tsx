import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Eye, X } from "lucide-react";
import { useNavigate } from "react-router-dom";

export function ImpersonationBanner() {
  const { isImpersonating, impersonating, stopImpersonation, realIsAdmin } = useAuth();
  const navigate = useNavigate();

  if (!isImpersonating || !impersonating) return null;

  const name = `${impersonating.profile.first_name || ''} ${impersonating.profile.last_name || ''}`.trim() || impersonating.profile.email;

  return (
    <div className="fixed top-0 left-0 right-0 z-[100] bg-amber-500 text-black px-4 py-2 flex items-center justify-between text-sm font-medium">
      <div className="flex items-center gap-2">
        <Eye className="w-4 h-4" />
        <span>Viewing as: <strong>{name}</strong> ({impersonating.roles.join(', ')})</span>
      </div>
      <Button
        size="sm"
        variant="outline"
        className="h-7 bg-white/90 text-black border-black/20 hover:bg-white"
        onClick={() => {
          stopImpersonation();
          navigate('/admin');
        }}
      >
        <X className="w-3 h-3 mr-1" />
        Exit
      </Button>
    </div>
  );
}
