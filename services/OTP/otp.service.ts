import { apiEndpoints } from "@/utils/endpoints";
import { secureFetch } from "@/utils/secureFetch";
import { ReturnVal } from "@/utils/types/returnVal.types";

/**
 * Send OTP via Twilio Verify SMS to the phone number on the person record.
 * Used for claim-account-by-phone flow.
 */
export const sendSmsOTP = async (personId: number): Promise<ReturnVal> => {
	try {
		const response = await secureFetch(
			apiEndpoints.otp.sendSms,
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ person_id: personId }),
			},
			{ allowUnauthenticated: true },
		);
		return response.json();
	} catch (error) {
		console.error("sendSmsOTP error:", error);
		return { success: false, message: "Failed to send SMS OTP." };
	}
};

/**
 * Verify the SMS OTP code via Twilio Verify.
 * Returns { success, data: { email } } on success so the app can create a Firebase account.
 */
export const verifySmsOTP = async (
	personId: number,
	otpCode: string,
): Promise<ReturnVal> => {
	try {
		const response = await secureFetch(
			apiEndpoints.otp.verifySms,
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ person_id: personId, otpCode }),
			},
			{ allowUnauthenticated: true },
		);
		return response.json();
	} catch (error) {
		console.error("verifySmsOTP error:", error);
		return { success: false, message: "Failed to verify SMS OTP." };
	}
};

/** Returned by otp/create when Firebase already has this email. No OTP is sent. */
export const EMAIL_ALREADY_REGISTERED = "EMAIL_ALREADY_REGISTERED";

export const sendPhoneOTP = async (
	phone: string,
	claimToken: string,
): Promise<ReturnVal> => {
	try {
		const response = await secureFetch(
			`${apiEndpoints.otp.create}`,
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ phone, claim_token: claimToken }),
			},
			{ allowUnauthenticated: true },
		);
		return response.json();
	} catch (error) {
		console.error(error);
		return {
			success: false,
			message: "Failed to send verification code.",
		};
	}
};

export const verifyPhoneOTP = async (
	phone: string,
	otpCode: string,
	claimToken: string,
): Promise<ReturnVal> => {
	try {
		const response = await secureFetch(
			`${apiEndpoints.otp.verify}`,
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					phone,
					otpCode,
					claim_token: claimToken,
				}),
			},
			{ allowUnauthenticated: true },
		);
		return response.json();
	} catch (error) {
		console.error(error);
		return {
			success: false,
			message: "Internal Server Error. Verification failed.",
		};
	}
};

export const sendEmailOTP = async (
	personid: number | null,
	email: string | null,
): Promise<ReturnVal> => {
	try {
		let payload = {};
		if (personid && !email) {
			payload = {
				person_id: personid,
			};
		}
		if (!personid && email) {
			payload = {
				email: email,
			};
		}

		const response = await secureFetch(
			`${apiEndpoints.otp.create}`,
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify(payload),
			},
			{ allowUnauthenticated: true },
		);
		const json: ReturnVal = await response.json();
		return json;
	} catch (error) {
		console.error(error);
		return {
			success: false,
			message: "Failed to send verification code.",
		};
	}
};

export const verifyOTP = async (
	personid: number | null,
	email: string | null,
	otpCode: string,
): Promise<ReturnVal> => {
	try {
		let payload = {};
		if (personid && !email) {
			payload = {
				person_id: personid,
				otpCode: otpCode,
			};
		}
		if (!personid && email) {
			payload = {
				email: email,
				otpCode: otpCode,
			};
		}

		console.log("verifyOTP payload", payload);

		const response = await secureFetch(
			`${apiEndpoints.otp.verify}`,
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify(payload),
			},
			{ allowUnauthenticated: true },
		);
		const json = await response.json();
		return json;
	} catch (error) {
		console.error(error);
		return {
			success: false,
			message: "Internal Server Error. Verification failed.",
		};
	}
};
