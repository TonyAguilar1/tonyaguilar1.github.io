"use client";

import { useEffect, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fixes a known Next.js/Leaflet issue where the default marker icon fails to
// load because Leaflet's built-in image paths don't survive bundling.
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const TOKENS = {
  ink: "#1C2024",
  yellow: "#F5B700",
  green: "#3D8361",
  muted: "#6B6F73",
};

// Deterministically spreads stations that don't have a confirmed lat/lng yet
// so they don't all stack on the exact same city-center point.
function jitter(seed, center) {
  let s = seed;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const offsetLat = (rand() - 0.5) * 0.06;
  const offsetLng = (rand() - 0.5) * 0.06;
  return [center[0] + offsetLat, center[1] + offsetLng];
}

function seedFromString(str) {
  return str.split("").reduce((a, c) => a + c.charCodeAt(0), 1);
}

export default function MapView({ reports, cityWarehouses, cityCenters }) {
  const markers = useMemo(() => {
    const list = [];

    Object.entries(cityWarehouses).forEach(([city, stations]) => {
      const center = cityCenters[city];
      stations.forEach((station) => {
        const stationReports = reports.filter((r) => r.warehouse === station.code && r.city === city);
        const avgHourly =
          stationReports.length > 0
            ? stationReports.reduce((sum, r) => sum + r.pay / r.blockLength, 0) / stationReports.length
            : null;

        const position =
          station.lat != null && station.lng != null ? [station.lat, station.lng] : jitter(seedFromString(station.code), center);

        list.push({
          key: `${city}-${station.code}`,
          code: station.code,
          program: station.program,
          city,
          address: station.address || null,
          position,
          isPlaceholder: station.lat == null,
          count: stationReports.length,
          avgHourly,
        });
      });
    });

    return list;
  }, [reports, cityWarehouses, cityCenters]);

  const defaultCenter = Object.values(cityCenters)[0] || [29.4241, -98.4936];

  return (
    <div style={{ borderRadius: 8, overflow: "hidden", border: "1px solid #D8D5CB", height: 480 }}>
      <MapContainer center={defaultCenter} zoom={10} style={{ height: "100%", width: "100%" }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {markers.map((m) => (
          <Marker key={m.key} position={m.position}>
            <Popup>
              <div style={{ fontFamily: "'IBM Plex Sans', sans-serif", minWidth: 160 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{m.code}</div>
                <div style={{ fontSize: 12, color: "#555", marginBottom: 6 }}>
                  {m.program} · {m.city}
                </div>
                {m.avgHourly != null ? (
                  <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 15, fontWeight: 600, color: TOKENS.green }}>
                    ${m.avgHourly.toFixed(0)}/hr avg
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: "#888" }}>No blocks logged yet</div>
                )}
                <div style={{ fontSize: 11, color: "#888", marginTop: 2 }}>{m.count} submission{m.count === 1 ? "" : "s"}</div>
                {m.address && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(m.address)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontSize: 11, color: "#2C4A7C", display: "inline-block", marginTop: 4 }}
                  >
                    Open in Google Maps →
                  </a>
                )}
                {m.isPlaceholder && (
                  <div style={{ fontSize: 10.5, color: "#B98900", marginTop: 6, fontStyle: "italic" }}>
                    Approximate location — exact address not yet confirmed
                  </div>
                )}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
