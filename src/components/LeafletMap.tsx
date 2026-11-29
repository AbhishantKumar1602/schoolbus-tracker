import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, Maximize2, Minimize2 } from 'lucide-react';

export interface MapPinItem {
  id: string;
  lat: number;
  lng: number;
  label: string;
  sublabel?: string;
  kind:
    | 'school'
    | 'stop'
    | 'bus_running'
    | 'bus_idle'
    | 'bus_assigned'
    | 'bus_other'
    | 'pickup'
    | 'pickup_near';
  order?: number;
}

interface LeafletMapProps {
  center: [number, number];
  zoom?: number;
  pins: MapPinItem[];
  polyline?: [number, number][];
  upcomingRoutePolyline?: [number, number][];
  activeRoutePolyline?: [number, number][];
  fitBoundsPoints?: [number, number][];
  /** Change this key only when you want the map to re-auto-fit (e.g. target changed). */
  fitKey?: string;
  proximityCircle?: { lat: number; lng: number; radiusMeters: number };
  onMapClick?: (lat: number, lng: number) => void;
  className?: string;
}

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

function createPopupContent(pin: MapPinItem): HTMLDivElement {
  const wrapper = document.createElement('div');
  wrapper.style.fontSize = '12px';

  const title = document.createElement('strong');
  title.textContent = pin.label;
  wrapper.appendChild(title);

  if (pin.sublabel) {
    const sub = document.createElement('div');
    sub.style.color = '#475569';
    sub.style.marginTop = '2px';
    sub.textContent = pin.sublabel;
    wrapper.appendChild(sub);
  }

  return wrapper;
}

function createBadgeIcon(pin: MapPinItem): L.DivIcon {
  const safeLabel = escapeHtml(pin.label);
  const safeOrder = pin.order !== undefined ? escapeHtml(String(pin.order)) : undefined;
  const schoolSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m4 6 8-4 8 4"/><path d="m18 10 4 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8l4-2"/><path d="M14 22v-4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v4"/><path d="M18 5v17"/><path d="M6 5v17"/></svg>`;
  const busSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>`;
  const pinSvg = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`;

  if (pin.kind === 'school') {
    const orderBadge =
      safeOrder !== undefined
        ? `<span style="display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:#2563eb;color:#ffffff;font-size:10px;font-weight:800;">${safeOrder}</span>`
        : '';
    return L.divIcon({
      className: '',
      html: `<div style="display:inline-flex;align-items:center;gap:5px;background:#ffffff;color:#0f172a;border:2px solid #2563eb;border-radius:12px;padding:4px 9px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 4px 12px rgba(15,23,42,0.16);">${orderBadge}<span style="color:#2563eb;display:inline-flex;">${schoolSvg}</span><span>${safeLabel}</span></div>`,
      iconSize: [140, 28],
      iconAnchor: [70, 14],
    });
  }
  if (pin.kind === 'bus_assigned') {
    return L.divIcon({
      className: '',
      html: `<div style="display:inline-flex;align-items:center;gap:5px;background:#4f46e5;color:#ffffff;border:2.5px solid #ffffff;border-radius:999px;padding:5px 11px;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 4px 16px rgba(79,70,229,0.55);">${busSvg}<span>${safeLabel}</span></div>`,
      iconSize: [118, 30],
      iconAnchor: [59, 15],
    });
  }
  if (pin.kind === 'bus_other') {
    return L.divIcon({
      className: '',
      html: `<div style="display:inline-flex;align-items:center;gap:4px;background:#ffffff;color:#475569;border:1.5px solid #94a3b8;border-radius:999px;padding:3px 9px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 2px 8px rgba(15,23,42,0.14);">${busSvg}<span>${safeLabel}</span></div>`,
      iconSize: [88, 24],
      iconAnchor: [44, 12],
    });
  }
  if (pin.kind === 'bus_running') {
    return L.divIcon({
      className: '',
      html: `<div style="display:inline-flex;align-items:center;gap:5px;background:#16a34a;color:#ffffff;border:2px solid #ffffff;border-radius:999px;padding:4px 10px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 4px 14px rgba(22,163,74,0.45);">${busSvg}<span>${safeLabel}</span></div>`,
      iconSize: [96, 28],
      iconAnchor: [48, 14],
    });
  }
  if (pin.kind === 'bus_idle') {
    return L.divIcon({
      className: '',
      html: `<div style="display:inline-flex;align-items:center;gap:5px;background:#64748b;color:#ffffff;border:2px solid #ffffff;border-radius:999px;padding:4px 10px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 4px 10px rgba(15,23,42,0.22);">${busSvg}<span>${safeLabel}</span></div>`,
      iconSize: [96, 28],
      iconAnchor: [48, 14],
    });
  }
  if (pin.kind === 'pickup_near') {
    const numBadge =
      safeOrder !== undefined
        ? `<span style="display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:#0f172a;color:#ffffff;font-size:10px;font-weight:800;">${safeOrder}</span>`
        : pinSvg;
    return L.divIcon({
      className: '',
      html: `<div style="display:inline-flex;align-items:center;gap:5px;background:#f59e0b;color:#0f172a;border:2px solid #ffffff;border-radius:999px;padding:3px 9px 3px 5px;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 4px 12px rgba(245,158,11,0.5);">${numBadge}<span>${safeLabel}</span></div>`,
      iconSize: [116, 26],
      iconAnchor: [58, 13],
    });
  }
  if (pin.kind === 'pickup') {
    const numBadge =
      safeOrder !== undefined
        ? `<span style="display:inline-flex;align-items:center;justify-content:center;min-width:17px;height:17px;padding:0 4px;border-radius:999px;background:#ffffff;color:#4f46e5;font-size:10px;font-weight:800;">${safeOrder}</span>`
        : pinSvg;
    return L.divIcon({
      className: '',
      html: `<div style="display:inline-flex;align-items:center;gap:5px;background:#6366f1;color:#ffffff;border:2px solid #ffffff;border-radius:999px;padding:2px 8px 2px 4px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 3px 8px rgba(99,102,241,0.35);">${numBadge}<span>${safeLabel}</span></div>`,
      iconSize: [104, 24],
      iconAnchor: [52, 12],
    });
  }
  return L.divIcon({
    className: '',
    html: `<div style="background:#2563eb;color:#ffffff;border:2px solid #ffffff;border-radius:999px;width:24px;height:24px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;box-shadow:0 3px 8px rgba(37,99,235,0.4);">${safeOrder ?? '&bull;'}</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

export const LeafletMap: React.FC<LeafletMapProps> = ({
  center,
  zoom = 13,
  pins,
  polyline,
  upcomingRoutePolyline,
  activeRoutePolyline,
  fitBoundsPoints,
  fitKey,
  proximityCircle,
  onMapClick,
  className = 'h-64 w-full rounded-2xl overflow-hidden border border-slate-200',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onClickRef = useRef(onMapClick);
  onClickRef.current = onMapClick;

  // Track whether the user manually dragged or zoomed so we NEVER fight their gestures
  const userInteractedRef = useRef(false);
  const isProgrammaticMoveRef = useRef(false);
  const lastAppliedFitKeyRef = useRef<string | null>(null);

  const [isExpanded, setIsExpanded] = useState(false);

  const applyViewOrBounds = (force = false) => {
    const map = mapRef.current;
    if (!map) return;
    if (!force && userInteractedRef.current) return;

    isProgrammaticMoveRef.current = true;
    if (fitBoundsPoints && fitBoundsPoints.length >= 2) {
      const bounds = L.latLngBounds(fitBoundsPoints);
      map.fitBounds(bounds, {
        paddingTopLeft: [64, 76],
        paddingBottomRight: [56, 56],
        maxZoom: 16,
        animate: true,
      });
    } else {
      map.setView(center, map.getZoom(), { animate: true });
    }
    window.setTimeout(() => {
      isProgrammaticMoveRef.current = false;
    }, 350);
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
      scrollWheelZoom: true,
      touchZoom: true,
      dragging: true,
    });
    const tileUrl =
      import.meta.env.VITE_MAP_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    const tileAttribution =
      import.meta.env.VITE_MAP_TILE_ATTRIBUTION || '&copy; OpenStreetMap';
    L.tileLayer(tileUrl, {
      attribution: tileAttribution,
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);

    map.on('dragstart zoomstart', () => {
      if (!isProgrammaticMoveRef.current) {
        userInteractedRef.current = true;
      }
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      onClickRef.current?.(
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6))
      );
    });

    mapRef.current = map;
    layerGroupRef.current = group;

    // Initial fit on mount if bounds are provided
    if (fitBoundsPoints && fitBoundsPoints.length >= 2) {
      isProgrammaticMoveRef.current = true;
      map.fitBounds(L.latLngBounds(fitBoundsPoints), {
        paddingTopLeft: [64, 76],
        paddingBottomRight: [56, 56],
        maxZoom: 16,
        animate: false,
      });
      lastAppliedFitKeyRef.current = fitKey ?? '__init__';
      window.setTimeout(() => {
        isProgrammaticMoveRef.current = false;
      }, 200);
    }

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Re-render pins and polylines without resetting user zoom/pan
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (proximityCircle) {
      L.circle([proximityCircle.lat, proximityCircle.lng], {
        radius: proximityCircle.radiusMeters,
        color: '#f59e0b',
        fillColor: '#fbbf24',
        fillOpacity: 0.08,
        weight: 1.5,
        dashArray: '4 4',
      }).addTo(group);
    }

    if (polyline && polyline.length > 1) {
      L.polyline(polyline, {
        color: '#94a3b8',
        weight: 3,
        opacity: 0.65,
        dashArray: '6 6',
      }).addTo(group);
    }

    if (upcomingRoutePolyline && upcomingRoutePolyline.length > 1) {
      L.polyline(upcomingRoutePolyline, {
        color: '#ffffff',
        weight: 7,
        opacity: 0.85,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);

      L.polyline(upcomingRoutePolyline, {
        color: '#60a5fa',
        weight: 4,
        opacity: 0.9,
        dashArray: '8 6',
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);
    }

    if (activeRoutePolyline && activeRoutePolyline.length > 1) {
      L.polyline(activeRoutePolyline, {
        color: '#ffffff',
        weight: 9,
        opacity: 0.92,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);

      L.polyline(activeRoutePolyline, {
        color: '#2563eb',
        weight: 5,
        opacity: 0.96,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);
    }

    pins.forEach((pin) => {
      const marker = L.marker([pin.lat, pin.lng], {
        icon: createBadgeIcon(pin),
      });
      marker.bindPopup(createPopupContent(pin));
      marker.addTo(group);
    });
  }, [pins, polyline, upcomingRoutePolyline, activeRoutePolyline, proximityCircle]);

  // Only auto-fit when fitKey explicitly changes (e.g., user picked a different target)
  useEffect(() => {
    if (!fitKey) return;
    if (lastAppliedFitKeyRef.current !== fitKey) {
      lastAppliedFitKeyRef.current = fitKey;
      userInteractedRef.current = false;
      applyViewOrBounds(true);
    }
  }, [fitKey]);

  // Recalculate Leaflet tile size when toggling full-screen mode
  useEffect(() => {
    const timer = window.setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [isExpanded]);

  const handleRecenter = (e: React.MouseEvent) => {
    e.stopPropagation();
    userInteractedRef.current = false;
    applyViewOrBounds(true);
  };

  const handleToggleExpand = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsExpanded((v) => !v);
  };

  return (
    <div
      className={
        isExpanded
          ? 'fixed inset-0 z-50 bg-white flex flex-col p-3'
          : `relative ${className}`
      }
    >
      {isExpanded && (
        <div className="flex items-center justify-between pb-2.5 px-1">
          <span className="text-sm font-extrabold text-slate-900">Full-Screen Map</span>
          <button
            type="button"
            onClick={handleToggleExpand}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            Close Full Map
          </button>
        </div>
      )}

      <div className={isExpanded ? 'relative flex-1 rounded-2xl overflow-hidden border border-slate-200' : 'relative h-full w-full'}>
        <div ref={containerRef} className="h-full w-full" />

        {/* Floating Map Controls: Recenter + Expand/Collapse */}
        <div className="absolute top-2.5 right-2.5 z-[20] flex flex-col gap-1.5">
          <button
            type="button"
            onClick={handleToggleExpand}
            title={isExpanded ? 'Exit full screen' : 'Expand map to full screen'}
            className="h-9 w-9 rounded-xl bg-white/95 hover:bg-white border border-slate-300 shadow-sm text-slate-700 flex items-center justify-center transition"
          >
            {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={handleRecenter}
            title="Recenter map on bus & route"
            className="h-9 w-9 rounded-xl bg-white/95 hover:bg-white border border-slate-300 shadow-sm text-blue-600 flex items-center justify-center transition"
          >
            <LocateFixed className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
