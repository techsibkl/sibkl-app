import { Person } from "@/services/Person/person.type";
import { AppUser } from "@/services/User/user.types";
import { AuthState } from "@/stores/authStore";
import { useSystemStore } from "@/stores/systemStore";
import { invalidatePrivacyConsentLoad } from "@/utils/privacyConsentLoad";
import { defineAbilityFor, Role } from "@/utils/casl/defineAbilityFor";
import { apiEndpoints } from "@/utils/endpoints";
import { secureFetch } from "@/utils/secureFetch";
import { FirebaseAuthTypes } from "@react-native-firebase/auth";

let lastAuthUid: string | null = null;

export const handleAuthStateChange = async (
	firebaseUser: FirebaseAuthTypes.User | null,
	set: {
		(
			partial:
				| AuthState
				| Partial<AuthState>
				| ((state: AuthState) => AuthState | Partial<AuthState>),
			replace?: false
		): void;
		(
			state: AuthState | ((state: AuthState) => AuthState),
			replace: true
		): void;
	}
) => {
	if (!firebaseUser) {
		lastAuthUid = null;
		invalidatePrivacyConsentLoad();
		set({
			firebaseUser: null,
			user: null,
			isAuthenticated: false,
			isGuest: false,
			isLoading: false,
			authLoaded: true,
			personRevision: null,
			privacyConsent: "unknown",
			privacyConsentEmail: null,
			privacyConsentedAt: null,
			privacyConsentError: null,
		});
		console.log("No firebase user");
		return;
	}

	const uidChanged = lastAuthUid !== firebaseUser.uid;
	lastAuthUid = firebaseUser.uid;
	if (uidChanged) {
		// Drop the previous account's consent before the person lookup returns.
		// Routing waits on authLoaded, so this cannot race a later accepted result
		// from the same sign-in.
		invalidatePrivacyConsentLoad();
		set({
			privacyConsent: "unknown",
			privacyConsentEmail: null,
			privacyConsentedAt: null,
			privacyConsentError: null,
		});
	}

	// default appUser from firebaseUser
	let appUser: AppUser = {
		uid: firebaseUser.uid,
		email: firebaseUser.email ?? "",
		people_id: 0,
		person: null,
	};

	try {
		console.log("Fetching person for uid:", firebaseUser.uid);
		const response = await secureFetch(apiEndpoints.users.getPersonOfUid, {
			method: "GET",
		});

		const json = await response.json();
		if (json.success && json.data) {
			appUser = {
				...appUser,
				people_id: json.data.id,
				person: json.data,
			};
		} else {
			// Add toast
			console.log("could not find a person matching your credentials");
		}
	} catch (error) {
		// ADd toast
		console.error("Failed to fetch person:", error);
  } finally {
    let person: Person =
      appUser?.person ?? <Person>{ id: 0, roles: [Role.NONE] };

    const ability = defineAbilityFor(person);
    set({
      firebaseUser: firebaseUser,
      user: appUser,
      isAuthenticated: !!appUser.person, // only true if profile is complete
      isGuest: false, // Clear guest state when user authenticates
      isLoading: false,
      authLoaded: true,
      ability: ability,
    });

    // Fetch system config in the background. Tabs already render from
    // last-known flags on disk; this silently refreshes them from the API.
    useSystemStore.getState().fetchSystemConfig();
  }
};
