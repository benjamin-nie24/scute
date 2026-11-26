import { useSearchQuery } from "../api/search-api.js";
import { useSearchHook } from "../hooks/search-hook.js";
import { useMapStore } from "../stores/useMapStore.js";
import { useProfileStore } from "../stores/useProfileStore.js";

const SearchBox = ({ getRoute, isError, error }) => {
	// local states
	const startHook = useSearchHook();
	const endHook = useSearchHook();

	// global/zustand/tanstack-query states
	const startQuery = useMapStore((state) => state["start"].query);
	const startCoords = useMapStore((state) => state["start"].coords);
	const startSearch = useSearchQuery("start");
	const startAutoFillResults = startSearch.data || [];

	const endQuery = useMapStore((state) => state["end"].query);
	const endCoords = useMapStore((state) => state["end"].coords);
	const endSearch = useSearchQuery("end");
	const endAutoFillResults = endSearch.data || [];
	const searchError = startSearch.error?.message || endSearch.error?.message;

	const handleInputChange = useMapStore((state) => state.handleInputChange);
	const handleAutoFillButton = useMapStore(
		(state) => state.handleAutoFillButton,
	);
	const handleFinalQuery = useMapStore((state) => state.handleFinalQuery);

	const profileHandleLogin = useProfileStore((state) => state.handleLogin);

	return (
		<div className="flex flex-col h-full w-45 md:w-60 lg:w-75 mx-6 my-4">
			<div
				className="relative bg-white opacity-75 hover:opacity-100 rounded-2xl shadow-[0_2px_6px_rgba(0,0,0,0.18)] w-full h-40 md:h-45 lg:h-50 z-1000"
				style={{ fontFamily: "'Google Sans', 'Roboto', sans-serif" }}
			>
				{/* Fields */}
				<div className="flex flex-col w-full h-full items-center mr-3">
					<form className="flex flex-col rounded-xl h-1/5 w-5/6 my-3 px-3 py-1.5 md:py-2 lg:py-2.5 bg-[#f1f3f4] hover:bg-[#f4f5f6]"
						onSubmit={(e) => {
							e.preventDefault();
							startHook.setSelected(true);
							startSearch.submitSearch();
						}}
					>
						<div className="flex w-full items-center gap-1">
							<input
								type="text"
								aria-label="Starting location"
								placeholder="Choose starting point"
								className="bg-transparent outline-none w-full min-w-0 text-[#202124] placeholder-[#9aa0a6] text-[12px] md:text-[13px] lg:text-[14px]"
								style={{ fontFamily: "inherit" }}
								value={startQuery}
								maxLength={200}
								onChange={(e) => handleInputChange("start", e.target.value)}
								onFocus={() => startHook.setSelected(true)}
								onBlur={() => {
									startHook.setSelected(false);
								}}
							/>
							<button
								type="submit"
								className="shrink-0 text-[10px] md:text-[11px] text-blue-700 disabled:opacity-50"
								disabled={startQuery.trim().length < 3 || startSearch.isFetching}
								onMouseDown={(e) => e.preventDefault()}
							>
								Search
							</button>
						</div>

						{startHook.selected && startSearch.isFetching && (
							<p className="bg-white rounded-lg px-2 py-2 text-[10px] z-1000" aria-live="polite">Searching...</p>
						)}
						{startHook.selected && startSearch.isSuccess && startAutoFillResults.length === 0 && (
							<p className="bg-white rounded-lg px-2 py-2 text-[10px] z-1000" aria-live="polite">No locations found.</p>
						)}
						{startHook.selected &&
							startAutoFillResults.length > 0 &&
							startAutoFillResults.map((result) => (
								<button
									type="button"
									key={`${result.osm_type}-${result.osm_id}`}
									onMouseDownCapture={(e) => {
										e.preventDefault();
										handleAutoFillButton("start", result);
									}}
									className="bg-white hover:bg-[#F7F7F7] w-full rounded-lg px-2 py-2 my-1 text-[10px] md:text-[11px] lg:text-[12px] z-1000"
								>
									{result.display_name}
								</button>
							))
						}
					</form>

					<form className="flex flex-col rounded-xl h-1/5 w-5/6 px-3 py-1.5 md:py-2 lg:py-2.5 bg-[#f1f3f4] hover:bg-[#f4f5f6]"
						onSubmit={(e) => {
							e.preventDefault();
							endHook.setSelected(true);
							endSearch.submitSearch();
						}}
					>
						<div className="flex w-full items-center gap-1">
							<input
								type="text"
								aria-label="Destination"
								placeholder="Choose ending point"
								className="bg-transparent outline-none w-full min-w-0 text-[#202124] placeholder-[#9aa0a6] text-[12px] md:text-[13px] lg:text-[14px]"
								style={{ fontFamily: "inherit" }}
								value={endQuery}
								maxLength={200}
								onChange={(e) => handleInputChange("end", e.target.value)}
								onFocus={() => endHook.setSelected(true)}
								onBlur={() => endHook.setSelected(false)}
							/>
							<button
								type="submit"
								className="shrink-0 text-[10px] md:text-[11px] text-blue-700 disabled:opacity-50"
								disabled={endQuery.trim().length < 3 || endSearch.isFetching}
								onMouseDown={(e) => e.preventDefault()}
							>
								Search
							</button>
						</div>

						{endHook.selected && endSearch.isFetching && (
							<p className="bg-white rounded-lg px-2 py-2 text-[10px] z-1000" aria-live="polite">Searching...</p>
						)}
						{endHook.selected && endSearch.isSuccess && endAutoFillResults.length === 0 && (
							<p className="bg-white rounded-lg px-2 py-2 text-[10px] z-1000" aria-live="polite">No locations found.</p>
						)}
						{endHook.selected &&
							endAutoFillResults.length > 0 &&
							endAutoFillResults.map((result) => (
								<button
									type="button"
									key={`${result.osm_type}-${result.osm_id}`}
									onMouseDownCapture={(e) => {
										e.preventDefault();
										handleAutoFillButton("end", result);
									}}
									className="bg-white hover:bg-[#F7F7F7] w-full rounded-lg px-2 py-2 my-1 text-[10px] md:text-[11px] lg:text-[12px] z-1000"
								>
									{result.display_name}
								</button>
							))
						}
					</form>

					{(isError || searchError) && (
						<p className="text-red-800 mt-1 text-[9px] md:text-[11px] lg:text-[13px]">
							{searchError || error}
						</p>
					)}

					<div className="rounded-xl h-1/5 w-5/6 px-3 absolute top-27 md:top-30 lg:top-33">
						<button
							className="w-full rounded-xl py-3 text-[12px] md:text-[13px] lg:text-[14px] font-medium bg-[#1a73e8] text-white hover:bg-[#1765cc] transition-colors"
							onClick={async () => {
								getRoute(startCoords, endCoords, profileHandleLogin);
								handleFinalQuery("start", startQuery);
								handleFinalQuery("end", endQuery);
							}}
						>
							Calculate Route
						</button>
					</div>
				</div>
			</div>
		</div>
	);
};

export default SearchBox;
