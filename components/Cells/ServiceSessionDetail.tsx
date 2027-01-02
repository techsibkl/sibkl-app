import SharedBody from "@/components/shared/SharedBody";
import { useToggleServiceMemberCheckInMutation } from "@/hooks/CellAttendance/useCellAttendanceMutation";
import { useCellServiceSessionByIdQuery } from "@/hooks/CellAttendance/useCellAttendanceQuery";
import {
	ServiceSessionAttendee,
	ServiceSessionMember,
} from "@/services/CellAttendance/cellAttendance.type";
import { useAuthStore } from "@/stores/authStore";
import {
	cellAttendanceErrorMessage,
	isSamePeopleId,
	toPeopleId,
} from "@/utils/cellMembership";
import { subject } from "@casl/ability";
import * as FileSystem from "expo-file-system";
import { useFocusEffect } from "expo-router";
import * as Sharing from "expo-sharing";
import { CheckIcon } from "lucide-react-native";
import React, { useCallback, useMemo, useRef, useState } from "react";
import {
	ActivityIndicator,
	Pressable,
	ScrollView,
	Text,
	TouchableOpacity,
	View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";

type Props = {
	cellId: number;
	sessionId: number;
};

const memberName = (member: ServiceSessionMember) =>
	member.full_legal_name?.trim() || "Member";

const attendeeName = (attendee: ServiceSessionAttendee) =>
	attendee.full_legal_name?.trim() ||
	attendee.guest_name?.trim() ||
	"Member";

export default function ServiceSessionDetail({ cellId, sessionId }: Props) {
	const { ability } = useAuthStore();
	const qrRef = useRef<any>(null);
	const [sharing, setSharing] = useState(false);
	const [checkingInId, setCheckingInId] = useState<number | null>(null);
	const [notification, setNotification] = useState<{
		type: "success" | "error";
		message: string;
	} | null>(null);

	const {
		data: session,
		isLoading,
		isError,
		refetch,
	} = useCellServiceSessionByIdQuery(cellId, sessionId);
	const { mutateAsync: toggleCheckIn } = useToggleServiceMemberCheckInMutation(
		cellId,
		sessionId,
	);

	useFocusEffect(
		useCallback(() => {
			if (!cellId || !sessionId) return;
			refetch();
		}, [cellId, sessionId, refetch]),
	);

	const isClosed = session?.status === "closed";
	const date = session ? new Date(session.meeting_date) : new Date();
	const today = new Date();
	today.setHours(0, 0, 0, 0);
	const isToday = date.toDateString() === new Date().toDateString();
	const meetingDay = new Date(date);
	meetingDay.setHours(0, 0, 0, 0);
	const isFuture = meetingDay.getTime() > today.getTime();
	const isLive = Boolean(session) && !isClosed && isToday;
	const canManageAttendance = ability.can(
		"update",
		subject("CellSession", { cell_id: cellId }),
	);
	const canCheckIn = canManageAttendance && !isClosed && !isFuture;

	const attendeeMap = useMemo(() => {
		const map = new Map<number, ServiceSessionAttendee>();
		for (const attendee of session?.attendees ?? []) {
			const peopleId = toPeopleId(attendee.people_id);
			if (peopleId != null) map.set(peopleId, attendee);
		}
		return map;
	}, [session?.attendees]);

	const sortedMembers = useMemo(() => {
		const members = session?.members ?? [];
		return [...members].sort((a, b) => {
			const aIn = attendeeMap.has(toPeopleId(a.id) ?? -1) ? 1 : 0;
			const bIn = attendeeMap.has(toPeopleId(b.id) ?? -1) ? 1 : 0;
			if (aIn !== bIn) return aIn - bIn;
			return memberName(a).localeCompare(memberName(b));
		});
	}, [session?.members, attendeeMap]);

	const extraAttendees = useMemo(
		() =>
			(session?.attendees ?? []).filter((attendee) => {
				const peopleId = toPeopleId(attendee.people_id);
				if (peopleId == null) return true;
				return !(session?.members ?? []).some((member) =>
					isSamePeopleId(member.id, peopleId),
				);
			}),
		[session?.attendees, session?.members],
	);

	const handleShareQR = async () => {
		if (!qrRef.current) return;
		setSharing(true);
		try {
			qrRef.current.toDataURL(async (dataUrl: string) => {
				const path = `${FileSystem.cacheDirectory}session-${sessionId}-qr.png`;
				await FileSystem.writeAsStringAsync(path, dataUrl, {
					encoding: FileSystem.EncodingType.Base64,
				});
				await Sharing.shareAsync(path, {
					mimeType: "image/png",
					dialogTitle: "Share Session QR Code",
				});
				setSharing(false);
			});
		} catch {
			setSharing(false);
		}
	};

	const showNotice = (type: "success" | "error", message: string) => {
		setNotification({ type, message });
		setTimeout(() => setNotification(null), 3000);
	};

	const handleMemberCheckIn = async (member: ServiceSessionMember) => {
		const peopleId = toPeopleId(member.id);
		if (!session || !canCheckIn || peopleId == null) return;

		const isCheckedIn = attendeeMap.has(peopleId);
		setCheckingInId(member.id);
		setNotification(null);

		try {
			await toggleCheckIn({ peopleId, checkedIn: isCheckedIn });
			showNotice(
				"success",
				`${memberName(member)} ${isCheckedIn ? "checked out" : "checked in"}`,
			);
		} catch (err: any) {
			if (err?.err_code === "SESSION_CLOSED") refetch();
			showNotice(
				"error",
				cellAttendanceErrorMessage(
					err,
					`Failed to ${isCheckedIn ? "check out" : "check in"} ${memberName(member)}`,
					memberName(member),
				),
			);
		} finally {
			setCheckingInId(null);
		}
	};

	if (isLoading) {
		return (
			<SharedBody>
				<ActivityIndicator color="#d6361e" size="large" />
			</SharedBody>
		);
	}

	if (isError || !session) {
		return (
			<SharedBody>
				<Text className="text-red-600 text-base">
					Failed to load session.
				</Text>
			</SharedBody>
		);
	}

	return (
		<SharedBody>
			<View className="flex-1">
				<ScrollView
					contentContainerStyle={{ padding: 24, paddingBottom: 48 }}
					showsVerticalScrollIndicator={false}
				>
					<View className="mb-6">
						<View className="flex-row items-center gap-2 mb-3">
							<View className="w-9 h-1 bg-red-600 rounded-full" />
							<View className="bg-gray-900 rounded-full px-2 py-0.5">
								<Text className="text-white text-xs font-bold tracking-wide">
									SERVICE
								</Text>
							</View>
							{isLive && (
								<View className="bg-red-600 rounded-full px-2 py-0.5">
									<Text className="text-white text-xs font-bold tracking-wide">
										LIVE
									</Text>
								</View>
							)}
							{isClosed && (
								<View className="bg-gray-200 rounded-full px-2 py-0.5">
									<Text className="text-gray-700 text-xs font-bold tracking-wide">
										CLOSED
									</Text>
								</View>
							)}
						</View>
						<Text className="text-2xl font-bold text-gray-900 tracking-tight leading-8">
							{session.title || "Service"}
						</Text>
						<Text className="text-sm text-gray-400 mt-1">
							{date.toLocaleDateString("default", {
								weekday: "long",
								month: "long",
								day: "numeric",
								year: "numeric",
							})}
						</Text>
						<Text className="text-sm text-gray-400 mt-1">
							{isClosed
								? "Closed"
								: isLive
									? "Service is live"
									: isFuture
										? "Upcoming"
										: "Service"}
						</Text>
					</View>

					<View className="flex-row bg-gray-50 rounded-2xl p-4 mb-7 border border-gray-100">
						<View className="flex-1 items-center">
							<Text className="text-2xl font-bold text-gray-900">
								{session.attendee_count}
							</Text>
							<Text className="text-xs text-gray-400 mt-0.5 font-medium">
								From this cell
							</Text>
						</View>
						<View className="w-px bg-gray-200" />
						<View className="flex-1 items-center">
							<Text className="text-2xl font-bold text-gray-900">
								{session.members.length}
							</Text>
							<Text className="text-xs text-gray-400 mt-0.5 font-medium">
								Members
							</Text>
						</View>
					</View>

					<View className="mb-8">
						<Text className="text-xs font-bold text-gray-400 tracking-widest mb-1">
							SESSION QR CODE
						</Text>
						<Text className="text-sm text-gray-300 mb-5">
							{isClosed
								? "Service is closed — attendance is frozen"
								: isLive
									? "Service is live — share QR for members to scan"
									: "Members scan this to mark attendance"}
						</Text>

						<View className="items-center">
							<View
								className={`p-6 bg-white rounded-3xl mb-5 ${isClosed ? "opacity-40" : ""}`}
								style={{
									shadowColor: "#000",
									shadowOffset: { width: 0, height: 4 },
									shadowOpacity: 0.08,
									shadowRadius: 16,
									elevation: 5,
								}}
							>
								<QRCode
									value={String(session.id)}
									size={200}
									getRef={(ref) => (qrRef.current = ref)}
									color={isClosed ? "#cccccc" : "#111111"}
								/>
								{isClosed && (
									<View className="absolute inset-0 items-center justify-center rounded-3xl">
										<View className="bg-white/90 px-3 py-1 rounded-lg">
											<Text className="text-gray-400 font-black tracking-widest text-sm">
												CLOSED
											</Text>
										</View>
									</View>
								)}
							</View>

							<View className="flex-row gap-3 w-full">
								<Pressable
									className={`flex-1 bg-red-600 rounded-xl py-3.5 items-center ${
										isClosed || sharing ? "opacity-40" : ""
									}`}
									onPress={handleShareQR}
									disabled={sharing || isClosed}
								>
									{sharing ? (
										<ActivityIndicator
											color="#fff"
											size="small"
										/>
									) : (
										<Text className="text-white font-bold text-base">
											Share QR
										</Text>
									)}
								</Pressable>

								<Pressable
									className={`flex-1 border-2 border-red-600 rounded-xl py-3.5 items-center ${
										isClosed ? "opacity-40" : ""
									}`}
									onPress={handleShareQR}
									disabled={sharing || isClosed}
								>
									<Text className="text-red-600 font-bold text-base">
										Download PNG
									</Text>
								</Pressable>
							</View>
						</View>
					</View>

					<View>
						<View className="flex-row items-center justify-between mb-1">
							<Text className="text-xs font-bold text-gray-400 tracking-widest">
								MEMBERS ({session.members.length})
							</Text>
							<Text className="text-xs text-gray-400">
								{attendeeMap.size} checked in
							</Text>
						</View>
						<Text className="text-xs text-gray-400 mb-4">
							{canCheckIn
								? "Tap a member to check them in or out"
								: isFuture
									? "Check-in opens on the meeting day"
									: isClosed
										? "Attendance is frozen for this session"
										: "People from this cell who checked in to the service"}
						</Text>

						{sortedMembers.length === 0 ? (
							<Text className="text-gray-400 text-sm text-center py-6">
								No members found.
							</Text>
						) : (
							<View className="bg-white rounded-2xl border border-gray-100 overflow-hidden mb-4">
								{sortedMembers.map((member) => {
									const peopleId = toPeopleId(member.id);
									const attendee =
										peopleId == null
											? undefined
											: attendeeMap.get(peopleId);
									const checkedIn = attendee != null;
									const name = memberName(member);
									const initials = name
										.split(" ")
										.slice(0, 2)
										.map(
											(part) =>
												part[0]?.toUpperCase() ?? "",
										)
										.join("");
									const time = attendee?.checked_in_at
										? new Date(
												attendee.checked_in_at,
											).toLocaleTimeString([], {
												hour: "2-digit",
												minute: "2-digit",
											})
										: null;

									return (
										<TouchableOpacity
											key={member.id}
											onPress={() =>
												canCheckIn &&
												handleMemberCheckIn(member)
											}
											activeOpacity={0.6}
											disabled={
												checkingInId === member.id ||
												!canCheckIn
											}
										>
											<View
												className={`flex-row items-center gap-x-3 px-4 py-4 border-b border-border-secondary ${
													!canCheckIn && !checkedIn
														? "opacity-60"
														: ""
												}`}
											>
												<View
													className="w-11 h-11 rounded-full items-center justify-center"
													style={{
														backgroundColor:
															checkedIn
																? "#dcfce7"
																: "#f3f4f6",
													}}
												>
													<Text
														className="text-sm font-bold"
														style={{
															color: checkedIn
																? "#16a34a"
																: "#9ca3af",
														}}
													>
														{initials}
													</Text>
												</View>
												<View className="flex-1 gap-y-0.5">
													<Text
														className="text-text font-semibold"
														numberOfLines={1}
													>
														{name}
													</Text>
													<Text
														className="text-text-secondary text-sm"
														numberOfLines={1}
													>
														{checkedIn && time
															? `Checked in at ${time}`
															: (member.phone ??
																"-")}
													</Text>
												</View>
												{checkingInId === member.id ? (
													<ActivityIndicator
														size="small"
														color="blue"
													/>
												) : checkedIn ? (
													<View className="w-8 h-8 rounded-full bg-green-100 items-center justify-center">
														<CheckIcon
															size={16}
															color="#16a34a"
															strokeWidth={2.5}
														/>
													</View>
												) : (
													<View className="w-8 h-8 items-center justify-center">
														<Text className="text-xs text-gray-400">
															–
														</Text>
													</View>
												)}
											</View>
										</TouchableOpacity>
									);
								})}
							</View>
						)}

						{extraAttendees.length > 0 && (
							<View className="mt-4">
								<Text className="text-xs font-bold text-gray-400 tracking-widest mb-2">
									OTHER CHECK-INS ({extraAttendees.length})
								</Text>
								<View className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
									{extraAttendees.map((attendee) => (
										<View
											key={attendee.id}
											className="px-4 py-3 border-b border-border-secondary"
										>
											<Text className="text-text font-semibold">
												{attendeeName(attendee)}
											</Text>
											<Text className="text-text-secondary text-sm">
												{attendee.checked_in_at
													? `Checked in at ${new Date(
															attendee.checked_in_at,
														).toLocaleTimeString(
															[],
															{
																hour: "2-digit",
																minute: "2-digit",
															},
														)}`
													: "Checked in"}
											</Text>
										</View>
									))}
								</View>
							</View>
						)}
					</View>
				</ScrollView>

				{notification && (
					<View
						className={`absolute bottom-6 left-4 right-4 rounded-xl px-4 py-3 flex-row items-center gap-3 ${
							notification.type === "success"
								? "bg-green-200"
								: "bg-red-200"
						}`}
						style={{ elevation: 20 }}
					>
						<Text
							className={`flex-1 font-medium ${notification.type === "success" ? "text-green-800" : "text-red-800"}`}
						>
							{notification.message}
						</Text>
					</View>
				)}
			</View>
		</SharedBody>
	);
}
