import {
	fetchPeople,
	fetchPeoplePaginated,
	fetchPeopleScopedFields,
	fetchPeopleScopedMaskedFields,
	fetchPersonById,
} from "@/services/Person/person.service";
import { MaskedPerson, Person } from "@/services/Person/person.type";
import {
	PeoplePaginatedParams,
	PeoplePaginatedResponse,
} from "@/types/PeoplePaginated.type";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

/**
 * GET /people/paginated reports `meta.total` as the matching record count.
 * Advance only while the loaded window is still short of that count.
 */
export function getNextPeoplePageParam(
	lastPage: PeoplePaginatedResponse,
): number | undefined {
	const page = Number(lastPage?.meta?.page);
	const pageSize = Number(lastPage?.meta?.pageSize);
	const total = Number(lastPage?.meta?.total);
	if (!Number.isFinite(page) || page < 1) return undefined;
	if (!Number.isFinite(pageSize) || pageSize < 1) return undefined;
	if (!Number.isFinite(total) || total < 0) return undefined;
	if (!Array.isArray(lastPage.data) || lastPage.data.length === 0) {
		return undefined;
	}
	return page * pageSize < total ? page + 1 : undefined;
}

export const usePeopleQuery = () => {
	return useQuery<Person[]>({
		queryKey: ["people"],
		queryFn: () => fetchPeople(),
	});
};

export const usePeoplePaginatedQuery = (
	params: Omit<PeoplePaginatedParams, "page"> = {},
) => {
	const query = useInfiniteQuery({
		queryKey: ["people_paginated", params],
		queryFn: ({ pageParam = 1 }) =>
			fetchPeoplePaginated({ ...params, page: pageParam }),
		initialPageParam: 1,
		getNextPageParam: (lastPage) => getNextPeoplePageParam(lastPage),
	});

	// Flatten all pages into a single array
	const people: Person[] = useMemo(
		() => query.data?.pages.flatMap((p) => p.data) ?? [],
		[query.data],
	);

	const meta = query.data?.pages.at(-1)?.meta;

	return {
		...query,
		people,
		meta,
		loadMore: query.fetchNextPage,
		isLoadingMore: query.isFetchingNextPage,
		hasMore: query.hasNextPage,
	};
};

export const useSinglePersonQuery = (personId: number) => {
	return useQuery<Person>({
		queryKey: ["people", personId],
		queryFn: async () => {
			const res = await fetchPersonById(personId);
			return res;
		},
		staleTime: 10 * 60 * 1000, // 10 mins - user's cells/profile
		retry: (failureCount, error: any) => {
			if (
				error?.status === 401 ||
				error?.status === 403 ||
				error?.status === 404
			) {
				return false;
			}
			return failureCount < 3;
		},
	});
};

export const usePeopleScopedFieldsQuery = () => {
	return useQuery<Person[]>({
		queryKey: ["people_scoped"],
		queryFn: () => fetchPeopleScopedFields(),
		// Don't refetch on window focus — table state is user-driven
		refetchOnWindowFocus: false,
		// Keep previous page data visible while next page loads (no flicker)
		placeholderData: (prev) => prev,
	});
};

export const usePeopleScopedMaskedFieldsQuery = () => {
	return useQuery<MaskedPerson[]>({
		queryKey: ["people_scoped_masked"],
		queryFn: () => fetchPeopleScopedMaskedFields(),
	});
};
