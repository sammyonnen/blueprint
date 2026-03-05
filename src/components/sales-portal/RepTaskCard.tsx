import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Clock, ListTodo } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { format, parseISO } from "date-fns";
import { useToast } from "@/hooks/use-toast";

interface RepTask {
  id: string;
  title: string;
  description: string | null;
  status: string;
  created_at: string;
  customer_id: string | null;
  project_id: string | null;
  due_date: string | null;
  customer: { id: string; first_name: string; last_name: string } | null;
}

interface RepTaskCardProps {
  onAddTask: () => void;
}

export function RepTaskCard({ onAddTask }: RepTaskCardProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [tasks, setTasks] = useState<RepTask[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) fetchTasks();
  }, [user]);

  const fetchTasks = async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('project_tasks')
      .select('id, title, description, status, created_at, customer_id, project_id, due_date, customer:customers(id, first_name, last_name)')
      .eq('assigned_to_id', user.id)
      .in('status', ['open', 'in_progress'])
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: true });

    if (!error) setTasks(data || []);
    setLoading(false);
  };

  const resolveTask = async (taskId: string) => {
    const { error } = await supabase
      .from('project_tasks')
      .update({ status: 'completed', completed_at: new Date().toISOString() })
      .eq('id', taskId);

    if (error) {
      toast({ title: "Failed to resolve task", variant: "destructive" });
    } else {
      toast({ title: "Task resolved" });
      setTasks(prev => prev.filter(t => t.id !== taskId));
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <ListTodo className="w-4 h-4" /> My Tasks
          </CardTitle>
          <Button size="sm" variant="outline" onClick={onAddTask}>+ Add Task</Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : tasks.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">No open tasks</p>
        ) : (
          tasks.map(task => {
            const cust = task.customer as any;
            return (
              <div key={task.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/30">
                <Clock className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{task.title}</p>
                  {cust && (
                    <p className="text-xs text-primary mt-0.5">{cust.first_name} {cust.last_name}</p>
                  )}
                  {task.description && (
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{task.description}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    {task.due_date ? `Due: ${format(parseISO(task.due_date), 'MMM d, yyyy')}` : format(parseISO(task.created_at), 'MMM d, yyyy')}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="flex-shrink-0 text-green-500 hover:text-green-600 hover:bg-green-500/10"
                  onClick={() => resolveTask(task.id)}
                >
                  <CheckCircle2 className="w-4 h-4" />
                </Button>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
