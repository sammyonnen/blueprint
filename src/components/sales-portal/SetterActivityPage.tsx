import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Phone, CalendarCheck, Search, Users, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { format, parseISO, isSameMonth, isSameYear } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";

interface SetterActivityPageProps {
  managerEmail: string;
}

interface SetterInfo {
  email: string;
  name: string;
}

interface CallLog {
  id: string;
  call_type: string;
  script_type: string | null;
  notes: string | null;
  called_at: string | null;
  created_at: string | null;
  customer: { first_name: string; last_name: string } | null;
  caller_profile: { first_name: string | null; last_name: string | null; email: string } | null;
}

interface SetterAppointment {
  id: string;
  scheduled_at: string;
  status: string | null;
  assigned_rep: string | null;
  location: string | null;
  customer: { first_name: string; last_name: string; address: string } | null;
}

export function SetterActivityPage({ managerEmail }: SetterActivityPageProps) {
  const [loading, setLoading] = useState(true);
  const [setters, setSetters] = useState<SetterInfo[]>([]);
  const [callLogs, setCallLogs] = useState<CallLog[]>([]);
  const [appointments, setAppointments] = useState<SetterAppointment[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetchSetterActivity();
  }, [managerEmail]);

  const fetchSetterActivity = async () => {
    setLoading(true);
    try {
      // 1. Get setter emails assigned to this manager
      const { data: assignments } = await supabase
        .from('rep_manager_assignments')
        .select('rep_email')
        .eq('manager_email', managerEmail)
        .eq('active', true);

      if (!assignments || assignments.length === 0) {
        setSetters([]);
        setCallLogs([]);
        setAppointments([]);
        setLoading(false);
        return;
      }

      const setterEmails = assignments.map(a => a.rep_email.toLowerCase());

      // 2. Get setter profiles (to map user IDs)
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, email, first_name, last_name')
        .in('email', setterEmails);

      const setterProfiles = profiles || [];
      const setterUserIds = setterProfiles.map(p => p.id);
      const setterInfos: SetterInfo[] = setterProfiles.map(p => ({
        email: p.email,
        name: `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.email,
      }));
      setSetters(setterInfos);

      // Also check which of these are actually setters (have setter role)
      const { data: roles } = await supabase
        .from('user_roles')
        .select('user_id, role')
        .in('user_id', setterUserIds)
        .eq('role', 'setter');

      const confirmedSetterIds = (roles || []).map(r => r.user_id);
      
      // If no confirmed setters, still show activity for all assigned emails
      const targetIds = confirmedSetterIds.length > 0 ? confirmedSetterIds : setterUserIds;

      if (targetIds.length === 0) {
        setCallLogs([]);
        setAppointments([]);
        setLoading(false);
        return;
      }

      // 3. Fetch call logs by these setters
      const { data: calls } = await supabase
        .from('call_logs')
        .select('id, call_type, script_type, notes, called_at, created_at, customer:customers(first_name, last_name)')
        .in('called_by_id', targetIds)
        .order('called_at', { ascending: false })
        .limit(200);

      // Map caller info
      const enrichedCalls = (calls || []).map(c => {
        const callerProfile = setterProfiles.find(p => targetIds.includes(p.id));
        return {
          ...c,
          customer: Array.isArray(c.customer) ? c.customer[0] : c.customer,
          caller_profile: callerProfile ? { first_name: callerProfile.first_name, last_name: callerProfile.last_name, email: callerProfile.email } : null,
        };
      });
      setCallLogs(enrichedCalls);

      // 4. Fetch appointments created/booked by setters
      // Setters book appointments - look for appointments where the customer's setter_id matches
      const setterNames = setterInfos.map(s => s.name.toLowerCase());
      const { data: appts } = await supabase
        .from('appointments')
        .select('id, scheduled_at, status, assigned_rep, location, customer:customers(first_name, last_name, address)')
        .order('scheduled_at', { ascending: false })
        .limit(500);

      // Filter to appointments likely created by setters (via activities or setter_id on customer)
      // Get customers with setter_id matching our setter user IDs
      const { data: setterCustomers } = await supabase
        .from('customers')
        .select('id')
        .in('setter_id', targetIds);

      const setterCustomerIds = new Set((setterCustomers || []).map(c => c.id));

      // Also check activities for setter appointment bookings
      const { data: setterActivities } = await supabase
        .from('activities')
        .select('customer_id, metadata')
        .in('user_id', targetIds)
        .eq('activity_type', 'appointment_booked')
        .limit(500);

      const activityCustomerIds = new Set((setterActivities || []).map(a => a.customer_id).filter(Boolean));

      // Combine: appointments for setter's customers or activity-booked customers
      const filteredAppts = (appts || []).filter(a => {
        const cust = Array.isArray(a.customer) ? a.customer[0] : a.customer;
        if (!cust) return false;
        // Check if this appointment's customer was set by a setter
        return setterCustomerIds.has((a as any).customer_id) || activityCustomerIds.has((a as any).customer_id);
      }).map(a => ({
        ...a,
        customer: Array.isArray(a.customer) ? a.customer[0] : a.customer,
      }));

      // Fallback: also query appointments table with customer_id join
      // Since we can't easily get customer_id from the join, let's do a second query
      if (setterCustomerIds.size > 0 || activityCustomerIds.size > 0) {
        const allCustIds = [...new Set([...setterCustomerIds, ...activityCustomerIds])];
        const { data: directAppts } = await supabase
          .from('appointments')
          .select('id, scheduled_at, status, assigned_rep, location, customer_id, customer:customers(first_name, last_name, address)')
          .in('customer_id', allCustIds)
          .order('scheduled_at', { ascending: false })
          .limit(200);

        const mapped = (directAppts || []).map(a => ({
          ...a,
          customer: Array.isArray(a.customer) ? a.customer[0] : a.customer,
        }));
        setAppointments(mapped);
      } else {
        setAppointments([]);
      }
    } catch (err) {
      console.error('Error fetching setter activity:', err);
    } finally {
      setLoading(false);
    }
  };

  const now = new Date();

  const mtdCalls = useMemo(() =>
    callLogs.filter(c => {
      const d = parseISO(c.called_at || c.created_at || '');
      return isSameMonth(d, now) && isSameYear(d, now);
    }).length,
    [callLogs]
  );

  const mtdAppts = useMemo(() =>
    appointments.filter(a => {
      const d = parseISO(a.scheduled_at);
      return isSameMonth(d, now) && isSameYear(d, now);
    }).length,
    [appointments]
  );

  const filteredCalls = useMemo(() => {
    if (!search) return callLogs;
    const s = search.toLowerCase();
    return callLogs.filter(c =>
      `${c.customer?.first_name || ''} ${c.customer?.last_name || ''}`.toLowerCase().includes(s) ||
      c.call_type?.toLowerCase().includes(s) ||
      c.notes?.toLowerCase().includes(s)
    );
  }, [callLogs, search]);

  const filteredAppts = useMemo(() => {
    if (!search) return appointments;
    const s = search.toLowerCase();
    return appointments.filter(a =>
      `${a.customer?.first_name || ''} ${a.customer?.last_name || ''}`.toLowerCase().includes(s) ||
      a.status?.toLowerCase().includes(s) ||
      a.location?.toLowerCase().includes(s)
    );
  }, [appointments, search]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-3 gap-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Users className="w-5 h-5 text-primary" />
        <h2 className="text-xl font-bold">Setter Activity</h2>
      </div>

      {setters.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No setters are assigned to you. Ask an admin to assign setters via the Users panel.
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Setter names */}
          <div className="flex flex-wrap gap-2">
            {setters.map(s => (
              <Badge key={s.email} variant="secondary">{s.name}</Badge>
            ))}
          </div>

          {/* Summary cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Card>
              <CardContent className="p-4 text-center">
                <Phone className="w-5 h-5 mx-auto mb-1 text-primary" />
                <p className="text-2xl font-bold">{mtdCalls}</p>
                <p className="text-xs text-muted-foreground">MTD Calls Logged</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <CalendarCheck className="w-5 h-5 mx-auto mb-1 text-green-500" />
                <p className="text-2xl font-bold">{mtdAppts}</p>
                <p className="text-xs text-muted-foreground">MTD Appointments</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <Clock className="w-5 h-5 mx-auto mb-1 text-muted-foreground" />
                <p className="text-2xl font-bold">{callLogs.length}</p>
                <p className="text-xs text-muted-foreground">Total Calls</p>
              </CardContent>
            </Card>
          </div>

          {/* Search */}
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search calls or appointments..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Call Logs */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Phone className="w-4 h-4" />
                Call Logs
              </CardTitle>
              <CardDescription>Calls logged by your setters</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="hidden sm:table-cell">Script</TableHead>
                      <TableHead className="hidden md:table-cell">Notes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredCalls.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground py-8">No calls logged</TableCell>
                      </TableRow>
                    ) : filteredCalls.slice(0, 50).map(c => (
                      <TableRow key={c.id}>
                        <TableCell className="text-xs whitespace-nowrap">
                          {c.called_at ? format(parseISO(c.called_at), 'MMM d, h:mm a') : '—'}
                        </TableCell>
                        <TableCell className="font-medium">
                          {c.customer ? `${c.customer.first_name} ${c.customer.last_name}` : '—'}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">{c.call_type}</Badge>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
                          {c.script_type || '—'}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-xs text-muted-foreground max-w-[200px] truncate">
                          {c.notes || '—'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* Appointments */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <CalendarCheck className="w-4 h-4" />
                Appointments Created
              </CardTitle>
              <CardDescription>Appointments booked by your setters</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden sm:table-cell">Assigned Rep</TableHead>
                      <TableHead className="hidden md:table-cell">Location</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAppts.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground py-8">No appointments found</TableCell>
                      </TableRow>
                    ) : filteredAppts.slice(0, 50).map(a => (
                      <TableRow key={a.id}>
                        <TableCell className="text-xs whitespace-nowrap">
                          {format(parseISO(a.scheduled_at), 'MMM d, h:mm a')}
                        </TableCell>
                        <TableCell className="font-medium">
                          {a.customer ? `${a.customer.first_name} ${a.customer.last_name}` : '—'}
                        </TableCell>
                        <TableCell>
                          <Badge variant={a.status === 'Sale' || a.status === 'Solar' ? 'default' : 'outline'} className="text-xs">
                            {a.status || 'Scheduled'}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-xs">
                          {a.assigned_rep || '—'}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-xs text-muted-foreground max-w-[200px] truncate">
                          {a.location || a.customer?.address || '—'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
