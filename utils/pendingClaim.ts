import * as FileSystem from "expo-file-system";

const PENDING_CLAIM_PATH = `${FileSystem.documentDirectory}pending_claim.json`;

export type PendingClaim = {
	peopleId: number;
	email: string;
};

function isPendingClaim(value: unknown): value is PendingClaim {
	if (!value || typeof value !== "object") return false;
	const claim = value as PendingClaim;
	return (
		typeof claim.peopleId === "number" &&
		Number.isFinite(claim.peopleId) &&
		claim.peopleId > 0 &&
		typeof claim.email === "string"
	);
}

export async function readPendingClaim(): Promise<PendingClaim | null> {
	try {
		const info = await FileSystem.getInfoAsync(PENDING_CLAIM_PATH);
		if (!info.exists) return null;
		const parsed = JSON.parse(
			await FileSystem.readAsStringAsync(PENDING_CLAIM_PATH),
		);
		return isPendingClaim(parsed) ? parsed : null;
	} catch (error) {
		console.warn("[pendingClaim] Failed to read pending claim:", error);
		return null;
	}
}

export async function writePendingClaim(claim: PendingClaim): Promise<void> {
	await FileSystem.writeAsStringAsync(
		PENDING_CLAIM_PATH,
		JSON.stringify(claim),
	);
}

export async function clearPendingClaim(): Promise<void> {
	try {
		const info = await FileSystem.getInfoAsync(PENDING_CLAIM_PATH);
		if (!info.exists) return;
		await FileSystem.deleteAsync(PENDING_CLAIM_PATH, { idempotent: true });
	} catch (error) {
		console.warn("[pendingClaim] Failed to clear pending claim:", error);
	}
}
