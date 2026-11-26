//Nominatim usage policy: https://operations.osmfoundation.org/policies/nominatim/
const GEOCODE_URL = process.env.GEOCODE_URL || "https://nominatim.openstreetmap.org/search";
const searchCache = new Map();
const pendingSearches = new Map();
const searchState = {
  queue: Promise.resolve(),
  lastSearch: 0,
};

const searchLocations = (query) => {
  const key = query.toLowerCase();
  const cached = searchCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return Promise.resolve(cached.data);
  }
  if (pendingSearches.has(key)) {
    return pendingSearches.get(key);
  }

  if (pendingSearches.size >= 5) {
    const error = new Error("Location search is busy. Please try again shortly.");
    error.status = 429;
    throw error;
  }

  // Share one queue across users to stay below Nominatim's one-request-per-second limit.
  const search = searchState.queue.then(async () => {
    const wait = Math.max(0, 1100 - (Date.now() - searchState.lastSearch));
    if (wait) {
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
    searchState.lastSearch = Date.now();

    const response = await fetch(
      GEOCODE_URL + "?" + new URLSearchParams({
        q: query,
        limit: "5",
        format: "json",
        "accept-language": "en",
        viewbox: "-76.95163,38.98113,-76.93339,38.99774",
        bounded: "1",
        dedupe: "1",
      }),
      {
        headers: {
          "User-Agent": "Scute (https://scute.onrender.com)",
        },
        signal: AbortSignal.timeout(15000),
      },
    );

    if (!response.ok) {
      const error = new Error("Location search is temporarily unavailable. Please try again.");
      error.status = response.status === 429 ? 429 : 502;
      throw error;
    }

    const data = await response.json().catch((e) => {
      if (e.name === "TimeoutError" || e.name === "AbortError") {
        throw e;
      }
      const error = new Error("Location search returned an invalid response. Please try again.");
      error.status = 502;
      throw error;
    });

    if (!Array.isArray(data)) {
      const error = new Error("Location search returned invalid results. Please try again.");
      error.status = 502;
      throw error;
    }

    const seen = new Set();
    const results = data.filter((result) => {
      if (!result || typeof result.display_name !== "string" || result.osm_id == null || !result.osm_type ||
          result.lon == null || result.lat == null) {
        return false;
      }
      const lon = Number(result.lon);
      const lat = Number(result.lat);
      if (!Number.isFinite(lon) || !Number.isFinite(lat) ||
          lon < -76.95163 || lon > -76.93339 || lat < 38.98113 || lat > 38.99774) {
        return false;
      }
      const id = `${result.osm_type}-${result.osm_id}`;
      if (seen.has(id)) {
        return false;
      }
      seen.add(id);
      return true;
    });

    if (searchCache.size >= 200) {
      searchCache.delete(searchCache.keys().next().value);
    }
    searchCache.set(key, { data: results, expiresAt: Date.now() + 1000 * 60 * 10 });
    return results;
  }).finally(() => pendingSearches.delete(key));

  pendingSearches.set(key, search);
  searchState.queue = search.catch(() => {});
  return search;
};

export const fetchAutoFill = async (req, res, next) => {
  try {
    const query = req.query.q;
    if (typeof query !== "string" || query.trim().length < 3 || query.trim().length > 200) {
      return res.status(400).json({ message: "Enter a location between 3 and 200 characters." });
    }

    const data = await searchLocations(query.trim());
    return res.json(data);
  } catch (e) {
    console.error("Nominatim location search failed:", e);
    if (!e.status) {
      const timedOut = e.name === "TimeoutError" || e.name === "AbortError";
      const error = new Error(
        timedOut
          ? "Location search timed out. Please try again."
          : "Location search could not be reached. Please try again.",
      );
      error.status = timedOut ? 504 : 502;
      return next(error);
    }
    next(e);
  }
};
