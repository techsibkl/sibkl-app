import EmptyList from "@/components/Announcement/EmptyList";
import AttendanceTabContent from "@/components/Cells/Attendance/AttendanceTabContent";
import AddMembersSheet from "@/components/Cells/Profile/AddMembersSheet";
import MembersList from "@/components/Cells/Profile/MembersList";
import SearchMembersModal from "@/components/Cells/Profile/SearchMembersModal";
import HelpDialog from "@/components/shared/HelpDialog";
import SharedBody from "@/components/shared/SharedBody";
import SharedModal from "@/components/shared/SharedModal";
import SkeletonCellProfile from "@/components/shared/Skeleton/SkeletonCellProfile";
import { useCellAccess } from "@/hooks/Cell/useCellAccess";
import { useSingleCellQuery } from "@/hooks/Cell/useSingleCellQuery";
import { invalidateCellAttendanceQueries } from "@/hooks/CellAttendance/useCellAttendanceQuery";
import { useFeatureFlag } from "@/hooks/useFeatureFlag";
import { useThemeColors } from "@/hooks/useThemeColor";
import { Person } from "@/services/Person/person.type";
import { getInitials } from "@/utils/helper_profile";
import { BottomSheetModal, BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
	CalendarClockIcon,
	ScanQrCodeIcon,
	SearchIcon,
	UserPlusIcon,
} from "lucide-react-native";
import React, { useRef, useState } from "react";
import {
	Linking,
	RefreshControl,
	ScrollView,
	StatusBar,
	Text,
	TouchableOpacity,
	View,
} from "react-native";
import Toast from "react-native-toast-message";

const CellProfileScreen = () => {
	const router = useRouter();
	const { isDark } = useThemeColors();
	const { id } = useLocalSearchParams<{ id: string }>();
	const cellId = Number(id);
	const queryClient = useQueryClient();
	const cellAttendanceEnabled = useFeatureFlag("cellAttendance");
	const [activeTab, setActiveTab] = useState<
		"people" | "attendance" | "announcements"
	>("people");
	const [isRefreshing, setIsRefreshing] = useState(false);
	const [featureLockedVisible, setFeatureLockedVisible] = useState(false);
	const searchMembersSheetRef = useRef<BottomSheetModal>(null);
	const addMembersSheetRef = useRef<BottomSheetModal>(null);

	const {
		data: cell,
		isPending,
		isError,
		refetch,
	} = useSingleCellQuery(cellId);
	const {
		ability,
		isZoneLeaderOfCell,
		isCore,
		canManageCell,
		isLeader,
		canSelfCheckIn,
		canUpdateMembers,
	} = useCellAccess(cellId);

	const activeMemberCount =
		cell?.members?.filter((member: Person) => member.status === "ACTIVE")
			.length ?? 0;

	const showFeatureLocked = () => setFeatureLockedVisible(true);

	const handleOnRefresh = async () => {
		setIsRefreshing(true);
		try {
			await refetch();
			invalidateCellAttendanceQueries(queryClient, cellId);
		} catch (err) {
			console.error("Refresh error:", err);
		} finally {
			setIsRefreshing(false);
		}
	};

	if (isPending) {
		return (
			<SharedBody>
				<SkeletonCellProfile />
			</SharedBody>
		);
	}

	if (isError || !cell) {
		return (
			<SharedBody>
				<Text className="text-text text-center px-6 pt-10">
					Couldn't load this cell.
				</Text>
			</SharedBody>
		);
	}

	const cellProfileTabs = ["people", "attendance", "announcements"] as const;

	return (
		<SharedBody>
			<StatusBar
				className="bg-background"
				barStyle={isDark ? "light-content" : "dark-content"}
			/>
			<BottomSheetModalProvider>
				<ScrollView
					refreshControl={
						<RefreshControl
							refreshing={isRefreshing}
							onRefresh={handleOnRefresh}
							colors={["#d6361e"]}
							tintColor="#d6361e"
						/>
					}
				>
					<View className="items-center py-6">
						<View className="mb-4 w-24 h-24 rounded-full bg-gray-200 items-center justify-center">
							<Text className="text-2xl font-bold text-text">
								{getInitials(cell.cell_name ?? "")}
							</Text>
						</View>
						<Text className="text-text text-2xl font-bold text-center">
							{cell.cell_name}
						</Text>
						<Text className="text-text-secondary text-base">
							Cell • {activeMemberCount} member
							{activeMemberCount === 1 ? "" : "s"}
						</Text>
						{isLeader && (
							<TouchableOpacity
								onPress={() =>
									Linking.openURL(
										"https://sibklcms-prod.web.app/forms/cells/update/",
									)
								}
							>
								<Text className="text-blue-500 text-sm font-medium">
									Edit info
								</Text>
							</TouchableOpacity>
						)}
					</View>

					<View className="flex-row justify-center gap-2 w-full max-w-[90%] mx-6 mb-6">
						{canSelfCheckIn && (
							<TouchableOpacity
								onPress={() => {
									if (!cellAttendanceEnabled) {
										showFeatureLocked();
										return;
									}
									router.push({
										pathname: "/(app)/cells/scanner",
										params: { cell_id: String(cellId) },
									});
								}}
								className="bg-white min-w-[20%] px-4 h-20 rounded-2xl p-2 items-center justify-center flex-col gap-0.5"
							>
								<ScanQrCodeIcon
									size={25}
									color={
										cellAttendanceEnabled
											? "#1e40af"
											: "#9ca3af"
									}
								/>
								<Text
									className={`text-sm ${cellAttendanceEnabled ? "text-text" : "text-gray-400"}`}
								>
									Scan
								</Text>
							</TouchableOpacity>
						)}

						<TouchableOpacity
							onPress={() =>
								searchMembersSheetRef.current?.present()
							}
							className="bg-white min-w-[20%] px-4 h-20 rounded-2xl p-2 items-center justify-center flex-col gap-0.5"
						>
							<SearchIcon size={25} color="#1e40af" />
							<Text className="text-text text-sm">Search</Text>
						</TouchableOpacity>

						{canManageCell &&
							(isZoneLeaderOfCell ||
								isCore ||
								ability.can("read", "CellSession")) && (
								<TouchableOpacity
									onPress={() => {
										if (!cellAttendanceEnabled) {
											showFeatureLocked();
											return;
										}
										router.push({
											pathname: "/(app)/cells/sessions",
											params: { cell_id: String(cellId) },
										});
									}}
									className="bg-white min-w-[20%] px-4 h-20 rounded-2xl p-2 items-center justify-center flex-col gap-0.5"
								>
									<CalendarClockIcon
										size={25}
										color={
											cellAttendanceEnabled
												? "#1e40af"
												: "#9ca3af"
										}
									/>
									<Text
										className={`text-sm ${cellAttendanceEnabled ? "text-text" : "text-gray-400"}`}
									>
										Sessions
									</Text>
								</TouchableOpacity>
							)}

						{canUpdateMembers && (
							<TouchableOpacity
								onPress={() =>
									addMembersSheetRef.current?.present()
								}
								className="bg-white min-w-[20%] px-4 h-20 rounded-2xl p-2 items-center justify-center flex-col gap-0.5"
							>
								<UserPlusIcon size={25} color="#1e40af" />
								<Text className="text-text text-sm">Add</Text>
							</TouchableOpacity>
						)}
					</View>

					<View className="flex-row mx-6 mb-2">
						{cellProfileTabs.map((tab, index) => {
							const tabLocked =
								tab === "attendance" && !cellAttendanceEnabled;
							return (
								<TouchableOpacity
									key={tab}
									className={`flex-1 py-3 ${
										index === 0
											? "rounded-l-lg border border-border"
											: index ===
												  cellProfileTabs.length - 1
												? "rounded-r-lg border border-border"
												: " border-t border-b border-border"
									} ${
										tabLocked
											? "bg-gray-200"
											: activeTab === tab
												? "bg-background"
												: "bg-background-secondary"
									}`}
									onPress={() => {
										if (tabLocked) {
											showFeatureLocked();
											return;
										}
										setActiveTab(tab);
									}}
								>
									<Text
										className={`text-center text-sm text-nowrap font-medium ${
											tabLocked
												? "text-gray-400"
												: activeTab === tab
													? "text-text"
													: "text-text-secondary"
										}`}
									>
										{tab.charAt(0).toUpperCase() +
											tab.slice(1)}
									</Text>
								</TouchableOpacity>
							);
						})}
					</View>

					{activeTab === "people" && (
						<View className="px-2">
							<MembersList cellId={cellId} scrollable={false} />
						</View>
					)}
					{activeTab === "attendance" && (
						<AttendanceTabContent cellId={cellId} />
					)}
					{activeTab === "announcements" && <EmptyList />}
				</ScrollView>

				<SearchMembersModal
					ref={searchMembersSheetRef}
					cellId={cellId}
				/>
				<AddMembersSheet ref={addMembersSheetRef} cellId={cellId} />
			</BottomSheetModalProvider>
			<SharedModal
				visible={featureLockedVisible}
				onClose={() => setFeatureLockedVisible(false)}
			>
				<HelpDialog
					title="Feature not released yet"
					description="Please wait for the next update."
				/>
			</SharedModal>
			<Toast />
		</SharedBody>
	);
};

export default CellProfileScreen;
