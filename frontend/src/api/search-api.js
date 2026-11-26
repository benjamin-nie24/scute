import { useQuery } from "@tanstack/react-query";
import { useMapStore } from "../stores/useMapStore";

const API_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

const renderAutoFill = async (query, signal) => {
  const response = await fetch(
    `${API_URL}/api/geocode?` +
    new URLSearchParams({
      q: query,
    }),
    { signal },
  );

  let data;
  try {
    data = await response.json();
  } catch {
    const error = new Error("Location search is temporarily unavailable. Please try again.");
    error.status = response.status;
    throw error;
  }

  if (!response.ok || !Array.isArray(data)) {
    const error = new Error(data?.message || "Location search failed. Please try again.");
    error.status = response.status;
    throw error;
  }

  return data;
};

export const useSearchQuery = (type) => {
  const query = useMapStore((state) => state[type].query);
  const searchQuery = useMapStore((state) => state[type].searchQuery);
  const handleSearch = useMapStore((state) => state.handleSearch);
  const autoFillCanDisplay = useMapStore((state) => state[type].autoFillCanDisplay);

  const canSearch = (
    query.trim() === searchQuery &&
    searchQuery.length >= 3 && searchQuery.length <= 200 &&
    autoFillCanDisplay
  );

  const search = useQuery({
    queryKey: ["locationSearch", searchQuery],
    queryFn: ({ signal }) => renderAutoFill(searchQuery, signal),
    enabled: canSearch,
    retry: false,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    //cache for 10 minutes
    staleTime: 1000 * 60 * 10,
  });

  const submitSearch = () => {
    const value = query.trim();
    if (value.length < 3 || value.length > 200 || search.isFetching) {
      return;
    }
    handleSearch(type);
    if (value === searchQuery) {
      search.refetch();
    }
  };

  return {
    ...search,
    submitSearch,
    data: canSearch ? search.data : [],
    isSuccess: canSearch && search.isSuccess,
    isFetching: canSearch && search.isFetching,
    isError: canSearch && search.isError,
    error: canSearch ? search.error : null,
  };
};
