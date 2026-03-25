

# Fix: Event-Level Proposal Filtering in Subcontractor Portal

## Problem
The Projects page in the subcontractor portal currently checks if a **project** has any accepted proposal (`acceptedProjectIds`). This means:
- Events whose proposals were accepted show up, but so do OTHER events on the same project that haven't been accepted yet
- Events without ANY proposal row (like Lois Schleuter) are completely invisible -- they don't appear in Projects, Proposals, or Completed

## Solution
Switch from project-level to **event-level** acceptance checking, with a fallback for legacy proposals that lack `effective_event_id`. No data will be edited or deleted. No webhooks or notifications will be affected.

## Changes

### 1. `SubPortalProjects.tsx` -- Event-level acceptance filtering

**`fetchAcceptedProjects`** currently builds `acceptedProjectIds` from proposals grouped by `project_id`. Change to:
- Fetch `project_id, status, effective_event_id` from `pay_proposals`
- Build `acceptedEventIds: Set<string>` from accepted proposals using `effective_event_id`
- Keep `acceptedProjectIds` as a **fallback** for legacy proposals where `effective_event_id` is null
- Build `eventsWithProposals: Set<string>` similarly at the event level

**`activeEvents` filter** (line 188-197) changes from:
```
if (!acceptedProjectIds.has(e.project_id)) return false;
```
to:
```
// Check if THIS specific event has an accepted proposal
const hasAcceptedEvent = acceptedEventIds.has(e.id);
// Fallback: legacy proposals without effective_event_id
const hasAcceptedProject = acceptedProjectIds.has(e.project_id) && !eventHasAnyProposal(e.id);
if (!hasAcceptedEvent && !hasAcceptedProject) return false;
```

This ensures:
- Events with their own accepted proposal appear in Projects
- Events on a project with a legacy accepted proposal (no `effective_event_id`) still appear (backward compat)
- Events with only a "Proposed" proposal stay in the Proposals tab until accepted
- Events with no proposal at all remain in the Proposals tab (they need a proposal first)

### 2. `SubPortalDashboard.tsx` -- No filtering changes

The dashboard shows ALL events regardless of proposal status (counts, "This Week", "Upcoming"). This is intentional -- it gives the subcontractor a full picture. No changes needed here, keeping it as-is to avoid hiding data.

### 3. No database changes, no data edits

- Zero migrations
- Zero data modifications
- Existing proposals, events, messages, and webhook configurations remain untouched

## Files Modified
| File | Change |
|------|--------|
| `src/components/subcontractor-portal/SubPortalProjects.tsx` | Switch `fetchAcceptedProjects` to build event-level sets; update filter logic with legacy fallback |

