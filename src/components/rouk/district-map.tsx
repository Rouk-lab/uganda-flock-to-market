import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

export type MapPoint = { lat: number; lng: number; label: string; count?: number; onClick?: () => void; highlight?: boolean };

/** Uganda map with circle pins. Leaflet is loaded after mount so SSR never touches window. */
export function DistrictMap({ points, className }: { points: MapPoint[]; className?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<import("leaflet").Map | null>(null);
  const layer = useRef<import("leaflet").LayerGroup | null>(null);

  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !el.current) return;
      if (!map.current) {
        map.current = L.map(el.current, { scrollWheelZoom: false }).setView([1.37, 32.29], 6.5);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap contributors", maxZoom: 18 }).addTo(map.current);
        layer.current = L.layerGroup().addTo(map.current);
      }
      layer.current!.clearLayers();
      const color = getComputedStyle(document.documentElement).getPropertyValue("--primary").trim() || "green";
      for (const p of points) {
        const m = L.circleMarker([p.lat, p.lng], { radius: 7 + Math.min(12, (p.count ?? 1) * 2), color, fillColor: color, fillOpacity: p.highlight ? 0.9 : 0.5, weight: p.highlight ? 3 : 1 })
          .bindTooltip(p.label);
        if (p.onClick) m.on("click", p.onClick);
        m.addTo(layer.current!);
      }
    });
    return () => { cancelled = true; };
  }, [points]);

  useEffect(() => () => { map.current?.remove(); map.current = null; }, []);
  return <div ref={el} className={className ?? "h-80 w-full overflow-hidden rounded-xl border"} />;
}
