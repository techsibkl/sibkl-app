import DynamicFormField from "@/components/shared/DynamicFormField";
import SharedBody from "@/components/shared/SharedBody";
import SkeletonPeopleRow from "@/components/shared/Skeleton/SkeletonPeopleRow";
import { DEFAULT_PERSON_COLUMNS } from "@/constants/const_person";
import { useSinglePersonQuery } from "@/hooks/People/usePeopleQuery";
import { updatePeople } from "@/services/Person/person.service";
import { Person } from "@/services/Person/person.type";
import { useAuthStore } from "@/stores/authStore";
import { useClaimStore } from "@/stores/claimStore";
import { useSignUpStore } from "@/stores/signUpStore";
import { SectionEnum } from "@/types/TableField.type";
import { formatPhone } from "@/utils/helper";
import {
	getAgeGroup,
	getInitials,
	validateCompleteProfile,
} from "@/utils/helper_profile";
import { useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import {
	ActivityIndicator,
	KeyboardAvoidingView,
	Platform,
	Text,
	TouchableOpacity,
	View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

export type ProfileFormData = Partial<Person>;

const completeProfileFields = DEFAULT_PERSON_COLUMNS.filter(
	(f) => f.completeProfileOnly === true,
);

const groupedCompleteProfileFields = completeProfileFields.reduce(
	(acc, field) => {
		if (!field.section || field.section == SectionEnum.NONE) return acc;
		const section = field.section;
		if (!acc[section]) acc[section] = [];
		acc[section].push(field);
		return acc;
	},
	{} as Record<string, typeof completeProfileFields>,
);

const Page = () => {
	const { pendingSignUp } = useSignUpStore();
	const authStore = useAuthStore();
	const { signUp, user: appUser, personLoadFailed } = authStore;
	const { selectedProfile } = useClaimStore();
	const { bottom } = useSafeAreaInsets();
	const { claimedPeopleId } = useLocalSearchParams();
	const routeClaimedPeopleId = Array.isArray(claimedPeopleId)
		? claimedPeopleId[0]
		: claimedPeopleId;
	const claimedPeopleIdNumber = routeClaimedPeopleId
		? Number(routeClaimedPeopleId)
		: undefined;
	const activeClaimedPeopleId =
		selectedProfile?.id ??
		(Number.isFinite(claimedPeopleIdNumber)
			? claimedPeopleIdNumber
			: undefined);
	const {
		data: selectedPerson,
		isPending,
		isError,
		isFetching,
		refetch,
	} = useSinglePersonQuery(activeClaimedPeopleId ?? -1);
	const claimLoadAttempts = useRef(0);
	const profileEmail =
		pendingSignUp?.email ||
		appUser?.email ||
		authStore.firebaseUser?.email ||
		"";
	const [submitAttempted, setSubmitAttempted] = useState(false);

	const {
		control,
		handleSubmit,
		reset,
		getValues,
		setValue,
		watch,
		setError,
		clearErrors,
		formState: { errors, isSubmitting },
	} = useForm<ProfileFormData>({
		defaultValues: {
			full_legal_name: "",
			email: profileEmail,
			phone: "",
			birth_date: null,
			age: undefined,
			age_group: null,
		},
	});

	useEffect(() => {
		if (selectedPerson) {
			const profileData = completeProfileFields.reduce((acc, field) => {
				if (field.key in selectedPerson) {
					acc[field.key] = selectedPerson[field.key];
				}
				return acc;
			}, {} as ProfileFormData);
			reset(profileData);
		}
	}, [selectedPerson, reset]);

	useEffect(() => {
		if (!selectedPerson && profileEmail && !getValues("email")) {
			setValue("email", profileEmail);
		}
	}, [getValues, profileEmail, selectedPerson, setValue]);

	// Claiming links the Firebase user after this screen can already be open.
	// The first read often 404s, and that result is not retried. Keep trying
	// until the link is visible, and never show the blank form in between.
	useEffect(() => {
		if (!activeClaimedPeopleId || !isError || isFetching) return;
		if (claimLoadAttempts.current >= 8) return;
		const timer = setTimeout(() => {
			claimLoadAttempts.current += 1;
			void refetch();
		}, 500);
		return () => clearTimeout(timer);
	}, [activeClaimedPeopleId, isError, isFetching, refetch]);

	const onSubmit = async (data: ProfileFormData) => {
		if (personLoadFailed) return;
		clearErrors();
		setSubmitAttempted(true);

		// Normalise phone before validation so formatting (country code, strip dashes)
		// is applied even if the user submits without blurring the field first.
		const normalisedData: ProfileFormData = {
			...data,
			phone: data.phone ? formatPhone(data.phone) : data.phone,
		};

		const validationErrors = validateCompleteProfile(normalisedData);

		if (Object.keys(validationErrors).length > 0) {
			Object.entries(validationErrors).forEach(([field, message]) => {
				setError(field, { type: "manual", message });
			});
			Toast.show({
				type: "error",
				text1Style: { fontSize: 16, fontWeight: "bold" },
				text1: "Please enter valid input",
			});
			return;
		}

		if (activeClaimedPeopleId) {
			try {
				const response = await updatePeople({
					id: activeClaimedPeopleId,
					...normalisedData,
				});
				if (response.success) {
					Toast.show({
						type: "success",
						text1: "Profile updated!",
					});
					authStore.init();
				} else {
					Toast.show({
						type: "error",
						text1: "Failed to update profile",
						text2: response.message ?? "Please try again.",
					});
				}
			} catch (error) {
				console.error("Error updating person profile:", error);
				Toast.show({
					type: "error",
					text1: "Something went wrong",
					text2: "Please try again.",
				});
			}
		} else {
			const user = await signUp(normalisedData);
			if (!user) {
				console.error("Something went wrong signing up");
				Toast.show({
					type: "error",
					text1: "Sign up failed",
					text2: "Please try again.",
				});
				return;
			}
			authStore.init();
		}
	};

	const handleFieldUpdate = (key: string, value: any) => {
		setValue(key, value);

		if (key === "age") {
			const parsed = parseInt(value);
			setValue("birth_date", null);
			setValue("age_group", getAgeGroup(isNaN(parsed) ? 0 : parsed));
		}

		if (key === "age_group" && value) {
			setValue("birth_date", null);
			setValue("age", 0);
		}

		if (key === "birth_date" && value) {
			const birthDateObj = new Date(value);
			const today = new Date();
			let calculatedAge =
				today.getFullYear() - birthDateObj.getFullYear();
			const hasHadBirthdayThisYear =
				today.getMonth() > birthDateObj.getMonth() ||
				(today.getMonth() === birthDateObj.getMonth() &&
					today.getDate() >= birthDateObj.getDate());
			if (!hasHadBirthdayThisYear) calculatedAge--;

			setValue("age", calculatedAge);
			setValue("age_group", getAgeGroup(calculatedAge));
		}

		if (!submitAttempted) return;
		const currentData = getValues();
		const validationErrors = validateCompleteProfile(currentData);
		if (validationErrors[key]) {
			setError(key as any, {
				type: "manual",
				message: validationErrors[key],
			});
		} else {
			clearErrors(key as any);
		}
	};

	const handleFieldComplete = (key: string, value: any) => {
		if (key === "phone") {
			setValue(key, formatPhone(value));
		}
	};

	const fullName = watch("full_legal_name");
	const REQUIRED_FIELDS = ["full_legal_name", "email", "phone"];
	const claimLoadStillRetrying =
		!!activeClaimedPeopleId &&
		!selectedPerson &&
		(isFetching || (isError && claimLoadAttempts.current < 8));
	if (personLoadFailed) {
		return (
			<SharedBody>
				<View className="flex-1 items-center justify-center px-6">
					<Text className="text-text text-center text-base mb-4">
						We couldn&apos;t load your profile. Try again before
						saving so an existing record is not overwritten.
					</Text>
					<TouchableOpacity
						className="bg-primary-600 px-6 py-3 rounded-[15px]"
						onPress={() => {
							void authStore.retryPersonLoad();
						}}
						accessibilityRole="button"
					>
						<Text className="text-white font-semibold">
							Try again
						</Text>
					</TouchableOpacity>
				</View>
			</SharedBody>
		);
	}
	if (isPending || claimLoadStillRetrying) {
		return (
			<SharedBody>
				<SkeletonPeopleRow />
			</SharedBody>
		);
	}

	if (activeClaimedPeopleId && isError && !selectedPerson) {
		return (
			<SharedBody>
				<View className="flex-1 items-center justify-center px-6">
					<Text className="text-text text-center text-base mb-4">
						We couldn&apos;t load this profile yet. Try again
						before saving so the details already on file are kept.
					</Text>
					<TouchableOpacity
						className="bg-primary-600 px-6 py-3 rounded-[15px]"
						onPress={() => {
							claimLoadAttempts.current = 0;
							void refetch();
						}}
						accessibilityRole="button"
					>
						<Text className="text-white font-semibold">
							Try again
						</Text>
					</TouchableOpacity>
				</View>
			</SharedBody>
		);
	}

	return (
		<KeyboardAvoidingView
			behavior={Platform.OS === "ios" ? "padding" : "height"}
			className="flex-1"
		>
			<KeyboardAwareScrollView
				className="flex-1 bg-background relative"
				enableOnAndroid={true}
				extraScrollHeight={60}
				keyboardShouldPersistTaps="handled"
				contentContainerStyle={{ flexGrow: 1 }}
			>
				<SharedBody>
					<View className="items-center my-6">
						<View className="w-20 h-20 rounded-full bg-gray-200 items-center justify-center mb-4">
							<Text className="text-lg font-bold">
								{getInitials(fullName)}
							</Text>
						</View>
						<Text className="text-2xl font-bold text-text">
							{fullName ? `Welcome, ${fullName}!` : "Welcome!"}
						</Text>
						<Text className="text-text-secondary mt-1 text-center">
							You&apos;re almost there!!
						</Text>
					</View>

					<View
						className="px-5 pt-4"
						style={{ paddingBottom: bottom + 80 }}
					>
						{Object.entries(groupedCompleteProfileFields).map(
							([section, fields]) => (
								<View key={section} className="mb-12">
									<View className="gap-y-6">
										{fields.map((field) => (
											<DynamicFormField
												key={field.key}
												field={field}
												control={control}
												errors={errors}
												onFieldUpdate={
													handleFieldUpdate
												}
												onFieldComplete={
													handleFieldComplete
												}
												disabled={field.key === "email"}
												placeholder={
													REQUIRED_FIELDS.includes(
														field.key,
													)
														? `${field.header}`
														: `${field.header} (Optional)`
												}
											/>
										))}
									</View>
								</View>
							),
						)}
					</View>
				</SharedBody>
			</KeyboardAwareScrollView>

			<TouchableOpacity
				className="absolute bottom-0 w-full items-center justify-center bg-primary-600"
				style={{ paddingBottom: bottom + 16, paddingTop: 16 }}
				onPress={handleSubmit(onSubmit)}
				disabled={isSubmitting}
			>
				{isSubmitting ? (
					<ActivityIndicator color="white" />
				) : (
					<Text className="text-white text-center text-lg font-semibold">
						Submit
					</Text>
				)}
			</TouchableOpacity>
		</KeyboardAvoidingView>
	);
};

export default Page;
