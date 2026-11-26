import { useQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { useMapStore } from "../stores/useMapStore";

const API_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

const useDebounce = (value) => {
  const [debounceValue, setDebounceValue] = useState(value);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebounceValue(value);
    }, 500);

    return () => clearTimeout(timeout);
  }, [value]);

  return debounceValue;
};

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
  const autoFillCanDisplay = useMapStore((state) => state[type].autoFillCanDisplay);

  const debounceQuery = useDebounce(query.trim());
  const canSearch = (
    query.trim() === debounceQuery &&
    debounceQuery.length >= 3 && debounceQuery.length <= 200 &&
    autoFillCanDisplay
  );

  const search = useQuery({
    queryKey: ["searchAutoFill", debounceQuery],
    queryFn: ({ signal }) => renderAutoFill(debounceQuery, signal),
    enabled: canSearch,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    //cache for 10 minutes
    staleTime: 1000 * 60 * 10,
  });

  return {
    ...search,
    data: canSearch ? search.data : [],
    isSuccess: canSearch && search.isSuccess,
    isFetching: canSearch && search.isFetching,
    isError: canSearch && search.isError,
    error: canSearch ? search.error : null,
  };
};
