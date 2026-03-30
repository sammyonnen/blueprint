

# Fix E-Sign PDF Stamp Positioning

## Problem
The hardcoded x/y coordinates in `OnboardingStep2.tsx` don't align with the actual blank fields in the PDF. The company name/address overlap paragraph text on page 1, and the signature block data (name, title, entity, tax ID, etc.) lands on top of labels instead of on the blank lines on page 11.

## Approach
Re-map all `drawText` and `drawImage` coordinates based on the actual PDF layout (US Letter: 612x792 points, origin bottom-left). I'll use the parsed page screenshots to estimate correct positions.

## Changes — single file: `src/components/subcontractor-onboarding/OnboardingStep2.tsx`

### 1. Page 1 — Company name and address
The first paragraph reads: *"...made by and between _______ ("Subcontractor"), a Missouri limited liability company located at _______"*

Current code places text at fixed `y: p1h - 180` and `y: p1h - 200`, which overlaps the paragraph body. Instead, position the company name on the blank after "between" (~x:420, y:~668) and the address on the "located at" blank (~x:205, y:~655). These are approximate — the key fix is aligning with the blanks rather than placing below the paragraph.

### 2. Page 11 (index 10) — Signature block fields
From the screenshot, the fields descend in this order with approximate PDF y-coordinates:
- **Date** ("effective as of ___"): x:370, y:~305
- **Signature image** (above "By:" line): x:72, y:~235, scaled to fit
- **By / Printed Name** (on the "By:" blank): x:95, y:~218
- **Printed Name** line: x:155, y:~190
- **Title** line: x:95, y:~162
- **Type of Entity** line: x:150, y:~133
- **Tax ID** line: x:110, y:~105
- **License No** line: x:210, y:~77

These replace the current hardcoded values (`sigY = 340`, `x: 130`, etc.) that cause the overlapping.

### 3. Compliance footer
Keep the footer at `y: 20` (bottom margin) — current `y: 40` is fine but may need slight adjustment.

## Technical notes
- The sig page index is correctly `10` (page 11 of 12) — the current `Math.min(10, pages.length - 1)` already resolves to 10.
- No database or schema changes needed.
- Coordinates may need one round of fine-tuning after visual QA of the generated PDF.

