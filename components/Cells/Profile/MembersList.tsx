import { useCellAccess } from "@/hooks/Cell/useCellAccess";
import { useSingleCellQuery } from "@/hooks/Cell/useSingleCellQuery";
import { Person } from "@/services/Person/person.type";
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react-native";
import React, { useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import MemberRow from "./MemberRow";

type MembersListProps = {
	cellId: number;
	nameFilter?: string;
	scrollable?: boolean;
};

type SectionKey = "PENDING" | "ACTIVE" | "REJECTED";

const memberStatus = (member: Person) =>
	member.status || member.member_status || "ACTIVE";

const MembersList = ({
	cellId,
	nameFilter = "",
	scrollable = true,
}: MembersListProps) => {
	const { data: cell } = useSingleCellQuery(cellId);
	const { canUpdateMembers } = useCellAccess(cellId);
	const [expandedSections, setExpandedSections] = useState<
		Record<SectionKey, boolean>
	>({
		PENDING: true,
		ACTIVE: true,
		REJECTED: false,
	});

	const roster = (cell?.members ?? []).filter((member) =>
		canUpdateMembers ? true : memberStatus(member) === "ACTIVE",
	);
	const query = nameFilter.trim().toLowerCase();

	const rolePriority = (member: Person) => {
		if (member.is_zone_leader) return 0;
		if (member.is_cell_leader) return 1;
		if (member.is_core) return 2;
		return 3;
	};

	const sortMembers = (membersToSort: Person[]) =>
		[...membersToSort].sort((a, b) => {
			const priorityA = rolePriority(a);
			const priorityB = rolePriority(b);
			if (priorityA !== priorityB) return priorityA - priorityB;
			return (a.full_legal_name ?? "")
				.toLowerCase()
				.localeCompare((b.full_legal_name ?? "").toLowerCase());
		});

	const matchesFilter = (member: Person) => {
		if (!query) return true;
		return (
			member.full_legal_name?.toLowerCase().includes(query) ||
			member.phone?.toLowerCase().includes(query)
		);
	};

	const groupedMembers = {
		PENDING: sortMembers(
			roster.filter((member) => memberStatus(member) === "PENDING"),
		),
		ACTIVE: sortMembers(
			roster.filter((member) => memberStatus(member) === "ACTIVE"),
		),
		REJECTED: sortMembers(
			roster.filter((member) => memberStatus(member) === "REJECTED"),
		),
	};

	const toggleSection = (sectionKey: SectionKey) => {
		setExpandedSections((prev) => ({
			...prev,
			[sectionKey]: !prev[sectionKey],
		}));
	};

	const SectionHeader = ({
		title,
		count,
		sectionKey,
	}: {
		title: string;
		count: number;
		sectionKey: SectionKey;
	}) => {
		const isExpanded = expandedSections[sectionKey];
		return (
			<TouchableOpacity
				onPress={() => toggleSection(sectionKey)}
				activeOpacity={0.7}
				className="mt-0 px-6 py-4 bg-gray-100 flex-row items-center justify-between"
			>
				<Text className="text-xs font-bold uppercase tracking-wider text-gray-700 flex-1">
					{title} ({count})
				</Text>
				{isExpanded ? (
					<ChevronUpIcon size={16} color="#4b5563" />
				) : (
					<ChevronDownIcon size={16} color="#4b5563" />
				)}
			</TouchableOpacity>
		);
	};

	const renderSection = (sectionKey: SectionKey, title: string) => {
		const members = groupedMembers[sectionKey];
		if (members.length === 0) return null;
		const visible = query ? members.filter(matchesFilter) : members;
		return (
			<View>
				<SectionHeader
					title={title}
					count={members.length}
					sectionKey={sectionKey}
				/>
				{expandedSections[sectionKey] &&
					visible.map((member) => (
						<MemberRow
							key={member.id}
							member={member}
							cellId={cellId}
						/>
					))}
			</View>
		);
	};

	const sections = (
		<>
			{renderSection("PENDING", "Pending")}
			{renderSection("ACTIVE", "Active")}
			{renderSection("REJECTED", "Rejected")}
			{roster.length === 0 && (
				<View className="items-center justify-center py-8 px-4">
					<Text className="text-text-secondary text-center">
						No members found
					</Text>
				</View>
			)}
		</>
	);

	if (!scrollable) {
		return <View className="flex-1 pb-10">{sections}</View>;
	}

	return (
		<View className="flex-1">
			<ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
				{sections}
			</ScrollView>
		</View>
	);
};

export default MembersList;
