import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			staleTime: 10 * 60 * 1000, // 10 minutes - data is fresh for 10 mins
			gcTime: 5 * 60 * 1000, // 5 minutes - keep in memory for 5 mins
			refetchOnWindowFocus: false, // Don't refetch when app regains focus
			refetchOnReconnect: true, // Only refetch if data is stale when reconnecting
			refetchOnMount: true, // Only refetch if data is stale when component mounts
		},
	},
});

// Query keys are not scoped by Firebase uid. Keep the last identity so a
// sign-out or account switch cannot reuse the previous user's cached rows.
let queryCacheUid: string | null | undefined = undefined;

export function syncQueryCacheForUid(uid: string | null) {
	if (queryCacheUid === uid) return;
	if (queryCacheUid !== undefined) {
		queryClient.clear();
	}
	queryCacheUid = uid;
}
