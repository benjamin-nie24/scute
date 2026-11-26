import {
	MapContainer,
	TileLayer,
	Marker,
	Popup,
	ZoomControl,
	Polyline,
} from "react-leaflet";
import SearchBox from "../components/search-box.jsx";
import Profile from "../components/profile.jsx";
import { useRoute } from "../hooks/route-hook.js";
import PathInfo from "../components/path-info.jsx";
import CreateAccountBox from "../components/create-account.jsx";
import LoginBox from "../components/login.jsx";
import { useProfileStore } from "../stores/useProfileStore.js";

import { Icon } from "leaflet";
import markerUrl from "leaflet/dist/images/marker-icon.png";
import markerRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import shadowUrl from "leaflet/dist/images/marker-shadow.png";

const routeIcon = new Icon({
  iconUrl: markerUrl,
  iconRetinaUrl: markerRetinaUrl,
  shadowUrl,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

function Map() {
	const routeButton = useRoute();
	const profileCreateAcc = useProfileStore((state) => state["profile"].createAcc);
	const profileLogin = useProfileStore((state) => state["profile"].login)

	const positions = routeButton.route
		? routeButton.route.map(([lon, lat]) => [lat, lon])
		: [];

	return (
		<div className="h-screen w-screen relative">
			<MapContainer
				bounds={[
					[38.98113, -76.95163],
					[38.99774, -76.93339],
				]}
				maxBounds={[
					[38.98113, -76.95163],
					[38.99774, -76.93339],
				]}
				maxBoundsViscosity={1.0}
				minZoom={15}
				scrollWheelZoom={true}
				zoomControl={false}
				className="h-full w-full z-0"
			>
				<TileLayer
					attribution='Developed by Benjamin Nie | Search by <a href="https://photon.komoot.io/">Photon</a> | &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
					url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
					maxZoom={19}
				/>

				<div className="flex flex-row justify-between">
					<SearchBox getRoute={routeButton.getRoute} isError={routeButton.isError} error={routeButton.error}/>
					<Profile />
				</div>

				{profileCreateAcc && <CreateAccountBox />}
				{profileLogin && <LoginBox />}

				{positions.length > 0 && (
					<>
						<Polyline
							positions={positions}
							pathOptions={{ color: "blue", weight: "7" }}
						/>

						<Marker position={positions[0]} icon={routeIcon}>
							<Popup>Start</Popup>
						</Marker>

						<Marker position={positions[positions.length - 1]} icon={routeIcon}>
							<Popup>Goal</Popup>
						</Marker>

						<PathInfo routeButton={routeButton}/>
					</>
				)}

			</MapContainer>
		</div>
	);
}

export default Map;
