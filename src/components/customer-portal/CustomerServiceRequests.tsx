import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Wrench, Send, CheckCircle2, Clock, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";

interface ServiceRequest {
  id: string;
  description: string;
  status: string;
  preferred_times: string | null;
  created_at: string;
}

interface CustomerServiceRequestsProps {
  serviceRequests: ServiceRequest[];
  customerId: string;
  projectId: string;
  onRefresh: () => void;
}

export function CustomerServiceRequests({ 
  serviceRequests, 
  customerId, 
  projectId,
  onRefresh 
}: CustomerServiceRequestsProps) {
  const [description, setDescription] = useState('');
  const [preferredTimes, setPreferredTimes] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    setIsSubmitting(true);

    try {
      // Create service request
      const { data: request, error } = await supabase
        .from('service_requests')
        .insert({
          customer_id: customerId,
          project_id: projectId,
          description: description.trim(),
          preferred_times: preferredTimes.trim() || null,
          status: 'Submitted'
        })
        .select()
        .single();

      if (error) throw error;

      // Upload photos if any
      if (photos.length > 0 && request) {
        for (const photo of photos) {
          const fileExt = photo.name.split('.').pop();
          const filePath = `${request.id}/${Date.now()}.${fileExt}`;
          
          await supabase.storage
            .from('service-request-photos')
            .upload(filePath, photo);
        }
      }

      setSubmitted(true);
      setDescription('');
      setPreferredTimes('');
      setPhotos([]);
      toast.success("Service request submitted successfully!");
      onRefresh();

      // Reset submitted state after 3 seconds
      setTimeout(() => setSubmitted(false), 3000);
    } catch (error) {
      console.error('Error submitting service request:', error);
      toast.error("Failed to submit request. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const statusColors: Record<string, string> = {
    Submitted: 'bg-blue-600/20 text-blue-400 border-blue-600/30',
    'In Progress': 'bg-sisu-orange/20 text-sisu-orange border-sisu-orange/30',
    Scheduled: 'bg-purple-600/20 text-purple-400 border-purple-600/30',
    Resolved: 'bg-green-600/20 text-green-400 border-green-600/30',
  };

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-full overflow-hidden">
      <div>
        <h2 className="text-xl md:text-2xl font-bold text-foreground mb-1">Service Requests</h2>
        <p className="text-sm text-muted-foreground">Need help? Submit a service request and we'll take care of it.</p>
      </div>

      {/* Submit New Request */}
      <Card className="border-primary/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wrench className="w-5 h-5 text-primary" />
            New Service Request
          </CardTitle>
          <CardDescription>Describe your issue and we'll get back to you shortly.</CardDescription>
        </CardHeader>
        <CardContent>
          {submitted ? (
            <div className="text-center py-8 space-y-3">
              <div className="w-16 h-16 mx-auto rounded-full bg-green-600/20 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8 text-green-500" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">Request Submitted!</h3>
                <p className="text-sm text-muted-foreground">We'll review your request and be in touch soon.</p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="description">Description *</Label>
                <Textarea
                  id="description"
                  placeholder="Please describe the issue or service you need..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  required
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="photos">Photos / Screenshots (optional)</Label>
                <Input
                  id="photos"
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => setPhotos(Array.from(e.target.files || []))}
                  className="cursor-pointer"
                />
                {photos.length > 0 && (
                  <p className="text-xs text-muted-foreground">{photos.length} file(s) selected</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="times">Preferred Times (optional)</Label>
                <Input
                  id="times"
                  placeholder="e.g., Weekday mornings, Saturday afternoons"
                  value={preferredTimes}
                  onChange={(e) => setPreferredTimes(e.target.value)}
                />
              </div>

              <Button 
                type="submit" 
                className="gradient-sisu text-primary-foreground"
                disabled={!description.trim() || isSubmitting}
              >
                <Send className="w-4 h-4 mr-2" />
                {isSubmitting ? "Submitting..." : "Submit Request"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Previous Requests */}
      {serviceRequests.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Previous Requests</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {serviceRequests.map((req) => (
              <div key={req.id} className="p-4 rounded-lg bg-secondary/30 border border-border">
                <div className="flex items-center justify-between mb-2">
                  <Badge className={statusColors[req.status] || 'bg-muted text-muted-foreground'}>
                    {req.status}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {format(new Date(req.created_at), 'MMM d, yyyy')}
                  </span>
                </div>
                <p className="text-sm text-foreground">{req.description}</p>
                {req.preferred_times && (
                  <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Preferred: {req.preferred_times}
                  </p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
