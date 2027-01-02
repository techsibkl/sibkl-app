import {
	invalidateCellRoster,
	patchCellMemberStatus,
	useCellAccess,
} from "@/hooks/Cell/useCellAccess";
import { updateMemberStatus } from "@/services/Cell/cell.service";
import { Person } from "@/services/Person/person.type";
import { canDeleteCellMember } from "@/utils/casl/helper";
import { myToast } from "@/utils/helper";
import { getInitials } from "@/utils/helper_profile";
import { subject } from "@casl/ability";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Crown, Shield, StarIcon, X } from "lucide-react-native";
import React, { useState } from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import Toast from "react-native-toast-message";
import MemberActionSheet from "./MemberActionSheet";

type MemberRowProps = {
	member: Person;
	cellId: number;
};

const MemberRow = ({ member, cellId }: MemberRowProps) => {
	const queryClient = useQueryClient();
	const { ability, personId, isLeader, canUpdateMembers, cell } =
		useCellAccess(cellId);
	const [modalVisible, setModalVisible] = useState(false);
	const [isUpdating, setIsUpdating] = useState(false);

	const memberStatus = member.status || member.member_status || "ACTIVE";
	const isCurrentUser = personId != null && member.id === personId;
	const canRemoveThisMember = canDeleteCellMember(
		ability,
		cellId,
		member,
		cell?.district_id,
	);
	const canOpenMemberSheet =
		isLeader ||
		canRemoveThisMember ||
		ability.can(
			"update",
			subject("CellMembers", { cell_ids: cellId }),
		);

	const handleMemberPress = () => {
		if (isCurrentUser || !canOpenMemberSheet) return;
		setModalVisible(true);
	};

	const changeStatus = async (status: "ACTIVE" | "REJECTED") => {
		const accepted = status === "ACTIVE";
		try {
			setIsUpdating(true);
			await updateMemberStatus(cellId, member.id, status);
			patchCellMemberStatus(queryClient, cellId, member.id, status);
			invalidateCellRoster(queryClient, cellId, personId);
			Toast.show(
				myToast({
					success: true,
					message: accepted
						? `${member.full_legal_name} has been accepted`
						: `${member.full_legal_name} has been rejected`,
				}),
			);
		} catch (err: any) {
			Toast.show(
				myToast({
					success: false,
					message:
						err?.message ||
						(accepted
							? "Failed to accept member"
							: "Failed to reject member"),
				}),
			);
		} finally {
			setIsUpdating(false);
		}
	};

	return (
		<>
			<TouchableOpacity
				onPress={handleMemberPress}
				disabled={isCurrentUser || !canOpenMemberSheet}
				activeOpacity={isCurrentUser || !canOpenMemberSheet ? 1 : 0.6}
			>
				<View className="flex-col px-4 py-4 border-b border-border-secondary">
					<View className="flex-row items-center gap-x-3">
						<View className="w-11 h-11 rounded-full bg-gray-200 items-center justify-center">
							<Text className="text-sm font-bold text-text">
								{getInitials(member.full_legal_name)}
							</Text>
						</View>

						<View className="flex-1 gap-y-1">
							<View className="flex-row items-center gap-1">
								<Text
									className="text-text font-semibold"
									numberOfLines={1}
								>
									{member.full_legal_name}{" "}
									{isCurrentUser ? "(You)" : ""}
								</Text>
							</View>
							<View className="flex-row items-center gap-1">
								<Text
									className="text-text-secondary text-sm"
									numberOfLines={1}
								>
									{member.phone ?? "-"}
								</Text>
							</View>
						</View>

						<View className="shrink-0 items-end gap-1">
							{!!member.is_cell_leader && (
								<View className="bg-blue-100 px-2 py-0.5 rounded-full flex-row items-center gap-0.5">
									<Crown size={12} color="#1e40af" />
									<Text className="text-xs font-semibold text-blue-700">
										Leader
									</Text>
								</View>
							)}
							{!!member.is_zone_leader && (
								<View className="bg-violet-100 px-2 py-0.5 rounded-full flex-row items-center gap-0.5">
									<Shield size={12} color="#6d28d9" />
									<Text className="text-xs font-semibold text-violet-700">
										Zone Leader
									</Text>
								</View>
							)}
							{!!member.is_core && (
								<View className="px-2 py-1 rounded-full bg-amber-100 flex-row items-center gap-1">
									<StarIcon size={12} color="#d97706" />
									<Text className="text-xs font-semibold text-amber-700">
										CORE
									</Text>
								</View>
							)}
						</View>

						{canUpdateMembers && memberStatus === "PENDING" && (
							<View className="flex-row gap-2">
								{isUpdating ? (
									<View className="w-9 h-9 items-center justify-center">
										<ActivityIndicator
											size="small"
											color="#10b981"
										/>
									</View>
								) : (
									<>
										<TouchableOpacity
											className="bg-red-400 w-9 h-9 rounded-full items-center justify-center"
											onPress={() =>
												changeStatus("REJECTED")
											}
										>
											<X
												size={18}
												color="white"
												strokeWidth={2.5}
											/>
										</TouchableOpacity>
										<TouchableOpacity
											className="bg-green-400 w-9 h-9 rounded-full items-center justify-center"
											onPress={() =>
												changeStatus("ACTIVE")
											}
										>
											<Check
												size={18}
												color="white"
												strokeWidth={2.5}
											/>
										</TouchableOpacity>
									</>
								)}
							</View>
						)}
					</View>
				</View>
			</TouchableOpacity>

			{modalVisible && canOpenMemberSheet ? (
				<MemberActionSheet
					visible
					onClose={() => setModalVisible(false)}
					member={member}
					cellId={cellId}
				/>
			) : null}
		</>
	);
};

export default MemberRow;
