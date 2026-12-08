import PulsingLogo from "@/components/shared/PulsingLogo";
import { PhoneFormField } from "@/components/shared/PhoneFormField";
import { useSuggestUnclaimedMutation } from "@/hooks/People/useSuggestUnclaimedMutation";
import { sendPhoneOTP } from "@/services/OTP/otp.service";
import { useClaimStore } from "@/stores/claimStore";
import { useSignUpStore } from "@/stores/signUpStore";
import { formatPhone } from "@/utils/helper";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import {
	ActivityIndicator,
	Alert,
	ImageSourcePropType,
	Text,
	TouchableOpacity,
	View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import SibklText from "../../assets/images/sibkl-text-white.png";

type PhoneFormData = {
	phone: string;
};

const Page = () => {
	const router = useRouter();
	const claimToken = useClaimStore((state) => state.claimToken);
	const setVerificationChannel = useClaimStore(
		(state) => state.setVerificationChannel,
	);
	const setClaimSession = useClaimStore((state) => state.setClaimSession);
	const { pendingSignUp, setPendingSignUp } = useSignUpStore();
	const suggestUnclaimed = useSuggestUnclaimedMutation();
	const [skipping, setSkipping] = useState(false);
	const email = pendingSignUp?.email?.trim() ?? "";
	const {
		control,
		handleSubmit,
		formState: { errors, isSubmitting },
	} = useForm<PhoneFormData>({
		defaultValues: { phone: "" },
	});

	useEffect(() => {
		if (!claimToken || !email) {
			router.replace("/(auth)/sign-up");
		}
	}, [claimToken, email, router]);

	const onSubmit = async (data: PhoneFormData) => {
		const phone = formatPhone(data.phone);
		if (!phone || !claimToken) {
			Alert.alert(
				"Enter a phone",
				"Enter the mobile number on your profile.",
			);
			return;
		}

		try {
			const result = await sendPhoneOTP(phone, claimToken);
			if (!result.success) {
				Alert.alert(
					"Error",
					result.message || "Failed to send verification code.",
				);
				return;
			}

			setPendingSignUp({ email, password: "", phone });
			setVerificationChannel("sms");
			router.push("/(auth)/verify-otp");
		} catch (err: any) {
			Alert.alert(
				"Error",
				err.message || "Failed to send verification code.",
			);
		}
	};

	const handleContinueWithoutPhone = async () => {
		if (!claimToken || !email || skipping || isSubmitting) return;

		setPendingSignUp({ email, password: "" });
		setClaimSession(claimToken, null, "email");
		setSkipping(true);
		try {
			const suggestions = await suggestUnclaimed.mutateAsync(claimToken);
			setClaimSession(claimToken, suggestions, "email");
			router.replace(
				suggestions.length === 0
					? "/(auth)/claim-set-password"
					: "/(auth)/suggest-profile",
			);
		} catch {
			setClaimSession(claimToken, null, "email");
			router.replace("/(auth)/suggest-profile");
		} finally {
			setSkipping(false);
		}
	};

	if (!claimToken || !email) return null;

	return (
		<KeyboardAwareScrollView
			className="flex-1 bg-red-700"
			enableOnAndroid={true}
			extraScrollHeight={5}
			keyboardShouldPersistTaps="handled"
			contentContainerStyle={{ flexGrow: 1 }}
		>
			<View className="items-center justify-center mt-16 py-[7rem]">
				<PulsingLogo
					source={SibklText as ImageSourcePropType}
					className="h-18"
				/>
			</View>
			<View className="bg-background py-10 px-6 rounded-t-[30px] h-full">
				<Text className="text-3xl font-bold text-gray-700 mb-2">
					Create Account
				</Text>
				<Text className="font-regular text-gray-700 mb-6">
					Enter your phone number. You'll receive a code to verify
					your phone number.
				</Text>

				<View className="gap-y-6">
					<PhoneFormField
						name="phone"
						label="Phone"
						control={control}
						errors={errors}
						placeholder="Mobile number"
						rules={{
							required: "Phone is required",
							validate: (value: string) => {
								const formatted = formatPhone(value);
								return (
									(formatted.length >= 10 &&
										formatted.length <= 15) ||
									"Enter a valid phone number"
								);
							},
						}}
					/>

					<TouchableOpacity
						className="w-full py-4 rounded-[15px] items-center justify-center bg-primary-600"
						onPress={handleSubmit(onSubmit)}
						disabled={isSubmitting}
						accessibilityRole="button"
					>
						{isSubmitting ? (
							<ActivityIndicator color="white" />
						) : (
							<Text className="text-lg text-white font-bold">
								Verify phone
							</Text>
						)}
					</TouchableOpacity>

					<TouchableOpacity
						onPress={handleContinueWithoutPhone}
						disabled={skipping || isSubmitting}
						className="items-center"
						accessibilityRole="button"
					>
						{skipping ? (
							<Text className="text-sm text-gray-600 font-semibold">
								Skipping phone verification...
							</Text>
						) : (
							<Text className="text-sm text-blue-500 font-semibold">
								Continue without phone
							</Text>
						)}
					</TouchableOpacity>
				</View>
			</View>
		</KeyboardAwareScrollView>
	);
};

export default Page;
