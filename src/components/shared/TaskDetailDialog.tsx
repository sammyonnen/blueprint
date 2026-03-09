import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, User, Building2, Calendar, UserPen } from "lucide-react";
import { format } from "date-fns";

interface Task {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  department?: string | null;
  assigned_department?: string | null;
  created_at?: string | null;
  customer?: { id: string; first_name: string; last_name: string } | null;
  created_by?: { first_name: string | null; last_name: string | null } | null;
}

interface TaskDetailDialogProps {
  task: Task | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete?: (taskId: string) => void;
}

export function TaskDetailDialog({ task, open, onOpenChange, onComplete }: TaskDetailDialogProps) {
  if (!task) return null;

  const cust = task.customer as any;
  const assignedTo = task.assigned_department || task.department || null;
  const createdBy = task.created_by as any;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base leading-snug pr-4">{task.title}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-1">
          {/* Meta row */}
          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
            {cust && (
              <span className="flex items-center gap-1">
                <User className="w-3 h-3" />
                {cust.first_name} {cust.last_name}
              </span>
            )}
            {assignedTo && (
              <span className="flex items-center gap-1">
                <Building2 className="w-3 h-3" />
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{assignedTo}</Badge>
              </span>
            )}
            {task.created_at && (
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {format(new Date(task.created_at), 'MMM d, yyyy')}
              </span>
            )}
          </div>

          {/* Created by */}
          {createdBy && (createdBy.first_name || createdBy.last_name) && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <UserPen className="w-3 h-3" />
              <span>Created by {[createdBy.first_name, createdBy.last_name].filter(Boolean).join(' ')}</span>
            </div>
          )}

          {/* Description */}
          <div className="rounded-lg bg-muted/60 p-3 min-h-[80px]">
            {task.description ? (
              <p className="text-sm whitespace-pre-wrap">{task.description}</p>
            ) : (
              <p className="text-sm text-muted-foreground italic">No description provided.</p>
            )}
          </div>

          {/* Complete button */}
          {onComplete && task.status !== 'completed' && (
            <Button
              className="w-full"
              variant="outline"
              onClick={() => {
                onComplete(task.id);
                onOpenChange(false);
              }}
            >
              <CheckCircle2 className="w-4 h-4 mr-2 text-green-500" />
              Mark Complete
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
