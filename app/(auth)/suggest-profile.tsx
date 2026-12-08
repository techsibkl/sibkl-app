import SharedBody from "@/components/shared/SharedBody";
import { useSuggestUnclaimedMutation } from "@/hooks/People/useSuggestUnclaimedMutation";
import { UnclaimedSuggestion } from "@/services/Person/person.type";
import { useClaimStore } from "@/stores/claimStore";
import { useSignUpStore } from "@/stores/signUpStore";
import { useRouter } from "expo-router";
import React, { useEffect } from "react";
import {
	ActivityIndicator,
	Alert,
	Text,
	TouchableOpacity,
	View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";

const Page = () => {
	const router = useRouter();
	const {
		claimToken,
		suggestions,
		setSelectedProfile,
		setVerificationChannel,
		setClaimSession,
	} = useClaimStore();
	const { pendingSignUp } = useSignUpStore();
	const suggestUnclaimed = useSuggestUnclaimedMutation();

	const email = pendingSignUp?.email?.trim() ?? "";
	const matches = suggestions ?? [];
	const showingMatches = suggestions !== null && matches.length > 0;
	const title = suggestions === null ? "Profile lookup" : "Is this you?";
	const description =
		suggestions === null
			? "We verified your email and phone, but the profile lookup did not finish."
			: showingMatches
				? `We found ${matches.length === 1 ? "a profile" : "profiles"} that match your email or phone.`
				: "No existing profile matched your email or phone.";

	useEffect(() => {
		if (!claimToken || !email) {
			router.replace("/(auth)/sign-up");
		}
	}, [claimToken, email, router]);

	const handleRetry = async () => {
		if (!claimToken) return;
		try {
			const next = await suggestUnclaimed.mutateAsync(claimToken);
			setClaimSession(claimToken, next);
		} catch (err: any) {
			Alert.alert(
				"Error",
				err?.message || "Could not look up profiles. Please try again.",
			);
		}
	};

	const handleAccept = (item: UnclaimedSuggestion) => {
		Alert.alert(
			"Claim this profile?",
			`Continue as ${item.full_legal_name}?`,
			[
				{ text: "Cancel", style: "cancel" },
				{
					text: "Continue",
					onPress: () => {
						const profileEmail = item.email?.trim() ?? "";
						setSelectedProfile({
							id: item.id,
							full_legal_name: item.full_legal_name,
							email: profileEmail,
							phone:
								item.phone?.trim() ||
								pendingSignUp?.phone ||
								"",
						});
						setVerificationChannel(profileEmail ? "email" : "sms");
						router.push(`/(auth)/claim-set-password?id=${item.id}`);
					},
				},
			],
		);
	};

	const handleCreateNewAccount = () => {
		setSelectedProfile(null);
		router.push("/(auth)/claim-set-password");
	};

	if (!claimToken || !email) {
		return null;
	}

	return (
		<SharedBody>
			<KeyboardAwareScrollView
				className="flex-1 bg-background p-6"
				style={{ paddingBottom: 60 }}
				enableOnAndroid={true}
				extraScrollHeight={5}
				keyboardShouldPersistTaps="handled"
				contentContainerStyle={{ flexGrow: 1 }}
			>
				<Text className="text-2xl font-bold text-text">{title}</Text>
				<Text className="font-regular text-text-secondary">
					{description}
				</Text>

				{suggestions === null ? (
					<TouchableOpacity
						className="w-full py-4 rounded-[15px] items-center justify-center bg-primary-600"
						onPress={handleRetry}
						disabled={suggestUnclaimed.isPending}
						accessibilityRole="button"
					>
						{suggestUnclaimed.isPending ? (
							<ActivityIndicator color="white" />
						) : (
							<Text className="text-lg text-white font-bold">
								Try again
							</Text>
						)}
					</TouchableOpacity>
				) : null}

				<View className="mt-4 pb-20 gap-y-4">
					{showingMatches
						? matches.map((item) => {
								const emailMatch =
									item.matches?.includes("email");
								const phoneMatch =
									item.matches?.includes("phone");
								const borderClass = emailMatch
									? "border-green-600"
									: "border-blue-600";
								return (
									<TouchableOpacity
										key={item.id}
										className={`bg-card rounded-2xl p-4 border-2 gap-y-2 ${borderClass}`}
										onPress={() => handleAccept(item)}
										accessibilityRole="button"
										accessibilityLabel={`Claim profile ${item.full_legal_name}`}
									>
										<Text className="font-semibold text-lg text-text">
											{item.full_legal_name}
										</Text>
										<Text className="text-text-secondary">
											{item.email?.trim() || "No email"}
										</Text>
										<Text className="text-text-secondary">
											{item.phone?.trim() || "No phone"}
										</Text>
										<View className="flex-row gap-2 mt-1">
											{emailMatch ? (
												<Text className="text-xs font-semibold text-green-800 bg-green-100 px-2 py-1 rounded-full">
													Email match
												</Text>
											) : null}
											{phoneMatch ? (
												<Text className="text-xs font-semibold text-blue-800 bg-blue-100 px-2 py-1 rounded-full">
													Phone match
												</Text>
											) : null}
										</View>
									</TouchableOpacity>
								);
							})
						: null}

					{suggestions !== null ? (
						<>
							<View className="flex-row items-center gap-x-3 my-2">
								<View className="flex-1 h-px bg-border" />
								<Text className="text-text-secondary">or</Text>
								<View className="flex-1 h-px bg-border" />
							</View>
							<TouchableOpacity
								className="w-full py-4 rounded-[15px] items-center justify-center bg-primary-600"
								onPress={handleCreateNewAccount}
								accessibilityRole="button"
							>
								<Text className="text-lg text-white font-bold">
									Create New Account
								</Text>
							</TouchableOpacity>
						</>
					) : null}
				</View>
			</KeyboardAwareScrollView>
		</SharedBody>
	);
};

export default Page;
