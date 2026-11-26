//Constant
const ASTAR_URL = process.env.ASTAR_URL || "http://localhost:5001";

export const findPath = async (req, res, next) => {
	const { start, goal } = req.body;
	const responseDetails = {};
	try {
		const response = await fetch(`${ASTAR_URL}/astar`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ start, goal }),
			signal: AbortSignal.timeout(90000),
		});

		const contentType = response.headers.get("content-type") || "";
		responseDetails.status = response.status;
		responseDetails.contentType = contentType;

		if (!contentType.toLowerCase().includes("json")) {
			const error = new Error("Pathfinding service is temporarily unavailable. Please try again.");
			error.status = response.status === 429 ? 429 : 502;
			throw error;
		}

		const path = await response.json().catch((e) => {
			if (e.name === "TimeoutError" || e.name === "AbortError") {
				throw e;
			}
			const error = new Error("Pathfinding service is temporarily unavailable. Please try again.");
			error.status = response.status === 429 ? 429 : 502;
			throw error;
		});

		if (!response.ok) {
			const error = new Error(
				typeof path?.message === "string" ? path.message : "Pathfinding service could not calculate a route. Please try again.",
			);
			error.status = response.status;
			throw error;
		}

		if (!Array.isArray(path?.path) || path.path.length !== 2 ||
			!Array.isArray(path.path[0]) || path.path[0].length === 0 ||
			!Number.isFinite(path.path[1]) || path.path[1] < 0 ||
			!path.path[0].every((coords) => Array.isArray(coords) && coords.length === 2 &&
				coords.every(Number.isFinite) && coords[0] >= -180 && coords[0] <= 180 &&
				coords[1] >= -90 && coords[1] <= 90)) {
			const error = new Error("Pathfinding service returned an invalid route. Please try again.");
			error.status = 502;
			throw error;
		}

		return res.status(200).json(path);
	} catch (e) {
		console.error("Pathfinding request failed:", responseDetails, e);
		if (!e.status) {
			const timedOut = e.name === "TimeoutError" || e.name === "AbortError";
			const error = new Error(
				timedOut
					? "Route calculation timed out. Please try again."
					: "Pathfinding service could not be reached. Please try again.",
			);
			error.status = timedOut ? 504 : 502;
			return next(error);
		}
		next(e);
	}
};
