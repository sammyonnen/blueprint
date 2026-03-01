import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckSquare, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatDistanceToNow } from "date-fns";

interface Task {
  id: string;
  title: string;
  description: string | null;
  status: string;
  department: string | null;
  created_at: string;
  customer_id: string | null;
  project_id: string | null;
  customer?: { id: string; first_name: string; last_name: string } | null;
}

export function MyTasksCard() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetchTasks = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("project_tasks")
          .select(`
            id, title, description, status, department, created_at, customer_id, project_id,
            customer:customers(id, first_name, last_name)
          `)
          .eq("assigned_to_id", user.id)
          .in("status", ["open", "in_progress"])
          .order("created_at", { ascending: false })
          .limit(10);

        if (error) throw error;
        setTasks(
          (data || []).map((t: any) => ({
            ...t,
            customer: Array.isArray(t.customer) ? t.customer[0] : t.customer,
          }))
        );
      } catch (err) {
        console.error("Error fetching tasks:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchTasks();
  }, [user]);

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <CheckSquare className="w-5 h-5 text-valoa-teal" />
          My Tasks
          {!loading && <Badge variant="secondary" className="ml-auto">{tasks.length}</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : tasks.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">No open tasks assigned to you</p>
        ) : (
          <div className="space-y-2 max-h-[300px] overflow-y-auto">
            {tasks.map((task) => (
              <Link
                key={task.id}
                to={task.customer_id ? `/customers/${task.customer_id}` : "#"}
                className="block p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{task.title}</p>
                    {task.customer && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {task.customer.first_name} {task.customer.last_name}
                      </p>
                    )}
                  </div>
                  <Badge variant={task.status === "in_progress" ? "default" : "outline"} className="shrink-0 text-xs">
                    {task.status === "in_progress" ? "In Progress" : "Open"}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {formatDistanceToNow(new Date(task.created_at), { addSuffix: true })}
                </p>
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
