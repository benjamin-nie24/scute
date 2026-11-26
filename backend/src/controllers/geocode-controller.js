//Photon search-as-you-type API: https://github.com/komoot/photon/blob/master/docs/api-v1.md
const GEOCODE_URL = process.env.GEOCODE_URL || "https://photon.komoot.io/api/";
const searchCache = new Map();
const pendingSearches = new Map();
let searchQueue = Promise.resolve();
let lastSearch = 0;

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

  // Cache and space requests across users to keep public Photon usage modest.
  const search = searchQueue.then(async () => {
    const wait = Math.max(0, 500 - (Date.now() - lastSearch));
    if (wait) {
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
    lastSearch = Date.now();

    const response = await fetch(
      GEOCODE_URL + "?" + new URLSearchParams({
        q: query,
        limit: "5",
        lang: "en",
        bbox: "-76.95163,38.98113,-76.93339,38.99774",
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

    let data;
    try {
      data = await response.json();
    } catch (e) {
      if (e.name === "TimeoutError" || e.name === "AbortError") {
        throw e;
      }
      const error = new Error("Location search returned an invalid response. Please try again.");
      error.status = 502;
      throw error;
    }

    if (!Array.isArray(data?.features)) {
      const error = new Error("Location search returned invalid results. Please try again.");
      error.status = 502;
      throw error;
    }

    // Keep the result fields expected by the existing dropdown and map store.
    const seen = new Set();
    const results = [];
    for (const feature of data.features) {
      const coords = feature?.geometry?.coordinates;
      const properties = feature?.properties;
      if (
        feature?.geometry?.type !== "Point" || !Array.isArray(coords) || coords.length !== 2 ||
        !coords.every(Number.isFinite) || !properties || properties.osm_id == null || !properties.osm_type
      ) {
        continue;
      }
      if (coords[0] < -76.95163 || coords[0] > -76.93339 || coords[1] < 38.98113 || coords[1] > 38.99774) {
        continue;
      }

      const id = `${properties.osm_type}-${properties.osm_id}`;
      if (seen.has(id)) {
        continue;
      }
      seen.add(id);
      const street = [properties.housenumber, properties.street].filter(Boolean).join(" ");
      const nameParts = [properties.name, street, properties.city, properties.state];
      const name = [...new Set(nameParts.filter(Boolean))].join(", ");
      if (!name) {
        continue;
      }

      results.push({
        osm_id: properties.osm_id,
        osm_type: properties.osm_type,
        display_name: name,
        lon: coords[0],
        lat: coords[1],
      });
    }

    if (searchCache.size >= 200) {
      searchCache.delete(searchCache.keys().next().value);
    }
    searchCache.set(key, { data: results, expiresAt: Date.now() + 1000 * 60 * 10 });
    return results;
  }).finally(() => pendingSearches.delete(key));

  pendingSearches.set(key, search);
  searchQueue = search.catch(() => {});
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
