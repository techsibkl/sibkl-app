import { useSingleCellQuery } from "@/hooks/Cell/useSingleCellQuery";
import { useSinglePersonQuery } from "@/hooks/People/usePeopleQuery";
import { Cell } from "@/services/Cell/cell.types";
import { Person } from "@/services/Person/person.type";
import { useAuthStore } from "@/stores/authStore";
import { canCheckInToCell } from "@/utils/cellMembership";
import { subject } from "@casl/ability";
import { QueryClient } from "@tanstack/react-query";

export function useCellAccess(cellId: number) {
	const { user, ability } = useAuthStore();
	const { data: person } = useSinglePersonQuery(user?.person?.id ?? -1);
	const { data: cell } = useSingleCellQuery(cellId);
	const membershipPerson = person ?? user?.person;
	const personId =
		membershipPerson?.id != null ? Number(membershipPerson.id) : null;

	const isSamePerson = (value: number | string | null | undefined) =>
		personId != null && value != null && Number(value) === personId;

	const isCellLeader = Boolean(
		membershipPerson?.leader_of_cell_ids
			?.map(Number)
			.includes(cellId) ||
			isSamePerson(cell?.cell_leader_1) ||
			isSamePerson(cell?.cell_leader_2),
	);
	const isZoneLeaderOfCell =
		isSamePerson(cell?.zone_leader_1) || isSamePerson(cell?.zone_leader_2);
	const isCore = Boolean(
		membershipPerson?.core_of_cell_ids?.map(Number).includes(cellId) ||
			cell?.members?.some(
				(member) => isSamePerson(member.id) && Boolean(member.is_core),
			),
	);
	const canManageCell = isCellLeader || isZoneLeaderOfCell || isCore;
	const isLeader = isCellLeader || isZoneLeaderOfCell;

	const myMemberRecord = cell?.members?.find((member) =>
		isSamePerson(member.id),
	);
	const myPersonCell = membershipPerson?.cells?.find(
		(membership) => Number(membership.id) === cellId,
	);
	const canSelfCheckIn = canCheckInToCell({
		member: myMemberRecord,
		personCell: myPersonCell,
		rosterLoaded: Array.isArray(cell?.members),
	});
	const canUpdateMembers =
		canManageCell ||
		ability.can(
			"update",
			subject("CellMembers", { cell_ids: cellId }),
		);

	return {
		ability,
		personId,
		cell,
		isCellLeader,
		isZoneLeaderOfCell,
		isCore,
		canManageCell,
		isLeader,
		canSelfCheckIn,
		canUpdateMembers,
	};
}

export function patchCellMemberStatus(
	queryClient: QueryClient,
	cellId: number,
	memberId: number,
	status: string,
) {
	queryClient.setQueryData<Cell>(["cells", cellId], (old) => {
		if (!old) return old;
		return {
			...old,
			members: old.members?.map((member) =>
				member.id === memberId
					? {
							...member,
							status,
							member_status: status as Person["member_status"],
						}
					: member,
			),
		};
	});
}

export function invalidateCellRoster(
	queryClient: QueryClient,
	cellId: number,
	personId?: number | null,
) {
	queryClient.invalidateQueries({ queryKey: ["cells", cellId] });
	if (personId != null) {
		queryClient.invalidateQueries({ queryKey: ["people", personId] });
	}
	queryClient.invalidateQueries({ queryKey: ["cell-sessions", cellId] });
	queryClient.invalidateQueries({ queryKey: ["cell-session", cellId] });
}
