import { Person } from "@/services/Person/person.type";
import {
	AbilityBuilder,
	type AnyAbility,
	createMongoAbility,
} from "@casl/ability";
import { CellMemberRank } from "@/utils/casl/helper";

export enum Role {
	NONE = "None",
	SENIOR_PASTOR = "Senior Pastor",
	SUPER_ADMIN = "Super Admin",
	CELL_ADMIN = "Cell Admin",
	CELL_LEADER = "Cell Leader",
	CELL_CORE = "Cell Core",
	ZONE_LEADER = "Zone Leader",
	// PEOPLE_ADMIN is a special role that can manage people but not permissions or cells/districts
	// i.e MSJ, Connect, Guest Ministry Admins
	PEOPLE_ADMIN = "People Admin",
	MEDIA_ADMIN = "Media Admin",
	STAFF = "Staff",
	DISTRICT_PASTOR = "District Pastor",
	DISTRICT_ADMIN = "District Admin",
	MINISTRY_PASTOR = "Ministry Pastor",
	MINISTRY_ADMIN = "Ministry Admin",
	GUEST = "Guest (New)",
	GUEST_INTEGRATED = "Guest (Integrated)",
	MEMBER = "Member",
	STAIRWARS_ADMIN = "StairWars Admin",
}

export function defineAbilityFor(person: Person | null): AnyAbility {
	const { can, build } = new AbilityBuilder(createMongoAbility);
	try {
		// Guest user (person === null): ONLY allow public announcements
		if (person === null) {
			can("read", "Announcements", { role_group_ids: { $in: [7] } });
			return build();
		}

		// Default for ALL authenticated roles (including no role)
		can("read", "Flow", { district_id: null, get_public: true });
		can(["update", "read"], "PeopleProfile", { id: person.id }); // Can update self
		can("read", "PeopleProfile", {
			assignee_ids: { $in: [person.id] },
		});
		// Strictly only RUD notes if owner
		can(["read", "update", "delete"], "PeopleProfileNotes", {
			owner_id: person.id,
		});
		can(["read", "create"], "PeopleProfileNotes", {
			assignee_ids: { $in: [person.id] },
		});
		can(["read", "update", "assign", "add"], "PeopleFlow", {
			assignee_id: person.id,
		});
		can("read", "Notification", { people_id: person.id });
		can("read", "Announcements", {
			role_group_ids: { $in: person.role_group_ids ?? [] },
		});
		can("read", "Resource", {
			role_group_ids: { $in: person.role_group_ids ?? [] },
		});
		can("join", "Cell");
		can("read", "CellDetails", {
			cell_ids: { $in: person.cell_ids ?? [] },
		});
		can("read", "CellMembers", {
			cell_ids: { $in: person.cell_ids ?? [] },
		});

		// Extra base rules for anyone with at least one known role (not None / unknown strings).
		// No-role users keep only the authenticated defaults above.
		const knownRoles = Object.values(Role).filter(
			(role) => role !== Role.NONE,
		) as string[];
		if (person.roles?.some((role) => knownRoles.includes(role))) {
			can("read", "PeopleScoped");
			can("read", "CellScoped");
			can("read", "PeopleProfile", {
				status: "ARCHIVED",
			});
		}

		// Matches the backend grant for GET /people/scoped. The server still masks
		// name, email, and phone unless this permission is present.
		const unmaskedPeopleScopedRoles: string[] = [
			Role.SENIOR_PASTOR,
			Role.SUPER_ADMIN,
			Role.CELL_ADMIN,
			Role.PEOPLE_ADMIN,
			Role.STAFF,
			Role.DISTRICT_PASTOR,
			Role.DISTRICT_ADMIN,
			Role.MINISTRY_PASTOR,
			Role.MINISTRY_ADMIN,
		];
		if (
			person.roles?.some((role) =>
				unmaskedPeopleScopedRoles.includes(role),
			)
		) {
			can("read", "PeopleScopedUnmasked");
		}

		// GET /people/:id and people lists omit home address unless this permission is present.
		// The person can still see their own address. Phone and email are not gated here.
		const homeAddressRoles: string[] = [
			Role.CELL_ADMIN,
			Role.PEOPLE_ADMIN,
			Role.DISTRICT_PASTOR,
			Role.DISTRICT_ADMIN
		];
		if (person.roles?.some(role => homeAddressRoles.includes(role))) {
			can("read", "PeopleHomeAddress");
		}

		if (
			person?.roles?.includes(Role.SENIOR_PASTOR) ||
			person?.roles?.includes(Role.SUPER_ADMIN)
		) {
			can("manage", "all");
		}

		// Role blocks below only grant (can); avoid cannot() so permissions from multiple roles stack.
		if (person?.roles?.includes(Role.CELL_ADMIN)) {
			can("manage", [
				"Cell",
				"CellDetails",
				"CellMembers",
				"CellCreationRequest",
				"CellChangeRequest",
				"CellSession",
				"CellMap",
				"CellScoped",
				"District",
				"DistrictDetails",
				"Zone",
				"ZoneCreationRequest",
				"LeadershipResignationRequest",
			]);
		}

		if (person?.roles?.includes(Role.CELL_LEADER)) {
			can(["read", "update"], "PeopleProfile", {
				cell_ids: { $in: person.leader_of_cell_ids ?? [] },
			});

			can(["read", "update", "assign", "complete"], "PeopleFlow", {
				cell_ids: { $in: person.leader_of_cell_ids ?? [] },
			});

			can(["create", "read", "delete"], "PeopleProfileNotes", {
				cell_ids: { $in: person.leader_of_cell_ids ?? [] },
			});

			can(["read", "update"], "CellDetails", {
				cell_ids: { $in: person.leader_of_cell_ids ?? [] },
			});

			can(["create", "read", "update"], "CellMembers", {
				cell_ids: { $in: person.leader_of_cell_ids ?? [] },
			});

			can("delete", "CellMembers", {
				id: { $ne: person.id },
				cell_ids: { $in: person.leader_of_cell_ids ?? [] },
				rank: { $lt: CellMemberRank.CELL_LEADER },
			});

			can(["create", "update", "delete"], "CellChangeRequest", {
				cell_ids: { $in: person.leader_of_cell_ids ?? [] },
			});

			can(["create", "read", "update"], "CellSession", {
				cell_id: { $in: person.leader_of_cell_ids },
			});
		}

		// Cells in zones this person leads. Cells they personally lead stay on the Cell Leader block.
		if (person?.roles?.includes(Role.ZONE_LEADER)) {
			can(["read", "update"], "PeopleProfile", {
				cell_ids: { $in: person.zone_leader_of_cell_ids ?? [] },
			});

			can(["read", "update", "assign", "complete"], "PeopleFlow", {
				cell_ids: { $in: person.zone_leader_of_cell_ids ?? [] },
			});

			can(["create", "read", "delete"], "PeopleProfileNotes", {
				cell_ids: { $in: person.zone_leader_of_cell_ids ?? [] },
			});

			can(["read", "update"], "CellDetails", {
				cell_ids: { $in: person.zone_leader_of_cell_ids ?? [] },
			});

			can(["create", "read", "update"], "CellMembers", {
				cell_ids: { $in: person.zone_leader_of_cell_ids ?? [] },
			});

			can("delete", "CellMembers", {
				id: { $ne: person.id },
				cell_ids: { $in: person.zone_leader_of_cell_ids ?? [] },
				rank: { $lt: CellMemberRank.ZONE_LEADER },
			});

			can(["create", "update", "delete"], "CellChangeRequest", {
				cell_ids: { $in: person.zone_leader_of_cell_ids ?? [] },
			});

			can(["create", "read", "update"], "CellSession", {
				cell_id: { $in: person.zone_leader_of_cell_ids ?? [] },
			});
		}

		if (person?.roles?.includes(Role.CELL_CORE)) {
			can(["read", "update"], "PeopleProfile", {
				cell_ids: { $in: person.core_of_cell_ids ?? [] },
			});
			can(["read", "update", "assign"], "PeopleFlow", {
				cell_ids: { $in: person.core_of_cell_ids ?? [] },
			});
			can(["create", "read", "delete"], "PeopleProfileNotes", {
				cell_ids: { $in: person.core_of_cell_ids ?? [] },
			});
			can(["read"], "CellDetails", {
				cell_ids: { $in: person.core_of_cell_ids ?? [] },
			});
			can(["create", "read", "update"], "CellMembers", {
				cell_ids: { $in: person.core_of_cell_ids ?? [] },
			});
			can("delete", "CellMembers", {
				id: { $ne: person.id },
				cell_ids: { $in: person.core_of_cell_ids ?? [] },
				rank: { $lt: CellMemberRank.CORE },
			});
			can(["create", "read", "update"], "CellSession", {
				cell_id: { $in: person.core_of_cell_ids ?? [] },
			});
		}

		if (person?.roles?.includes(Role.PEOPLE_ADMIN)) {
			can("manage", [
				"PeopleProfile",
				"PeopleProfileNotes",
				"PeopleScoped",
				"Duplicates",
				"Flow",
				"PeopleFlow",
			]);
			// Read-only access to cell structure for people lookups and filters
			can("read", [
				"CellDetails",
				"CellMembers",
				"CellCreationRequest",
				"CellChangeRequest",
				"CellSession",
				"CellMap",
				"CellScoped",
				"DistrictDetails",
				"Zone",
				"ZoneCreationRequest",
				"LeadershipResignationRequest",
			]);
		}

		if (person?.roles?.includes(Role.MEDIA_ADMIN)) {
			can("manage", "Announcements");
			can("manage", "Resource");
		}

		if (person?.roles?.includes(Role.STAIRWARS_ADMIN)) {
			can("manage", "StairWars");
		}

		if (person?.roles?.includes(Role.STAFF)) {
			// Only explicitly assigned to staff
			can("read", "PeopleProfile", {
				assignee_ids: { $in: [person.id] },
			});
			can("read", "Flow", { district_id: null, get_public: true });
			can(["read", "update", "assign"], "PeopleFlow", {
				assignee_id: person.id,
			});
		}

		if (person?.roles?.includes(Role.DISTRICT_ADMIN)) {
			can(["read", "update", "delete"], "PeopleProfile", {
				district_ids: { $in: person.admin_district_ids },
			});

			can(["create", "read", "delete"], "PeopleProfileNotes", {
				district_ids: { $in: person.admin_district_ids },
			});
			// Strictly only RUD if owner
			can(["read", "update", "delete"], "PeopleProfileNotes", {
				owner_id: person.id,
			});

			// Duplicates
			can(["read", "merge", "archive"], "Duplicates", {
				district_id: { $in: person.admin_district_ids },
			});

			// Cells
			can("autoApprove", "Cell");
			can(["read", "update"], "CellDetails", {
				district_id: { $in: person.admin_district_ids },
			});

			can(["create", "read", "delete"], "CellMembers", {
				district_id: { $in: person.admin_district_ids },
			});

			can(["create", "read", "update"], "CellCreationRequest", {
				district_ids: { $in: person.admin_district_ids },
			});

			can(["read", "update"], "CellChangeRequest", {
				district_ids: { $in: person.admin_district_ids },
			});

			// Cell Map - Not used
			can(["read"], "CellMap", { district_admin_id: person.id });

			// Zones
			can(["create", "read", "update"], "Zone", {
				district_id: { $in: person.admin_district_ids },
			});

			can(["create", "read", "update"], "ZoneCreationRequest", {
				district_ids: { $in: person.admin_district_ids },
			});

			can(["create", "read", "update"], "LeadershipResignationRequest", {
				district_ids: { $in: person.admin_district_ids },
			});

			// Districts
			can(["read", "update"], "DistrictDetails", {
				district_id: { $in: person.admin_district_ids },
			});

			// Flows
			can("create", "Flow");
			can("read", "Flow", { district_id: null, get_public: true }); // separate read permissions (some flows allow public to read)
			can(["read", "update", "delete", "add"], "Flow", {
				district_id: { $in: person.admin_district_ids },
			});

			can(["read", "update", "assign", "complete"], "PeopleFlow", {
				district_id: { $in: person.admin_district_ids },
			});

			can(["read", "update", "assign", "complete"], "PeopleFlow", {
				flow_district_id: { $in: person.admin_district_ids },
			});

			can(["read", "update", "assign"], "PeopleFlow", {
				assignee_id: person.id,
			});

			can("read", "Notification", { people_id: person.id });
		}

		if (person?.roles?.includes(Role.DISTRICT_PASTOR)) {
			can(["read", "update", "delete"], "PeopleProfile", {
				district_ids: { $in: person.pastor_district_ids },
			});
			can(["create", "read", "delete"], "PeopleProfileNotes", {
				district_ids: { $in: person.pastor_district_ids },
			});
			// Strictly only RUD if owner
			can(["read", "update", "delete"], "PeopleProfileNotes", {
				owner_id: person.id,
			});

			// Manage Duplicates
			can(["read", "merge", "archive"], "Duplicates", {
				district_id: { $in: person.pastor_district_ids },
			});

			// Cells
			can("autoApprove", "Cell");
			can(["read", "update"], "CellDetails", {
				district_id: { $in: person.pastor_district_ids },
			});
			can(["create", "read", "delete"], "CellMembers", {
				district_id: { $in: person.pastor_district_ids },
			});

			// Manage Cells
			can(["create", "read", "update"], "CellCreationRequest", {
				district_ids: { $in: person.pastor_district_ids },
			});
			can(["read", "update"], "CellChangeRequest", {
				district_ids: { $in: person.pastor_district_ids },
			});

			// Cell Map - Not used
			can(["read"], "CellMap", { district_pastor_id: person.id });

			// Zones
			can(["create", "read", "update"], "Zone", {
				district_id: { $in: person.pastor_district_ids },
			});

			can(["create", "read", "update"], "ZoneCreationRequest", {
				district_ids: { $in: person.pastor_district_ids },
			});

			can(["create", "read", "update"], "LeadershipResignationRequest", {
				district_ids: { $in: person.pastor_district_ids },
			});

			// Districts
			can(["read", "update"], "DistrictDetails", {
				district_id: { $in: person.pastor_district_ids },
			});

			// Flows
			can("create", "Flow");
			can("read", "Flow", { district_id: null, get_public: true }); // separate read permissions (some flows allow public to read)
			can(["read", "update", "delete", "add"], "Flow", {
				district_id: { $in: person.pastor_district_ids },
			});
			can(["read", "update", "assign", "complete"], "PeopleFlow", {
				district_id: { $in: person.pastor_district_ids },
			});

			can(["read", "update", "assign", "complete"], "PeopleFlow", {
				flow_district_id: { $in: person.pastor_district_ids },
			});

			can(["read", "update", "assign"], "PeopleFlow", {
				assignee_id: person.id,
			});

			can("read", "Notification", { people_id: person.id });
		}

		return build();
	} catch {
		return build();
	}
}
