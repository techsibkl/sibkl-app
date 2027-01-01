# Cell attendance

Session QR check-in, leader roster toggles, and the membership rules that block a scan. Flag: `cellAttendance`. Routes stay registered when the flag is off; the cell profile Scan, Sessions, and Attendance tab open **Feature not released yet**.

**Last updated:** 2027-01-01

This QR is a cell session id. Event check-in is a different contract: the scanned payload must equal the event id. See the events section of `CODEBASE.md`.

---

## Join, then check in

`POST cells/{cellId}/join` creates a request. The All list keeps that cell with a Pending badge. My Cells lists `member_status === "ACTIVE"` only.

Pending ids are the union of:

- `person.cells` where `member_status === "PENDING"`
- `pendingCellIds` in `cells/index.tsx` after a successful join in this session

Approve / reject on a `PENDING` roster row calls `PUT cells/{cellId}/member-status` with `{ person_id, action }`. The client sends `ACTIVE` or `REJECTED`; `updateMemberStatus` maps those to `approve` or `reject`.

`canCheckInToCell` in `utils/cellMembership.ts` blocks `PENDING`, `REJECTED`, and `REMOVED`. After the roster has loaded, a person missing from `cell.members` cannot check in. `member_status` wins when roster fields disagree. `REMOVED` beats `REJECTED` beats `PENDING`.

---

## Create a session

`sessions/index.tsx` shows Create when:

```ts
ability.can("manage", "CellSession") ||
  (isLeaderOrCoreOfCell && ability.can("create", "CellSession"))
```

`isLeaderOrCoreOfCell` is `leader_of_cell_ids` or `core_of_cell_ids`. The zone-leader slot is not in that list. A person who is only `zone_leader_1` / `zone_leader_2` can open Sessions from the profile (`useCellAccess`). Create on that screen still requires `manage CellSession`, or leader/core ids plus `create CellSession`. A `Zone Leader` CASL grant alone does not satisfy `isLeaderOrCoreOfCell`. See the cells section of `CODEBASE.md`.

`CreateSessionSheet` sends `meeting_date` as `YYYY-MM-DD` from `formatLocalDate` (`docs/CALENDAR_DATES.md`). Dates before today are rejected in the sheet. `DUPLICATE_SESSION` shows an inline warning.

On success the QR value is `String(insertedId)`. The session screen encodes `String(session.id)`. Share writes `session-{id}-qr.png` under the cache directory.

---

## Self scan

Profile Scan shows when `canSelfCheckIn`. It routes to `cells/scanner` with `cell_id`, which requests camera permission and `replace`s to `cells/qrScan`.

`qrScan` posts the raw scan string:

```ts
POST cells/{cellId}/sign-in-to-session
{ attendance_id: data, people_id }
```

`attendance_id` is the session id from the QR. The mutation first runs `assertSessionAllowsCheckIn` against the cached session or session list:

| Check | Client `err_code` |
|-------|-------------------|
| Meeting day is after today (local midnight) | `SESSION_NOT_STARTED` |
| Cached session `status === "closed"` | `SESSION_CLOSED` |
| Cached session members loaded and this person is absent | `NOT_A_MEMBER` |

If the session detail is not cached, the closed and roster checks are skipped and the API decides. A future meeting day is still blocked when the date is known from the list cache.

`cellAttendanceErrorMessage` maps those codes, plus the same codes from the API, to fixed copy. Other failures use `error.message`.

Membership is checked before the camera callback runs. A blocked member sees `cellCheckInBlockedMessage` and the scanner stays off.

---

## Leader toggle and close

On `sessions/[sessionId].tsx`, tapping a member calls `manual-sign-in` or `remove-attendee` with the same `{ attendance_id, people_id }` body. `attendance_id` is `String(session.id)`. Manual check-in uses the same client precheck. Checkout does not.

The session screen allows the toggle when the session is open and the meeting day is today or earlier (`canCheckIn = !isClosed && !isFuture`).

Close is `PATCH cells/{cellId}/sessions/{sessionId}/close`. The button shows when the session is open and the caller has `manage CellSession`, or is leader/core of this cell by the same id lists as create.

Successful self check-in calls `invalidateCellAttendanceQueries`: `cell-sessions`, `cell-session`, `cell-attendance-stats`, `person-cell-attendance-stats`, `person-session-attendance`. Profile pull-to-refresh does the same. No hook reads `person-cell-attendance-stats`.

---

## Pitfalls

| Symptom | Cause |
|---------|--------|
| Scan of a cell QR fails | Cell session QR is the session id. Event QR is the event id |
| Check-in opens on the meeting day | Client blocks a future `meeting_date` before the POST |
| Pending member cannot scan | `PENDING` is blocked until approve |
| Create missing for a zone leader | Create uses leader/core ids plus CASL, not the zone slot alone |
| Session QR still scans after close | UI greys the code. The API and the cached `closed` check are what reject the write |
| Counts stay old after scan | Caller skipped `invalidateCellAttendanceQueries` |

---

## File reference

```
app/(app)/cells/scanner.tsx
app/(app)/cells/qrScan.tsx
app/(app)/cells/sessions/index.tsx
app/(app)/cells/sessions/[sessionId].tsx
components/Cells/CreateSessionSheet.tsx
services/CellAttendance/cellAttendance.service.ts
hooks/CellAttendance/useCellAttendanceMutation.ts
utils/cellMembership.ts
utils/localDate.ts
```

## Related

- [CODEBASE.md](../CODEBASE.md) — cell access, roster, attendance tab, event check-in
- [CALENDAR_DATES.md](./CALENDAR_DATES.md) — `meeting_date`
- [FEATURE_FLAGS.md](./FEATURE_FLAGS.md) — `cellAttendance`
