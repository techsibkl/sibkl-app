import { FormField } from "@/components/shared/FormField";
import PulsingLogo from "@/components/shared/PulsingLogo";
import { fetchPersonById } from "@/services/Person/person.service";
import { useClaimStore } from "@/stores/claimStore";
import { useSignUpStore } from "@/stores/signUpStore";
import { apiEndpoints } from "@/utils/endpoints";
import { secureFetch } from "@/utils/secureFetch";
import {
	createUserWithEmailAndPassword,
	deleteUser,
	getAuth,
} from "@react-native-firebase/auth";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { Eye, EyeOff, Lock, Mail } from "lucide-react-native";
import React, { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import {
	ActivityIndicator,
	Alert,
	Dimensions,
	ImageSourcePropType,
	Text,
	TextInput,
	TouchableOpacity,
	View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import SibklText from "../../assets/images/sibkl-text-white.png";
import { inputPaddingComfort } from "@/constants/const_styles";

type signUpFormData = {
	email: string;
	password: string;
};

// Screen height stays put when the keyboard resizes the window, so the form
// can scroll instead of being clipped.
const screenHeight = Dimensions.get("screen").height;
const Page = () => {
	const [showPassword, setShowPassword] = useState(false);
	const passwordRef = useRef<TextInput>(null);

	const router = useRouter();
	const qc = useQueryClient();
	const { id } = useLocalSearchParams();
	const { selectedProfile, claimToken } = useClaimStore();
	const { pendingSignUp, setPendingSignUp } = useSignUpStore();
	const verifiedEmail = pendingSignUp?.email?.trim() ?? "";
	const personId = Number(Array.isArray(id) ? id[0] : id);
	const hasPerson = Number.isInteger(personId) && personId > 0;

	// A new account uses the verified email and cannot change it.
	// Claiming a profile that has no email of its own can still set one.
	const isEmailEditable = !!selectedProfile && !selectedProfile.email?.trim();

	const {
		control,
		handleSubmit,
		formState: { errors, isSubmitting },
	} = useForm<signUpFormData>({
		defaultValues: { email: verifiedEmail, password: "" },
	});

	const createUserAndGoToCompleteProfile = async (personId: number) => {
		const res = await secureFetch(
			apiEndpoints.users.createUserWithExistingPerson,
			{
				method: "POST",
				body: JSON.stringify({
					people_id: personId,
					...(claimToken ? { claim_token: claimToken } : {}),
				}),
			},
		);
		const json = await res.json();
		if (json.success) {
			// Same key as useSinglePersonQuery. A mismatch left the screen
			// on its own fetch, which can 404 until this link commits.
			await qc.prefetchQuery({
				queryKey: ["people", personId],
				queryFn: () => fetchPersonById(personId),
			});
			router.replace({
				pathname: "/(auth)/complete-profile",
				params: { claimedPeopleId: String(personId) },
			});
			return;
		}

		throw new Error(json.message || "Failed to link account.");
	};

	const onSubmit = async (data: signUpFormData) => {
		try {
			const email = data.email.trim();
			const password = data.password.trim();

			if (!email || !password) {
				Alert.alert("Error", "Email and password are required.");
				return;
			}

			await createUserWithEmailAndPassword(getAuth(), email, password);
			if (!hasPerson) {
				setPendingSignUp({
					email,
					password: "",
					phone: pendingSignUp?.phone,
				});
				router.replace("/(auth)/complete-profile");
				return;
			}
			try {
				await createUserAndGoToCompleteProfile(personId);
			} catch (linkError) {
				// Firebase user exists but the directory link did not commit.
				// Staying signed in routes to complete-profile without claim
				// context and can create a duplicate person on save.
				const firebaseUser = getAuth().currentUser;
				if (firebaseUser) {
					try {
						await deleteUser(firebaseUser);
					} catch (rollbackError) {
						console.error(
							"Failed to roll back Firebase user after claim link error:",
							rollbackError,
						);
					}
				}
				throw linkError;
			}
		} catch (err: any) {
			if (err.code === "auth/email-already-in-use") {
				Alert.alert(
					"Email Already In Use",
					"The email is already in use by another account. Try logging in instead.",
					[
						{ text: "Cancel", style: "cancel" },
						{
							text: "Sign In",
							onPress: () => router.replace("/sign-in"),
						},
					],
				);
				return;
			}
			Alert.alert("Error", err.message || "Failed to create account.");
		}
	};

	return (
		<KeyboardAwareScrollView
			className="flex-1 bg-red-700"
			enableOnAndroid={true}
			extraScrollHeight={40}
			keyboardShouldPersistTaps="handled"
			contentContainerStyle={{
				flexGrow: 1,
				minHeight: screenHeight,
			}}
		>
			<View
				className="bg-red-700"
				style={{ minHeight: screenHeight }}
			>
			<View className="items-center justify-center mt-16 py-[7rem]">
				<PulsingLogo
					source={SibklText as ImageSourcePropType}
					className="h-18"
				/>
			</View>
			<View className="flex-1 bg-background py-10 px-6 rounded-t-[30px]">
				<Text className="text-3xl font-bold text-gray-700 mb-2">
					{hasPerson ? "Claim Account" : "Create Account"}
				</Text>
				<Text className="font-regular text-gray-700 mb-8">
					You're almost there! Set a password for your verified email.
				</Text>

				<View className="gap-y-6">
					{/* Email input — read-only when verified via email, editable when via SMS */}
					<View className="ml-[-2px]">
						<FormField
							name="email"
							label={
								isEmailEditable
									? "Email Address"
									: "Claim Email (Verified)"
							}
							style="comfort"
							control={control}
							errors={errors}
							disabled={!isEmailEditable}
							keyboardType="email-address"
							rules={
								isEmailEditable
									? {
											required: "Email is required",
											pattern: {
												value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
												message:
													"Enter a valid email address",
											},
										}
									: undefined
							}
							icon={<Mail size={20} color="#6b7280" />}
						/>
						{isEmailEditable && selectedProfile ? (
							<Text className="text-xs text-text-secondary mt-1 ml-1">
								Your profile doesn&apos;t have an email. This
								starts as the email you verified. You can change
								it.
							</Text>
						) : null}
					</View>

					{/* Password input */}
					<View className="ml-[-2px]">
						<FormField
							name="password"
							label="Set Password"
							placeholder="New Password"
							ref={passwordRef}
							control={control}
							errors={errors}
							style="comfort"
							rules={{
								required: "Password is required",
								minLength: 6,
							}}
							secureTextEntry={!showPassword}
							icon={<Lock size={20} color="#6b7280" />}
							rightIcon={
								<TouchableOpacity
									onPress={() =>
										setShowPassword(!showPassword)
									}
								>
									{showPassword ? (
										<Eye size={20} color="#9ca3af" />
									) : (
										<EyeOff size={20} color="#9ca3af" />
									)}
								</TouchableOpacity>
							}
						/>
					</View>

					{/* Submit */}
					<TouchableOpacity
						className={`w-full py-4 rounded-[15px] items-center justify-center bg-primary-600`}
						onPress={handleSubmit(onSubmit)}
						disabled={isSubmitting}
					>
						{isSubmitting ? (
							<ActivityIndicator color="white" />
						) : (
							<Text className="text-lg text-white font-bold">
								Create Account
							</Text>
						)}
					</TouchableOpacity>

					{/* Sign in link */}
					<View className="items-center">
						<Text className="font-regular text-gray-600 text-sm">
							Already have an account?{" "}
							<Link href="/sign-in" asChild>
								<Text className="text-primary-600 font-semibold">
									Sign In
								</Text>
							</Link>
						</Text>
					</View>
				</View>
			</View>
			</View>
		</KeyboardAwareScrollView>
	);
};

export default Page;
