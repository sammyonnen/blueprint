import { useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  Phone, 
  PhoneIncoming, 
  PhoneOutgoing,
  User,
  Search,
  CheckCircle2,
  ClipboardList,
  MessageSquare
} from "lucide-react";
import { toast } from "sonner";

// Mock customer data for lookup
const mockCustomers = [
  { id: "1", name: "Johnson Residence", address: "123 Oak St, Chicago, IL", phone: "(312) 555-0101" },
  { id: "2", name: "Martinez Family", address: "456 Maple Ave, Naperville, IL", phone: "(630) 555-0202" },
  { id: "3", name: "Thompson Solar", address: "789 Pine Rd, Evanston, IL", phone: "(847) 555-0303" },
  { id: "4", name: "Williams Home", address: "321 Elm St, Aurora, IL", phone: "(630) 555-0404" },
];

export default function CustomerService() {
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<typeof mockCustomers[0] | null>(null);
  const [outboundCallType, setOutboundCallType] = useState<string>("");
  const [incomingCallType, setIncomingCallType] = useState<string>("");
  
  const filteredCustomers = mockCustomers.filter(c => 
    c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
    c.address.toLowerCase().includes(customerSearch.toLowerCase())
  );

  const handleSubmitOutbound = (e: React.FormEvent) => {
    e.preventDefault();
    toast.success("Outbound call logged successfully!");
    setSelectedCustomer(null);
    setOutboundCallType("");
  };

  const handleSubmitIncoming = (e: React.FormEvent) => {
    e.preventDefault();
    toast.success("Incoming call logged successfully!");
    setSelectedCustomer(null);
    setIncomingCallType("");
  };

  return (
    <MainLayout>
      <div className="p-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-valoa-gold/20 flex items-center justify-center">
              <Phone className="w-5 h-5 text-valoa-gold" />
            </div>
            <h1 className="text-3xl font-bold text-foreground">Customer Service</h1>
          </div>
          <p className="text-muted-foreground">
            Log customer calls and manage service interactions
          </p>
        </div>

        <Tabs defaultValue="outbound" className="space-y-6">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="outbound" className="flex items-center gap-2">
              <PhoneOutgoing className="w-4 h-4" />
              Log Outbound Call
            </TabsTrigger>
            <TabsTrigger value="incoming" className="flex items-center gap-2">
              <PhoneIncoming className="w-4 h-4" />
              Log Incoming Call
            </TabsTrigger>
          </TabsList>

          {/* Outbound Calls Tab */}
          <TabsContent value="outbound">
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Customer Lookup */}
              <Card className="lg:col-span-1">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Search className="w-4 h-4" />
                    Customer Lookup
                  </CardTitle>
                  <CardDescription>Search for the customer you're calling</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Input
                    placeholder="Search by name or address..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                  />
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {filteredCustomers.map((customer) => (
                      <div
                        key={customer.id}
                        onClick={() => setSelectedCustomer(customer)}
                        className={`p-3 rounded-lg border cursor-pointer transition-all ${
                          selectedCustomer?.id === customer.id
                            ? "border-valoa-gold bg-valoa-gold/10"
                            : "border-border hover:border-valoa-gold/50"
                        }`}
                      >
                        <p className="font-medium text-foreground">{customer.name}</p>
                        <p className="text-sm text-muted-foreground">{customer.address}</p>
                        <p className="text-sm text-valoa-mint">{customer.phone}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Call Form */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <ClipboardList className="w-4 h-4" />
                    Call Details
                  </CardTitle>
                  <CardDescription>
                    {selectedCustomer 
                      ? `Logging call for: ${selectedCustomer.name}` 
                      : "Select a customer to begin"}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmitOutbound} className="space-y-6">
                    {/* Call Type Selection */}
                    <div className="space-y-3">
                      <Label>Call Type</Label>
                      <RadioGroup value={outboundCallType} onValueChange={setOutboundCallType}>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="pto" id="pto" />
                          <Label htmlFor="pto" className="cursor-pointer">
                            PTO (Permission to Operate)
                          </Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="post-install" id="post-install" />
                          <Label htmlFor="post-install" className="cursor-pointer">
                            Post-Install Survey
                          </Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="welcome" id="welcome" />
                          <Label htmlFor="welcome" className="cursor-pointer">
                            Welcome Call
                          </Label>
                        </div>
                      </RadioGroup>
                    </div>

                    {/* PTO Form */}
                    {outboundCallType === "pto" && (
                      <div className="space-y-4 p-4 rounded-lg bg-muted/50 border border-border">
                        <h3 className="font-semibold text-valoa-gold">PTO Call Checklist</h3>
                        <div className="space-y-3">
                          <div className="flex items-center space-x-2">
                            <Checkbox id="pto-confirmed" />
                            <Label htmlFor="pto-confirmed">Confirmed PTO received from utility</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Checkbox id="pto-system-on" />
                            <Label htmlFor="pto-system-on">System is operational</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Checkbox id="pto-monitoring" />
                            <Label htmlFor="pto-monitoring">Monitoring app walkthrough completed</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Checkbox id="pto-warranty" />
                            <Label htmlFor="pto-warranty">Warranty information reviewed</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Checkbox id="pto-questions" />
                            <Label htmlFor="pto-questions">Customer questions addressed</Label>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="pto-notes">Additional Notes</Label>
                          <Textarea id="pto-notes" placeholder="Any additional details..." />
                        </div>
                      </div>
                    )}

                    {/* Post-Install Survey Form */}
                    {outboundCallType === "post-install" && (
                      <div className="space-y-4 p-4 rounded-lg bg-muted/50 border border-border">
                        <h3 className="font-semibold text-valoa-gold">Post-Install Survey</h3>
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <Label>Overall satisfaction (1-10)</Label>
                            <Select>
                              <SelectTrigger>
                                <SelectValue placeholder="Select rating" />
                              </SelectTrigger>
                              <SelectContent>
                                {[1,2,3,4,5,6,7,8,9,10].map(n => (
                                  <SelectItem key={n} value={n.toString()}>{n}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label>Installation crew rating (1-10)</Label>
                            <Select>
                              <SelectTrigger>
                                <SelectValue placeholder="Select rating" />
                              </SelectTrigger>
                              <SelectContent>
                                {[1,2,3,4,5,6,7,8,9,10].map(n => (
                                  <SelectItem key={n} value={n.toString()}>{n}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label>Sales experience rating (1-10)</Label>
                            <Select>
                              <SelectTrigger>
                                <SelectValue placeholder="Select rating" />
                              </SelectTrigger>
                              <SelectContent>
                                {[1,2,3,4,5,6,7,8,9,10].map(n => (
                                  <SelectItem key={n} value={n.toString()}>{n}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Checkbox id="survey-referral" />
                            <Label htmlFor="survey-referral">Would refer to friends/family</Label>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="survey-feedback">Customer Feedback</Label>
                            <Textarea id="survey-feedback" placeholder="What did the customer say?" />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Welcome Call Form */}
                    {outboundCallType === "welcome" && (
                      <div className="space-y-4 p-4 rounded-lg bg-muted/50 border border-border">
                        <h3 className="font-semibold text-valoa-gold">Welcome Call Checklist</h3>
                        <div className="space-y-3">
                          <div className="flex items-center space-x-2">
                            <Checkbox id="welcome-intro" />
                            <Label htmlFor="welcome-intro">Introduced self and company</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Checkbox id="welcome-timeline" />
                            <Label htmlFor="welcome-timeline">Explained installation timeline</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Checkbox id="welcome-expectations" />
                            <Label htmlFor="welcome-expectations">Set expectations for next steps</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Checkbox id="welcome-contact" />
                            <Label htmlFor="welcome-contact">Provided contact information</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Checkbox id="welcome-questions" />
                            <Label htmlFor="welcome-questions">Answered initial questions</Label>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label>Customer's mood/reception</Label>
                          <Select>
                            <SelectTrigger>
                              <SelectValue placeholder="Select mood" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="very-positive">Very Positive</SelectItem>
                              <SelectItem value="positive">Positive</SelectItem>
                              <SelectItem value="neutral">Neutral</SelectItem>
                              <SelectItem value="concerned">Has Concerns</SelectItem>
                              <SelectItem value="negative">Negative</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="welcome-notes">Notes</Label>
                          <Textarea id="welcome-notes" placeholder="Any concerns or questions raised..." />
                        </div>
                      </div>
                    )}

                    {/* Call Outcome */}
                    {outboundCallType && (
                      <div className="space-y-3">
                        <Label>Call Outcome</Label>
                        <Select>
                          <SelectTrigger>
                            <SelectValue placeholder="Select outcome" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="completed">Completed Successfully</SelectItem>
                            <SelectItem value="voicemail">Left Voicemail</SelectItem>
                            <SelectItem value="no-answer">No Answer</SelectItem>
                            <SelectItem value="callback">Callback Requested</SelectItem>
                            <SelectItem value="wrong-number">Wrong Number</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    <Button 
                      type="submit" 
                      className="w-full gradient-accent"
                      disabled={!selectedCustomer || !outboundCallType}
                    >
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      Log Outbound Call
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Incoming Calls Tab */}
          <TabsContent value="incoming">
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Customer Lookup */}
              <Card className="lg:col-span-1">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <User className="w-4 h-4" />
                    Caller Information
                  </CardTitle>
                  <CardDescription>Link to existing customer or enter new caller</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Input
                    placeholder="Search existing customers..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                  />
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {filteredCustomers.map((customer) => (
                      <div
                        key={customer.id}
                        onClick={() => setSelectedCustomer(customer)}
                        className={`p-3 rounded-lg border cursor-pointer transition-all ${
                          selectedCustomer?.id === customer.id
                            ? "border-valoa-gold bg-valoa-gold/10"
                            : "border-border hover:border-valoa-gold/50"
                        }`}
                      >
                        <p className="font-medium text-foreground">{customer.name}</p>
                        <p className="text-sm text-muted-foreground">{customer.address}</p>
                      </div>
                    ))}
                  </div>
                  
                  <div className="border-t border-border pt-4">
                    <p className="text-sm text-muted-foreground mb-3">Or enter new caller:</p>
                    <div className="space-y-3">
                      <Input placeholder="Caller name" />
                      <Input placeholder="Phone number" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Incoming Call Form */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <MessageSquare className="w-4 h-4" />
                    Incoming Call Details
                  </CardTitle>
                  <CardDescription>Document the nature of the incoming call</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmitIncoming} className="space-y-6">
                    {/* Call Category */}
                    <div className="space-y-3">
                      <Label>Call Category</Label>
                      <RadioGroup value={incomingCallType} onValueChange={setIncomingCallType}>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="complaint" id="complaint" />
                          <Label htmlFor="complaint" className="cursor-pointer">Complaint</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="service" id="service" />
                          <Label htmlFor="service" className="cursor-pointer">Service Request</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="sales" id="sales" />
                          <Label htmlFor="sales" className="cursor-pointer">Sales Inquiry</Label>
                        </div>
                      </RadioGroup>
                    </div>

                    {/* Complaint Form */}
                    {incomingCallType === "complaint" && (
                      <div className="space-y-4 p-4 rounded-lg bg-destructive/10 border border-destructive/30">
                        <h3 className="font-semibold text-destructive">Complaint Details</h3>
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <Label>Complaint Category</Label>
                            <Select>
                              <SelectTrigger>
                                <SelectValue placeholder="Select category" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="installation">Installation Issue</SelectItem>
                                <SelectItem value="billing">Billing/Payment</SelectItem>
                                <SelectItem value="performance">System Performance</SelectItem>
                                <SelectItem value="communication">Communication</SelectItem>
                                <SelectItem value="timeline">Timeline/Delays</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label>Urgency Level</Label>
                            <Select>
                              <SelectTrigger>
                                <SelectValue placeholder="Select urgency" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="low">Low - Can wait</SelectItem>
                                <SelectItem value="medium">Medium - Needs attention</SelectItem>
                                <SelectItem value="high">High - Urgent</SelectItem>
                                <SelectItem value="critical">Critical - Immediate action</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="complaint-description">Complaint Description</Label>
                            <Textarea 
                              id="complaint-description" 
                              placeholder="Describe the complaint in detail..." 
                              className="min-h-24"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="complaint-resolution">Resolution/Action Taken</Label>
                            <Textarea 
                              id="complaint-resolution" 
                              placeholder="What was done to address the complaint?" 
                            />
                          </div>
                          <div className="flex items-center space-x-2">
                            <Checkbox id="complaint-escalate" />
                            <Label htmlFor="complaint-escalate">Escalate to management</Label>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Service Request Form */}
                    {incomingCallType === "service" && (
                      <div className="space-y-4 p-4 rounded-lg bg-valoa-teal/10 border border-valoa-teal/30">
                        <h3 className="font-semibold text-valoa-teal">Service Request Details</h3>
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <Label>Service Type</Label>
                            <Select>
                              <SelectTrigger>
                                <SelectValue placeholder="Select service type" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="maintenance">Maintenance</SelectItem>
                                <SelectItem value="repair">Repair</SelectItem>
                                <SelectItem value="inspection">Inspection</SelectItem>
                                <SelectItem value="monitoring">Monitoring Issue</SelectItem>
                                <SelectItem value="warranty">Warranty Claim</SelectItem>
                                <SelectItem value="upgrade">System Upgrade</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="service-description">Issue Description</Label>
                            <Textarea 
                              id="service-description" 
                              placeholder="Describe the service request..." 
                              className="min-h-24"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Preferred Service Date</Label>
                            <Input type="date" />
                          </div>
                          <div className="flex items-center space-x-2">
                            <Checkbox id="service-urgent" />
                            <Label htmlFor="service-urgent">Urgent - Expedite if possible</Label>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Sales Inquiry Form */}
                    {incomingCallType === "sales" && (
                      <div className="space-y-4 p-4 rounded-lg bg-valoa-gold/10 border border-valoa-gold/30">
                        <h3 className="font-semibold text-valoa-gold">Sales Inquiry Details</h3>
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <Label>Interest Type</Label>
                            <Select>
                              <SelectTrigger>
                                <SelectValue placeholder="Select interest" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="solar">Solar Installation</SelectItem>
                                <SelectItem value="battery">Battery Storage</SelectItem>
                                <SelectItem value="both">Solar + Battery</SelectItem>
                                <SelectItem value="referral">Referral Program</SelectItem>
                                <SelectItem value="commercial">Commercial Project</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label>Lead Source</Label>
                            <Select>
                              <SelectTrigger>
                                <SelectValue placeholder="How did they hear about us?" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="referral">Customer Referral</SelectItem>
                                <SelectItem value="online">Online Search</SelectItem>
                                <SelectItem value="social">Social Media</SelectItem>
                                <SelectItem value="ad">Advertisement</SelectItem>
                                <SelectItem value="event">Event/Trade Show</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label>Property Type</Label>
                              <Select>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="single-family">Single Family</SelectItem>
                                  <SelectItem value="multi-family">Multi-Family</SelectItem>
                                  <SelectItem value="commercial">Commercial</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <Label>Homeowner?</Label>
                              <Select>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="yes">Yes</SelectItem>
                                  <SelectItem value="no">No</SelectItem>
                                  <SelectItem value="unknown">Unknown</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="sales-notes">Additional Notes</Label>
                            <Textarea 
                              id="sales-notes" 
                              placeholder="Any other relevant information..." 
                            />
                          </div>
                          <div className="flex items-center space-x-2">
                            <Checkbox id="sales-transfer" />
                            <Label htmlFor="sales-transfer">Transfer to sales team</Label>
                          </div>
                        </div>
                      </div>
                    )}

                    <Button 
                      type="submit" 
                      className="w-full gradient-accent"
                      disabled={!incomingCallType}
                    >
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      Log Incoming Call
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
