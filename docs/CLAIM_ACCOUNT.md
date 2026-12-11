# Claim an existing profile

Signup verifies the email, then optionally a phone number, before it looks for an unclaimed person. Screens: `app/(auth)/sign-up.tsx`, `verify-otp.tsx`, `verify-phone.tsx`, `suggest-profile.tsx`, `claim-set-password.tsx`, `complete-profile.tsx`. Session state is `stores/claimStore.ts` and `stores/signUpStore.ts`. Both are memory only.

`new-account.tsx` is still registered. Nothing navigates to it. A new person sets a password on `claim-set-password` with no person id.

**Last updated:** 2026-12-11

---

## Path

```
sign-up → verify-otp (email) → verify-phone
                                    ├→ verify-otp (phone) → suggest or password
                                    └→ Continue without phone → suggest or password
suggest-profile → claim-set-password?id= → complete-profile?claimedPeopleId=
               └→ claim-set-password (no id) → complete-profile
```

A suggestion list with no rows skips `suggest-profile` and opens the password screen. A failed lookup still opens `suggest-profile`.

| Step | What the app does |
|------|-------------------|
| Email | `sign-up` trims the address and POSTs `otp/create` with `{ email }`. `allowUnauthenticated`. |
| Already registered | `err_code === EMAIL_ALREADY_REGISTERED` (`services/OTP/otp.service.ts`). No code is sent. The alert offers Sign In and Forgot Password. |
| Code | Resets the claim store, stores `{ email, password: "" }` on `signUpStore`, opens `verify-otp`. The header reads **Verify Email** while the channel is not `"sms"`. |
| Verify email | POSTs `otp/verify` with `{ email, otpCode }`. Success `data` must include `claim_token` and an email. `setClaimSession` stores the token, `suggestions: null`, and channel `"email"`, then `replace`s `verify-phone`. |
| Phone | `verify-phone` POSTs `otp/create` with `{ phone, claim_token }` (`sendPhoneOTP`). The number goes through `formatPhone` (`docs/PHONE_NUMBERS.md`). The form rejects a formatted value shorter than 10 or longer than 15 digits. Success stores the phone on `signUpStore`, sets the channel to `"sms"`, and pushes `verify-otp` (header **Verify Phone**). |
| Skip phone | **Continue without phone** does not send a code. It keeps the email `claim_token` and channel `"email"`, then runs the lookup below. |
| Verify phone | POSTs `otp/verify` with `{ phone, otpCode, claim_token }`. Success must return a new `claim_token`. That token replaces the email token. The lookup uses the new token and channel `"sms"`. |
| Lookup | POSTs `people/suggest-unclaimed` with `{ claim_token }`. Zero rows open `claim-set-password`. One or more rows open `suggest-profile`. A thrown lookup stores `suggestions: null` and still opens `suggest-profile`. |
| Claim | Sets `selectedProfile` to `{ id, full_legal_name, email, phone }` and pushes `claim-set-password?id=`. Phone falls back to the number just verified. Channel becomes `"email"` when the row has an email, otherwise `"sms"`. |
| New person | **Create New Account** clears `selectedProfile` and pushes `claim-set-password` with no `id`. |
| Password | `createUserWithEmailAndPassword`, then either `complete-profile` (no person) or `users/create-user-with-existing-person`. |

`suggestUnclaimedPeople` maps each row to `{ id, full_legal_name, email, phone, matches }`. `matches` keeps only `"email"` and `"phone"`. A non-array `data` is an empty list, which the password step treats as a new account.

`verify-phone` and `suggest-profile` replace back to `sign-up` when `claimToken` or the pending email is missing. A reload drops both, because neither store is written to disk. The user verifies the address again.

---

## Phone step

The phone step is optional. Skipping it still claims or creates an account from the email token alone.

The email token is sent with the phone code request and with phone verify. Phone verify is expected to return a replacement `claim_token`. If that field is missing, the screen stays put and alerts that the profile lookup could not start. It does not fall back to the email token.

SMS resend on this path uses the same limits as the older person-id SMS path: 60 seconds, and 2 further sends. Email resend waits 30 seconds and allows 3. The first send is the one from `verify-phone` or `sign-up`, so the cap is on top of that send.

---

## Suggestion screen

`suggestions === null` means the lookup has not succeeded. The copy is "We verified your email and phone, but the profile lookup did not finish." That sentence is also shown when the user skipped the phone. The only action is **Try again**, which posts the same `claim_token`.

**Try again** does not navigate. An empty array from that retry stays on this screen: "No existing profile matched your email or phone." and **Create New Account**.

A match shows the legal name, email, and phone. Chips come from `matches`: green **Email match**, blue **Phone match**. The card border is green when `matches` includes `"email"`, otherwise blue.

There is no "use a different email" action on this screen. Changing the address means leaving and starting `sign-up` again, which calls `claimStore.reset()`.

---

## Password screen

The title is **Claim Account** when the route has a positive `id`, and **Create Account** otherwise.

The email field starts as `pendingSignUp.email`. It is editable only when `selectedProfile` is set and that profile's email is blank. The helper text says the field starts as the verified email and can be changed. Every other case, including a brand-new account, keeps the verified address read-only (`disabled`).

Submit trims email and password. With no person id it stores the email (and any verified phone) and replaces `complete-profile`. With an id it POSTs `users/create-user-with-existing-person` with `{ people_id, claim_token }` when a token is still in memory.

The screen is a `KeyboardAwareScrollView` whose content `minHeight` is the full screen height (`Dimensions.get("screen")`, not the window). `extraScrollHeight` is 40. That is what keeps the password field reachable while the keyboard is open.

---

## Late directory fields

Linking the Firebase user and opening `complete-profile` can race. The first `GET /people/:id` often 404s, and that result is not retried by the query. Saving the blank form would replace the directory fields already on the person.

`claim-set-password` prefetches query key `["people", personId]` (the same key as `useSinglePersonQuery`) before `replace` to `complete-profile?claimedPeopleId=`.

`complete-profile` uses `selectedProfile.id`, or that route param if the store was cleared. While the person is missing it shows a skeleton, not the form. On error it refetches up to 8 times, 500ms apart. After that it shows **Try again**, which resets the counter. The form resets from `completeProfileOnly` columns once the person loads.

A brand-new account has no claimed id, so this wait does not run. Submit calls `signUp` instead of `updatePeople`.

---

## Older SMS screen

`selected-account.tsx` is still registered (`Verify Ownership`). It sends `otp/create` with `person_id`, or `otp/send-sms` with `person_id`, for a profile already in the claim store. Email is enabled when that email contains `@`. SMS is enabled when the phone has at least 7 digits. Otherwise the button tells the user to ask a cell leader or an admin to update the contact. No screen navigates here. `people/with-no-uid` is not in `utils/endpoints.ts`.

`verify-otp` still has that path: channel `"sms"` and `selectedProfile` set. Verify is `POST /otp/verify-sms` with `{ person_id, otpCode }` and returns `{ email }` (empty when the person has none), then pushes `claim-set-password` with `full_email` and `id`. A `"sms"` channel with no selected profile and no pending phone stays on the email path.

---

## Related

- Privacy gate after the Firebase user exists: `docs/PRIVACY_CONSENT.md`
- Phone storage: `docs/PHONE_NUMBERS.md`
- Routes and the auth redirect: `CODEBASE.md` sections 1 and 6
- Stack and service list: `docs/ARCHITECTURE.md` sections 6, 10, and 13
