import { useState, useEffect, useCallback, useRef } from "react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  address: string;
  city: string | null;
  state: string | null;
}

export type ScriptData = Record<string, string | null>;

interface ScriptProps {
  customer: Customer;
  agentName: string;
  onChange?: (data: ScriptData) => void;
}

function useScriptFields(fields: string[], onChange?: (data: ScriptData) => void) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [values, setValues] = useState<ScriptData>(() => {
    const init: ScriptData = {};
    fields.forEach(f => { init[f] = null; });
    return init;
  });

  const set = useCallback((key: string, val: string) => {
    setValues(prev => {
      const next = { ...prev, [key]: val || null };
      onChangeRef.current?.(next);
      return next;
    });
  }, []);

  // Report initial null values on mount
  useEffect(() => {
    const init: ScriptData = {};
    fields.forEach(f => { init[f] = null; });
    onChangeRef.current?.(init);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { values, set };
}

// =================== SCHEDULE SITE SURVEY SCRIPT ===================
export function ScheduleSiteSurveyScript({ customer, agentName, onChange }: ScriptProps) {
  const { values, set } = useScriptFields([
    'preferred_datetime', 'alternate_datetime', 'access_notes', 
    'phone_confirmed', 'updated_phone', 'additional_notes'
  ], onChange);

  return (
    <div className="space-y-6 p-4 rounded-lg bg-valoa-teal/10 border border-valoa-teal/30 max-h-[60vh] overflow-y-auto">
      <h3 className="font-semibold text-valoa-teal text-lg">Schedule Site Survey Script</h3>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Introduction</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Hello, this is <strong>{agentName}</strong> calling from Valoa Solar.</p>
          <p className="mt-2">Am I speaking with <strong>{customer.first_name} {customer.last_name}</strong>?</p>
          <p className="mt-2">I'm reaching out because your project is moving forward and it's time to schedule your site survey. This is when our engineer comes out to take measurements and photos of your roof and electrical panel to finalize your system design.</p>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Explain the Survey</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>The site survey typically takes about 1–2 hours. Our surveyor will need access to:</p>
          <ul className="list-disc list-inside mt-2 space-y-1">
            <li>Your roof (exterior inspection)</li>
            <li>Your main electrical panel</li>
            <li>Your attic, if accessible</li>
            <li>Your utility meter</li>
          </ul>
          <p className="mt-2">You or someone 18+ will need to be home during the survey.</p>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Schedule the Appointment</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>What days and times work best for you this week or next? We typically have morning and afternoon windows available.</p>
        </div>
        <div className="space-y-2">
          <Label>Preferred date/time:</Label>
          <Input type="text" placeholder="e.g., Tuesday morning, Thursday after 2pm" value={values.preferred_datetime || ''} onChange={e => set('preferred_datetime', e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Alternate date/time:</Label>
          <Input type="text" placeholder="Backup availability" value={values.alternate_datetime || ''} onChange={e => set('alternate_datetime', e.target.value)} />
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Access & Preparation</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Before the survey, please make sure:</p>
          <ul className="list-disc list-inside mt-2 space-y-1">
            <li>The area around your electrical panel is clear</li>
            <li>Any pets are secured</li>
            <li>Gates to the backyard are unlocked if applicable</li>
          </ul>
          <p className="mt-2">Is there anything about your property we should know before the surveyor arrives — like a locked gate, dogs, or a steep driveway?</p>
        </div>
        <div className="space-y-2">
          <Label>Access notes:</Label>
          <Textarea placeholder="Any special access instructions..." rows={2} value={values.access_notes || ''} onChange={e => set('access_notes', e.target.value)} />
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Confirm Contact Info</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>I have your phone number as <strong>{customer.phone || '[no phone on file]'}</strong>. Is that the best number for the surveyor to reach you on the day of the appointment?</p>
        </div>
        <div className="space-y-2">
          <Label>Phone confirmed?</Label>
          <RadioGroup value={values.phone_confirmed || ''} onValueChange={v => set('phone_confirmed', v)}>
            <div className="flex items-center space-x-2"><RadioGroupItem value="yes" id="ss-phone-yes" /><Label htmlFor="ss-phone-yes">Yes</Label></div>
            <div className="flex items-center space-x-2"><RadioGroupItem value="no" id="ss-phone-no" /><Label htmlFor="ss-phone-no">No — updated number below</Label></div>
          </RadioGroup>
          <Input placeholder="Updated phone number..." className="mt-2" value={values.updated_phone || ''} onChange={e => set('updated_phone', e.target.value)} />
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Closing</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Great! I'll get that scheduled for you. You'll receive a confirmation with details. If anything changes, please call us at <strong>816-857-2637</strong> or email <strong>support@valoasolar.com</strong>.</p>
          <p className="mt-2">Thank you and have a great day!</p>
        </div>
        <div className="space-y-2">
          <Label>Additional notes</Label>
          <Textarea placeholder="Any additional notes from the call..." value={values.additional_notes || ''} onChange={e => set('additional_notes', e.target.value)} />
        </div>
      </div>
    </div>
  );
}

// =================== SCHEDULE INSTALL SCRIPT ===================
export function ScheduleInstallScript({ customer, agentName, onChange }: ScriptProps) {
  const { values, set } = useScriptFields([
    'preferred_install_date', 'alternate_date', 'customer_concerns', 
    'hoa_status', 'additional_notes'
  ], onChange);

  return (
    <div className="space-y-6 p-4 rounded-lg bg-valoa-teal/10 border border-valoa-teal/30 max-h-[60vh] overflow-y-auto">
      <h3 className="font-semibold text-valoa-teal text-lg">Schedule Install Script</h3>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Introduction</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Hello, this is <strong>{agentName}</strong> calling from Valoa Solar.</p>
          <p className="mt-2">Am I speaking with <strong>{customer.first_name} {customer.last_name}</strong>?</p>
          <p className="mt-2">Great news — your permits have been approved and we're ready to schedule your solar installation!</p>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Installation Details</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Here's what to expect on install day:</p>
          <ul className="list-disc list-inside mt-2 space-y-1">
            <li>Our crew will typically arrive between 8–9 AM</li>
            <li>Installation usually takes 1–2 days depending on the system size</li>
            <li>You do not need to be home the entire time, but someone 18+ must be present at the start to grant access</li>
            <li>We'll need access to your electrical panel and roof</li>
          </ul>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Schedule the Date</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>We have availability coming up. What dates work best for you?</p>
        </div>
        <div className="space-y-2">
          <Label>Preferred install date:</Label>
          <Input type="text" placeholder="e.g., Week of March 15th" value={values.preferred_install_date || ''} onChange={e => set('preferred_install_date', e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Alternate date:</Label>
          <Input type="text" placeholder="Backup date preference" value={values.alternate_date || ''} onChange={e => set('alternate_date', e.target.value)} />
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Pre-Installation Checklist</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Before installation day, please ensure:</p>
          <ul className="list-disc list-inside mt-2 space-y-1">
            <li>Cars are moved away from the driveway and garage area</li>
            <li>The area around your electrical panel is clear (at least 3 feet)</li>
            <li>Pets are secured indoors or away from the work area</li>
            <li>Any fragile items in the attic near the work area are moved</li>
            <li>Gates are unlocked for backyard access if needed</li>
          </ul>
          <p className="mt-2">Do you have any questions about preparing for the installation?</p>
        </div>
        <div className="space-y-2">
          <Label>Customer concerns or questions:</Label>
          <Textarea placeholder="Note any concerns..." rows={2} value={values.customer_concerns || ''} onChange={e => set('customer_concerns', e.target.value)} />
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">HOA / Property Notes</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Is your home part of an HOA? If so, have you received HOA approval for the solar installation?</p>
        </div>
        <div className="space-y-2">
          <Label>HOA status:</Label>
          <RadioGroup value={values.hoa_status || ''} onValueChange={v => set('hoa_status', v)}>
            <div className="flex items-center space-x-2"><RadioGroupItem value="no-hoa" id="si-no-hoa" /><Label htmlFor="si-no-hoa">No HOA</Label></div>
            <div className="flex items-center space-x-2"><RadioGroupItem value="approved" id="si-hoa-approved" /><Label htmlFor="si-hoa-approved">HOA approved</Label></div>
            <div className="flex items-center space-x-2"><RadioGroupItem value="pending" id="si-hoa-pending" /><Label htmlFor="si-hoa-pending">HOA pending</Label></div>
          </RadioGroup>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Closing</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>I'll get your installation date confirmed and you'll receive a confirmation with all the details. If anything changes, call us at <strong>816-857-2637</strong> or email <strong>support@valoasolar.com</strong>.</p>
          <p className="mt-2">We're excited to get your system installed — thank you!</p>
        </div>
        <div className="space-y-2">
          <Label>Additional notes</Label>
          <Textarea placeholder="Any additional notes from the call..." value={values.additional_notes || ''} onChange={e => set('additional_notes', e.target.value)} />
        </div>
      </div>
    </div>
  );
}

// =================== MID-INSTALL UPDATE SCRIPT ===================
export function MidInstallUpdateScript({ customer, agentName, onChange }: ScriptProps) {
  const { values, set } = useScriptFields([
    'customer_issues', 'issues_description', 'crew_feedback', 'crew_feedback_details',
    'property_concerns', 'property_concern_details', 'customer_questions', 'additional_notes'
  ], onChange);

  return (
    <div className="space-y-6 p-4 rounded-lg bg-valoa-mint/10 border border-valoa-mint/30 max-h-[60vh] overflow-y-auto">
      <h3 className="font-semibold text-valoa-mint text-lg">Mid-Install Update Script</h3>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Introduction</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Hello, this is <strong>{agentName}</strong> calling from Valoa Solar.</p>
          <p className="mt-2">Am I speaking with <strong>{customer.first_name} {customer.last_name}</strong>?</p>
          <p className="mt-2">I'm calling to give you a quick update on your solar installation.</p>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Installation Progress</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Our crew is making great progress on your system. I wanted to check in and make sure everything is going well on your end.</p>
        </div>
        <div className="space-y-2">
          <Label>Has the customer noticed any issues?</Label>
          <RadioGroup value={values.customer_issues || ''} onValueChange={v => set('customer_issues', v)}>
            <div className="flex items-center space-x-2"><RadioGroupItem value="no" id="mi-issues-no" /><Label htmlFor="mi-issues-no">No issues</Label></div>
            <div className="flex items-center space-x-2"><RadioGroupItem value="yes" id="mi-issues-yes" /><Label htmlFor="mi-issues-yes">Yes — describe below</Label></div>
          </RadioGroup>
          <Textarea placeholder="Describe any issues..." className="mt-2" rows={2} value={values.issues_description || ''} onChange={e => set('issues_description', e.target.value)} />
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Crew Communication</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Has our crew been professional and communicative? Have they kept you informed about what they're doing?</p>
        </div>
        <div className="space-y-2">
          <Label>Crew feedback:</Label>
          <RadioGroup value={values.crew_feedback || ''} onValueChange={v => set('crew_feedback', v)}>
            <div className="flex items-center space-x-2"><RadioGroupItem value="positive" id="mi-crew-pos" /><Label htmlFor="mi-crew-pos">Positive</Label></div>
            <div className="flex items-center space-x-2"><RadioGroupItem value="neutral" id="mi-crew-neutral" /><Label htmlFor="mi-crew-neutral">Neutral</Label></div>
            <div className="flex items-center space-x-2"><RadioGroupItem value="negative" id="mi-crew-neg" /><Label htmlFor="mi-crew-neg">Negative — describe below</Label></div>
          </RadioGroup>
          <Textarea placeholder="Crew feedback details..." className="mt-2" rows={2} value={values.crew_feedback_details || ''} onChange={e => set('crew_feedback_details', e.target.value)} />
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Property Concerns</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Have you noticed any concerns with your property — landscaping, driveway, interior (dust, noise), or anything else?</p>
        </div>
        <div className="space-y-2">
          <Label>Property concerns:</Label>
          <RadioGroup value={values.property_concerns || ''} onValueChange={v => set('property_concerns', v)}>
            <div className="flex items-center space-x-2"><RadioGroupItem value="none" id="mi-prop-none" /><Label htmlFor="mi-prop-none">None</Label></div>
            <div className="flex items-center space-x-2"><RadioGroupItem value="yes" id="mi-prop-yes" /><Label htmlFor="mi-prop-yes">Yes — describe below</Label></div>
          </RadioGroup>
          <Textarea placeholder="Property concern details..." className="mt-2" rows={2} value={values.property_concern_details || ''} onChange={e => set('property_concern_details', e.target.value)} />
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Next Steps</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Once installation is complete, here's what happens next:</p>
          <ol className="list-decimal list-inside mt-2 space-y-1">
            <li>Our team will do a quality check and clean up the work area</li>
            <li>We'll submit for the city inspection</li>
            <li>After inspection passes, we submit for utility Permission to Operate</li>
            <li>We'll call you after install is complete for a quick survey</li>
          </ol>
          <p className="mt-2">Do you have any questions about what comes next?</p>
        </div>
        <div className="space-y-2">
          <Label>Customer questions:</Label>
          <Textarea placeholder="Any questions from the customer..." rows={2} value={values.customer_questions || ''} onChange={e => set('customer_questions', e.target.value)} />
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Closing</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Thank you for the update. If anything comes up, don't hesitate to call us at <strong>816-857-2637</strong> or email <strong>support@valoasolar.com</strong>.</p>
          <p className="mt-2">Have a great day!</p>
        </div>
        <div className="space-y-2">
          <Label>Additional notes</Label>
          <Textarea placeholder="Any additional notes from the call..." value={values.additional_notes || ''} onChange={e => set('additional_notes', e.target.value)} />
        </div>
      </div>
    </div>
  );
}

// =================== INSPECTION NOTIFICATION SCRIPT ===================
export function InspectionNotificationScript({ customer, agentName, onChange }: ScriptProps) {
  const { values, set } = useScriptFields([
    'inspection_type', 'inspection_date', 'customer_availability',
    'failure_reason', 'additional_notes'
  ], onChange);

  return (
    <div className="space-y-6 p-4 rounded-lg bg-valoa-orange/10 border border-valoa-orange/30 max-h-[60vh] overflow-y-auto">
      <h3 className="font-semibold text-valoa-orange text-lg">Inspection Notification Script</h3>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Introduction</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Hello, this is <strong>{agentName}</strong> calling from Valoa Solar.</p>
          <p className="mt-2">Am I speaking with <strong>{customer.first_name} {customer.last_name}</strong>?</p>
          <p className="mt-2">I'm calling with an update regarding your inspection.</p>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Inspection Status</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Select the inspection scenario that applies:</p>
        </div>
        <div className="space-y-2">
          <Label>Inspection type:</Label>
          <RadioGroup value={values.inspection_type || ''} onValueChange={v => set('inspection_type', v)}>
            <div className="flex items-center space-x-2"><RadioGroupItem value="scheduled" id="insp-scheduled" /><Label htmlFor="insp-scheduled">Inspection scheduled</Label></div>
            <div className="flex items-center space-x-2"><RadioGroupItem value="passed" id="insp-passed" /><Label htmlFor="insp-passed">Inspection passed</Label></div>
            <div className="flex items-center space-x-2"><RadioGroupItem value="failed" id="insp-failed" /><Label htmlFor="insp-failed">Inspection failed — corrections needed</Label></div>
            <div className="flex items-center space-x-2"><RadioGroupItem value="rescheduled" id="insp-resched" /><Label htmlFor="insp-resched">Re-inspection scheduled</Label></div>
          </RadioGroup>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">If Scheduled</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Your city/AHJ inspection has been scheduled. In most cases, you do <strong>not</strong> need to be home — the inspector will review the exterior installation and electrical work.</p>
          <p className="mt-2">However, if interior access is needed, we will let you know in advance.</p>
        </div>
        <div className="space-y-2">
          <Label>Inspection date (if known):</Label>
          <Input type="text" placeholder="e.g., March 20th, afternoon" value={values.inspection_date || ''} onChange={e => set('inspection_date', e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Customer availability if needed:</Label>
          <Textarea placeholder="Customer availability notes..." rows={2} value={values.customer_availability || ''} onChange={e => set('customer_availability', e.target.value)} />
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">If Failed</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Unfortunately, the inspection identified a few items that need to be corrected before it can pass. This is not uncommon and our team is already working on resolving the issues.</p>
          <p className="mt-2">Once corrections are made, we'll reschedule the inspection. This may add a few days to your timeline, but we'll keep you updated.</p>
        </div>
        <div className="space-y-2">
          <Label>Failure reason (brief):</Label>
          <Textarea placeholder="What failed and what's being done to fix it..." rows={2} value={values.failure_reason || ''} onChange={e => set('failure_reason', e.target.value)} />
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Next Steps</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>After the inspection passes:</p>
          <ol className="list-decimal list-inside mt-2 space-y-1">
            <li>We submit for utility interconnection approval</li>
            <li>The utility reviews and grants Permission to Operate (PTO)</li>
            <li>Once PTO is granted, we'll call you to walk through turning your system on</li>
          </ol>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Closing</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>We'll keep you posted as things progress. If you have any questions, reach us at <strong>816-857-2637</strong> or <strong>support@valoasolar.com</strong>.</p>
          <p className="mt-2">Thank you for your patience!</p>
        </div>
        <div className="space-y-2">
          <Label>Additional notes</Label>
          <Textarea placeholder="Any additional notes from the call..." value={values.additional_notes || ''} onChange={e => set('additional_notes', e.target.value)} />
        </div>
      </div>
    </div>
  );
}

// =================== OTHER CALL SCRIPT ===================
export function OtherCallScript({ customer, agentName, onChange }: ScriptProps) {
  const { values, set } = useScriptFields([
    'call_purpose', 'customer_sentiment', 'follow_up_actions', 'additional_notes'
  ], onChange);

  return (
    <div className="space-y-6 p-4 rounded-lg bg-valoa-teal/10 border border-valoa-teal/30 max-h-[60vh] overflow-y-auto">
      <h3 className="font-semibold text-valoa-teal text-lg">General Outbound Call Script</h3>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Introduction</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Hello, this is <strong>{agentName}</strong> calling from Valoa Solar.</p>
          <p className="mt-2">Am I speaking with <strong>{customer.first_name} {customer.last_name}</strong>?</p>
          <p className="mt-2">I'm reaching out regarding your solar project. Do you have a few minutes?</p>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Reason for Call</h4>
        <div className="space-y-2">
          <Label>Call purpose:</Label>
          <Textarea placeholder="Describe the reason for this call..." rows={3} value={values.call_purpose || ''} onChange={e => set('call_purpose', e.target.value)} />
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Customer Response</h4>
        <div className="space-y-2">
          <Label>Customer sentiment:</Label>
          <RadioGroup value={values.customer_sentiment || ''} onValueChange={v => set('customer_sentiment', v)}>
            <div className="flex items-center space-x-2"><RadioGroupItem value="satisfied" id="oc-satisfied" /><Label htmlFor="oc-satisfied">Satisfied / Positive</Label></div>
            <div className="flex items-center space-x-2"><RadioGroupItem value="neutral" id="oc-neutral" /><Label htmlFor="oc-neutral">Neutral</Label></div>
            <div className="flex items-center space-x-2"><RadioGroupItem value="frustrated" id="oc-frustrated" /><Label htmlFor="oc-frustrated">Frustrated / Concerned</Label></div>
            <div className="flex items-center space-x-2"><RadioGroupItem value="unreachable" id="oc-unreachable" /><Label htmlFor="oc-unreachable">No answer / Voicemail</Label></div>
          </RadioGroup>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Action Items</h4>
        <div className="space-y-2">
          <Label>Follow-up actions needed:</Label>
          <Textarea placeholder="List any follow-up actions or items to escalate..." rows={3} value={values.follow_up_actions || ''} onChange={e => set('follow_up_actions', e.target.value)} />
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Closing</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Thank you for your time today. If you have any questions, you can reach us at <strong>816-857-2637</strong> or <strong>support@valoasolar.com</strong>.</p>
          <p className="mt-2">Have a great day!</p>
        </div>
        <div className="space-y-2">
          <Label>Additional notes</Label>
          <Textarea placeholder="Any additional notes from the call..." value={values.additional_notes || ''} onChange={e => set('additional_notes', e.target.value)} />
        </div>
      </div>
    </div>
  );
}
