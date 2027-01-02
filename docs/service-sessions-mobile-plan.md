# Service sessions — mobile plan

**Status:** Implemented. Phase 1 locked.  
**Backend contract:** `sibkl-cms-backend/docs/service-sessions-backend-plan.md`  
**CMS contract:** `sibkl-cms-web/docs/service-sessions-frontend-plan.md`

Auth is the same Firebase bearer token as other cell attendance calls.

Cell-group create, QR, membership gate, and cell session detail stay as they are. Existing cell sessions are `session_type = 'cell'`.

---

## 0. Product in one line

An admin creates a district **service** on the CMS. A CG member uses the same cell-profile **Scan** they already use for “I’m here.” Leaders who can already open **Sessions** also see that service, and who from their CG checked in.

The session is still stored as a cell session with `session_type = 'service'` and `cell_id` null. The app uses `session_type` to pick the sign-in route and the leader read.

---

## 1. What exists today

Cell attendance is behind the cells feature flag (`app/(app)/_layout.tsx`).

| Step | Today |
| --- | --- |
| Create | `CreateSessionSheet` → `POST /cells/:id/create-cell-session` |
| QR | `String(session.id)` on the session screen and after create |
| Scan entry | Cell profile → Scan, with `cell_id` in the route. Shown when `canSelfCheckIn` is true |
| Scan screen | `app/(app)/cells/qrScan.tsx` requires membership in that `cell_id` |
| Cell sign-in | `POST /cells/:id/sign-in-to-session` with `{ attendance_id, people_id }` |
| Service lookup | `GET /cells/service-sessions/:session_id` after the scan |
| Service sign-in | `POST /cells/service-sessions/:session_id/sign-in` with `{ people_id }` |
| Session list | `GET /cells/:id/sessions` plus `GET /cells/:id/service-sessions` |
| Cell session detail | `GET /cells/:id/sessions/:session_id` |
| Service session detail | `GET /cells/:id/service-sessions/:session_id` |

`qrScan.tsx` still blocks the scan when `canCheckInToCell` is false. After a scan, a service QR is not posted to `/cells/:id/sign-in-to-session`. That route returns `SESSION_NOT_FOUND` for a service id.

Endpoints live in `utils/endpoints.ts` under `cells`. Types live in `services/CellAttendance/cellAttendance.type.ts`.

---

## 2. Locked app decisions

| Id | Choice |
| --- | --- |
| M1 | QR text stays the session id. Do not encode district id or type in the QR. |
| M2 | After a scan, `GET /cells/service-sessions/:session_id`. If that returns a service, use the service sign-in route. If it 404s, treat the id as a cell-group session and keep today’s flow. |
| M3 | Service self check-in: `POST /cells/service-sessions/:session_id/sign-in` with `{ people_id }` of the signed-in person. No `cell_id` in the path. |
| M4 | Service sign-in does not check membership in the CG the member opened Scan from, and does not require the session to belong to that CG. Opening Scan from the cell profile still requires `canSelfCheckIn` for that CG, because that is how Scan is reached today. |
| M5 | Phase 1 scan entry stays cell-profile Scan. Do not add a Cells-home or no-CG scan entry in this phase. |
| M6 | `GET /cells/:id/sessions` stays cell-group only. The Sessions screen also loads `GET /cells/:id/service-sessions` and shows those rows to the same people who can already open Sessions. |
| M7 | Creating a service session is CMS-only (Manage District → Service). The app does not create, close, or desk-check-in services in this phase. |
| M8 | Types: `'cell'` and `'service'`. |
| M9 | Leader service detail is `GET /cells/:id/service-sessions/:session_id`. That payload is who from this CG checked in. It is not the full district roster. |

A single scanner serves both QR types. M2 runs after the scan, before posting sign-in.

---

## 3. Scan flow

```
cell profile Scan  →  session id
                         │
                         ▼
         GET /cells/service-sessions/:id
                         │
              ┌──────────┴──────────┐
              │ 200 service         │ 404
              ▼                     ▼
     POST .../sign-in         today’s cell flow
     no session-to-CG match   needs cell_id + membership
     no CG check on sign-in   post /cells/:id/sign-in-to-session
```

Service success / already signed in / closed / expired: reuse `cellAttendanceErrorMessage` where the `err_code` matches (`ALREADY_SIGNED_IN`, `SESSION_CLOSED`, `SESSION_EXPIRED`).

On success, show the same success state as cell check-in.

A cell-group QR still requires membership in the `cell_id` from the route, and still posts `/cells/:id/sign-in-to-session`. A cell-group session that does not belong to that CG still fails as today.

A service QR scanned from that same Scan button checks in. Do not show a “not for this cell” error for a service id.

---

## 4. Screens

### 4.1 Cell profile Scan

Keep the existing Scan button on `app/(app)/cells/profile/[id].tsx`. Keep passing `cell_id`.

`qrScan.tsx` runs M2 after the QR is read. Membership loading and `canCheckInToCell` still gate opening the camera, because this phase only serves CG members who can already Scan.

### 4.2 Sessions list

On `app/(app)/cells/sessions/index.tsx`, keep loading cell meetings from `GET /cells/:id/sessions`. Also load `GET /cells/:id/service-sessions` for the same `cell_id`.

Show service rows in the same upcoming / past sections. Label them as Service, using `title` when present. Service `attendee_count` is how many people from this CG checked in. Do not show the cell attendance rate (`attendee_count / total_members`) on a service card.

Create New Session stays cell-group only.

People who cannot open Sessions today still cannot open this list.

### 4.3 Service session detail

`app/(app)/cells/sessions/[sessionId].tsx` with `session_type=service` renders `components/Cells/ServiceSessionDetail.tsx`. That screen does not call `GET /cells/:id/sessions/:session_id`.

Load `GET /cells/:id/service-sessions/:session_id`. Show title, date, status, QR, and the attendees whose snapshot `cell_ids` contains this cell.

Do not add close, manual check-in, or remove-attendee on the phone in this phase. Those stay on the CMS district Service tab.

Do not render the cell roster of members who did not come. A service detail is a check-in list, not a CG meeting roster.

### 4.4 Optional later: my service attendance

Not required to ship. Person history can later use `GET /cells/attendance/person/:people_id`, which already left-joins cells and returns `session_type`.

---

## 5. Calls

`utils/endpoints.ts`:

| Helper | Path |
| --- | --- |
| `getServiceSession(sessionId)` | `GET cells/service-sessions/:session_id` |
| `signInToServiceSession(sessionId)` | `POST cells/service-sessions/:session_id/sign-in` |
| `getCellServiceSessions(cellId)` | `GET cells/:id/service-sessions` |
| `getCellServiceSessionById(cellId, sessionId)` | `GET cells/:id/service-sessions/:session_id` |

Keep existing cell helpers unchanged.

`cellAttendance.service.ts` has the four calls above. Service sign-in body is `{ people_id }` only.

`CellSession` includes:

```ts
session_type?: "cell" | "service";
district_id?: number | null;
title?: string | null;
cell_id: number | null;
```

Cell-group payloads can omit `session_type`; treat missing as `'cell'`.

Service list item from the backend:

```ts
{
  id: number;
  session_type: "service";
  district_id: number;
  cell_id: null;
  title: string;
  meeting_date: string;
  status: "open" | "closed";
  attendee_count: number;
  created_by: number;
}
```

Service detail adds `attendees[]` with `people_id`, `full_legal_name`, `guest_name`, `cell_ids`, `checked_in_at`. Guests have empty `cell_ids` and do not appear on the cell-filtered list.

Hooks:

- Query for the service header used by Scan (`GET /cells/service-sessions/:session_id`). A 404 means “not a service,” not a hard error.
- Mutation for service sign-in. After success, invalidate `["cell-service-sessions", cellId]` and `["cell-service-session", cellId, sessionId]` when `cellId` is known.
- Query for the cell’s service list and service detail.

Do not invalidate `["cell-sessions", cellId]` on service check-in. That list stays cell meetings.

CASL: self check-in does not need `CellSession` update on a cell. The backend allows the caller to sign in as themselves. After M2 returns a service, do not block sign-in with `canCheckInToCell`.

Leader reads use the same people who can `read` `CellSession` for that cell today. District create / close / desk check-in stay CMS. The app CASL copy does not grant District Pastor / District Admin `CellSession` on `district_id`; the phone does not call the district staff routes.

---

## 6. Files

| Piece | File |
| --- | --- |
| Endpoints | `utils/endpoints.ts` |
| API | `services/CellAttendance/cellAttendance.service.ts` |
| Types | `services/CellAttendance/cellAttendance.type.ts` |
| Scan | `app/(app)/cells/qrScan.tsx` |
| Sessions list | `app/(app)/cells/sessions/index.tsx` |
| Session card | `components/Cells/SessionCard.tsx` |
| Session detail | `app/(app)/cells/sessions/[sessionId].tsx` |
| Service detail | `components/Cells/ServiceSessionDetail.tsx` |
| Hooks | `hooks/CellAttendance/useCellAttendanceQuery.ts`, `useCellAttendanceMutation.ts` |
| Errors | `utils/cellMembership.ts` (`cellAttendanceErrorMessage`) |

Do not change `CreateSessionSheet` except if a shared scanner helper is extracted. Cell-group create still posts to `create-cell-session`.

Do not add a scan action on `app/(app)/cells/index.tsx` in this phase.

---

## 7. Done checks

- [x] Cell-group QR from a cell profile still requires membership and still posts `/cells/:id/sign-in-to-session`.
- [x] Service QR scanned from cell-profile Scan checks in an active member of that CG.
- [x] Service QR scanned from CG A checks in a member of CG A even though the service has no `cell_id`.
- [x] Service scan does not post `/cells/:id/sign-in-to-session`.
- [x] After M2 returns a service, sign-in does not fail `canCheckInToCell` for that CG.
- [ ] Second scan of the same service QR shows already signed in. **Not verified** at runtime.
- [ ] Closed or expired service QR is rejected. **Not verified** at runtime.
- [x] A cell-group session id is not posted to the service sign-in route.
- [x] `GET /cells/:id/sessions` on the app still returns only that cell’s meetings.
- [x] Leaders who can open Sessions see district service rows for that cell.
- [x] Opening a service row shows who from this CG checked in.
- [x] Service cards do not use cell attendance rate.
- [x] App does not create, close, or desk-check-in service sessions.
- [ ] Cell attendance stats on the app do not change because of a service check-in. **Not verified** at runtime.

Runtime against a deployed API is **Not verified**. Checks above are from source.

---

## 8. Out of scope for this phase

- Scan entry for a signed-in person who is in no CG
- Cells-home Scan
- Staff desk check-in, close, or remove-attendee on the phone
- Changing cell-group QR format
- Counting service attendance in cell analytics on the app
- Full district roster on the phone (CMS Service tab)
- Person attendance history UI for service rows
