# Claim an existing profile

Signup verifies the email before it looks for an unclaimed person. Screens: `app/(auth)/sign-up.tsx`, `verify-otp.tsx`, `suggest-profile.tsx`, `new-account.tsx`, `claim-set-password.tsx`, `complete-profile.tsx`. Session state is `stores/claimStore.ts` and is memory only.

**Last updated:** 2026-12-04

---

## Path

```
sign-up → verify-otp → suggest-profile → claim-set-password → complete-profile
                                      └→ new-account → complete-profile
```

| Step | What the app does |
|------|-------------------|
| Email | `sign-up` POSTs `otp/create` with `{ email }`. `allowUnauthenticated`. |
| Already registered | `err_code === EMAIL_ALREADY_REGISTERED` (`services/OTP/otp.service.ts`). No code is sent. The alert offers Sign In and Forgot Password. |
| Code | Stores the email on `signUpStore` (password stays `""`), resets the claim store, opens `verify-otp`. |
| Verify | POSTs `otp/verify` with `{ email, otpCode }`. Success `data` includes `email` and `claim_token`. |
| Lookup | POSTs `people/suggest-unclaimed` with `{ claim_token }`, also unauthenticated. Then `router.replace` to `suggest-profile`. |
| Claim | Sets `selectedProfile` to `{ id, full_legal_name, email, phone: "" }`, channel `"email"`, opens `claim-set-password` with `full_email` and `id`. |
| Link | `claim-set-password` calls `createUserWithEmailAndPassword`, then POSTs `users/create-user-with-existing-person` with `{ people_id }`. |
| New person | "Continue with this email" clears `selectedProfile` and opens `new-account`. That screen creates the Firebase user and opens `complete-profile` with no person id. `authStore.signUp` POSTs `users/create-account`. |

`suggestUnclaimedPeople` maps each row to `{ id, full_legal_name }`. A non-array `data` is treated as no match.

---

## Suggestion screen

`suggestions === null` means the lookup has not succeeded. The copy is "the profile lookup did not finish" and the only action is **Try again**, which posts the same `claim_token`.

An empty array means no match. Names are the only fields on a match. **None of these** reveals create-or-change-email. **Use a different email** calls `claimStore.reset()` and clears the pending signup, then replaces `sign-up`.

`suggest-profile` and `new-account` replace back to `sign-up` when `claimToken` or the pending email is missing. A reload drops both, because neither store is written to disk. The user verifies the address again.

`setClaimSession` stores the token, stores the suggestion list, clears `selectedProfile`, and sets the channel to `"email"`. The token is saved before the lookup, including when the lookup throws, so a retry does not ask for the code again.

---

## Late directory fields

Linking the Firebase user and opening `complete-profile` can race. The first `GET /people/:id` often 404s, and that result is not retried by the query. Saving the blank form would replace the directory fields already on the person.

`claim-set-password` prefetches query key `["people", personId]` (the same key as `useSinglePersonQuery`) before `replace` to `complete-profile?claimedPeopleId=`.

`complete-profile` uses `selectedProfile.id`, or that route param if the store was cleared. While the person is missing it shows a skeleton, not the form. On error it refetches up to 8 times, 500ms apart. After that it shows **Try again**, which resets the counter. The form resets from `completeProfileOnly` columns once the person loads.

A brand-new account has no claimed id, so this wait does not run. Submit calls `signUp` instead of `updatePeople`.

---

## Email on the password screen

On `claim-set-password` the email field is editable only when `verificationChannel === "sms"` and `claimToken` is null. An email-verified claim keeps the verified address read-only.

---

## SMS screen

`selected-account.tsx` is still registered (`Verify Ownership`). It sends `otp/create` with `person_id`, or `otp/send-sms` with `person_id`, for a profile already in the claim store. Email is enabled when that email contains `@`. SMS is enabled when the phone has at least 7 digits. Otherwise the button tells the user to ask a cell leader or an admin to update the contact. No screen navigates here. Signup does not load a list of people without accounts. `people/with-no-uid` is not in `utils/endpoints.ts`.

`verify-otp` still runs the SMS path when the channel is `"sms"` and `selectedProfile` is set. A leftover `"sms"` channel with no profile stays on the email path. SMS resend waits 60 seconds and allows 2 further sends. Email resend waits 30 seconds and allows 3. Verify SMS is `POST /otp/verify-sms` with `{ person_id, otpCode }` and returns `{ email }` (empty when the person has none).

---

## Related

- Routes and the auth redirect: `CODEBASE.md` sections 1 and 6
- Stack and service list: `docs/ARCHITECTURE.md` sections 6, 10, and 13
