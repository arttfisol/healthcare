# Data Transformation Script

## Overview

The `scripts/extract-data.ts` script transforms appointment data from the original database format to support separate `startTime` and `endTime` fields with timezone adjustments.

## What It Does

### Input
- Reads from `db-original.json`
- Original appointment format:
```json
{
  "id": "1",
  "patientId": "4",
  "staffId": "4",
  "dateTime": "2025-10-14T08:45:00Z",
  "status": "SCHEDULED",
  "reason": "Flu symptoms",
  "notes": "Bring previous reports"
}
```

### Transformations

1. **Field Rename**: `dateTime` → `startTime`
2. **Timezone Adjustment**: Subtract 7 hours from the original time (to adjust for UTC+7 timezone)
3. **Add End Time**: Add `endTime` field by adding 15 minutes to `startTime`

### Output
- Writes to `db.json`
- Transformed appointment format:
```json
{
  "id": "1",
  "patientId": "4",
  "staffId": "4",
  "startTime": "2025-10-14T01:45:00.000Z",
  "endTime": "2025-10-14T02:00:00.000Z",
  "status": "SCHEDULED",
  "reason": "Flu symptoms",
  "notes": "Bring previous reports"
}
```

### Unchanged Data
- `staffs` array: Copied as-is
- `patients` array: Copied as-is

## Usage

```bash
npm run extract
```

## Example Transformation

**Before:**
- dateTime: `2025-10-14T08:45:00Z` (08:45 UTC)

**After:**
- startTime: `2025-10-14T01:45:00.000Z` (01:45 UTC = 08:45 UTC+7)
- endTime: `2025-10-14T02:00:00.000Z` (02:00 UTC = 09:00 UTC+7)

The appointment now correctly reflects:
- Start: 8:45 AM local time (UTC+7)
- End: 9:00 AM local time (15 minutes later)

## Technical Details

### TypeScript Interfaces

```typescript
interface Appointment {
  id: string;
  patientId: string;
  staffId: string;
  dateTime: string;
  status: string;
  reason: string;
  notes: string;
}

interface TransformedAppointment {
  id: string;
  patientId: string;
  staffId: string;
  startTime: string;
  endTime: string;
  status: string;
  reason: string;
  notes: string;
}
```

### Time Calculations

```typescript
// Subtract 7 hours for UTC+7 timezone
const adjustedDate = new Date(originalDate.getTime() - 7 * 60 * 60 * 1000);

// Add 15 minutes for end time
const endDate = new Date(adjustedDate.getTime() + 15 * 60 * 1000);
```

## Application Updates

The following files were updated to use `startTime` and `endTime`:

1. **types/index.ts** - Updated Appointment interface
2. **lib/api.ts** - Updated API query parameters
3. **app/(dashboard)/appointments/page.tsx** - Updated list view
4. **app/(dashboard)/appointments/new/page.tsx** - Updated create form
5. **app/(dashboard)/appointments/[id]/page.tsx** - Updated detail/edit view
6. **app/(dashboard)/patients/[id]/page.tsx** - Updated appointment history

## Script Output

When you run the script, you'll see:

```
✅ Data transformation completed!
📄 Output file: /Users/feb4th./Documents/dev/artt/healthcare/db.json
📊 Transformed 35 appointments

Sample transformation:
Before: 2025-10-14T08:45:00Z
After (startTime): 2025-10-14T01:45:00.000Z
After (endTime): 2025-10-14T02:00:00.000Z
```

## Notes

- The script uses Node.js file system operations
- Requires `ts-node` to execute TypeScript directly
- The transformed data maintains referential integrity (patient IDs, staff IDs remain the same)
- All appointment statuses and metadata are preserved

