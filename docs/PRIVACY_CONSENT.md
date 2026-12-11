# Privacy consent

A signed-in Firebase user cannot reach the app until the backend says they have accepted the current notice. Guests are not asked. The check is client routing plus `users/privacy-consent`. It is not a feature flag.

**Last updated:** 2026-12-11

---

## Where it lives

| Piece | File |
|-------|------|
| Version and URL | `constants/privacyPolicy.ts` |
| GET, grant, withdraw | `services/Privacy/privacyConsent.service.ts` |
| `privacyConsent` on the auth store | `stores/authStore.ts` |
| Redirect | `app/_layout.tsx` `RootLayoutNav` |
| First-time agreement | `app/(auth)/privacy-consent.tsx` |
| Read and withdraw | `app/(app)/settings/privacy/index.tsx` |
| Settings WebView | `components/Privacy/PrivacyPolicyWebView.tsx` |

Endpoints in `utils/endpoints.ts`:

| Method | Path | Client |
|--------|------|--------|
| GET | `users/privacy-consent` | `fetchPrivacyConsentStatus` |
| POST | `users/privacy-consent` | `grantPrivacyConsent` |
| POST | `users/privacy-consent/withdraw` | `withdrawPrivacyConsent` |

Every call passes `skipPersonSync: true`, so a consent response does not refresh the person or rebuild CASL.

---

## Routing

`RootLayoutNav` checks consent only after `authLoaded`, a non-guest session, and a Firebase user:

| `privacyConsent` | Redirect |
|------------------|----------|
| `"unknown"` | `/(auth)/splash`, and `loadPrivacyConsent()` |
| anything other than `"accepted"` | `/(auth)/privacy-consent` |
| `"accepted"` | `complete-profile` when `people_id` is missing, otherwise `/(app)/home` |

`isGuest` is tested first, so a guest goes home with consent left at `"unknown"`. `guestLogin` and `signOut` both reset the four privacy fields. `signIn` sets `privacyConsent` back to `"unknown"` before `handleAuthStateChange`. That handler does not load consent when a Firebase user exists, so the layout effect is what performs the GET.

`loadPrivacyConsent` shares one in-flight promise. Success stores `accepted` when `data.accepted === true`, otherwise `"required"`. The store does not compare `policy_version` itself. A new notice takes effect only when the backend returns `accepted: false`.

A failed GET is fail-closed: state becomes `"required"` and `privacyConsentError` holds the message. The agreement screen shows that message and **Try again**, which calls `loadPrivacyConsent` again.

---

## Agreement screen

The screen is a file route. The auth stack does not give it a header (`headerShown: false` from the stack default).

One checkbox gates **Agree**. There are no separate toggles. The POST body is always:

```json
{
  "policy_version": "2026-11-25",
  "allow_admin_management": true,
  "allow_retention_migration": true,
  "platform": "<ios or android>"
}
```

`policy_version` is `PRIVACY_POLICY_VERSION`. The file comment says to keep it in step with the backend constant and the web notice. The highlights on the screen are copy only. They are not sent as fields.

On success the store is set to `"accepted"` with `consented_at` from the response, or the device time if that field is missing. The layout effect then continues to profile completion or home. A thrown POST leaves the user on the screen and shows the error toast. `submitting` is cleared only in that failure path.

`email_sent: true` toasts "Confirmation sent" to `status.email` or the Firebase email. `email_sent` false still counts as accepted. The toast says the confirmation was not sent and that the agreement is recorded.

**Decline and sign out** calls `authStore.signOut()` and replaces `sign-in`.

**Read full agreement** opens `PRIVACY_POLICY_URL` in `expo-web-browser`, not in the settings WebView.

---

## Settings

Settings → **Privacy Notice** (`/(app)/settings/privacy`). The row subtitle is `Agreed` plus `privacyConsentedAt` as a locale date, or "View our privacy policy" when that timestamp is null.

The screen loads the same URL in a WebView (`PrivacyPolicyWebView`). A load error or HTTP error replaces the WebView with "The privacy notice could not be loaded." There is no retry button. Leave the screen and open it again.

**Withdraw consent** is hidden for guests. Confirming it POSTs `users/privacy-consent/withdraw` with an empty body, then signs out. The alert states that the withdrawal is recorded against the email and that the account cannot be used until the current notice is accepted again. A failed POST stays signed in and shows the error. The client does not set `privacyConsent` itself before sign-out. The next sign-in loads status from the GET.

---

## URL and version

Both viewers use the hardcoded production URL:

`https://sibklcms-prod.web.app/privacy`

There is no staging override and no `API_URL` switch. `PRIVACY_POLICY_VERSION` is `"2026-11-25"`. Changing the notice means updating that constant and the backend together. Shipping only the constant does nothing until the GET returns `accepted: false`.

---

## Related

- Auth redirect table: `CODEBASE.md` section 1
- Claim path that runs before this gate (no Firebase user yet): `docs/CLAIM_ACCOUNT.md`
