/** Mapas con Leaflet + teselas de OpenStreetMap (oscurecidas con un filtro CSS). Sin claves ni pagos. */
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { HOME, type Plan } from '../../lib/plans';

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

function baseMap(el: HTMLElement, center: [number, number], zoom: number) {
  const map = L.map(el, { zoomControl: false, attributionControl: true, center, zoom });
  L.tileLayer(TILES, { attribution: ATTR, maxZoom: 19, className: 'dc-dark-tiles' }).addTo(map);
  map.attributionControl.setPrefix(false);
  return map;
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function pinIcon(emoji: string, opts: { active?: boolean; done?: boolean } = {}) {
  const size = opts.active ? 52 : 42;
  return L.divIcon({
    className: '',
    iconSize: [size, size + 8],
    iconAnchor: [size / 2, size + 6],
    html: `<div style="width:${size}px;height:${size}px;font-size:${opts.active ? 26 : 21}px;opacity:${opts.done ? 0.55 : 1}" class="grid place-items-center rounded-full border-[3px] ${
      opts.active ? 'border-white bg-flame' : opts.done ? 'border-white/60 bg-ash' : 'border-white bg-[#1e1b2e]'
    } shadow-[0_8px_20px_rgba(0,0,0,0.6)]">${escapeHtml(emoji)}</div><div class="mx-auto h-2 w-2 -translate-y-0.5 rotate-45 bg-white"></div>`,
  });
}

function fit(m: L.Map, b: L.LatLngBounds) {
  if (b.getNorthEast().equals(b.getSouthWest())) m.setView(b.getCenter(), 11);
  else m.fitBounds(b, { padding: [48, 48], maxZoom: 12 });
}

/** Mapa con todos los planes. */
export function PlansMap({ plans, selectedId, onSelect, className = '' }: { plans: Plan[]; selectedId?: string | null; onSelect: (p: Plan | null) => void; className?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const fitted = useRef(false);
  const bounds = useRef<L.LatLngBounds | null>(null);
  const touched = useRef(false);
  const select = useRef(onSelect);
  select.current = onSelect;

  useEffect(() => {
    if (!el.current) return;
    const m = baseMap(el.current, HOME, 7);
    m.on('click', () => select.current(null));
    m.on('dragstart', () => (touched.current = true));
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    // El contenedor cambia de tamaño mientras se anima la página: reencuadra hasta que el usuario lo mueva.
    const ro = new ResizeObserver(() => {
      if (map.current !== m) return;
      m.invalidateSize();
      if (bounds.current && !touched.current) fit(m, bounds.current);
    });
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      map.current = null;
      m.stop();
      m.remove();
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    const pts: L.LatLngExpression[] = [];
    for (const p of plans) {
      if (p.lat == null || p.lng == null) continue;
      pts.push([p.lat, p.lng]);
      L.marker([p.lat, p.lng], { icon: pinIcon(p.emoji, { active: p.id === selectedId, done: p.done }), zIndexOffset: p.id === selectedId ? 1000 : 0, title: p.title })
        .on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          select.current(p);
        })
        .addTo(g);
    }
    if (!fitted.current && pts.length) {
      fitted.current = true;
      bounds.current = L.latLngBounds(pts);
      fit(m, bounds.current);
      setTimeout(() => {
        if (map.current !== m) return; // el mapa ya se ha desmontado
        m.invalidateSize();
        if (bounds.current && !touched.current) fit(m, bounds.current);
      }, 400);
    }
  }, [plans, selectedId]);

  // Centrar el seleccionado.
  useEffect(() => {
    const p = plans.find((x) => x.id === selectedId);
    if (p?.lat != null && p.lng != null) map.current?.panTo([p.lat, p.lng], { animate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  return <div ref={el} className={`isolate overflow-hidden ${className}`} />;
}

/** Mapa pequeño para colocar el pin al crear o editar un plan (tocar para mover). */
export function PickerMap({ value, emoji, onPick, focus = 0, className = '' }: { value: { lat: number; lng: number } | null; emoji: string; onPick: (lat: number, lng: number) => void; focus?: number; className?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.Marker | null>(null);
  const pick = useRef(onPick);
  pick.current = onPick;

  useEffect(() => {
    if (!el.current) return;
    const m = baseMap(el.current, value ? [value.lat, value.lng] : HOME, value ? 13 : 7);
    m.on('click', (e: L.LeafletMouseEvent) => pick.current(e.latlng.lat, e.latlng.lng));
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
      marker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!value) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    if (!marker.current) {
      marker.current = L.marker([value.lat, value.lng], { icon: pinIcon(emoji, { active: true }), draggable: true }).addTo(m);
      marker.current.on('dragend', () => {
        const ll = marker.current!.getLatLng();
        pick.current(ll.lat, ll.lng);
      });
    } else {
      marker.current.setLatLng([value.lat, value.lng]);
      marker.current.setIcon(pinIcon(emoji, { active: true }));
    }
    if (!m.getBounds().contains([value.lat, value.lng])) m.setView([value.lat, value.lng], Math.max(m.getZoom(), 13));
  }, [value, emoji]);

  /** Vuelo animado cuando se elige un resultado de búsqueda (el padre incrementa `focus`). */
  useEffect(() => {
    if (focus && value) map.current?.flyTo([value.lat, value.lng], 14, { duration: 0.8 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  return <div ref={el} className={`isolate overflow-hidden ${className}`} />;
}
