'use client';
import * as React from 'react';
import type { Map as MlMap, Marker as MlMarker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import './map.css';
import { isDark, loadMapLibre } from './load';
import { mapStyle } from './style';

export type CityPoint = { id: string; lat: number; lng: number; label: string; title: string };
export type CityMapProps = {
  points: CityPoint[];
  me?: { lat: number; lng: number } | null;
  activeId?: string | null;
  /** The place the map opens on: close up, with its flag marked. Used until the visitor's own position is known. */
  mainId?: string | null;
  onPointClick?: (id: string) => void;
  onReady?: () => void;
  ariaLabel: string;
  /** Hints for zooming with Ctrl/⌘ or two fingers, so that scrolling the page never gets stuck on the map. */
  hints: { windows: string; mac: string; mobile: string };
  className?: string;
};

/** The centre of Tbilisi with the river; the still picture under the map is taken from this camera. */
export const CITY_CAMERA = { center: [44.7965, 41.7045] as [number, number], zoom: 15.1, pitch: 60, bearing: 24 };
const CITY = { lat: 41.715, lng: 44.79 };
/** From the whole region down to a single doorway. */
const MIN_ZOOM = 8;
const MAX_ZOOM = 20;
/** How close the map opens on the main place. */
const MAIN_ZOOM = 18;
const near = (p: { lat: number; lng: number }, c = CITY) => Math.hypot((p.lat - c.lat) * 111, (p.lng - c.lng) * 83) < 18;

/** The city in 3D with a flag on every place. The camera settles once after load, follows the list and tilts with the page scroll. */
export function CityMap({ points, me, activeId, mainId, onPointClick, onReady, ariaLabel, hints, className }: CityMapProps) {
  const el = React.useRef<HTMLDivElement>(null);
  const [m, setMap] = React.useState<{ map: MlMap; ml: typeof import('maplibre-gl') } | null>(null);
  const flags = React.useRef(new Map<string, MlMarker>());
  const cb = React.useRef({ onPointClick, onReady });
  React.useEffect(() => void (cb.current = { onPointClick, onReady }));
  const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  React.useEffect(() => {
    let map: MlMap | null = null;
    let gone = false;
    let off = () => {};
    void loadMapLibre().then((ml) => {
      if (gone || !el.current) return;
      map = new ml.Map({
        container: el.current,
        style: mapStyle({ dark: isDark(), locale: document.documentElement.lang }),
        ...CITY_CAMERA,
        maxPitch: 70,
        minZoom: MIN_ZOOM,
        maxZoom: MAX_ZOOM,
        attributionControl: { compact: false },
        cooperativeGestures: true,
        locale: { 'CooperativeGesturesHandler.WindowsHelpText': hints.windows, 'CooperativeGesturesHandler.MacHelpText': hints.mac, 'CooperativeGesturesHandler.MobileHelpText': hints.mobile },
      });
      const live = map;
      // the wheel alone scrolls the page (cooperative gestures), so the whole zoom range needs buttons
      live.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
      (el.current as HTMLDivElement & { __lkMap?: MlMap }).__lkMap = live;
      const ro = new ResizeObserver(() => live.resize());
      ro.observe(el.current);
      // parallax: the camera rises as the page scrolls away
      let frame = 0;
      let last = 0;
      const scroll = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          const p = Math.min(1, Math.max(0, window.scrollY / window.innerHeight));
          if (p === last || live.isMoving()) return;
          live.jumpTo({ pitch: Math.max(0, live.getPitch() - (p - last) * 26), bearing: live.getBearing() + (p - last) * 22 });
          last = p;
        });
      };
      if (!still()) window.addEventListener('scroll', scroll, { passive: true });
      off = () => {
        ro.disconnect();
        window.removeEventListener('scroll', scroll);
        cancelAnimationFrame(frame);
      };
      live.once('idle', () => {
        if (gone) return;
        setMap({ map: live, ml });
        cb.current.onReady?.();
      });
    });
    return () => {
      gone = true;
      off();
      map?.remove();
    };
    // the map is created once; texts and points are read at that moment or handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    if (!m) return;
    const drawn = flags.current;
    drawn.forEach((x) => x.remove());
    drawn.clear();
    points.forEach((p, i) => {
      const node = document.createElement('button');
      node.type = 'button';
      node.className = 'lk-flag';
      node.style.animationDelay = `${Math.min(i * 70, 700)}ms`;
      node.setAttribute('aria-label', p.title);
      if (p.id === mainId) node.dataset.main = 'true';
      const label = document.createElement('span');
      label.textContent = p.label;
      node.append(label);
      node.onclick = (e) => {
        e.stopPropagation();
        cb.current.onPointClick?.(p.id);
      };
      drawn.set(p.id, new m.ml.Marker({ element: node, anchor: 'bottom' }).setLngLat([p.lng, p.lat]).addTo(m.map));
    });
    const ms = still() ? 0 : 2600;
    const main = me ? undefined : points.find((p) => p.id === mainId);
    if (main) {
      m.map.easeTo({ center: [main.lng, main.lat], zoom: MAIN_ZOOM, pitch: 60, bearing: -12, duration: ms, padding: { top: 40, bottom: 40, right: 0, left: m.map.getContainer().clientWidth > 700 ? 170 : 0 } });
      return;
    }
    const group = me ? points.slice(0, Math.max(1, points.filter((p) => near(p, me)).length)) : points.filter((p) => near(p));
    if (!group.length && !me) {
      m.map.easeTo({ ...CITY_CAMERA, center: [44.7995, 41.7085], zoom: 15.25, bearing: 10, duration: ms });
      return;
    }
    const all = me ? [me, ...group] : group;
    const mid = (k: 'lat' | 'lng') => (Math.min(...all.map((p) => p[k])) + Math.max(...all.map((p) => p[k]))) / 2;
    const centre = me ?? { lat: mid('lat'), lng: mid('lng') };
    const km = Math.max(0.4, ...all.map((p) => Math.hypot((p.lat - centre.lat) * 111, (p.lng - centre.lng) * 83)));
    // never further out than where buildings are still drawn: a city, not a chart
    const zoom = Math.min(15.6, Math.max(13.9, Math.log2((Math.min(m.map.getContainer().clientWidth, 900) * 19.5) / km) + 0.1));
    m.map.easeTo({ center: [centre.lng, centre.lat], zoom, pitch: 58, bearing: -12, duration: ms, padding: { top: 40, bottom: 40, right: 0, left: m.map.getContainer().clientWidth > 700 ? 170 : 0 } });
  }, [m, points, me, mainId]);

  React.useEffect(() => {
    if (!m || !me) return;
    const node = document.createElement('div');
    node.className = 'lk-me';
    const mk = new m.ml.Marker({ element: node }).setLngLat([me.lng, me.lat]).addTo(m.map);
    return () => void mk.remove();
  }, [m, me]);

  React.useEffect(() => {
    flags.current.forEach((mk, id) => {
      mk.getElement().dataset.active = String(id === activeId);
      mk.getElement().style.zIndex = id === activeId ? '3' : id === mainId ? '2' : '';
    });
    const p = points.find((x) => x.id === activeId);
    if (!m || !p) return;
    const go = setTimeout(() => m.map.flyTo({ center: [p.lng, p.lat], zoom: 16, pitch: 60, speed: 1.1, maxDuration: 1800, animate: !still() }), 180);
    return () => clearTimeout(go);
  }, [m, activeId, mainId, points]);

  return <div ref={el} data-ready={m ? 'true' : 'false'} role="region" aria-label={ariaLabel} className={`lk-city ${className ?? ''}`} />;
}
