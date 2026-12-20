import { Person } from "@/services/Person/person.type";
import { AppUser } from "@/services/User/user.types";
import { AuthState } from "@/stores/authStore";
import { useSystemStore } from "@/stores/systemStore";
import { defineAbilityFor, Role } from "@/utils/casl/defineAbilityFor";
import { apiEndpoints } from "@/utils/endpoints";
import { secureFetch } from "@/utils/secureFetch";
import { FirebaseAuthTypes } from "@react-native-firebase/auth";

const PERSON_LOOKUP_ATTEMPTS = 3;

type PersonLookupResult =
	| { kind: "found"; person: Person }
	| { kind: "missing" }
	| { kind: "failed" };

const wait = (ms: number) =>
	new Promise((resolve) => {
		setTimeout(resolve, ms);
	});

/**
 * A missing person is a real onboarding state. A failed lookup is not:
 * treating 500s and network errors as "no profile" sends linked members
 * to Complete Profile, and submitting that form updates their existing row.
 */
export async function lookupPersonOfUid(): Promise<PersonLookupResult> {
	for (let attempt = 0; attempt < PERSON_LOOKUP_ATTEMPTS; attempt++) {
		try {
			const response = await secureFetch(apiEndpoints.users.getPersonOfUid, {
				method: "GET",
			});
			const json = await response.json();
			if (json.success && json.data) {
				return { kind: "found", person: json.data as Person };
			}
			if (response.status === 404 || json.err_code === "NO-PERSON") {
				return { kind: "missing" };
			}
			console.error("Person lookup failed:", json?.message ?? response.status);
		} catch (error) {
			console.error("Failed to fetch person:", error);
		}

		if (attempt < PERSON_LOOKUP_ATTEMPTS - 1) {
			await wait(400 * (attempt + 1));
		}
	}

	return { kind: "failed" };
}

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
			personLoadFailed: false,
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
	let personLoadFailed = false;

	console.log("Fetching person for uid:", firebaseUser.uid);
	const lookup = await lookupPersonOfUid();
	if (lookup.kind === "found") {
		appUser = {
			...appUser,
			people_id: lookup.person.id,
			person: lookup.person,
		};
	} else if (lookup.kind === "failed") {
		personLoadFailed = true;
	} else {
		console.log("could not find a person matching your credentials");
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
		personLoadFailed,
		ability: ability,
	});

	// Fetch system config in the background. Tabs already render from
	// last-known flags on disk; this silently refreshes them from the API.
	useSystemStore.getState().fetchSystemConfig();
};
