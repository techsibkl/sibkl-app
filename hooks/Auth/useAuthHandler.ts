import { Person } from "@/services/Person/person.type";
import { AppUser } from "@/services/User/user.types";
import { AuthState } from "@/stores/authStore";
import { useSystemStore } from "@/stores/systemStore";
import { defineAbilityFor, Role } from "@/utils/casl/defineAbilityFor";
import { apiEndpoints } from "@/utils/endpoints";
import { secureFetch } from "@/utils/secureFetch";
import { FirebaseAuthTypes, getAuth } from "@react-native-firebase/auth";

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
	}

	// Sign-out or another account can finish while this lookup is in flight.
	// Applying that late result would restore the previous user after logout,
	// or show that user's profile while the next account is signed in.
	if (getAuth().currentUser?.uid !== firebaseUser.uid) {
		console.log(
			"Ignoring stale person lookup for uid:",
			firebaseUser.uid,
		);
		return;
	}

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
};
