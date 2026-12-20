import PulsingLogo from "@/components/shared/PulsingLogo";
import { useAuthStore } from "@/stores/authStore";
import React from "react";
import {
	ActivityIndicator,
	ImageSourcePropType,
	Text,
	TouchableOpacity,
	View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import SibklText from "../../assets/images/sibkl-text-white.png";

const Page = () => {
	const personLoadFailed = useAuthStore((state) => state.personLoadFailed);
	const retryPersonLoad = useAuthStore((state) => state.retryPersonLoad);
	const signOut = useAuthStore((state) => state.signOut);
	const isLoading = useAuthStore((state) => state.isLoading);

	return (
		<SafeAreaView className="flex h-full w-full bg-red-700">
			<View className="w-full h-[85%] px-20 py-20 items-center justify-center">
				<PulsingLogo
					source={SibklText as ImageSourcePropType}
					className="w-full"
				/>
			</View>
			{personLoadFailed ? (
				<View className="px-8 pb-10 items-center">
					<Text className="text-white text-center text-base mb-4">
						We couldn&apos;t load your profile. Check your connection
						and try again.
					</Text>
					<TouchableOpacity
						className="bg-white px-6 py-3 rounded-[15px] mb-3"
						onPress={() => void retryPersonLoad()}
						disabled={isLoading}
						accessibilityRole="button"
					>
						<Text className="text-red-700 font-semibold">
							Try again
						</Text>
					</TouchableOpacity>
					<TouchableOpacity
						onPress={() => void signOut()}
						accessibilityRole="button"
					>
						<Text className="text-white font-semibold">Sign out</Text>
					</TouchableOpacity>
				</View>
			) : (
				<ActivityIndicator color="white" size="small" />
			)}
		</SafeAreaView>
	);
};

export default Page;
