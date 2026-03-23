

# Event-Scoped Communications and Customer Record Restructure

## Summary
Restructure the admin Customer Record into three full-width tabs (Project Details, Events, Service Cases), scope subcontractor messages and proposals to individual events instead of projects, and update the subcontractor portal to match.

---

## 1. Database Changes

**Add `event_id` to `project_messages`**
- Add nullable `event_id` UUID column with FK to `project_events`
- Backfill: for projects with exactly one event, set `event_id` on existing messages; leave null where ambiguous

**Add `event_id` to `pay_proposals`**
- Already exists as `effective_event_id` -- no schema change needed here

**No existing data deleted or statuses altered.**

---

## 2. Admin Customer Record -- Three-Tab Layout

Replace the current two-column layout (left tabs + right sidebar) with a full-width, persistent three-tab bar below the customer header.

### Tab 1 -- Project Details
Everything currently on the page minus events and service cases:
- Contact info card
- Project details (system size, panels, inverter, roof material, adders, finance, lender, installer, type)
- Status rings + Update Status card
- Funding / Permitting / Costs / Equipment / Financing accordion sections
- Plans card + Drive Folder card
- Plan Set Generator link
- Internal Activity Feed (company-facing notes/chat) -- stays project-scoped, unchanged

### Tab 2 -- Events
Left-right split panel:
- **Left panel**: List of non-sales events (Install, Service, Correction, Site Survey) with type badge, date, status, and an unread-message dot indicator (teal)
- **Right panel** (updates on event selection):
  - Event details: date, status, notes, inspection required, Job Site Checkout report
  - Scope of Work: proposals filtered by `effective_event_id` = selected event; active proposal shown, older ones in collapsible history
  - Subcontractor Message Feed: messages filtered by `event_id` = selected event; compose sends with `event_id`
  - Empty state: "Select an event to view its messages."

### Tab 3 -- Service Cases
- List of service cases for this customer (from `service_cases` table)
- Shows status, requested date, notes preview, last status change
- Click opens existing detail modal for full notes and status updates

---

## 3. Subcontractor Portal Updates

### Project Detail Page (`SubPortalProjectDetail.tsx`)
- Messages feed: filter by `event_id` = selected event; send with `event_id`
- Scope of Work card: filter proposals by `effective_event_id` = selected event
- Unread dot indicator on event list items

### Inbox Page (`SubPortalInbox.tsx`)
- Continue aggregating all messages across projects
- When clicking a message thread, link to the correct event (not just the project)

---

## 4. Proposal-Event Linking at Creation

Already implemented -- `ScheduleEventDialog.tsx` stores `effective_event_id` on proposal creation. No changes needed; just confirm the Zapier webhook payload remains unchanged.

---

## 5. Files to Modify

| File | Change |
|------|--------|
| `supabase/migrations/` | Add `event_id` to `project_messages`, backfill |
| `src/pages/CustomerRecord.tsx` | Major restructure: three-tab layout, Events tab with left/right split, Service Cases tab |
| `src/components/customer-record/SubcontractorMessagesCard.tsx` | Accept `eventId` prop, filter/send messages by `event_id` |
| `src/components/subcontractor-portal/SubPortalProjectDetail.tsx` | Filter messages + proposals by selected event's ID |
| `src/components/subcontractor-portal/SubPortalInbox.tsx` | Link threads to specific events |
| `src/components/subcontractor-portal/SubPortalLayout.tsx` | Update unread count to be event-aware |

---

## 6. Constraints

- **No status changes**: install, permitting, and funding statuses will not be touched
- **Internal Activity Feed**: behavior unchanged, stays on Project Details tab
- **Sales appointments**: untouched, remain on the existing flow
- **Zapier webhook**: payload format unchanged
- **Existing data**: no deletions; only backfill where unambiguous

