let privacyConsentLoad: Promise<void> | null = null;
let privacyConsentLoadUid: string | null = null;
let privacyConsentEpoch = 0;

export const getPrivacyConsentLoad = () => privacyConsentLoad;

export const getPrivacyConsentLoadUid = () => privacyConsentLoadUid;

export const invalidatePrivacyConsentLoad = () => {
	privacyConsentEpoch += 1;
	privacyConsentLoad = null;
	privacyConsentLoadUid = null;
};

export const startPrivacyConsentEpoch = () => {
	privacyConsentEpoch += 1;
	return privacyConsentEpoch;
};

export const attachPrivacyConsentLoad = (uid: string, load: Promise<void>) => {
	privacyConsentLoadUid = uid;
	privacyConsentLoad = load;
};

export const finishPrivacyConsentLoad = (epoch: number) => {
	if (epoch === privacyConsentEpoch) {
		privacyConsentLoad = null;
		privacyConsentLoadUid = null;
	}
};

export const isCurrentPrivacyConsentLoad = (
	epoch: number,
	uid: string,
	currentUid: string | null,
) => epoch === privacyConsentEpoch && currentUid === uid;
