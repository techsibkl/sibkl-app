# Feature flags and launch gating

How the app decides whether a tab or feature is visible. Two layers exist. Only the runtime layer currently hides product features.

**Last updated:** 2026-12-25

---

## Layers

```
GET /system/config
        │
        ▼
stores/systemStore.ts     feature flags, app_status, store version
        │                  disk cache is fallback only
        ▼
hooks/useFeatureFlag.ts   flag AND launch gate
        │
        ▼
Tabs, screens, actions

config/featureFlags.ts    binaryFeatureFlags (build-time hard guard)
                          all product keys are commented out today
```

| Layer | Source | What it does now |
|-------|--------|------------------|
| Runtime flag | `feature_flags` on `GET /system/config` | Turns a feature on or off for every binary |
| Launch gate | `app_status` on the same response, plus local countdown | Keeps runtime flags off until the launch window is open |
| Binary guard | `extra.PILOT_BUILD` via `binaryFeatureFlags` | Logged in development. It does not hide Cells, Events, or attendance, and Settings does not print it |

`PILOT_BUILD` is still set per EAS profile. It is not the switch that shows or hides tabs. Do not read `process.env.PILOT_BUILD` in components.

Backend auth still applies. A hidden tab is not a permission check.

---

## Runtime flags

Defined on `FeatureFlags` in `types/SystemConfig.ts` and defaulted to `false` in `stores/systemStore.ts`:

| Key | What the client gates |
|-----|------------------------|
| `people` | People tab |
| `guestFollowUp` | Follow-up tab (the whole tab, not only guest users) |
| `resources` | Resources tab. `GET /system/config` also returns `leadersPage` with the same value so older builds still show the Leaders tab. This app reads `resources`, and still accepts a disk cache that only has `leadersPage`. |
| `cells` | Cells tab and the Cells section on a person profile |
| `cellFollowUp` | Cell assignment UI inside Follow-up |
| `cellAttendance` | Cell QR scan, sessions, and the attendance tab actions |
| `events` | Events tab. Also requires a signed-in user (`!isGuest`) |

Home and Settings are always in the tab bar.

### Resolution order

`useFeatureFlag(key)` returns `featureFlags[key] && launchGatePassed`.

1. **API wins.** A successful `fetchSystemConfig()` replaces in-memory flags and writes `system_feature_flags.json` under the app document directory.
2. **Disk is a fallback.** On cold start, `hydratePersistedFlags()` restores the last successful payload so the tab bar can render before the network returns. A failed fetch keeps those flags. It does not reset them to `false`.
3. **First install.** No disk file yet, so every flag stays `false` until the first successful fetch.

Call sites:

```tsx
const showCells = useFeatureFlag("cells");

<Tabs.Screen
  name="cells"
  options={{ href: showCells ? "/(app)/cells" : null }}
/>
```

`href: null` removes the tab. Deep links into a hidden stack are not given a second binary redirect; the tab layout is the entry gate.

Cell attendance is the exception to “hide completely”: the Scan / Sessions actions stay on the cell profile and open a “Feature not released yet” dialog while `cellAttendance` is false.

---

## Launch window

A new `app_status.launch_version` (different from the version stored in `seen_launch_version.txt`) sets `hasNewLaunch`. The launch gate applies only while `hasNewLaunch` is true. After `acknowledgeLaunch()`, flags follow the server value alone, even if `launch_date` is still in the future.

While `hasNewLaunch` is true, runtime flags stay off until one of these is true:

- `app_status.status === "unlocked"` (early start, even if `launch_date` is in the future)
- the device clock has reached `launch_date` (`utils/launchWindow.ts`, `isLaunchWindowOpen`)
- the user has activated this version (`hasActivatedLaunch`)

`useFeatureFlag` ticks locally while the window is locked, so tabs can appear at `launch_date` without waiting for a backend row flip.

Home shows `LaunchBanner` while `hasNewLaunch` is true. It routes to `/(app)/home/launch` and hides the tab bar on that screen.

Pull-to-refresh on the launch screen calls `fetchSystemConfig()`, then `activateLaunch()` when `isLaunchWindowOpen` is true. That writes `activated_launch_version.txt`. The unlocked launch page is restored after a cold start when that file matches the current version, or when the server status is already `unlocked` (the store treats remote unlock as activation and persists it).

`acknowledgeLaunch()` writes the seen version and deletes the activated file. The banner goes away. Flags stay available because `hasNewLaunch` is now false.

`app_version` on the same config is separate. It drives the store-update prompt (`needsAppUpdate`) and does not gate features. See **Store update prompt** below.

### Config refresh

`GET /system/config` is public (`allowUnauthenticated`). Disk flags hydrate when `stores/systemStore.ts` loads. The network fetch is not tied to process start.

| Trigger | Behavior |
|---------|----------|
| Firebase auth handled | `handleAuthStateChange` calls `fetchSystemConfig()` after a signed-in user is processed, including when the person lookup fails. A signed-out result returns before that call |
| Guest continue | `guestLogin()` does not fetch. Flags stay at the disk snapshot, or at the all-`false` defaults on a first install |
| Foreground FCM with `data.type === "system_config_updated"` | Refetch after a random 0–5s delay (`Math.floor(Math.random() * 5000)`) so devices on the topic do not all call `GET /system/config` in the same second |
| App returns to foreground | `AppState` `active` refetches if `lastConfigFetch` is older than 5 minutes. That ref starts at `0`, so the first background-to-foreground transition always fetches. Initial mount does not count as that transition |
| Launch screen pull-to-refresh | `home/launch.tsx` awaits `fetchSystemConfig()`, then may call `activateLaunch()` |
| Background FCM | Logged only. The foreground `AppState` listener is the catch-up |

A signed-out cold start therefore keeps last-known flags (or defaults) until the user signs in, backgrounds the app, or a foreground config push arrives. The store-update prompt also waits on a successful fetch, because `app_version` is not written to disk.

The device subscribes to the FCM topic `system-config` after notification permission is granted (`app/_layout.tsx`). No per-device token is required for that topic. FCM registration itself runs only when `firebaseUser` is set.

### Store update prompt

`AppUpdatePrompt` is mounted in the root layout, so it can cover auth screens and the tab app. It shows when `needsAppUpdate` is true.

`fetchSystemConfig` sets that flag when all of these hold:

- `updatePromptDismissed` is false
- `Constants.expoConfig.version` is a non-empty `major.minor.patch` string (optional leading `v`)
- `app_version.version` is the same shape
- `isVersionLower(installed, required)` in `utils/appVersion.ts` is true

Invalid or missing versions do not count as older, so a bad payload cannot block the app. Equal versions do not prompt. `3.0.0` against `3.1.0` does.

| Field on `app_version` | UI |
|------------------------|----|
| `title` | Heading. Empty falls back to `Don't Miss the Latest Version` |
| `version` | `Version` line after stripping a leading `v` |
| `released_on` | `Updated …` when the value starts with a real `YYYY-MM-DD`. Otherwise the line is omitted |
| `ios_store_url` / `android_store_url` | Opened by the store badge. Empty falls back to the production listings: App Store id `6762274718`, Play package `com.sibkl.app` |

The fallback URLs are the production store pages. A staging binary (`com.sibkl.app.staging`) still opens those pages unless the config sends its own URLs.

**Close**, Android back, and the modal `onRequestClose` call `dismissAppUpdate()`. That clears the prompt for this process only. It is not written to disk. The next cold start can show it again if the installed version is still lower. A later fetch in the same process leaves it dismissed.

A failed fetch does not clear an already-visible prompt. Disk hydration restores feature flags only, so a cold start keeps `needsAppUpdate` false until the next successful `GET /system/config`.

The prompt does not gate tabs or APIs. After Close, the installed build keeps running.

---

## Binary flag (`PILOT_BUILD`)

`app.config.ts` sets `extra.PILOT_BUILD` to the boolean `process.env.PILOT_BUILD === "true"`.

`binaryFeatureFlags` in `config/featureFlags.ts` only exports `isPilotBuild` today. The `cells`, `cellAttendance`, and `cellFollowUp` binary keys are commented out. To hard-remove a feature from non-pilot binaries again, uncomment or add a key there and combine it with the hook:

```tsx
const canSee = binaryFeatureFlags.cells && useFeatureFlag("cells");
```

Features that should exist in every binary need `useFeatureFlag` only.

### EAS profiles

Shared iOS image: `macos-sequoia-15.6-xcode-26.2` on the `base` profile (`eas.json`). React Native 0.79’s `fmt` 11.x fails on Xcode 26 unless `plugins/withFmtConstevalFix.js` is applied from `app.config.ts`. That plugin file must be committed; EAS only uploads git-tracked files. Remove it after a React Native release that bundles `fmt` ≥ 12.1.0.

| Profile | `PILOT_BUILD` | Use |
|---------|---------------|-----|
| `development` | `true` | Dev client |
| `staging` | `true` | Internal staging |
| `pilot` | `true` | Store distribution against the production API |
| `production` | `false` | Public store binary |

Local scripts (`package.json`):

```bash
npm run ios:dev            # .env.development, PILOT_BUILD unset
npm run ios:dev:pilot      # .env.development, PILOT_BUILD=true
npm run ios:staging        # .env.staging, PILOT_BUILD=true
npm run ios:prod           # .env.production, PILOT_BUILD unset
npm run ios:pilot          # .env.production, PILOT_BUILD=true
# android:dev, android:dev:pilot, android:staging, android:prod, android:pilot match the same envs
```

Changing `PILOT_BUILD` requires a new native build. Metro restart alone does not re-run `app.config.ts` inside an existing dev client.

### Settings footer

The footer prints the app version from `Constants.expoConfig.version` (`v` plus that string). It does not print Pilot or Production.

`binaryFeatureFlags.isPilotBuild` is still computed. It is true only when `extra.PILOT_BUILD` is boolean `false` or the string `"false"`, so the name does not match a production build. Nothing in the UI reads it. Development logs: `[binaryFeatureFlags] isPilotBuild: …`. Do not use that log, or the Settings footer, to explain a missing tab. Check `/system/config` and `useFeatureFlag`.

---

## Adding a flag

1. Add the camelCase key to `FeatureFlags` in `types/SystemConfig.ts`. The key must match `app_feature_flags.key` from the API.
2. Add the same key to `DEFAULT_FLAGS` in `stores/systemStore.ts` as `false`.
3. Gate every entry point with `useFeatureFlag("myFeature")`: tab `href`, stack screens, buttons, and list metadata.
4. Prefer removing the UI (`href: null`, conditional render). Cell attendance is the existing locked-dialog exception.
5. Add a `binaryFeatureFlags` entry only if the feature must be absent from non-pilot binaries even when the server flag is on.
6. Confirm the backend still authorizes the API. The client flag is not a security boundary.

---

## Relationship to auth

Flags decide whether the feature is shipped in this session. They do not replace:

- Firebase Auth and guest mode (`stores/authStore.ts`)
- CASL (`utils/casl/defineAbilityFor.ts`) — what this person may do
- `X-Person-Revision` refresh — see `CODEBASE.md` (`secureFetch`)

```tsx
{useFeatureFlag("cells") && ability.can("read", "CellDetails") && (
  <CellCard />
)}
```

`useFeatureFlag` is a hook. Do not call it inside a condition. Read it once at the top of the component, which is what `CellProfileScreen` does so early returns do not change the hook count.

---

## Troubleshooting

| Symptom | Cause | What to check |
|---------|--------|----------------|
| Tab missing on a fresh install | Defaults are all `false` until `/system/config` succeeds | Network, `apiEndpoints.system.getConfig`, Metro log `[getSystemConfig]` |
| Guest or signed-out session never loads flags | `guestLogin` and the signed-out auth branch do not fetch config | Sign in, background the app, or wait for a `system_config_updated` push. Disk cache from an earlier session still applies |
| Store prompt missing after a version bump | Fetch has not succeeded, versions are not `x.y.z`, or Close was already used in this process | `app_version.version`, installed `expoConfig.version`, Metro after sign-in. Restart the app if Close hid it |
| Store badge opens the production listing from a staging build | Empty store URLs fall back to the production App Store / Play ids | Set `ios_store_url` and `android_store_url` on `app_version` |
| Tab missing after a server enable | Launch gate still closed | `hasNewLaunch`, `app_status.status`, `launch_date`, `hasActivatedLaunch` |
| Tab stuck on after a server disable | Last disk snapshot, fetch failing | `system_feature_flags.json`; a failed fetch does not clear flags |
| Flag flipped on the server, app still old | Push not received in foreground, or app not resumed | FCM `system_config_updated`, or background the app for 5+ minutes and reopen |
| Countdown hit zero, tabs still hidden | `launch_date` missing or unparseable while status is `locked` | `isLaunchWindowOpen` returns false without a valid date |
| Launch screen stays locked at T=0 | Refresh ran before the clock crossed `launch_date` | Pull to refresh again; success calls `activateLaunch()` |
| Banner returned after restart | `seen_launch_version.txt` does not match `launch_version` | `acknowledgeLaunch()` is what dismisses it |
| Settings footer has no Pilot or Production label | The version row is `expoConfig.version` only | Expected. See Settings footer above |
| iOS EAS build fails in `fmt` consteval | Xcode 26 image without the plugin | `./plugins/withFmtConstevalFix` in `app.config.ts` plugins, file committed |
| `PILOT_BUILD=true` but feature still hidden | Binary flag is not the product gate | Server `feature_flags` and launch window |

---

## File reference

```
types/SystemConfig.ts                 FeatureFlags, AppStatus, AppStoreVersion
services/System/system.service.ts     GET /system/config
stores/systemStore.ts                 fetch, disk cache, launch version files
hooks/useFeatureFlag.ts               flag && launch gate
utils/launchWindow.ts                 isLaunchWindowOpen
utils/appVersion.ts                   isVersionLower for the store prompt
app/(app)/_layout.tsx                 tab href gating
app/(app)/home/index.tsx              LaunchBanner
app/(app)/home/launch.tsx             locked / celebrate / unlocked
app/_layout.tsx                       FCM topic + refetch, AppUpdatePrompt
components/AppUpdate/AppUpdatePrompt.tsx  store badge, Close, fallback URLs
hooks/Auth/useAuthHandler.ts          fetchSystemConfig after Firebase sign-in
config/featureFlags.ts                binaryFeatureFlags
app.config.ts                         extra.PILOT_BUILD, fmt plugin
eas.json                              per-profile PILOT_BUILD and Xcode image
app/(app)/settings/index.tsx          version footer
```

## Related

- [CODEBASE.md](../CODEBASE.md) — routes, services, `secureFetch`
- [PHONE_NUMBERS.md](./PHONE_NUMBERS.md) — stored phone shape for profile and event forms
- [CALENDAR_DATES.md](./CALENDAR_DATES.md) — picker dates saved as `YYYY-MM-DD`
- [SDK_54_UPGRADE.md](./SDK_54_UPGRADE.md) — Expo SDK upgrade notes
