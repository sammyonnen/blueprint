import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { 
  Calculator, 
  CheckCircle2, 
  Clock,
  AlertCircle,
  Pause,
  Search,
  FileText
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

// Milestone definitions
const LIGHTREACH_MILESTONES = [
  'Intake', 'Ready for NTP', 'Submitted for NTP', 'Pending Install', 
  'Submit Install Package (M2)', 'Install Package Submitted', 
  'Pending PTO', 'Submit Activation Package (M3)', 'Activation Package Submitted', 'Complete'
];

const ENFIN_MILESTONES = [
  'Submit Contract', 'Ready for M1', 'M1 Submitted', 'Ready for M2', 
  'M2 Submitted', 'Ready for M3', 'M3 Submitted', 'M3 Complete'
];

const CASH_MILESTONES = [
  '70% Due', 'Pending Install', '20% Due', 'Pending PTO', '10% Due', 'Complete'
];

interface ProjectWithCustomer {
  id: string;
  finance_type: string;
  funding_milestone: string;
  customer: {
    first_name: string;
    last_name: string;
    address: string;
  };
}

interface PaymentRecord {
  id: string;
  project_id: string;
  milestone: string;
  amount_expected: number;
  commission_owed: number;
  subcontractor_payment_owed: number;
  payment_status: string;
  paid_date: string | null;
  payment_notes: string | null;
}

const statusColors: Record<string, string> = {
  pending: "bg-amber-600/20 text-amber-400 border-amber-600/30",
  paid: "bg-green-600/20 text-green-400 border-green-600/30",
  partially_paid: "bg-blue-600/20 text-blue-400 border-blue-600/30",
  on_hold: "bg-red-600/20 text-red-400 border-red-600/30"
};

const statusIcons: Record<string, React.ReactNode> = {
  pending: <Clock className="w-3 h-3" />,
  paid: <CheckCircle2 className="w-3 h-3" />,
  partially_paid: <AlertCircle className="w-3 h-3" />,
  on_hold: <Pause className="w-3 h-3" />
};

export default function Accounting() {
  const [projects, setProjects] = useState<ProjectWithCustomer[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedPayment, setSelectedPayment] = useState<PaymentRecord | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data: projectsData, error: projectsError } = await supabase
        .from('projects')
        .select(`
          id,
          finance_type,
          funding_milestone,
          customer:customers(first_name, last_name, address)
        `);

      if (projectsError) throw projectsError;

      const { data: paymentsData, error: paymentsError } = await supabase
        .from('project_payments')
        .select('*');

      if (paymentsError) throw paymentsError;

      // Transform projects data
      const transformedProjects = (projectsData || []).map(p => ({
        id: p.id,
        finance_type: p.finance_type,
        funding_milestone: p.funding_milestone,
        customer: Array.isArray(p.customer) ? p.customer[0] : p.customer
      })).filter(p => p.customer);

      setProjects(transformedProjects);
      setPayments(paymentsData || []);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({
        title: "Error loading data",
        description: "Could not load accounting data",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsPaid = async (paymentId: string) => {
    const { error } = await supabase
      .from('project_payments')
      .update({ 
        payment_status: 'paid', 
        paid_date: new Date().toISOString().split('T')[0] 
      })
      .eq('id', paymentId);

    if (error) {
      toast({
        title: "Error",
        description: "Could not update payment status",
        variant: "destructive"
      });
      return;
    }

    toast({
      title: "Payment marked as paid",
      description: "Payment status updated successfully"
    });
    fetchData();
  };

  const handleUpdatePayment = async (payment: PaymentRecord) => {
    const { error } = await supabase
      .from('project_payments')
      .update({
        payment_status: payment.payment_status,
        paid_date: payment.paid_date,
        payment_notes: payment.payment_notes,
        amount_expected: payment.amount_expected,
        commission_owed: payment.commission_owed,
        subcontractor_payment_owed: payment.subcontractor_payment_owed
      })
      .eq('id', payment.id);

    if (error) {
      toast({
        title: "Error",
        description: "Could not update payment",
        variant: "destructive"
      });
      return;
    }

    toast({
      title: "Payment updated",
      description: "Payment details saved successfully"
    });
    setIsEditOpen(false);
    fetchData();
  };

  const getProjectsForFinanceType = (financeType: string) => {
    return projects.filter(p => p.finance_type === financeType);
  };

  const getPaymentsForProject = (projectId: string) => {
    return payments.filter(p => p.project_id === projectId);
  };

  const getMilestonesForType = (financeType: string) => {
    switch (financeType) {
      case 'lightreach': return LIGHTREACH_MILESTONES;
      case 'enfin': return ENFIN_MILESTONES;
      case 'cash': return CASH_MILESTONES;
      default: return [];
    }
  };

  const renderFinanceTypeTab = (financeType: string, title: string) => {
    const typeProjects = getProjectsForFinanceType(financeType);
    const milestones = getMilestonesForType(financeType);
    const filteredProjects = typeProjects.filter(p => 
      `${p.customer?.first_name} ${p.customer?.last_name}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.customer?.address?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
      <Card>
        <CardHeader>
          <CardTitle>{title} Payment Tracking</CardTitle>
          <CardDescription>
            Track payments across {title} milestones
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredProjects.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">
              No {title} projects found
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>Address</TableHead>
                    <TableHead>Current Milestone</TableHead>
                    <TableHead>Amount Expected</TableHead>
                    <TableHead>Commission Owed</TableHead>
                    <TableHead>Subcontractor Owed</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProjects.map(project => {
                    const projectPayments = getPaymentsForProject(project.id);
                    const currentPayment = projectPayments.find(p => p.milestone === project.funding_milestone);
                    
                    return (
                      <TableRow key={project.id}>
                        <TableCell className="font-medium">
                          {project.customer?.first_name} {project.customer?.last_name}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {project.customer?.address}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{project.funding_milestone}</Badge>
                        </TableCell>
                        <TableCell>
                          ${(currentPayment?.amount_expected || 0).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          ${(currentPayment?.commission_owed || 0).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          ${(currentPayment?.subcontractor_payment_owed || 0).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          {currentPayment ? (
                            <Badge variant="outline" className={statusColors[currentPayment.payment_status]}>
                              {statusIcons[currentPayment.payment_status]}
                              <span className="ml-1 capitalize">{currentPayment.payment_status.replace('_', ' ')}</span>
                            </Badge>
                          ) : (
                            <Badge variant="outline" className={statusColors.pending}>
                              <Clock className="w-3 h-3 mr-1" />
                              No Payment Record
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            {currentPayment && currentPayment.payment_status !== 'paid' && (
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => handleMarkAsPaid(currentPayment.id)}
                              >
                                <CheckCircle2 className="w-4 h-4 mr-1" />
                                Mark Paid
                              </Button>
                            )}
                            <Button 
                              size="sm" 
                              variant="ghost"
                              onClick={() => {
                                setSelectedPayment(currentPayment || {
                                  id: '',
                                  project_id: project.id,
                                  milestone: project.funding_milestone,
                                  amount_expected: 0,
                                  commission_owed: 0,
                                  subcontractor_payment_owed: 0,
                                  payment_status: 'pending',
                                  paid_date: null,
                                  payment_notes: null
                                });
                                setIsEditOpen(true);
                              }}
                            >
                              <FileText className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <MainLayout title="Accounting">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-lg gradient-valoa flex items-center justify-center">
                <Calculator className="w-5 h-5 text-primary-foreground" />
              </div>
              <h1 className="text-2xl font-bold">Accounting</h1>
            </div>
            <p className="text-muted-foreground">
              Track payments, commissions, and subcontractor costs
            </p>
          </div>
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by customer or address..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* QuickBooks Note */}
        <Card className="border-valoa-gold/30 bg-valoa-gold/5">
          <CardContent className="py-3 flex items-center gap-2">
            <FileText className="w-4 h-4 text-valoa-gold" />
            <p className="text-sm text-muted-foreground">
              <span className="text-valoa-gold font-medium">QuickBooks integration coming soon.</span>
              {" "}Payment data is structured for future export.
            </p>
          </CardContent>
        </Card>

        {/* Finance Type Tabs */}
        <Tabs defaultValue="lightreach" className="space-y-4">
          <TabsList>
            <TabsTrigger value="lightreach">Lightreach</TabsTrigger>
            <TabsTrigger value="enfin">EnFin</TabsTrigger>
            <TabsTrigger value="cash">Cash</TabsTrigger>
          </TabsList>

          <TabsContent value="lightreach">
            {renderFinanceTypeTab('lightreach', 'Lightreach')}
          </TabsContent>

          <TabsContent value="enfin">
            {renderFinanceTypeTab('enfin', 'EnFin')}
          </TabsContent>

          <TabsContent value="cash">
            {renderFinanceTypeTab('cash', 'Cash')}
          </TabsContent>
        </Tabs>
      </div>

      {/* Edit Payment Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Payment Details</DialogTitle>
          </DialogHeader>
          {selectedPayment && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Payment Status</Label>
                <Select 
                  value={selectedPayment.payment_status}
                  onValueChange={(value) => setSelectedPayment({...selectedPayment, payment_status: value})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="partially_paid">Partially Paid</SelectItem>
                    <SelectItem value="on_hold">On Hold</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Amount Expected</Label>
                  <Input 
                    type="number"
                    value={selectedPayment.amount_expected}
                    onChange={(e) => setSelectedPayment({...selectedPayment, amount_expected: parseFloat(e.target.value) || 0})}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Commission Owed</Label>
                  <Input 
                    type="number"
                    value={selectedPayment.commission_owed}
                    onChange={(e) => setSelectedPayment({...selectedPayment, commission_owed: parseFloat(e.target.value) || 0})}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Subcontractor Owed</Label>
                  <Input 
                    type="number"
                    value={selectedPayment.subcontractor_payment_owed}
                    onChange={(e) => setSelectedPayment({...selectedPayment, subcontractor_payment_owed: parseFloat(e.target.value) || 0})}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Paid Date</Label>
                  <Input 
                    type="date"
                    value={selectedPayment.paid_date || ''}
                    onChange={(e) => setSelectedPayment({...selectedPayment, paid_date: e.target.value || null})}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea 
                  value={selectedPayment.payment_notes || ''}
                  onChange={(e) => setSelectedPayment({...selectedPayment, payment_notes: e.target.value || null})}
                  placeholder="Payment notes..."
                />
              </div>

              <div className="flex justify-end gap-3">
                <Button variant="outline" onClick={() => setIsEditOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  className="gradient-valoa text-primary-foreground"
                  onClick={() => handleUpdatePayment(selectedPayment)}
                >
                  Save Changes
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
