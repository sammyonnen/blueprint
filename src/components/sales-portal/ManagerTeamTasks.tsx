import { useState, useEffect, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CheckCircle2, ListTodo, Plus, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { format, parseISO } from "date-fns";
import { AddRepTaskDialog } from "./AddRepTaskDialog";

interface ManagerTeamTasksProps {
  assignedRepEmails: string[];
  repNames: Map<string, string>;
}

interface TeamTask {
  id: string;
  title: string;
  description: string | null;
  status: string;
  created_at: string;
  assigned_to_id: string | null;
  customer_id: string | null;
}

export function ManagerTeamTasks({ assignedRepEmails, repNames }: ManagerTeamTasksProps) {
  const [tasks, setTasks] = useState<TeamTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("open");
  const [repFilter, setRepFilter] = useState("all");
  const [profiles, setProfiles] = useState<Map<string, { email: string; name: string }>>(new Map());
  const [assignTaskOpen, setAssignTaskOpen] = useState(false);

  useEffect(() => {
    fetchData();
  }, [assignedRepEmails]);

  const fetchData = async () => {
    setLoading(true);
    const { data: profilesData } = await supabase
      .from('profiles')
      .select('id, email, first_name, last_name');

    const profileMap = new Map<string, { email: string; name: string }>();
    (profilesData || []).forEach(p => {
      profileMap.set(p.id, {
        email: p.email,
        name: `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.email,
      });
    });
    setProfiles(profileMap);

    const repUserIds = (profilesData || [])
      .filter(p => assignedRepEmails.includes(p.email.toLowerCase()))
      .map(p => p.id);

    if (repUserIds.length === 0) {
      setTasks([]);
      setLoading(false);
      return;
    }

    const { data: tasksData } = await supabase
      .from('project_tasks')
      .select('id, title, description, status, created_at, assigned_to_id, customer_id')
      .in('assigned_to_id', repUserIds)
      .order('created_at', { ascending: true });

    setTasks(tasksData || []);
    setLoading(false);
  };

  const assignableReps = useMemo(() => {
    const reps: { email: string; name: string; userId: string }[] = [];
    profiles.forEach((prof, userId) => {
      if (assignedRepEmails.includes(prof.email.toLowerCase())) {
        reps.push({
          email: prof.email,
          name: repNames.get(prof.email.toLowerCase()) || prof.name,
          userId,
        });
      }
    });
    return reps;
  }, [profiles, assignedRepEmails, repNames]);

  const filteredTasks = useMemo(() => {
    return tasks.filter(t => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (repFilter !== "all") {
        const profile = t.assigned_to_id ? profiles.get(t.assigned_to_id) : null;
        if (!profile || profile.email.toLowerCase() !== repFilter) return false;
      }
      if (search) {
        const s = search.toLowerCase();
        if (!t.title.toLowerCase().includes(s) && !(t.description || '').toLowerCase().includes(s)) return false;
      }
      return true;
    });
  }, [tasks, statusFilter, repFilter, search, profiles]);

  const getRepName = (assignedToId: string | null) => {
    if (!assignedToId) return 'Unassigned';
    const profile = profiles.get(assignedToId);
    if (!profile) return 'Unknown';
    return repNames.get(profile.email.toLowerCase()) || profile.name;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ListTodo className="w-5 h-5 text-primary" />
          <h2 className="text-xl font-bold">Team Tasks</h2>
          <Badge variant="secondary">{filteredTasks.length}</Badge>
        </div>
        <Button onClick={() => setAssignTaskOpen(true)} className="gap-2">
          <Plus className="w-4 h-4" /> Assign Task
        </Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search tasks..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[140px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
        <Select value={repFilter} onValueChange={setRepFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All Reps" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Reps</SelectItem>
            {assignedRepEmails.map(email => (
              <SelectItem key={email} value={email}>{repNames.get(email) || email}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Task</TableHead>
                  <TableHead>Assigned To</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">Loading...</TableCell>
                  </TableRow>
                ) : filteredTasks.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">No tasks found</TableCell>
                  </TableRow>
                ) : filteredTasks.map(task => (
                  <TableRow key={task.id}>
                    <TableCell>
                      <p className="font-medium">{task.title}</p>
                      {task.description && <p className="text-xs text-muted-foreground line-clamp-1">{task.description}</p>}
                    </TableCell>
                    <TableCell>{getRepName(task.assigned_to_id)}</TableCell>
                    <TableCell>
                      <Badge variant={task.status === 'completed' ? 'default' : 'outline'} className="capitalize text-xs">
                        {task.status.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {format(parseISO(task.created_at), 'MMM d')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <AddRepTaskDialog
        open={assignTaskOpen}
        onOpenChange={setAssignTaskOpen}
        onSuccess={() => { setAssignTaskOpen(false); fetchData(); }}
        assignableReps={assignableReps}
      />
    </div>
  );
}
