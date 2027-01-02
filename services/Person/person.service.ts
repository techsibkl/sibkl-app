import {
	PeoplePaginatedMeta,
	PeoplePaginatedParams,
	PeoplePaginatedResponse,
} from "@/types/PeoplePaginated.type";
import { apiEndpoints } from "@/utils/endpoints";
import { dateReplacer, formatObjStrToDate } from "@/utils/helper";
import { secureFetch } from "@/utils/secureFetch";
import { ReturnVal } from "@/utils/types/returnVal.types";
import { Cell } from "../Cell/cell.types";
import { District } from "../District/district.types";
import { MaskedPerson, Person, UnclaimedSuggestion } from "./person.type";

export const fetchPeople = async (): Promise<Person[]> => {
	// Fetch data from the server
	let url = `${apiEndpoints.people.getAll}`;
	let response = await secureFetch(url);
	let json: ReturnVal = await response.json();
	if (!json.success) {
		throw {
			status: json.status_code,
			message: json.message,
		};
	}
	return json.data as Person[];
};

export const fetchPeoplePaginated = async (
	params: PeoplePaginatedParams = {},
): Promise<PeoplePaginatedResponse> => {
	const query = new URLSearchParams();

	const append = (key: string, val: any) => {
		if (val !== undefined && val !== null && val !== "") {
			query.append(key, String(val));
		}
	};

	append("page", params.page ?? 1);
	append("pageSize", params.pageSize ?? 50);
	append("role", params.role);
	append("search", params.search);
	append("sortField", params.sortField);
	append("sortOrder", params.sortOrder);
	if (params.includeArchived) append("includeArchived", "true");

	if (params.filters && Object.keys(params.filters).length > 0) {
		query.append("filters", JSON.stringify(params.filters));
	}

	const response = await secureFetch(
		`${apiEndpoints.people.getPaginated}?${query.toString()}`,
	);
	const json: ReturnVal = await response.json();

	if (!json.success)
		throw { status: json.status_code, message: json.message };

	return {
		data: json.data as Person[],
		meta: json.meta as PeoplePaginatedMeta,
	};
};

export async function fetchPersonById(id: number): Promise<Person> {
	// Fetch data for a single person by ID
	let response = await secureFetch(`${apiEndpoints.people.getById(id)}`);
	let json: ReturnVal = await response.json();
	if (!json.success) {
		throw {
			status: json.status_code,
			message: json.message,
		};
	}
	const item = json.data?.[0];
	const formattedItem = {
		...formatObjStrToDate(item),
		f_cell_names: (item["cells"] as Cell[]).map((cell) => cell.cell_name),
		f_district_names: (item["districts"] as District[]).map(
			(district) => district.name,
		),
	};
	return formattedItem as Person;
}

export async function fetchPeopleScopedFields(): Promise<Person[]> {
	let response = await secureFetch(`${apiEndpoints.people.getScoped}`);
	let json: ReturnVal = await response.json();
	if (!json.success) {
		throw {
			status: json.status_code,
			message: json.message,
		};
	}

	return sortPeopleByAccount(json.data as Person[]);
}

export async function fetchPeopleScopedMaskedFields(): Promise<MaskedPerson[]> {
	let response = await secureFetch(`${apiEndpoints.people.getScopedMasked}`);
	let json: ReturnVal = await response.json();
	if (!json.success) {
		throw {
			status: json.status_code,
			message: json.message,
		};
	}

	return sortPeopleByAccount(json.data as MaskedPerson[]);
}

function personHasAccount(person: { has_account?: boolean | number | null }): boolean {
	return person.has_account === true || person.has_account === 1;
}

function sortPeopleByAccount<T extends { has_account?: boolean | number | null; full_legal_name?: string | null }>(
	people: T[],
): T[] {
	return [...people]
		.map((person) => ({
			...person,
			has_account: personHasAccount(person),
		}))
		.sort((a, b) => {
			const accountDiff = Number(Boolean(b.has_account)) - Number(Boolean(a.has_account));
			if (accountDiff !== 0) return accountDiff;
			return (a.full_legal_name ?? "").localeCompare(b.full_legal_name ?? "", undefined, {
				sensitivity: "base",
			});
		});
}

export const suggestUnclaimedPeople = async (
	claimToken: string,
): Promise<UnclaimedSuggestion[]> => {
	const response = await secureFetch(
		apiEndpoints.people.suggestUnclaimed,
		{
			method: "POST",
			body: JSON.stringify({ claim_token: claimToken }),
		},
		{ allowUnauthenticated: true },
	);
	const json: ReturnVal = await response.json();
	if (!json.success) {
		throw {
			status: json.status_code,
			message: json.message ?? "Could not look up profiles.",
			err_code: json.err_code,
		};
	}

	const data = json.data;
	if (!Array.isArray(data)) return [];
	return data.map((item) => {
		const matches = Array.isArray(item.matches)
			? item.matches.filter(
					(match): match is "email" | "phone" =>
						match === "email" || match === "phone",
				)
			: [];
		return {
			id: Number(item.id),
			full_legal_name: String(item.full_legal_name ?? ""),
			email:
				typeof item.email === "string" && item.email.trim()
					? item.email.trim()
					: null,
			phone:
				typeof item.phone === "string" && item.phone.trim()
					? item.phone.trim()
					: null,
			matches,
		};
	});
};

export const updatePeople = async (
	person: Partial<Person>,
): Promise<ReturnVal> => {
	let response = await secureFetch(
		`${apiEndpoints.people.update(person.id!)}`,
		{
			method: "PUT",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify(person, dateReplacer),
		},
	);

	let data = await response.json();
	return data;
};
