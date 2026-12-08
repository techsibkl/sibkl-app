import { PRIVACY_POLICY_URL } from "@/constants/privacyPolicy";
import { grantPrivacyConsent } from "@/services/Privacy/privacyConsent.service";
import { useAuthStore } from "@/stores/authStore";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
	Check,
	ChevronRight,
	ClipboardList,
	ShieldCheck,
	UserRound,
	Users,
	type LucideIcon,
} from "lucide-react-native";
import React, { useState } from "react";
import {
	ActivityIndicator,
	Platform,
	ScrollView,
	Text,
	TouchableOpacity,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

const HIGHLIGHTS: { icon: LucideIcon; title: string; subtitle: string }[] = [
	{
		icon: UserRound,
		title: "What we collect",
		subtitle: "Name, contact details, and church details, etc.",
	},
	{
		icon: ClipboardList,
		title: "Why we use it",
		subtitle:
			"For you to access features, pastoral care, to monitor the health of the church, ministries etc.",
	},
	{
		icon: Users,
		title: "Who can see it",
		subtitle:
			"Staff and leaders only for the people they are responsible for under their leadership.",
	},
];

export default function PrivacyConsentScreen() {
	const insets = useSafeAreaInsets();
	const router = useRouter();
	const { firebaseUser, privacyConsentError, loadPrivacyConsent, signOut } =
		useAuthStore();
	const [agreed, setAgreed] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const email = firebaseUser?.email ?? "";

	const onAgree = async () => {
		if (submitting || !agreed) return;
		setSubmitting(true);
		try {
			const status = await grantPrivacyConsent(Platform.OS);
			useAuthStore.setState({
				privacyConsent: "accepted",
				privacyConsentEmail: status.email,
				privacyConsentedAt:
					status.consented_at ?? new Date().toISOString(),
				privacyConsentError: null,
			});
			Toast.show({
				type: status.email_sent ? "success" : "error",
				text1: status.email_sent
					? "Confirmation sent"
					: "Confirmation email was not sent",
				text2: status.email_sent
					? `Sent to ${status.email ?? email}`
					: "Your agreement is still recorded.",
			});
		} catch (error) {
			Toast.show({
				type: "error",
				text1: "Agreement was not saved",
				text2:
					error instanceof Error
						? error.message
						: "Please try again.",
			});
			setSubmitting(false);
		}
	};

	const onDecline = async () => {
		await signOut();
		router.replace("/(auth)/sign-in");
	};

	const openFullAgreement = async () => {
		try {
			await WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL);
		} catch {
			Toast.show({
				type: "error",
				text1: "Could not open the notice",
				text2: "Check your connection and try again.",
			});
		}
	};

	return (
		<View
			className="flex-1 bg-background"
			style={{ paddingTop: insets.top }}
		>
			<ScrollView
				className="flex-1"
				contentContainerStyle={{
					paddingHorizontal: 20,
					paddingTop: 32,
					paddingBottom: 24,
				}}
				showsVerticalScrollIndicator={false}
			>
				<View className="items-center mb-8">
					<View className="w-16 h-16 rounded-full bg-blue-50 items-center justify-center mb-4">
						<ShieldCheck size={30} color="#2563eb" />
					</View>
					<Text className="text-2xl font-bold text-gray-900">
						Privacy Agreement
					</Text>
					{email ? (
						<Text className="text-sm text-gray-500 text-center mt-2 leading-5">
							This agreement is recorded for {email}.
						</Text>
					) : null}
				</View>

				{privacyConsentError ? (
					<View className="mb-4 p-3 rounded-2xl bg-blue-50">
						<Text className="text-gray-700 text-sm mb-2">
							{privacyConsentError}
						</Text>
						<TouchableOpacity
							onPress={() => void loadPrivacyConsent()}
						>
							<Text className="text-blue-600 font-semibold">
								Try again
							</Text>
						</TouchableOpacity>
					</View>
				) : null}

				<View className="bg-white rounded-2xl border border-gray-100 shadow-sm px-4">
					{HIGHLIGHTS.map((item, index) => {
						const Icon = item.icon;
						const isLast = index === HIGHLIGHTS.length - 1;
						return (
							<View
								key={item.title}
								className={`flex-row items-start py-4 ${
									isLast ? "" : "border-b border-gray-100"
								}`}
							>
								<View className="w-10 h-10 rounded-full bg-blue-50 items-center justify-center mr-3">
									<Icon size={18} color="#2563eb" />
								</View>
								<View className="flex-1">
									<Text className="text-base font-semibold text-gray-900">
										{item.title}
									</Text>
									<Text className="text-sm text-gray-500 leading-5 mt-0.5">
										{item.subtitle}
									</Text>
								</View>
							</View>
						);
					})}
				</View>

				<View className="bg-white rounded-2xl border border-gray-100 shadow-sm mt-4 overflow-hidden">
					<TouchableOpacity
						className="flex-row items-center px-4 py-4"
						onPress={() => void openFullAgreement()}
						activeOpacity={0.7}
					>
						<View className="flex-1">
							<Text className="text-base font-semibold text-gray-900">
								Read full agreement
							</Text>
							<Text className="text-sm text-gray-500 mt-0.5">
								Open the full privacy policy
							</Text>
						</View>
						<ChevronRight size={20} color="#9ca3af" />
					</TouchableOpacity>
					<TouchableOpacity
						className="flex-row items-start px-4 py-4 border-t border-gray-100"
						onPress={() => setAgreed((value) => !value)}
						activeOpacity={0.7}
						disabled={submitting}
					>
						<View
							className={`w-5 h-5 rounded border-2 items-center justify-center mt-0.5 mr-3 ${
								agreed
									? "bg-blue-600 border-blue-600"
									: "border-gray-300"
							}`}
						>
							{agreed ? (
								<Check
									size={14}
									color="#ffffff"
									strokeWidth={3}
								/>
							) : null}
						</View>
						<Text className="flex-1 text-sm text-gray-700 leading-5">
							By checking this box, I have read and agree to the
							full SIBKL App's privacy policy.
						</Text>
					</TouchableOpacity>
				</View>
			</ScrollView>

			<View
				className="px-5 pt-3 border-t border-gray-100 bg-background"
				style={{ paddingBottom: Math.max(insets.bottom, 16) }}
			>
				<TouchableOpacity
					className={`rounded-2xl py-4 items-center ${
						agreed ? "bg-blue-600" : "bg-gray-200"
					}`}
					disabled={!agreed || submitting}
					onPress={() => void onAgree()}
				>
					{submitting ? (
						<ActivityIndicator color="#ffffff" />
					) : (
						<Text
							className={`font-semibold text-base ${
								agreed ? "text-white" : "text-gray-400"
							}`}
						>
							Agree
						</Text>
					)}
				</TouchableOpacity>
				<TouchableOpacity
					className="py-4 items-center"
					onPress={() => void onDecline()}
					disabled={submitting}
				>
					<Text className="text-red-600 font-semibold">
						Decline and sign out
					</Text>
				</TouchableOpacity>
			</View>
		</View>
	);
}
