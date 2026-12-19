import { ProfileFormData } from "@/app/(auth)/complete-profile";
import { handleAuthStateChange } from "@/hooks/Auth/useAuthHandler";
import { createAccount, getPersonOfUid } from "@/services/Auth/auth.service";
import { fetchPrivacyConsentStatus } from "@/services/Privacy/privacyConsent.service";
import { Person } from "@/services/Person/person.type";
import { AppUser } from "@/services/User/user.types";
import { defineAbilityFor, Role } from "@/utils/casl/defineAbilityFor";
import {
	clearPendingProfileCompletion,
	readPendingProfileCompletion,
	writePendingProfileCompletion,
} from "@/utils/profileCompletion";
import { AnyAbility } from "@casl/ability";
import {
	FirebaseAuthTypes,
	getAuth,
	onAuthStateChanged,
	signInWithEmailAndPassword,
	signOut,
} from "@react-native-firebase/auth";
import { create } from "zustand";

// Example state with Zustand
export type AuthState = {
	firebaseUser: FirebaseAuthTypes.User | null;
	user: AppUser | null;
	isLoading: boolean;
	isAuthenticated: boolean;
	isGuest: boolean;
	authLoaded: boolean;
	ability: AnyAbility;
	personRevision: string | null;
	privacyConsent: "unknown" | "accepted" | "required";
	privacyConsentEmail: string | null;
	privacyConsentedAt: string | null;
	privacyConsentError: string | null;
	profileCompletion: "unknown" | "required" | "done";
	profileCompletionPeopleId: number | null;
	setFirebaseUser: (firebaseUser: FirebaseAuthTypes.User | null) => void;
	loadPrivacyConsent: () => Promise<void>;
	loadProfileCompletion: () => Promise<void>;
	markProfileCompletionRequired: (
		uid: string,
		peopleId: number,
	) => Promise<void>;
	clearProfileCompletion: () => Promise<void>;
	setUser: (user: AppUser | null) => void;
	signIn: (
		email: string,
		password: string,
	) => Promise<FirebaseAuthTypes.User | null | undefined>;
	signUp: (
		profileData: ProfileFormData,
	) => Promise<FirebaseAuthTypes.User | null | undefined>;
	guestLogin: () => void;
	signOut: () => Promise<void>;
	init: () => void;
	refreshPerson: (nextRevision?: string) => Promise<void>;
};

let personRefresh: Promise<void> | null = null;
let personRefreshBlockedUntil = 0;
let privacyConsentLoad: Promise<void> | null = null;
let profileCompletionLoad: Promise<void> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
	firebaseUser: null,
	user: null,
	isLoading: true,
	isAuthenticated: false,
	isGuest: false,
	authLoaded: false,
	ability: defineAbilityFor(<Person>{ id: 0, roles: [Role.NONE] }),
	personRevision: null,
	privacyConsent: "unknown",
	privacyConsentEmail: null,
	privacyConsentedAt: null,
	privacyConsentError: null,
	profileCompletion: "unknown",
	profileCompletionPeopleId: null,

	setUser: (user: AppUser | null) =>
		set({
			user,
			isAuthenticated: !!user,
			isLoading: false,
		}),

	setFirebaseUser: (firebaseUser: FirebaseAuthTypes.User | null) =>
		set({ firebaseUser: firebaseUser }),

	// Sign in with email + password
	signIn: async (email: string, password: string) => {
		try {
			const res = await signInWithEmailAndPassword(
				getAuth(),
				email,
				password,
			);
			set({
				firebaseUser: res?.user,
				authLoaded: false,
				isGuest: false,
				privacyConsent: "unknown",
				profileCompletion: "unknown",
				profileCompletionPeopleId: null,
			});
			await handleAuthStateChange(res?.user ?? null, set);
			await get().loadProfileCompletion();
			return res?.user;
		} catch (error: FirebaseAuthTypes.NativeFirebaseAuthError | any) {
			if (error.code === "auth/invalid-credential") {
				throw "Email or password is incorrect. Please try again.";
			} else {
				throw "Failed to sign in. Please try again.";
			}
		}
	},

	// Register new account
	signUp: async (profileData: Partial<Person>) => {
		set({ authLoaded: false, isGuest: false });
		try {
			const { firebaseUser } = get();

			if (!firebaseUser) {
				throw new Error(`No Firebase User Found`);
			}

			// 2. Create profile in backend
			const resCreate = await createAccount(profileData);

			if (!resCreate.success) {
				throw new Error(
					resCreate.message || "Account creation failed on backend",
				);
			}

			const resPerson = await getPersonOfUid();

			if (!resPerson.success || !resPerson.data) {
				throw new Error(
					"Could not find a person matching your credentials",
				);
			}

			// 4. Build appUser object
			const appUser: AppUser = {
				uid: firebaseUser.uid,
				email: firebaseUser.email ?? "",
				people_id: resPerson.data.people_id,
				person: resPerson.data as Person,
			};

			set({
				isAuthenticated: true,
				user: appUser,
				authLoaded: true,
			});

			return firebaseUser;
		} catch (error) {
			console.error("SignUp error:", error);
			// Reset auth state if something failed mid-way
			set({ isAuthenticated: false, user: null, authLoaded: true });
			return null;
		}
	},

	// Guest login
	guestLogin: () => {
		set({
			isGuest: true,
			isAuthenticated: false,
			firebaseUser: null,
			user: null,
			authLoaded: true,
			ability: defineAbilityFor(<Person>{ id: 0, roles: [Role.NONE] }),
			personRevision: null,
			privacyConsent: "unknown",
			privacyConsentEmail: null,
			privacyConsentedAt: null,
			privacyConsentError: null,
			profileCompletion: "done",
			profileCompletionPeopleId: null,
			isLoading: false,
		});
	},

	loadPrivacyConsent: () => {
		if (privacyConsentLoad) return privacyConsentLoad;
		privacyConsentLoad = (async () => {
			try {
				const status = await fetchPrivacyConsentStatus();
				set({
					privacyConsent: status.accepted ? "accepted" : "required",
					privacyConsentEmail: status.email,
					privacyConsentedAt: status.consented_at,
					privacyConsentError: null,
				});
			} catch (error) {
				console.error("Failed to check privacy consent:", error);
				set({
					privacyConsent: "required",
					privacyConsentError:
						error instanceof Error
							? error.message
							: "Could not check privacy consent",
				});
			} finally {
				privacyConsentLoad = null;
			}
		})();
		return privacyConsentLoad;
	},

	loadProfileCompletion: () => {
		if (profileCompletionLoad) return profileCompletionLoad;
		profileCompletionLoad = (async () => {
			try {
				const pending = await readPendingProfileCompletion();
				const uid = get().firebaseUser?.uid;
				if (pending && uid && pending.uid === uid) {
					set({
						profileCompletion: "required",
						profileCompletionPeopleId: pending.peopleId,
					});
					return;
				}
				// A claim can mark completion required while this read is in flight.
				if (get().profileCompletion === "required") return;
				set({
					profileCompletion: "done",
					profileCompletionPeopleId: null,
				});
			} catch (error) {
				console.error("Failed to check profile completion:", error);
				set({
					profileCompletion: "done",
					profileCompletionPeopleId: null,
				});
			} finally {
				profileCompletionLoad = null;
			}
		})();
		return profileCompletionLoad;
	},

	markProfileCompletionRequired: async (uid: string, peopleId: number) => {
		try {
			await writePendingProfileCompletion({ uid, peopleId });
		} catch (error) {
			console.error("Failed to persist profile completion:", error);
		}
		set({
			profileCompletion: "required",
			profileCompletionPeopleId: peopleId,
		});
	},

	clearProfileCompletion: async () => {
		await clearPendingProfileCompletion();
		set({
			profileCompletion: "done",
			profileCompletionPeopleId: null,
		});
	},

	// Sign out
	signOut: async () => {
		await signOut(getAuth());
		set({
			firebaseUser: null,
			user: null,
			isAuthenticated: false,
			isGuest: false,
			personRevision: null,
			privacyConsent: "unknown",
			privacyConsentEmail: null,
			privacyConsentedAt: null,
			privacyConsentError: null,
			profileCompletion: "unknown",
			profileCompletionPeopleId: null,
		});
	},

	refreshPerson: (nextRevision?: string) => {
		if (personRefresh) return personRefresh;
		if (Date.now() < personRefreshBlockedUntil) return Promise.resolve();

		const uid = get().firebaseUser?.uid;
		const previousRevision = get().personRevision;
		if (!uid || !get().user || get().isGuest) return Promise.resolve();

		personRefresh = (async () => {
			try {
				const resPerson = await getPersonOfUid({ skipPersonSync: true });
				const latestUser = get().user;
				if (
					get().firebaseUser?.uid !== uid ||
					!latestUser ||
					get().isGuest
				) {
					return;
				}
				if (!resPerson.success || !resPerson.data) {
					personRefreshBlockedUntil = Date.now() + 15_000;
					return;
				}

				const person = resPerson.data as Person;
				set({
					user: {
						...latestUser,
						people_id:
							typeof person.id === "number"
								? person.id
								: latestUser.people_id,
						person,
					},
					ability: defineAbilityFor(person),
					personRevision:
						resPerson.personRevision ?? nextRevision ?? previousRevision,
				});
			} catch (error) {
				console.error("Failed to refresh person:", error);
				if (get().firebaseUser?.uid === uid) {
					personRefreshBlockedUntil = Date.now() + 15_000;
				}
			} finally {
				personRefresh = null;
			}
		})();

		return personRefresh;
	},

	init: () => {
		set({ authLoaded: false, isGuest: false });
		onAuthStateChanged(getAuth(), async (firebaseUser) =>
			handleAuthStateChange(firebaseUser, set),
		);
	},
}));
