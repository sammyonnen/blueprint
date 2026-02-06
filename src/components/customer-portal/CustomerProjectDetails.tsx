import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Zap, FileText, ExternalLink, Sun } from "lucide-react";

interface CustomerProjectDetailsProps {
  panelName: string | null;
  panelCount: number | null;
  inverterName: string | null;
  inverterCount: number | null;
  systemSize: number | null;
  designDocumentUrl: string | null;
}

export function CustomerProjectDetails({
  panelName,
  panelCount,
  inverterName,
  inverterCount,
  systemSize,
  designDocumentUrl
}: CustomerProjectDetailsProps) {
  return (
    <div className="p-4 md:p-6 space-y-6 max-w-full overflow-hidden">
      <div>
        <h2 className="text-xl md:text-2xl font-bold text-foreground mb-1">Project Details</h2>
        <p className="text-sm text-muted-foreground">Your solar system specifications and design documents.</p>
      </div>

      {/* System Design Document */}
      {designDocumentUrl && (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" />
              System Design
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              View your approved system design document.
            </p>
            <Button asChild className="gradient-valoa text-primary-foreground">
              <a href={designDocumentUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="w-4 h-4 mr-2" />
                View Design Document
              </a>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* System Specs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sun className="w-5 h-5 text-valoa-gold" />
            System Specifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {systemSize && (
            <div className="flex justify-between items-center p-3 rounded-lg bg-secondary/50">
              <span className="text-muted-foreground">System Size</span>
              <span className="font-bold text-foreground">{systemSize} kW</span>
            </div>
          )}
          {panelName && (
            <div className="flex justify-between items-center p-3 rounded-lg bg-secondary/50">
              <span className="text-muted-foreground">Panel Type</span>
              <span className="font-bold text-foreground">{panelName}</span>
            </div>
          )}
          {panelCount && (
            <div className="flex justify-between items-center p-3 rounded-lg bg-secondary/50">
              <span className="text-muted-foreground">Panel Count</span>
              <span className="font-bold text-foreground">{panelCount} panels</span>
            </div>
          )}
          {inverterName && (
            <div className="flex justify-between items-center p-3 rounded-lg bg-secondary/50">
              <span className="text-muted-foreground">Inverter</span>
              <span className="font-bold text-foreground">{inverterName}</span>
            </div>
          )}
          {inverterCount && (
            <div className="flex justify-between items-center p-3 rounded-lg bg-secondary/50">
              <span className="text-muted-foreground">Inverter Count</span>
              <span className="font-bold text-foreground">{inverterCount}</span>
            </div>
          )}
          {!systemSize && !panelName && !panelCount && (
            <p className="text-muted-foreground text-center py-6">
              System details will be available once your design is finalized.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
