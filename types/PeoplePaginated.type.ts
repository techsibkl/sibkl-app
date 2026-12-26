import { Person } from "@/services/Person/person.type";

export type PeoplePaginatedParams = {
	page?: number;
	pageSize?: number;
	search?: string;
	sortField?: string;
	sortOrder?: "ASC" | "DESC";
	role?: string;
	includeArchived?: boolean;
	filters?: Record<string, string[]>;
};

export type PeoplePaginatedMeta = {
	/** Matching record count from GET /people/paginated. */
	total: number;
	page: number;
	pageSize: number;
};

export type PeoplePaginatedResponse = {
	data: Person[];
	meta: PeoplePaginatedMeta;
};
