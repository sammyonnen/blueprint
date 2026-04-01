import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { 
  ArrowLeft, 
  User, 
  MapPin, 
  Phone, 
  Mail, 
  Calendar,
  DollarSign,
  Zap,
  Clock,
  FileText,
  ExternalLink,
  History,
  CalendarDays,
  MessageSquare,
  AlertTriangle,
  CheckCircle2
} from "lucide-react";
import { mockProjects, mockProjectEvents, mockCallLogs, getCustomerById, mockSubcontractors } from "@/data/mockData";
import { ProjectProgress } from "@/components/projects/ProjectProgress";
import { format } from "date-fns";
import { getInstallProgress, INSTALL_STATUS_SEQUENCE } from "@/lib/statusUtils";

export default function ProjectDetail() {
  const { id } = useParams();
  const project = mockProjects.find(p => p.id === id);
  const customer = project ? getCustomerById(project.customerId) : null;
  const events = mockProjectEvents.filter(e => e.projectId === id);
  const callLogs = mockCallLogs.filter(cl => cl.projectId === id);
  const subcontractor = project?.assignedSubcontractorId 
    ? mockSubcontractors.find(s => s.id === project.assignedSubcontractorId)
    : null;

  if (!project || !customer) {
    return (
      <MainLayout>
        <div className="p-8 text-center">
          <h1 className="text-2xl font-bold text-foreground mb-4">Project Not Found</h1>
          <Link to="/installs">
            <Button>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Projects
            </Button>
          </Link>
        </div>
      </MainLayout>
    );
  }

  const progress = getInstallProgress(project.installStatus);
  const currentStatusIndex = INSTALL_STATUS_SEQUENCE.indexOf(project.installStatus);

  // Mock status history
  const statusHistory = [
    { from: 'PENDING WELCOME CALL', to: 'READY FOR SITE SURVEY', date: new Date('2025-01-10'), by: 'Mike Wilson' },
    { from: 'READY FOR SITE SURVEY', to: 'SITE SURVEY SCHEDULED', date: new Date('2025-01-12'), by: 'Emily Brown' },
  ];

  return (
    <MainLayout>
      <div className="p-4 md:p-8">
        {/* Back Button */}
        <Link to="/installs" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-4 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Back to Projects
        </Link>

        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-1">
              {customer.firstName} {customer.lastName}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
              <span className="flex items-center gap-1">
                <MapPin className="w-4 h-4" />
                {customer.address}, {customer.city}, {customer.state}
              </span>
              <Badge variant="outline" className="capitalize">{project.type}</Badge>
              <Badge variant="outline" className="capitalize">{project.financeType}</Badge>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {project.openSolarProposalUrl && (
              <Button variant="outline" asChild>
                <a href={project.openSolarProposalUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="w-4 h-4 mr-2" />
                  View Proposal
                </a>
              </Button>
            )}
            <Button className="gradient-sisu text-primary-foreground">
              Update Status
            </Button>
          </div>
        </div>

        {/* Progress Section */}
        <Card className="mb-6">
          <CardContent className="p-4 md:p-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Current Status</p>
                <p className="text-xl font-bold text-sisu-orange">{project.installStatus}</p>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <div className="flex items-center gap-1 text-muted-foreground">
                  <Clock className="w-4 h-4" />
                  <span>{project.daysInStatus} days in status</span>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-primary">{Math.round(progress)}% Complete</p>
                  <p className="text-xs text-muted-foreground">Step {currentStatusIndex + 1} of {INSTALL_STATUS_SEQUENCE.length}</p>
                </div>
              </div>
            </div>
            <Progress value={progress} className="h-3" />
            
            {/* Status Timeline Preview */}
            <div className="mt-4 flex overflow-x-auto gap-1 pb-2">
              {INSTALL_STATUS_SEQUENCE.slice(0, 8).map((status, i) => (
                <div 
                  key={status} 
                  className={`flex-shrink-0 px-2 py-1 rounded text-xs ${
                    i < currentStatusIndex 
                      ? 'bg-green-600/20 text-green-400' 
                      : i === currentStatusIndex 
                        ? 'bg-sisu-orange/20 text-sisu-orange font-semibold' 
                        : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {status}
                </div>
              ))}
              {INSTALL_STATUS_SEQUENCE.length > 8 && (
                <div className="flex-shrink-0 px-2 py-1 text-xs text-muted-foreground">
                  +{INSTALL_STATUS_SEQUENCE.length - 8} more
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            <Tabs defaultValue="overview" className="space-y-4">
              <TabsList className="flex-wrap h-auto gap-1">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="events">Events ({events.length})</TabsTrigger>
                <TabsTrigger value="calls">Calls ({callLogs.length})</TabsTrigger>
                <TabsTrigger value="history">History</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="space-y-4">
                {/* Project Details */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Project Details</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      <div>
                        <p className="text-sm text-muted-foreground">System Size</p>
                        <p className="text-lg font-semibold flex items-center gap-1">
                          <Zap className="w-4 h-4 text-sisu-orange" />
                          {project.systemSize} kW
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Contract Value</p>
                        <p className="text-lg font-semibold flex items-center gap-1">
                          <DollarSign className="w-4 h-4 text-green-400" />
                          ${project.contractValue.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Finance Type</p>
                        <p className="text-lg font-semibold capitalize">{project.financeType}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Funding Milestone</p>
                        <p className="font-semibold">{project.fundingMilestone}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Permitting Status</p>
                        <p className="font-semibold">{project.permittingStatus}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Project Type</p>
                        <p className="font-semibold capitalize">{project.type}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Scheduled Dates */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Scheduled Dates</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                        <CalendarDays className="w-8 h-8 text-primary" />
                        <div>
                          <p className="text-sm text-muted-foreground">Site Survey</p>
                          <p className="font-semibold">
                            {project.scheduledSurveyDate 
                              ? format(project.scheduledSurveyDate, 'MMM d, yyyy')
                              : 'Not scheduled'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
                        <Calendar className="w-8 h-8 text-sisu-orange" />
                        <div>
                          <p className="text-sm text-muted-foreground">Installation</p>
                          <p className="font-semibold">
                            {project.scheduledInstallDate 
                              ? format(project.scheduledInstallDate, 'MMM d, yyyy')
                              : 'Not scheduled'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Subcontractor */}
                {subcontractor && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Assigned Subcontractor</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-foreground">{subcontractor.companyName}</p>
                          <p className="text-sm text-muted-foreground">{subcontractor.contactName}</p>
                        </div>
                        <div className="text-right">
                          <a href={`tel:${subcontractor.phone}`} className="text-primary hover:underline text-sm">
                            {subcontractor.phone}
                          </a>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              <TabsContent value="events" className="space-y-4">
                {events.length === 0 ? (
                  <Card>
                    <CardContent className="p-8 text-center">
                      <CalendarDays className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                      <p className="text-muted-foreground">No events scheduled yet</p>
                      <Button className="mt-4 gradient-sisu text-primary-foreground">
                        Schedule Event
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  events.map((event) => {
                    const eventSub = event.subcontractorId 
                      ? mockSubcontractors.find(s => s.id === event.subcontractorId)
                      : null;
                    
                    return (
                      <Card key={event.id}>
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="flex items-center gap-2 mb-2">
                                <Badge className="capitalize bg-primary/20 text-primary border-primary/30">
                                  {event.eventType.replace('_', ' ')}
                                </Badge>
                                {event.inspectionRequired && (
                                  <Badge variant="outline" className="bg-amber-600/20 text-amber-400 border-amber-600/30">
                                    <AlertTriangle className="w-3 h-3 mr-1" />
                                    Inspection Required
                                  </Badge>
                                )}
                              </div>
                              <p className="font-semibold text-foreground">
                                {format(event.scheduledStart, 'EEEE, MMMM d, yyyy')}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {format(event.scheduledStart, 'h:mm a')} - {format(event.scheduledEnd, 'h:mm a')}
                              </p>
                              {eventSub && (
                                <p className="text-sm text-primary mt-1">
                                  Assigned to: {eventSub.companyName}
                                </p>
                              )}
                              {event.notes && (
                                <p className="text-sm text-muted-foreground mt-2">{event.notes}</p>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </TabsContent>

              <TabsContent value="calls" className="space-y-4">
                {callLogs.length === 0 ? (
                  <Card>
                    <CardContent className="p-8 text-center">
                      <MessageSquare className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                      <p className="text-muted-foreground">No call logs yet</p>
                    </CardContent>
                  </Card>
                ) : (
                  callLogs.map((log) => (
                    <Card key={log.id}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className={log.callType === 'outbound' 
                              ? 'bg-blue-600/20 text-blue-400 border-blue-600/30' 
                              : 'bg-green-600/20 text-green-400 border-green-600/30'
                            }>
                              {log.callType === 'outbound' ? 'Outbound' : 'Incoming'}
                            </Badge>
                            {log.scriptType && (
                              <Badge variant="outline" className="capitalize">
                                {log.scriptType.replace('_', ' ')}
                              </Badge>
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {format(log.calledAt, 'MMM d, yyyy h:mm a')}
                          </span>
                        </div>
                        {log.notes && (
                          <p className="text-sm text-foreground">{log.notes}</p>
                        )}
                      </CardContent>
                    </Card>
                  ))
                )}
              </TabsContent>

              <TabsContent value="history" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <History className="w-5 h-5" />
                      Status History
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {statusHistory.map((entry, i) => (
                        <div key={i} className="flex items-start gap-4">
                          <div className="w-8 h-8 rounded-full bg-green-600/20 flex items-center justify-center flex-shrink-0">
                            <CheckCircle2 className="w-4 h-4 text-green-400" />
                          </div>
                          <div className="flex-1">
                            <p className="font-medium text-foreground">
                              {entry.from} → {entry.to}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {entry.by} • {format(entry.date, 'MMM d, yyyy h:mm a')}
                            </p>
                          </div>
                        </div>
                      ))}
                      <div className="flex items-start gap-4 opacity-50">
                        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                          <FileText className="w-4 h-4 text-muted-foreground" />
                        </div>
                        <div className="flex-1">
                          <p className="font-medium text-foreground">Project Created</p>
                          <p className="text-sm text-muted-foreground">
                            {format(project.createdAt, 'MMM d, yyyy')}
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Customer Info */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <User className="w-5 h-5" />
                  Customer
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="font-semibold text-foreground text-lg">
                    {customer.firstName} {customer.lastName}
                  </p>
                </div>
                <div className="space-y-2 text-sm">
                  <a href={`tel:${customer.phone}`} className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors">
                    <Phone className="w-4 h-4" />
                    {customer.phone}
                  </a>
                  <a href={`mailto:${customer.email}`} className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors">
                    <Mail className="w-4 h-4" />
                    {customer.email}
                  </a>
                  <div className="flex items-start gap-2 text-muted-foreground">
                    <MapPin className="w-4 h-4 mt-0.5" />
                    <span>
                      {customer.address}<br />
                      {customer.city}, {customer.state} {customer.zip}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Quick Actions */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button variant="outline" className="w-full justify-start">
                  <Calendar className="w-4 h-4 mr-2" />
                  Schedule Event
                </Button>
                <Button variant="outline" className="w-full justify-start">
                  <MessageSquare className="w-4 h-4 mr-2" />
                  Log Call
                </Button>
                <Button variant="outline" className="w-full justify-start">
                  <FileText className="w-4 h-4 mr-2" />
                  Add Note
                </Button>
                {project.openSolarProposalUrl && (
                  <Button variant="outline" className="w-full justify-start" asChild>
                    <a href={project.openSolarProposalUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="w-4 h-4 mr-2" />
                      View in OpenSolar
                    </a>
                  </Button>
                )}
              </CardContent>
            </Card>

            {/* OpenSolar Info */}
            {project.openSolarProjectId && (
              <Card className="border-sisu-orange/30">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <span>☀️</span>
                    OpenSolar
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div>
                    <p className="text-muted-foreground">Project ID</p>
                    <p className="font-mono text-foreground">{project.openSolarProjectId}</p>
                  </div>
                  {project.openSolarProposalUrl && (
                    <a 
                      href={project.openSolarProposalUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-primary hover:underline"
                    >
                      View Proposal <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </MainLayout>
  );
}