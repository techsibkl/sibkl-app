# Notifications

Two separate channels. The in-app list is `GET /notifications`. Push delivery is FCM in `app/_layout.tsx`. A push does not refresh or mark the in-app list, and opening a push does not navigate.

**Last updated:** 2027-01-01

---

## In-app list

`useNotificationQuery` loads `GET notifications` into `["notifications"]`. Home shows the first five rows of that array, in API order, then **Read more** to `/(app)/notifications`.

The full list:

- Hides rows with `closed_at` set. `filter` state can be `all`, `unread`, or `closed`, and nothing on the screen changes it, so the closed view is unreachable.
- Sorts unread (`read_at === null`) first, then `created_at` newest first.
- Searches `title`, `message`, and `body`. The type uses `body`. `message` is only a search fallback.

`unreadCount` is computed on the full list and is not rendered.

### Tap

`NotificationItem` routes by `type`:

| `type` | Route |
|--------|--------|
| `flow` | `/(app)/flows?flow_id={ref_id}&isMeMode=true` |
| `resources` | `/(app)/resources?resource_id={ref_id}` |
| `announcements` | `/(app)/announcements?announcement_id={ref_id}` |
| `people`, `cell`, `duplicate` | no navigation |

Follow-up ignores `isMeMode`. It applies `assignmentFilter` only together with `flow_id`. The flow still opens when `flow_id` is set; the Me filter does not. See `docs/FOLLOW_UP.md`.

Resources with `resource_id` switches the library to gallery view. `SingleGalleryItem` opens the matching item and, on close, `router.replace("/(app)/resources")`.

Announcements waits 500ms, then `scrollToIndex` for that id. The list is `inverted`.

Tapping a row does not call mark-read.

### Read and closed APIs

These service functions exist and have no callers in `app/`, `components/`, or `hooks/`:

- `updateNotificationsAsRead` → `PUT notifications/mark-read` with `{ ids }`
- `updateNotificationsAsClosed` → `PUT notifications/mark-closed` with `{ ids }`

`notifications/mark-unread` and `notifications/mark-reopen` are endpoint constants only. The full list uses `read_at` only to sort unread rows first. The row UI does not read `read_at`.

---

## Push (FCM)

Registration runs when `firebaseUser.uid` is set. Guests do not register.

1. Simulator / emulator: `Device.isDevice` is false, so registration returns null.
2. Android: channel `default`, then `Notifications.requestPermissionsAsync`. Denial returns null.
3. FCM `requestPermission`. Authorized or provisional continues.
4. `getToken`, then `PUT users/update-device-token` with `{ uid, deviceToken }`.
5. Subscribe to topic `system-config`. Topic failure is logged and does not block the token upload.

There is no `onTokenRefresh` listener. A new token is uploaded on the next mount of that effect (uid change or remount).

Foreground `onMessage` refetches `GET /system/config` only when `data.type === "system_config_updated"`. Other foreground messages are logged. `onNotificationOpenedApp` and `getInitialNotification` log only.

Config fetch timing is in `docs/FEATURE_FLAGS.md`. That path updates feature flags. The in-app list still comes from `GET /notifications`.

`console.log` in `app/_layout.tsx` prints the FCM token.

---

## Pitfalls

| Symptom | What to check |
|---------|----------------|
| Home preview order differs from See all | Home uses the raw first five. The full list hides closed rows and sorts unread first |
| Closed notifications never appear | Full list keeps `filter` at `all`, which drops `closed_at` |
| Tap does not mark read | Mark-read is unused |
| Flow notification does not filter to Me | Link uses `isMeMode`, screen reads `assignmentFilter` |
| Push tap does nothing | Open handlers only log |
| No device token | Not a physical device, permission denied, or the user is a guest |
| In-app list stale after a push | Push path does not invalidate `["notifications"]`. Pull to refresh |

---

## File reference

```
hooks/Notifications/useNotificationsQuery.ts
services/Notifications/notifications.service.ts
types/Notification.type.ts
app/(app)/home/index.tsx                  first five
app/(app)/notifications/index.tsx         full list
components/Home/NotificationItem.tsx      tap routes
components/Home/NotificationList.tsx
app/_layout.tsx                           FCM register, topic, open handlers
services/User/user.service.ts             updateDeviceToken
```

## Related

- [CODEBASE.md](../CODEBASE.md) — hidden notifications tab, FCM in the root layout
- [FOLLOW_UP.md](./FOLLOW_UP.md) — `flow_id` and `assignmentFilter`
- [FEATURE_FLAGS.md](./FEATURE_FLAGS.md) — `system_config_updated` refetch
