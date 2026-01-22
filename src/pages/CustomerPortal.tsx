import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Sun, 
  MapPin, 
  Zap, 
  Calendar, 
  Phone, 
  Mail, 
  MessageSquare,
  CheckCircle2,
  Clock,
  Home
} from "lucide-react";
import { mockProjects, getCustomerById } from "@/data/mockData";
import { getInstallProgress, INSTALL_STATUS_SEQUENCE } from "@/lib/statusUtils";
import { format } from "date-fns";
import { toast } from "sonner";

// Simulating a logged-in customer with multiple projects
const currentCustomerId = 'c1';
const customerProjects = mockProjects.filter(p => p.customerId === currentCustomerId);

export default function CustomerPortal() {
  const [selectedProjectId, setSelectedProjectId] = useState(customerProjects[0]?.id || '');
  const [contactMessage, setContactMessage] = useState('');
  
  const currentCustomer = getCustomerById(currentCustomerId);
  const selectedProject = mockProjects.find(p => p.id === selectedProjectId);
  
  if (!currentCustomer) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center">
            <p className="text-muted-foreground">Customer not found</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const progress = selectedProject ? getInstallProgress(selectedProject.installStatus) : 0;
  const currentStatusIndex = selectedProject 
    ? INSTALL_STATUS_SEQUENCE.indexOf(selectedProject.installStatus)
    : 0;

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast.success("Message sent! We'll get back to you soon.");
    setContactMessage('');
  };

  // Simplified status stages for customer view
  const customerStages = [
    { label: 'Contract Signed', icon: CheckCircle2, completed: currentStatusIndex >= 0 },
    { label: 'Site Survey', icon: Home, completed: currentStatusIndex >= 2 },
    { label: 'Permitting', icon: Clock, completed: currentStatusIndex >= 6 },
    { label: 'Installation', icon: Zap, completed: currentStatusIndex >= 10 },
    { label: 'Inspection', icon: CheckCircle2, completed: currentStatusIndex >= 12 },
    { label: 'System Active', icon: Sun, completed: currentStatusIndex >= 20 },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg gradient-valoa flex items-center justify-center">
              <Sun className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="font-bold text-foreground text-lg">Valoa</h1>
              <p className="text-xs text-muted-foreground">Customer Portal</p>
            </div>
          </div>
          <div className="text-right">
            <p className="font-semibold text-foreground">{currentCustomer.firstName} {currentCustomer.lastName}</p>
            <p className="text-xs text-muted-foreground">{currentCustomer.email}</p>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        {/* Project Selector (if multiple projects) */}
        {customerProjects.length > 1 && (
          <div className="mb-6">
            <Label htmlFor="projectSelect" className="mb-2 block">Select Property</Label>
            <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
              <SelectTrigger className="max-w-md">
                <SelectValue placeholder="Select a project" />
              </SelectTrigger>
              <SelectContent>
                {customerProjects.map((project) => {
                  const customer = getCustomerById(project.customerId);
                  return (
                    <SelectItem key={project.id} value={project.id}>
                      {customer?.address}, {customer?.city}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
        )}

        {selectedProject && (
          <>
            {/* Welcome Section */}
            <div className="mb-8">
              <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-2">
                Welcome, {currentCustomer.firstName}!
              </h2>
              <div className="flex items-center gap-2 text-muted-foreground">
                <MapPin className="w-4 h-4" />
                <span>{currentCustomer.address}, {currentCustomer.city}, {currentCustomer.state} {currentCustomer.zip}</span>
              </div>
            </div>

            {/* Progress Card */}
            <Card className="mb-8 border-primary/30">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl">Your Solar Journey</CardTitle>
                    <CardDescription>Track the progress of your solar installation</CardDescription>
                  </div>
                  <Badge className="bg-valoa-gold/20 text-valoa-gold border-valoa-gold/30 text-lg px-4 py-1">
                    {Math.round(progress)}% Complete
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <Progress value={progress} className="h-4 mb-6" />
                
                {/* Visual Stage Tracker */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                  {customerStages.map((stage, index) => (
                    <div 
                      key={stage.label}
                      className={`text-center p-4 rounded-lg border transition-all ${
                        stage.completed 
                          ? 'bg-green-600/10 border-green-600/30' 
                          : 'bg-muted/30 border-border'
                      }`}
                    >
                      <div className={`w-12 h-12 rounded-full mx-auto mb-2 flex items-center justify-center ${
                        stage.completed 
                          ? 'bg-green-600/20' 
                          : 'bg-muted'
                      }`}>
                        <stage.icon className={`w-6 h-6 ${
                          stage.completed ? 'text-green-400' : 'text-muted-foreground'
                        }`} />
                      </div>
                      <p className={`text-sm font-medium ${
                        stage.completed ? 'text-foreground' : 'text-muted-foreground'
                      }`}>
                        {stage.label}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Current Status Message */}
                <div className="mt-6 p-4 rounded-lg bg-primary/10 border border-primary/30">
                  <p className="font-semibold text-primary mb-1">Current Status</p>
                  <p className="text-foreground">{selectedProject.installStatus}</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    We're currently working on getting your solar system ready. Thank you for your patience!
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Info Cards Grid */}
            <div className="grid md:grid-cols-2 gap-6 mb-8">
              {/* System Details */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Zap className="w-5 h-5 text-valoa-gold" />
                    Your System
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center p-3 rounded-lg bg-secondary/50">
                    <span className="text-muted-foreground">System Size</span>
                    <span className="font-bold text-foreground">{selectedProject.systemSize} kW</span>
                  </div>
                  <div className="flex justify-between items-center p-3 rounded-lg bg-secondary/50">
                    <span className="text-muted-foreground">Finance Type</span>
                    <span className="font-bold text-foreground capitalize">{selectedProject.financeType}</span>
                  </div>
                  <div className="flex justify-between items-center p-3 rounded-lg bg-secondary/50">
                    <span className="text-muted-foreground">Estimated Savings</span>
                    <span className="font-bold text-green-400">$150/month*</span>
                  </div>
                  <p className="text-xs text-muted-foreground">*Estimate based on system size and average utility rates</p>
                </CardContent>
              </Card>

              {/* Upcoming Dates */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-primary" />
                    Upcoming Dates
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {selectedProject.scheduledSurveyDate && (
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                      <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                        <Home className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-semibold text-foreground">Site Survey</p>
                        <p className="text-sm text-muted-foreground">
                          {format(selectedProject.scheduledSurveyDate, 'EEEE, MMMM d, yyyy')}
                        </p>
                      </div>
                    </div>
                  )}
                  {selectedProject.scheduledInstallDate && (
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                      <div className="w-10 h-10 rounded-lg bg-valoa-gold/20 flex items-center justify-center">
                        <Zap className="w-5 h-5 text-valoa-gold" />
                      </div>
                      <div>
                        <p className="font-semibold text-foreground">Installation</p>
                        <p className="text-sm text-muted-foreground">
                          {format(selectedProject.scheduledInstallDate, 'EEEE, MMMM d, yyyy')}
                        </p>
                      </div>
                    </div>
                  )}
                  {!selectedProject.scheduledSurveyDate && !selectedProject.scheduledInstallDate && (
                    <p className="text-muted-foreground text-center py-4">
                      No upcoming dates scheduled yet
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Contact Form */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-primary" />
                  Contact Us
                </CardTitle>
                <CardDescription>Have a question? Send us a message and we'll get back to you shortly.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleContactSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="message">Your Message</Label>
                    <Textarea
                      id="message"
                      placeholder="How can we help you?"
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      rows={4}
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <a href="tel:1-800-VALOA" className="flex items-center gap-1 hover:text-primary transition-colors">
                        <Phone className="w-4 h-4" />
                        1-800-VALOA
                      </a>
                      <a href="mailto:support@valoa.com" className="flex items-center gap-1 hover:text-primary transition-colors">
                        <Mail className="w-4 h-4" />
                        support@valoa.com
                      </a>
                    </div>
                    <Button type="submit" className="gradient-valoa text-primary-foreground" disabled={!contactMessage.trim()}>
                      Send Message
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-border mt-12 py-8">
        <div className="max-w-5xl mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} Valoa Solar. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}