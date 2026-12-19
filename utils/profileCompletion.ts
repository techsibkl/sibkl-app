import * as FileSystem from "expo-file-system";

const PROFILE_COMPLETION_PATH = `${FileSystem.documentDirectory}pending_profile_completion.json`;

export type PendingProfileCompletion = {
	uid: string;
	peopleId: number;
};

export async function readPendingProfileCompletion(): Promise<PendingProfileCompletion | null> {
	try {
		const info = await FileSystem.getInfoAsync(PROFILE_COMPLETION_PATH);
		if (!info.exists) return null;
		const parsed = JSON.parse(
			await FileSystem.readAsStringAsync(PROFILE_COMPLETION_PATH),
		) as Partial<PendingProfileCompletion>;
		const uid = typeof parsed.uid === "string" ? parsed.uid.trim() : "";
		const peopleId = Number(parsed.peopleId);
		if (!uid || !Number.isInteger(peopleId) || peopleId <= 0) return null;
		return { uid, peopleId };
	} catch {
		return null;
	}
}

export async function writePendingProfileCompletion(
	pending: PendingProfileCompletion,
): Promise<void> {
	await FileSystem.writeAsStringAsync(
		PROFILE_COMPLETION_PATH,
		JSON.stringify(pending),
	);
}

export async function clearPendingProfileCompletion(): Promise<void> {
	try {
		const info = await FileSystem.getInfoAsync(PROFILE_COMPLETION_PATH);
		if (info.exists) await FileSystem.deleteAsync(PROFILE_COMPLETION_PATH);
	} catch {
		/* ignore */
	}
}
