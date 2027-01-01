# Welcome to SIBKL Mobile App

## Docs

- [CODEBASE.md](./CODEBASE.md) — routes, services, and permissions
- [docs/FEATURE_FLAGS.md](./docs/FEATURE_FLAGS.md) — server feature flags and the launch window
- [docs/PHONE_NUMBERS.md](./docs/PHONE_NUMBERS.md) — stored phone format for profile and events
- [docs/CALENDAR_DATES.md](./docs/CALENDAR_DATES.md) — picker dates saved as `YYYY-MM-DD`
- [docs/CLAIM_ACCOUNT.md](./docs/CLAIM_ACCOUNT.md) — email verification, profile suggestions, and linking an existing person
- [docs/FOLLOW_UP.md](./docs/FOLLOW_UP.md) — Follow-up list, assignment filters, step actions, and WhatsApp templates
- [docs/NOTIFICATIONS.md](./docs/NOTIFICATIONS.md) — in-app notification list versus FCM push
- [docs/CELL_ATTENDANCE.md](./docs/CELL_ATTENDANCE.md) — cell session QR, self check-in, and membership blocks
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — stack, auth lifecycle, and API map

## Setup

- `npm install`
- Ensure `tempEnv` is connected to backend server
- Ensure .env.development is connected to your actual backend port :>
- `rm -rf android ios` (reset platform folders)
- `npx expo run:android --device` (for development mode)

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
