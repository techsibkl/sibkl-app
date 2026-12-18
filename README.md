# Welcome to SIBKL Mobile App

## Docs

- [CODEBASE.md](./CODEBASE.md) — routes, services, and permissions
- [docs/FEATURE_FLAGS.md](./docs/FEATURE_FLAGS.md) — server feature flags and the launch window
- [docs/PHONE_NUMBERS.md](./docs/PHONE_NUMBERS.md) — stored phone format for profile and events
- [docs/CALENDAR_DATES.md](./docs/CALENDAR_DATES.md) — picker dates saved as `YYYY-MM-DD`
- [docs/CLAIM_ACCOUNT.md](./docs/CLAIM_ACCOUNT.md) — email verification, profile suggestions, and linking an existing person

## Setup

`utils/endpoints.ts` builds every API URL from `Constants.expoConfig.extra.API_URL`. `app.config.ts` copies `APP_ENV` and `API_URL` from the environment into that `extra` object when the Expo CLI starts. `utils/tempEnv.ts` is gitignored and is not imported (the old import in `endpoints.ts` is commented out). Editing it does not change the host.

`.env.development`, `.env.staging`, and `.env.production` are gitignored (`.env.*` in `.gitignore`). Each file needs:

```bash
APP_ENV=development
API_URL=https://<cloud-functions-host>
```

`API_URL` is the origin only. The client appends `/people`, `/system/config`, and the other paths in `utils/endpoints.ts`.

```bash
npm install
npm run android:dev    # dotenv -e .env.development -- expo run:android --device
# npm run ios:dev
```

Those scripts always pass `--device`. `npm start` is `expo start --dev-client` and does not load `.env.development`. `app.config.ts` calls `dotenv/config`, which reads a file named `.env` and does not override variables already set by `dotenv -e`.

`APP_ENV=production` selects the production display name, bundle id `com.sibkl.app`, and `GoogleService-Info.plist` / `google-services.json`. Any other value, including `development` and `staging`, uses `SIBKL (Staging)`, `com.sibkl.app.staging`, and the `.staging` Google service files. Bundle id and the Google service file are native, so switching `APP_ENV` needs `expo run` (or prebuild) again. A Metro reload does not re-read the env file.

`PILOT_BUILD=true` is set by the `:staging` and `:pilot` scripts, not by the env file. See `docs/FEATURE_FLAGS.md`. The committed `eas.json` `development` profile sets `PILOT_BUILD` only. `staging`, `production`, and `pilot` also set `APP_ENV` and `API_URL`.

Do not commit `.env*` files. `ios/` and `android/` are gitignored and are recreated by prebuild.

## Resources

#### 1. Android signing for Google Playstore

- https://developer.android.com/studio/publish/app-signing

#### 2. Android build .aab

- Run `npx expo prebuild`
- `cd android`
- `./gradlew bundleRelease` for .aab
- `./gradlew assembleRelease` for .apk

#### 3. Managed services by EAS (paid)

- https://docs.expo.dev/build/setup/
- Just configure signing certificates online EAS
- `eas build --platform android`

<br>

## Android deployment

1. Build

<br>

## IOS deployment

#### 1. Login and initialize EAS project

- `npm install -g eas-cli`
- `eas login`
- Manually configure `app.config.ts` EAS project ID
    - Note whether it's EAS `staging` or `prod` project (different IDs)

```ts
export default {
	expo: {
		ios: {
			bundleIdentifier: "your.bundle.id",
			infoPlist: {
				ITSAppUsesNonExemptEncryption: false,
			},
		},
		extra: {
			eas: {
				projectId: "YOUR_PROJECT_ID",
			},
		},
	},
};
```

- Configure `eas.json` - get app id from App Store Connect > General > App Information

```json
{
	"build": {
		"staging": {
			"distribution": "internal"
		},
		"production": {
			"distribution": "app-store"
		}
	},
	"submit": {
		"staging": {
			"ios": {
				"appleId": "your@email.com",
				"ascAppId": "APP_STORE_CONNECT_APP_ID",
				"appleTeamId": "TEAM_ID"
			}
		}
	}
}
```

#### 2. Build the app

- `eas build --platform ios --profile staging`

- What happens:
    - App is built on Expo servers
    - Certificates & provisioning handled automatically
    - Outputs a .ipa file

#### 4. Upload APN auth key to Firebase > Project Settings > Cloud Messaging (One-time only)

#### 3. Submit to TestFlight

- Get build ID `eas build:list`
- `eas submit --platform ios --id <BUILD_ID>`
- What happens:
    - Uploads .ipa to App Store Connect
    - Uses API key (auto-created by Expo)

### ✅ DONE: Apple will process 5-30mins to be approved in TestFlight
