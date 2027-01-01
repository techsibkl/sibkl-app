# Follow-up

How the Follow-up tab loads people, filters them, and runs step actions. Screens: `app/(app)/flows/index.tsx` and the dialogs under `components/Flows/`. The tab is gated by `useFeatureFlag("guestFollowUp")`. The flag name is historical; it hides the whole tab.

**Last updated:** 2027-01-01

---

## List load

Two queries always mount. The screen picks one list from `selectedFlowId`.

| `selectedFlowId` | Query | Request |
|------------------|-------|---------|
| `0` (All Flows) | `usePeopleFlowAllQuery` | `POST peopleFlows` with an empty filter body. Backend CASL scopes the rows. Query key `["peopleFlow", "accessible"]` |
| a flow id | `usePeopleFlowQuery(flowId)` | Same POST with `{ flowId }`. Enabled only when `flowId` is truthy |

`useFlowsQuery(flowIds)` then GETs `flows?ids=…` for the ids present on the **all-accessible** list. `fetchFlows` returns `[]` and skips the request when `flowIds` is missing or empty. A person whose only rows are on the selected-flow query still needs those ids to appear on the all-accessible list, or the row renders a skeleton because `PeopleFlowAssignedList` looks up `flow.steps` by `flow_id`.

Search, assignment filter, status tabs, and sort all run on the client. Status tab counts use the list after search and assignment filter, before the status tab.

When All Flows is selected and no assignment filter is set, the list is grouped:

1. Assigned to my District
2. Assigned to my Cell
3. Assigned to Me
4. Others

A row goes to the first matching group. Sections start expanded (`expandedSections[key] !== false`). With a filter or a single flow selected, the same grouping still runs; empty groups are omitted.

Pull-to-refresh refetches the active people-flow query and the flows query. Assign and step mutations invalidate every `["peopleFlow"]` key.

---

## URL params

`flows/index.tsx` reads `flow_id` and `assignmentFilter`.

```
/(app)/flows?flow_id=12&assignmentFilter=me
```

`assignmentFilter` is applied only when `flow_id` is also present. Accepted values: `district`, `cell`, `me`. Any other value is ignored.

`isMeMode` is not read. In-app notification taps send `flow_id` and `isMeMode=true`. The flow opens. The Me filter does not. See `docs/NOTIFICATIONS.md`.

The assignment param is applied only inside the `flow_id` effect. Opening Follow-up with `assignmentFilter` and no `flow_id` leaves the filter unchanged.

---

## Assignment filter toggle

`AssignmentFilterToggle` cycles the options the signed-in roles allow.

| Option | Who sees it | Match |
|--------|-------------|-------|
| All (`null`, label `-`) | everyone | no assignment filter |
| My District | Super Admin, Senior Pastor, People Admin, Staff, District Pastor, District Admin, Cell Admin | `district_id` is in `pastor_district_ids` or `admin_district_ids` |
| My Cell | those district roles, plus Cell Leader and Cell Core | `assigned_cell_id` is in `leader_of_cell_ids` or `core_of_cell_ids` |
| Me | everyone | `assignee_id` equals the signed-in person id |

Zone Leader is not in either role list. A person whose only extra role is Zone Leader sees All and Me. The My Cell matcher also ignores `zone_leader_of_cell_ids`. CASL can still grant `PeopleFlow` on those zone cells (`defineAbilityFor`), so the backend list may include rows the My Cell filter will not keep.

The cell matcher does not fall back to CASL. The comment in `flows/index.tsx` describes a CASL fallback; `isInMyCell` returns false when the id is missing from those two arrays.

---

## Dialog and actions

Tapping a row opens `PeopleFlowDialog`. It re-reads the row from both people-flow caches so a field or step change updates the open dialog. Tabs: Action and Notes.

Step actions are mapped in `constants/const_flows.ts`:

| `action` type | Component | What it does |
|---------------|-----------|--------------|
| `SEND_MESSAGE` | `SendMessage` | Loads `GET templates/{action.value}`, converts the HTML body, opens WhatsApp |
| `CHANGE_FIELD` | `ChangeField` | Edits `custom_attr[action.source]`. Done when the value equals `action.value`, or when any non-empty value is set and `action.value` is empty |
| `MOVE_TO_STEP` | `MoveToStep` | `PUT peopleFlows/updateStep` for one person |
| `MOVE_TO_FLOW` | `AddToFlow` | Renders the target flow id. The press handler is empty |
| `ASSIGN_DISTRICT_CELL` | `AssignDistrictCellAction` | District and/or cell assign. `action.value` is `district`, `cell`, or anything else (both) |
| `ASSIGN_PERSON` | `AssignPersonAction` | Assigns a person |

`ASSIGN_DISTRICT_CELL` hides the cell tab unless `useFeatureFlag("cellFollowUp")` is on. If the scope is cell-only and that flag is off, the action renders nothing.

### Complete a step

`MoveToStep` lets the user pick any step. Moving onto `COMPLETED_SUCCESS` or `COMPLETED_FAIL` also requires:

```ts
ability.can("complete", subject("PeopleFlow", {
  district_id,
  cell_ids: [assigned_cell_id],
  flow_district_id,
  assignee_id,
}))
```

The subject is built from the row fields above. It does not read `district_ids`, `cell_ids`, or `flow_assignee_ids` on the row. Staff can assign (`PeopleFlow` `assign` on `assignee_id`) and cannot complete.

### Assign

The dialog assign menu is separate from the step action.

- District assign: Super Admin, Senior Pastor, People Admin, District Admin, District Pastor
- Cell assign: those roles plus Cell Leader, and only while `cellFollowUp` is on
- Person assign: `ability.can("assign", PeopleFlow subject)`

The person picker calls `fetchPeoplePaginated({ pageSize: 500 })` once. It does not use the People tab infinite query.

Save posts `assign/person`, `assign/district`, or `assign/cell`.

---

## WhatsApp templates

The app only reads templates. `createTemplate` and `updateTemplate` are commented out. `templates.update` in `utils/endpoints.ts` points at `announcements/update/:id`.

`SendMessage` uses `useTemplateByIdQuery(action.value)`. `getTemplateById` returns `json.data[0]`. `useTemplatesQuery` (the full list) has no screen caller.

Message build:

1. `convertToWhatsApp` in `utils/helper_flows.ts` turns `<p>`, `<br>`, `<strong>`, and a few entities into WhatsApp text.
2. `{{field}}` is replaced with `personFlow[field]` after `displayDateAsStr`. A missing field becomes `""`.
3. The phone is `formatPhone(p__phone)` and the URL is `https://wa.me/{phone}?text=…`.

If the template request has not returned, the body falls back to `Hello,`.

The dialog header phone action opens WhatsApp with `Hello {name}` and does not use a template.

---

## Notes

Notes on the dialog and on a person profile use `NotesTab`. Profile passes a synthetic row with `p__id` only.

| Call | Path |
|------|------|
| List | `GET notes/{peopleId}` |
| Create | `POST notes/create` with `{ people_id, note }` |
| Delete | `DELETE notes/delete/{id}` with `{ id }` |

`updateNote` exists and no UI calls it. Delete shows when CASL allows `delete` on `PeopleProfileNotes` with `{ owner_id: note.owner_id }`. The composer is not hidden by CASL; the API still authorizes create.

The person profile **Flows** tab is a placeholder (`Flows Coming Soon`). Follow-up work happens on the Follow-up tab.

---

## Pitfalls

| Symptom | Cause |
|---------|--------|
| Flow notification does not filter to Me | Tap sends `isMeMode=true`. The screen reads `assignmentFilter` |
| Zone leader cannot pick My Cell | Toggle and matcher use Cell Leader / Cell Core ids, not zone ids |
| Row stays a skeleton | `flows` query had no matching id, often because `fetchFlows` got an empty id list |
| Add to flow does nothing | `AddToFlowAction` press handler is empty |
| Cell assign missing | `cellFollowUp` is off, or the role is not in the dialog’s cell-assign list |
| Complete blocked | Caller lacks `complete` on the row subject. Staff is the usual case |
| WhatsApp opens with `Hello,` | Template id missing or `GET templates/{id}` has not resolved |

---

## File reference

```
app/(app)/flows/index.tsx                 list, filters, URL params
hooks/Flows/useFlowsQuery.ts              all-accessible and single-flow queries
services/Flow/flow.service.ts             POST peopleFlows, PUT updateStep
services/Flow/assign.service.ts           assign person / district / cell
components/Flows/PeopleFlowDialog.tsx     actions, assign menu, notes
components/Flows/AssignmentFilterToggle.tsx
constants/const_flows.ts                  ActionComponents
components/Flows/Actions/SendMessage.tsx
utils/helper_flows.ts                     convertToWhatsApp
services/Template/template.service.ts
components/Flows/NotesTab.tsx
```

## Related

- [CODEBASE.md](../CODEBASE.md) — Follow-up tab, district/cell assign, CASL
- [NOTIFICATIONS.md](./NOTIFICATIONS.md) — flow notification tap
- [PHONE_NUMBERS.md](./PHONE_NUMBERS.md) — `formatPhone` before `wa.me`
- [FEATURE_FLAGS.md](./FEATURE_FLAGS.md) — `guestFollowUp`, `cellFollowUp`
