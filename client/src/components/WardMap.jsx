import { MapContainer, TileLayer, CircleMarker, Tooltip } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { getWardCenter } from "../data/wardCoords";

export default function WardMap({ wardCounts }) {
  if (!wardCounts.length) {
    return (
      <div className="h-72 border border-gray-200 rounded flex items-center justify-center text-sm text-gray-500">
        No ward data loaded yet. Upload complaints.csv to view ward hotspots.
      </div>
    );
  }

  const maxCount = Math.max(...wardCounts.map((w) => w.count), 1);

  return (
    <div className="h-72 w-full border border-gray-200 rounded overflow-hidden">
      <MapContainer
        center={[23.0, 77.6]}
        zoom={6}
        scrollWheelZoom={false}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {wardCounts.map((item) => {
          const [lat, lng] = getWardCenter(item.ward, item.district);
          const radius = 8 + Math.round((item.count / maxCount) * 16);
          return (
            <CircleMarker
              key={item.ward}
              center={[lat, lng]}
              radius={radius}
              pathOptions={{
                color: "#2563eb",
                fillColor: "#2563eb",
                fillOpacity: 0.45,
                weight: 1.5,
              }}
            >
              <Tooltip direction="top" offset={[0, -4]}>
                <span className="text-sm">
                  {item.ward} ({item.district}): {item.count} complaints
                </span>
              </Tooltip>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
