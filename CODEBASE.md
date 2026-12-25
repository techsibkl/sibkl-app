# SIBKL Mobile App — Codebase Guide

Onboarding guide for the Expo / React Native app (`sibkl-app`). It talks to the REST API in `sibkl-cms-backend` via Firebase-authenticated HTTP calls.

**Stack:** Expo Router, React Native, Zustand, TanStack Query, React Native Paper, NativeWind (Tailwind), Firebase Auth, CASL permissions.

---

## How to read this codebase

Follow the navigation path from the root shell down to the API:

```
app/_layout.tsx → (auth) | (app) → domain/_layout.tsx → index.tsx → hooks → services → backend API
```

---

## 1. Entry point — `app/_layout.tsx`

Everything boots here. Two layers:

### `RootLayout` (outer)

- Loads fonts
- Wraps app in `QueryClientProvider` (TanStack Query), `ThemeProvider`, `PaperProvider`
- Renders `RootLayoutNav`

### `RootLayoutNav` (inner)

Handles **auth state routing**, **FCM push notifications**, and the **root Stack navigator**.

FCM registration subscribes the device to the `system-config` topic and refetches `GET /system/config` (public; works signed out) after a random 0–5s delay when a foreground message has `data.type === "system_config_updated"`. Background messages are logged; the app refetches config on resume if the last fetch is older than 5 minutes. `AppUpdatePrompt` sits on the root layout and uses `app_version` from that same config. See `docs/FEATURE_FLAGS.md`.

#### Auth routing (`useEffect` on `authLoaded`, `firebaseUser`, `user`, `isGuest`)

| Condition | Redirect |
|-----------|----------|
| `!authLoaded` | `/(auth)/splash` |
| `isGuest` | `/(app)/home` |
| `!firebaseUser` | `/(auth)/sign-in` |
| `!user?.people_id` | `/(auth)/complete-profile` |
| Otherwise | `/(app)/home` |

Auth init: `useAuthStore().init()` on mount (Firebase `onAuthStateChanged`).

The effect depends on `user?.people_id`, not the whole `user` object. A person-revision refresh updates roles in place and does not redirect to home.

#### Root Stack screens

```tsx
<Stack screenOptions={{ headerShown: false }}>
  <Stack.Screen name="(auth)" />
  <Stack.Screen name="(app)" />
  <Stack.Screen name="(app)/profile" />  {/* person profile — outside tab bar */}
  <Stack.Screen name="+not-found" />
</Stack>
```

There is no global middleware file — auth guards live in this root layout.

---

## 2. Route groups

Expo Router uses **parentheses** for groups that do not appear in the URL.

| Group | Path prefix | Purpose |
|-------|-------------|---------|
| `(auth)` | `/sign-in`, `/sign-up`, … | Login, signup, onboarding |
| `(app)` | `/home`, `/people`, … | Main authenticated app |

`app/index.tsx` redirects to `/(auth)/sign-up`.

---

## 3. Bottom tab bar — `(app)/_layout.tsx`

The **bottom navbar** is defined here using Expo Router `<Tabs>`.

### Tabs

Home and Settings are always shown. The others use `useFeatureFlag` and `href: null` when the flag is off (`docs/FEATURE_FLAGS.md`).

| Tab | Route | Flag | Notes |
|-----|-------|------|--------|
| Home | `home` | always | Tab bar hidden on `home/launch` |
| Cells | `cells` | `cells` | Tab bar hidden on `scanner` and `qrScan` |
| Events | `events` | `events` | Also hidden for guests. Tab bar hidden on `qrScan` |
| People | `people` | `people` | |
| Follow-up | `flows` | `guestFollowUp` | Flag name is historical; it gates the whole tab |
| Resources | `resources` | `resources` | API also returns `leadersPage` for older builds |
| Settings | `settings` | always | |

### Hidden from tab bar (`href: null` always)

These routes still exist in the tab navigator but are **not shown** in the bottom bar. Navigate with `router.push()`:

| Route | Why hidden |
|-------|------------|
| `announcements` | Opened from Home “See all” |
| `notifications` | Opened from Home “See all” |
| `profile` | Person profile at `(app)/profile/[id]` — separate root stack |

### Tab bar vs header

- **Bottom bar** → `(app)/_layout.tsx` (`Tabs`, `headerShown: false` globally)
- **Top app bar** → each domain’s `_layout.tsx` (`Stack` + `SharedHeader`)

They are independent: tabs own the bottom; each domain stack owns the top.

---

## 4. App bar — `SharedHeader` + domain `_layout.tsx`

There is no single `AppBar` component. The top bar is **`components/shared/SharedHeader.tsx`**, registered per screen in domain `_layout.tsx` files:

```tsx
<Stack.Screen
  name="index"
  options={{
    headerShown: true,
    header() {
      return <SharedHeader title="People" />;
    },
  }}
/>
```

### `SharedHeader` props

| Prop | Purpose |
|------|---------|
| `title` | Header text |
| `isPop` | Show back chevron → `router.back()` |
| `backFunc` | Custom back handler |
| `child` | Replace title row (e.g. Home uses `<Greeting />`) |

Home is special: the app bar shows a personalized greeting + avatar instead of a static title.

---

## 5. Domain layouts and screens

Each tab folder has `_layout.tsx` (Stack + headers) and `index.tsx` (main screen).

### `home/`

| File | Role |
|------|------|
| `_layout.tsx` | Stack: `index`, `launch`, `profile/index`, `profile/updateProfile/index` |
| `index.tsx` | Dashboard — pinned announcements, notification preview, launch banner |
| `launch.tsx` | Launch countdown and unlock (`docs/FEATURE_FLAGS.md`) |
| `profile/index.tsx` | “My Profile” (logged-in user) |
| `profile/updateProfile/index.tsx` | Edit own profile (phone field: `docs/PHONE_NUMBERS.md`) |

**Header:** `SharedHeader` with `<Greeting />` on home; titled headers on sub-screens.

**`index.tsx` pattern:** compose `SharedBody` + section components + TanStack hooks (`useAnnouncementsQuery`, `useNotificationQuery`). Links to full lists via `router.push("/(app)/announcements")`.

---

### `people/`

| File | Role |
|------|------|
| `_layout.tsx` | Stack: `index` only (profile moved to `(app)/profile/[id]`) |
| `index.tsx` | Searchable paginated people list |

Uses `usePeoplePaginatedQuery` (infinite scroll). Row tap → `/(app)/profile/[id]` with optional `backPath`.

Guest users see limited UI (handled in screen + CASL).

---

### `cells/`

| File | Role |
|------|------|
| `_layout.tsx` | Stack: `index`, `profile/[id]`, `scanner`, `qrScan`, `sessions/` |
| `index.tsx` | All, My Cells, and District (pastors and district admins) |
| `profile/[id].tsx` | Members, attendance, announcements |
| `scanner.tsx` | Camera permission, then routes to `qrScan` (flag `cellAttendance`) |
| `qrScan.tsx` | Session check-in scan |
| `sessions/` | Session list and one session |

**My Cells** lists memberships whose `member_status` is `ACTIVE`. `PENDING` stays on All with a badge (optimistic local ids plus the person payload). Check-in is blocked for `PENDING`, `REJECTED`, and `REMOVED` (`utils/cellMembership.ts`).

All, My Cells, and District list active cells only (`CellStatus`: `PENDING`, `INACTIVE`, and `DELETED` are hidden). All requires `status === ACTIVE`. My Cells treats a membership with no cell `status` as active, then drops a status that is known and not `ACTIVE`.

**District tab.** Shown when the signed-in person is `District Pastor` or `District Admin` and `pastor_district_ids` or `admin_district_ids` is non-empty. It loads `useCellsQuery` (authenticated cell list; the query stays disabled otherwise) and keeps `ACTIVE` cells whose `district_id` is in that set. Cards show `district_name`. A failed load shows `Couldn't load district cells`. My Cells stays the person’s own approved memberships; the District tab is the overseen list.

**Who can act on a cell** is `hooks/Cell/useCellAccess.ts`. The profile screen, roster, member sheet, and attendance tab all use it. It reads the people query for the signed-in person, and falls back to `user.person`, plus the loaded cell.

| Flag | How it is detected |
|------|--------------------|
| Cell leader | `leader_of_cell_ids` contains this cell, or `cell_leader_1` / `cell_leader_2` is this person |
| Zone leader of this cell | `zone_leader_1` / `zone_leader_2` is this person. That slot is not `leader_of_cell_ids` |
| Core | `core_of_cell_ids`, or `is_core` on their roster row |
| `canManageCell` | any of the three |
| `isLeader` | cell leader or zone leader of this cell |
| `canUpdateMembers` | `canManageCell`, or CASL `update` on `CellMembers` with `{ cell_ids: cellId }` |
| `canSelfCheckIn` | `canCheckInToCell` in `utils/cellMembership.ts` |

**Edit info** opens the CMS cell form in the browser and shows for `isLeader` only.

**Profile actions.** Scan shows when `canSelfCheckIn` (the flag `cellAttendance` still locks it). Add shows when `canUpdateMembers`. Sessions shows when `canManageCell` and the person is a zone leader of this cell, core, or `ability.can("read", "CellSession")`. `isCellLeader` is not in that last condition, so a person who is only `cell_leader_1` / `cell_leader_2`, with no `Cell Leader` role and no core flag, does not see Sessions. People who cannot update members see `ACTIVE` roster rows only. Managers also get `PENDING` and `REJECTED` sections.

CASL (`utils/casl/defineAbilityFor.ts`) is separate from the slot checks above. The `Cell Leader` role grants profile, flows, notes, cell details, members, and sessions on `leader_of_cell_ids`. The `Zone Leader` role grants the same subjects on `zone_leader_of_cell_ids`, including `CellDetails` update. Client CASL is UX. The API still authorizes.

**Roster** (`MembersList` / `MemberRow`). Inside a status section the sort is `is_zone_leader`, then `is_cell_leader`, then `is_core`, then name. Badges use those flags on the member row. One person can show more than one badge. Do not compare the row to `cell.cell_leader_1` to decide the badge.

**Remove.** `MemberActionSheet` shows Remove when `canDeleteCellMember` (`utils/casl/helper.ts`) is true. The subject is `CellMembers` with the target `id`, this cell’s `cell_ids`, `cell.district_id`, and a rank. Rank is the highest flag on the target: zone leader 3, cell leader 2, core 1, member 0.

Cell Leader, Zone Leader, and Cell Core may delete only a strictly lower rank, and not themselves. District Pastor and District Admin may delete any rank, including themselves, when `cell.district_id` is in their district list. Cell Admin, Senior Pastor, and Super Admin `manage` `CellMembers` with no rank condition.

| Caller | Scope | Can remove |
|--------|-------|------------|
| Cell Leader | `leader_of_cell_ids` | members and core, not themselves |
| Zone Leader | `zone_leader_of_cell_ids` | members, core, and cell leaders, not themselves |
| Cell Core | `core_of_cell_ids` | members only, not themselves |
| District Pastor, District Admin | `cell.district_id` in their district ids | any rank |
| Cell Admin, Senior Pastor, Super Admin | `manage` on `CellMembers` | any rank |

**Toggle core** is not the same check. It shows for `isLeader`, not for yourself, and not when the target has `is_cell_leader` or `is_zone_leader`.

**Add.** `addCellMembers` returns the full roster (phone, status, `is_core`). The picker row only has a name, so the cell query is replaced with that response when it is a non-empty array. A batch add that fails (a removed membership row can still exist) retries one person at a time, then `updateMemberStatus(..., "ACTIVE")`.

**Sessions.** Create is allowed when `ability.can("manage", "CellSession")`, or when this cell is in `leader_of_cell_ids` / `core_of_cell_ids` and `ability.can("create", "CellSession")`. Close is `manage CellSession` or that same id list. Cell Admin can create and close through the `manage` grant. A person who is only `zone_leader_1` / `zone_leader_2` can open Sessions from the profile, but `sessions/index.tsx` and `sessions/[sessionId].tsx` do not treat that slot as leader or core. A `Zone Leader` role still receives `CellSession` on `zone_leader_of_cell_ids`.

**Attendance.** `AttendanceTabContent` takes `cellId` and loads its own queries. Cell-wide stats run only when `canManageCell`. "My attendance" uses `fetchPersonSessionAttendance` against the loaded sessions. `cells.getAttendanceStatsByPerson` remains in `utils/endpoints.ts` and has no caller.

The date shortcuts (All, Last Month, Current Month, Last 90 Days, Year To Date) and the start/end pickers filter `sessions` by `meeting_date`. A session is kept when it is not `isBefore` the start and not `isAfter` the end, so the bounds themselves stay in range. "My attendance" is recomputed from that filtered list and the person-session map. The filter is local. It does not refetch.

**Cell Analytics** shows when `canManageCell` and `memberStats` is truthy. The stats query is `useCellAttendanceStatsQuery(cellId, canManageCell)`. `AnalyticsPanel` receives those stats plus the **filtered** sessions and the cell roster:

| Piece | Source |
|-------|--------|
| Member cards, overall member average, member count | `GET` cell attendance stats. The date filter does not change these rows |
| Session trend, average members per session, guest total, session count, session cards | The filtered session list |
| Role badge on a member card | Roster flags, in order: `is_cell_leader`, `is_zone_leader`, `is_core`, else member |

`attendance_rate` from the API is treated as a 0–1 ratio when the value is `<= 1`, otherwise as an already-scaled percent. A member card opens `/(app)/profile/[id]` with `backPath` set to the cell profile. Cell Analytics starts expanded only when `canManageCell` is already true on the first render (`useState(canManageCell)`). My attendance starts expanded.

The profile screen is already a `ScrollView`. The attendance tab is a `View` inside it. A second `ScrollView` there kept the lists from scrolling with the page.

Self check-in and the leader attendance toggle call `invalidateCellAttendanceQueries`: `cell-sessions`, `cell-session`, `cell-attendance-stats`, `person-cell-attendance-stats`, and `person-session-attendance`. No hook currently reads `person-cell-attendance-stats`. Profile pull-to-refresh does the same. A check-in that only refreshed the session list left this tab on the previous counts.

---

### `events/`

Gated by `useFeatureFlag("events")` and hidden for guests.

| File | Role |
|------|------|
| `index.tsx` | Published events and the signed-in user’s registrations |
| `[eventId]/index.tsx` | Detail, register entry, check-in entry |
| `[eventId]/register.tsx` | Registration form |
| `[eventId]/confirmation.tsx` | Post-register confirmation |
| `qrScan.tsx` | Camera check-in. The scanned payload must equal the event id |
| `scanner.tsx` | Deprecated redirect to `qrScan` for old links |

`services/Event/event.service.ts` normalizes snake_case and camelCase. Registration is open when `isEventRegisterable` is true: status `published`, and now is strictly after `registration_open_at` and strictly before `registration_close_at` (`date-fns` `isAfter` / `isBefore`). A missing bound is treated as open on that side. If both bounds are missing, the window is open. `allow_rsvp` is stored on the event but is not read by `isEventRegisterable`. Check-in uses `isEventCheckInOpen`: published and `allow_checkin !== false`.

**Claim.** `useMyEventRegistrationsQuery` POSTs `events/claimMyEvents` once per signed-in Firebase uid per app session (no body). That links existing participant rows to the person. Later reads in the same session GET `events/myEvents`. A failed claim is removed from the in-memory map so the next fetch can retry. Guests do not run the query.

Phone fields on the registration form use `docs/PHONE_NUMBERS.md`.

**Date-only events.** `start_includes_time` and `end_includes_time` are false when that bound has no clock time (stored as midnight UTC). `normalizeEvent` also reads `start_at_includes_time` / `end_at_includes_time`. Same calendar day: one Date row, and a time range only for the sides that include a time. Different days: separate Starts and Ends rows. `formatEventDateTime` omits the clock when `includesTime` is false.

Custom field type `date` uses the shared calendar picker and saves `YYYY-MM-DD` through `utils/localDate.ts`. Do not call `toISOString()` on a picker date. See `docs/CALENDAR_DATES.md`.

---

### `flows/`

| File | Role |
|------|------|
| `_layout.tsx` | Stack: `index` |
| `index.tsx` | Follow-up flows — filter by status, flow, assignee |

Uses `useFlowsQuery`, `usePeopleFlowQuery`. Supports `flow_id` and `isMeMode` URL params.

Components: `FlowSelect`, `StatusTabs`, `PeopleFlowAssignedList`, action dialogs.

**District / cell assignment.** `AssignDistrictCellAction` reads `action.value`: `district`, `cell`, or anything else (both). The cell picker also requires `useFeatureFlag("cellFollowUp")`. Districts come from `useDistrictsQuery` (`GET /districts`). Cells for the selected district come from `useAssignableCellsQuery`. Save uses `useAssignDistrictMutation` and the cell assign mutation.

The person picker (`PersonListItem`) and the add-member sheet show a **Has account** chip when `has_account` is true. The picker row also shows `email` and `phone` when those fields are set. `fetchPeopleScopedFields` and `fetchPeopleScopedMaskedFields` treat `1` as true and sort people with an account first, then by name.

`PeopleFlow` includes optional `district_ids`, `cell_ids`, and `flow_assignee_ids` for the same conditions as profile and note checks. Assign and complete still build the CASL subject in the dialog from `district_id`, `assigned_cell_id`, and `assignee_id` (`PeopleFlowDialog`, `MoveToStep`). They do not read those three arrays off the row.

Own profile edit (`home/profile/updateProfile`) disables the email field and deletes `email` before `updatePeople`. The Settings “Change email” row is commented out.

---

### `resources/`

| File | Role |
|------|------|
| `_layout.tsx` | Stack: `index`, `[category]` |
| `index.tsx` | Resource categories (gallery / list) |
| `[category].tsx` | Files in one category |

Uses `useResourcesQuery`, `useFilteredResources`. Category name shown in header on `[category]`. The library list pull-to-refresh refetches resources.

**Vimeo.** A `vimeo_link` plays in a WebView (`VimeoPlayer`). `parseVimeoLink` accepts `vimeo.com` and `player.vimeo.com`, including an unlisted privacy hash (`h`, or the path segment after the numeric id). The HTML document’s `baseUrl` is `https://sibklcms-prod.web.app/` (`VIMEO_EMBED_ORIGIN` in `utils/vimeo.ts`). Vimeo checks that page’s Referer against a domain allowlist; there is no app-id allowlist. Keep the trailing slash — Android uses it as the document origin. Thumbnails load through the same origin (`VimeoThumbnailBridge`).

`VimeoFullscreenModal` must be rendered inside the modal that opens it. On iOS a `Modal` is presented by its parent’s view controller. A second modal mounted outside an already-open modal cannot present and leaves the app unresponsive.

**Share.** Hidden when `shareable` is `false` or `0`. A missing `shareable` still shows Share. Android `Share.share` ignores `url`, so the link is also placed in `message`.

---

### `settings/`

| File | Role |
|------|------|
| `_layout.tsx` | Stack: `index`, `changeEmail`, `changePassword`, `faq`, `delete-account` |
| `index.tsx` | Settings menu — logout, guest login, links. Footer is `v` plus `expoConfig.version` only |
| `changeEmail/index.tsx` | Change email |
| `changePassword/index.tsx` | Change password (+ `ReauthModel` component) |
| `faq/index.tsx` | FAQs |
| `delete-account/index.tsx` | Account deletion |

All sub-screens use `SharedHeader` with `isPop`.

---

### `announcements/` (hidden tab)

| File | Role |
|------|------|
| `_layout.tsx` | Stack: `index`, header “All Announcements” with back |
| `index.tsx` | Full searchable announcement list |

---

### `notifications/` (hidden tab)

| File | Role |
|------|------|
| `_layout.tsx` | Stack: `index`, header “All Notifications” with back |
| `index.tsx` | Full list with filter (all / unread / closed) |

---

### `profile/` (root-level stack)

Registered in **root** `app/_layout.tsx`, not only as a hidden tab.

| File | Role |
|------|------|
| `_layout.tsx` | Stack: `[id]` with custom back via `backPath` param |
| `[id].tsx` | Any person’s profile — info, cells, notes tabs |

Navigate: `router.push({ pathname: "/(app)/profile/[id]", params: { id, backPath } })`.

**Home address.** On another person’s profile, the Address row (`full_home_address`) shows when `ability.can("read", "PeopleHomeAddress")`. It also shows when the profile is the signed-in person (`people_id` or `person.id`). That grant is Cell Admin, People Admin, District Pastor, and District Admin. Phone and email on this screen are not behind it.

`utils/people/homeAddress.ts` names `full_home_address`, `town`, `city`, `state`, and `postcode`. Neither the profile view nor own-profile edit calls that helper. Own-profile edit (`home/profile/updateProfile`) still shows and submits `full_home_address`, `city`, `state`, and `postcode`. The comment in `defineAbilityFor` says `GET /people/:id` and people lists omit home address unless the permission is present. A new address line on `profile/[id].tsx` needs the same `canSeeAddress` check.

---

## 6. Auth group — `(auth)/`

| File | Role |
|------|------|
| `_layout.tsx` | Stack for all auth screens; `SharedHeader` on some |
| `splash.tsx` | Loading splash (logo animation) |
| `sign-in.tsx` | Email/password login |
| `sign-up.tsx` | Email only. Sends `otp/create`, then `verify-otp` |
| `verify-otp.tsx` | Email code, then profile suggestions. SMS only if a profile is already selected |
| `suggest-profile.tsx` | Claim a suggested person, or continue as a new account |
| `new-account.tsx` | Password for a verified email that is not claiming a person |
| `claim-set-password.tsx` | Password, then link the Firebase user to `people_id` |
| `complete-profile.tsx` | Post-signup profile completion |
| `forgot-password.tsx` | Password reset |
| `selected-account.tsx` | SMS or email OTP for a profile already in the claim store. Nothing navigates here |

`complete-profile` header back triggers sign-out confirm dialog.

Signup no longer lists people without accounts. The steps, the `claim_token`, and the late profile load are in `docs/CLAIM_ACCOUNT.md`.

---

## 7. Typical screen pattern (`index.tsx`)

```tsx
const Screen = () => {
  const { data, isPending, refetch } = useSomeQuery();

  return (
    <SharedBody>
      <StatusBar barStyle="dark-content" />
      <SharedSearchBar ... />
      <SomeList data={data} onRefresh={refetch} />
    </SharedBody>
  );
};
```

- **`SharedBody`** — full-screen content area below the header
- **Data** — TanStack hooks in `hooks/`, not direct `fetch` in screens
- **Navigation** — `useRouter()` / `router.push()`

---

## 8. Components (`components/`)

Auto-imported via `@/` path alias.

### `shared/` — cross-feature UI

| Component | Role |
|-----------|------|
| `SharedHeader` | Top app bar |
| `SharedBody` | Page content wrapper |
| `SharedSearchBar` | Search input |
| `SharedButton`, `SharedModal` | Common actions |
| `FormField`, `FormDateInput`, `FormSelect` | Form inputs |
| `PhoneFormField` | Country code + national number (`docs/PHONE_NUMBERS.md`) |
| `DynamicFormField` | Dynamic form builder field |
| `Skeleton/*` | Loading placeholders |

### Domain folders

| Folder | Purpose |
|--------|---------|
| `Home/` | `Greeting`, `NotificationList`, `AnnouncementBanner`, `LaunchBanner` |
| `Launch/` | Locked, unlocked, and celebration views for `home/launch` |
| `People/` | `PeopleList`, `PeopleRow` |
| `Cells/` | `CellList`, `CellCard`, profile members, attendance |
| `Events/` | Cards, registration fields, check-in |
| `Flows/` | Flow list, actions, status tabs, notes |
| `Leaders/` | Categories, folders, resource viewers |
| `Announcement/` | Cards, dialogs, pin/all lists |
| `Notes/` | Note item, dialog |
| `Auth/` | Signup profile item |

---

## 9. API services (`services/`)

Pure async functions — one folder per domain, paired with `*.types.ts` where needed.

| Service | File | Main exports |
|---------|------|--------------|
| Auth | `Auth/auth.service.ts` | `createAccount`, `getPersonOfUid`, `deleteAccount` |
| Person | `Person/person.service.ts` | `fetchPeople`, `fetchPeoplePaginated`, `fetchPersonById`, `suggestUnclaimedPeople`, `updatePeople` |
| Cell | `Cell/cell.service.ts` | Cell fetch helpers |
| Flow | `Flow/flow.service.ts` | `fetchFlows`, `fetchPeopleFlow`, mutations |
| Note | `Note/notes.service.ts` | CRUD notes |
| Announcement | `Announcement/announcement.service.ts` | `getAnnouncements` |
| Notification | `Notifications/notifications.service.ts` | `fetchNotifications`, mark read/closed |
| Resource | `Resource/resource.service.ts` | `getResources`, `getCategoryResources` |
| Template | `Template/template.service.ts` | WhatsApp templates |
| User | `User/user.service.ts` | `updateDeviceToken` |
| OTP | `OTP/otp.service.ts` | `sendEmailOTP`, `verifyOTP`, `sendSmsOTP`, `verifySmsOTP` |
| District | `District/district.service.ts` | `fetchDistricts`, `fetchDistrictCells` |
| Event | `Event/event.service.ts` | List, detail, register, claim, check-in |
| System | `System/system.service.ts` | `getSystemConfig` (`GET /system/config`) |

### Service pattern

```ts
import { apiEndpoints } from "@/utils/endpoints";
import { secureFetch } from "@/utils/secureFetch";
import { ReturnVal } from "@/utils/types/returnVal.types";

export const fetchPeople = async (): Promise<Person[]> => {
  const response = await secureFetch(apiEndpoints.people.getAll);
  const json: ReturnVal = await response.json();
  if (!json.success) throw { status: json.status_code, message: json.message };
  return json.data as Person[];
};
```

Backend responses use `ReturnVal`: `{ success, data, message, status_code }`.

---

## 10. Endpoints — `utils/endpoints.ts`

Central URL registry. Base URL from Expo config:

```ts
const extra = Constants.expoConfig?.extra;
export const apiBaseUrl = extra?.API_URL;
```

Groups include `people`, `cells`, `flows`, `peopleFlows`, `notes`, `announcements`, `notifications`, `resources`, `users`, `otp` (`send-sms`, `verify-sms`), `districts`, `templates`, `events`, and `system`. Event staff routes (groups, imports, email) stay on the CMS; the app only calls the public event paths in this file.

Configure via `app.config.ts` / `utils/tempEnv.ts` for local dev.

---

## 11. `secureFetch` — `utils/secureFetch.ts`

All authenticated API calls go through here:

1. Reads Firebase `currentUser` from `@react-native-firebase/auth`
2. Skips token for **guest mode** (`useAuthStore.isGuest`)
3. Attaches `Authorization: Bearer <idToken>` for signed-in users
4. Sets `Content-Type: application/json`
5. Unless `skipPersonSync` is set, reads response header `X-Person-Revision`

### Person revision

The header is the server’s revision of the signed-in person. `secureFetch` keeps the first value it sees on `authStore.personRevision`. A later response with a different value calls `authStore.refreshPerson`, which reloads the person via `getPersonOfUid({ skipPersonSync: true })` and rebuilds the CASL `ability`. That is how a role change (for example a new Zone Leader) shows up without a new sign-in.

- One refresh runs at a time. Overlapping calls share that promise.
- A failed refresh is not retried for 15 seconds.
- Guests and signed-out sessions are ignored.
- `getPersonOfUid` passes `skipPersonSync` so the refresh request does not recurse.

---

## 12. Data hooks (`hooks/`)

TanStack Query layer — mirrors `services/`:

| Folder | Hooks |
|--------|-------|
| `People/` | `usePeopleQuery`, `usePeoplePaginatedQuery`, `useSinglePersonQuery`, `useSuggestUnclaimedMutation` |
| `Flows/` | `useFlowsQuery`, `usePeopleFlowQuery`, mutations |
| `Cell/` | `useCellQuery` (optional `enabled`, used by the District tab), `useCellsPublicQuery`, `useSingleCellQuery`, `useCellAccess` |
| `District/` | `useDistrictsQuery`, `useAssignableCellsQuery` |
| `CellAttendance/` | Session and attendance queries / mutations |
| `Event/` | `useEventQuery`, `useMyEventRegistrationsQuery` (includes claim-once), `useEventCheckInMutation` |
| `Announcement/` | `useAnnouncementsQuery` |
| `Notifications/` | `useNotificationsQuery` |
| `Resource/` | `useResourcesQuery`, `useFilteredResources` |
| `Note/` | `useNotesQuery` |
| `Template/` | `useTemplatesQuery` |
| `Auth/` | `useAuthHandler` |

`usePeoplePaginatedQuery` uses `useInfiniteQuery` for scroll-to-load-more.

---

## 13. Stores (`stores/`)

Zustand for client/session state:

| Store | Role |
|-------|------|
| `authStore.ts` | Firebase user, app user, guest mode, CASL `ability`, `personRevision`, sign-in/out |
| `signUpStore.ts` | Multi-step signup state |
| `claimStore.ts` | Claim flow (person records, not event claim). Holds `selectedProfile`, `verificationChannel` (`email` or `sms`), `claimToken`, and `suggestions`. Memory only. See `docs/CLAIM_ACCOUNT.md` |
| `systemStore.ts` | Runtime feature flags, launch status, store-update prompt. Disk files are fallback only |

Server data lives in TanStack Query, not stores. Flags and launch state are the exception: they live in `systemStore` because tabs read them before a screen mounts. See `docs/FEATURE_FLAGS.md`.

---

## 14. Utils (`utils/`)

| File | Role |
|------|------|
| `secureFetch.ts` | Authenticated HTTP |
| `endpoints.ts` | API URL builder |
| `helper.ts` | Dates, `formatPhone` (delegates to `phone.ts`), toast errors |
| `phone.ts` | Dial code + national digits. See `docs/PHONE_NUMBERS.md` |
| `helper_profile.ts` | Profile initials, field helpers |
| `helper_flows.ts` | Flow-specific helpers |
| `helper_leaders.tsx` | Leader resource helpers |
| `launchWindow.ts` | `isLaunchWindowOpen` for the launch countdown |
| `localDate.ts` | Calendar day as `YYYY-MM-DD` in the device timezone. See `docs/CALENDAR_DATES.md` |
| `vimeo.ts` | Parse allowlisted Vimeo links and build the embed document |
| `eventRegistrationGates.ts` | Published + registration window; check-in gate |
| `cellMembership.ts` | `PENDING` / `ACTIVE` / `REJECTED` / `REMOVED` and check-in copy |
| `people/homeAddress.ts` | Address field keys. The profile screen gates the row itself. See the profile section |
| `casl/defineAbilityFor.ts` | Role → permission rules, including `Zone Leader` |
| `casl/helper.ts` | CASL utilities |
| `tempEnv.ts` | Local dev API URL override |
| `types/` | Shared TS types (`returnVal`, `TableField`, etc.) |

Permissions: `authStore.ability` from `defineAbilityFor(person)`. Use `hooks/useAbility.ts` in components.

Role blocks only call `can()`. Do not add `cannot()`: grants from multiple roles are meant to stack. `Media Admin` manages `Announcements` and `Resource` only, and does not clear other roles. `Cell Admin` and `People Admin` use explicit subject lists. There is no `manage all` except `Senior Pastor` and `Super Admin`. `Cell Coordinator` is not a role.

`People Admin` can manage people, notes, duplicates, and flows, and can read cell structure. The comment in `defineAbilityFor` says that role does not manage permissions or cells and districts.

Roles worth knowing on a cell screen: Cell Leader, Zone Leader, Cell Core, Cell Admin, District Pastor, District Admin. Zone Leader is the string `"Zone Leader"`, not an alias of Cell Leader. A signed-in person with no known role keeps only the default grants (own profile, own notes and flows, public flows, join cell, announcements and resources for their role groups). `person === null` (guest) can read announcements whose `role_group_ids` include `7`.

---

## 15. Layout nesting diagram

```
app/_layout.tsx                    ← Root Stack, auth redirect, FCM
├── (auth)/_layout.tsx             ← Auth Stack
│   ├── splash, sign-in, sign-up, …
│
├── (app)/_layout.tsx              ← Bottom Tabs (navbar, flag-gated)
│   ├── home/_layout.tsx           ← Stack + SharedHeader / Greeting
│   │   └── index, launch, profile/*
│   ├── cells/_layout.tsx          ← flag `cells`; camera routes hide the tab bar
│   ├── events/_layout.tsx         ← flag `events` and not guest
│   ├── people/_layout.tsx
│   ├── flows/_layout.tsx
│   ├── resources/_layout.tsx
│   ├── settings/_layout.tsx
│   ├── announcements/_layout.tsx  ← hidden tab
│   ├── notifications/_layout.tsx  ← hidden tab
│   └── profile/_layout.tsx        ← hidden tab
│
└── (app)/profile/_layout.tsx      ← Root-level person profile stack
    └── [id]
```

---

## 16. Data flow (example: People list)

```
User taps People tab
        │
        ▼
(app)/_layout.tsx Tabs → people tab active
        │
        ▼
people/_layout.tsx → SharedHeader "People"
        │
        ▼
people/index.tsx
        │
        ▼
usePeoplePaginatedQuery()  [TanStack infinite query]
        │
        ▼
person.service.fetchPeoplePaginated()
        │
        ▼
secureFetch() + Firebase token (or guest, no token)
        │
        ▼
sibkl-cms-backend REST API
```

---

## 17. Local development

```bash
npm install
# Point API_URL in app.config.ts / tempEnv to backend
npx expo run:android --device   # or ios
```

See `README.md` for EAS builds, Play Store signing, and deployment.

See `docs/FEATURE_FLAGS.md` for server feature flags, the launch window, config fetch timing, and the store-update prompt. See `docs/PHONE_NUMBERS.md` for the stored phone format and `docs/CALENDAR_DATES.md` for picker dates.

---

## 18. Where to start for common tasks

| Task | Start here |
|------|------------|
| New tab screen | `(app)/{domain}/index.tsx` + `_layout.tsx` |
| New sub-screen (with back) | Add `Stack.Screen` in domain `_layout.tsx` |
| Hide from tab bar | `href: null` in `(app)/_layout.tsx` |
| New API call | `utils/endpoints.ts` → `services/` → `hooks/` |
| Auth / guest behavior | `stores/authStore.ts`, `app/_layout.tsx` routing |
| Permissions | `utils/casl/defineAbilityFor.ts` |
| Stale roles after an admin change | `X-Person-Revision` in `utils/secureFetch.ts`, `authStore.refreshPerson` |
| Zone leader cell access | `hooks/Cell/useCellAccess.ts`, `defineAbilityFor` (`zone_leader_of_cell_ids`) |
| Push notifications | `app/_layout.tsx` FCM setup, `User/user.service` token, topic `system-config` |
| Top bar title / back | Domain `_layout.tsx` + `SharedHeader` |
| Bottom navbar | `(app)/_layout.tsx` only |
| Show or hide a feature | `hooks/useFeatureFlag.ts`, `docs/FEATURE_FLAGS.md` |
| Phone input / stored format | `utils/phone.ts`, `docs/PHONE_NUMBERS.md` |
| Calendar date one day early | `utils/localDate.ts`, `docs/CALENDAR_DATES.md` |
| Event list, claim, check-in, date-only display | `services/Event/event.service.ts`, `components/Events/EventDetailContent.tsx` |
| Claim or create an account | `docs/CLAIM_ACCOUNT.md` |
| Home address on a profile | `app/(app)/profile/[id].tsx` (`canSeeAddress`), `PeopleHomeAddress` in `defineAbilityFor` |
| District cell list | `app/(app)/cells/index.tsx` (`showDistrictTab`) |
| Leaders video or Share | `utils/vimeo.ts`, `components/Resources/ViewResourceDialog.tsx` |
| Store update prompt | `components/AppUpdate/AppUpdatePrompt.tsx`, `utils/appVersion.ts`, `docs/FEATURE_FLAGS.md` |
| Cell analytics date filter | `components/Cells/Attendance/AttendanceTabContent.tsx`, `components/Cells/Analytics/` |
| Expo SDK upgrade (53 → 54) | `docs/SDK_54_UPGRADE.md` |
