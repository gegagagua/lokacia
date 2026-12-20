import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl';

const TILES = 'https://tiles.openfreemap.org';
const LIGHT = { land: '#eceef5', green: '#dbe6dd', water: '#bccbe6', road: '#ffffff', main: '#ffffff', edge: '#d5dae8', rail: '#cfd5e4', wall: '#fbfbfe', label: '#5c617a', halo: '#f3f4f9' };
const DARK = { land: '#121422', green: '#17241f', water: '#0b1936', road: '#22263c', main: '#343a59', edge: '#1a1d30', rail: '#262a42', wall: '#2c3150', label: '#a9aec8', halo: '#121422' };

/**
 * Brand basemap, a pale model of the city with buildings in 3D. Data: OpenStreetMap through OpenFreeMap (free, no key,
 * commercial use allowed; attribution comes with the tiles). With a MapTiler key the MapTiler style is used instead.
 */
export function mapStyle(opts: { dark?: boolean; maptilerKey?: string; locale?: string }): StyleSpecification | string {
  if (opts.maptilerKey) return `https://api.maptiler.com/maps/${opts.dark ? 'dataviz-dark' : 'dataviz-light'}/style.json?key=${opts.maptilerKey}`;
  const c = opts.dark ? DARK : LIGHT;
  const name: ExpressionSpecification = opts.locale === 'en' ? ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']] : opts.locale === 'ru' ? ['coalesce', ['get', 'name:ru'], ['get', 'name']] : ['coalesce', ['get', 'name:ka'], ['get', 'name']];
  const cls = (...v: string[]): ExpressionSpecification => ['match', ['get', 'class'], v, true, false];
  const width = (a: number, b: number): ExpressionSpecification => ['interpolate', ['exponential', 1.6], ['zoom'], 11, a, 18, b];
  const round = { 'line-cap': 'round', 'line-join': 'round' } as const;
  const main = cls('motorway', 'trunk', 'primary', 'secondary');
  const text = { 'text-color': c.label, 'text-halo-color': c.halo, 'text-halo-width': 1.4 };
  const src = { source: 'map', 'source-layer': '' };
  const at = (l: string) => ({ ...src, 'source-layer': l });
  return {
    version: 8,
    glyphs: `${TILES}/fonts/{fontstack}/{range}.pbf`,
    sources: { map: { type: 'vector', url: `${TILES}/planet` } },
    light: { anchor: 'map', position: [1.4, 215, 38], color: '#ffffff', intensity: opts.dark ? 0.35 : 0.28 },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': c.land } },
      { id: 'wood', type: 'fill', ...at('landcover'), filter: cls('wood', 'grass'), paint: { 'fill-color': c.green, 'fill-opacity': 0.7 } },
      { id: 'park', type: 'fill', ...at('park'), paint: { 'fill-color': c.green } },
      { id: 'water', type: 'fill', ...at('water'), paint: { 'fill-color': c.water } },
      { id: 'river', type: 'line', ...at('waterway'), paint: { 'line-color': c.water, 'line-width': width(0.6, 5) } },
      { id: 'rail', type: 'line', ...at('transportation'), minzoom: 12, filter: cls('rail'), paint: { 'line-color': c.rail, 'line-width': 1.2 } },
      { id: 'road-small', type: 'line', ...at('transportation'), minzoom: 12, filter: cls('minor', 'tertiary', 'service', 'track'), layout: round, paint: { 'line-color': c.road, 'line-width': width(0.4, 16) } },
      { id: 'road-edge', type: 'line', ...at('transportation'), filter: main, layout: round, paint: { 'line-color': c.edge, 'line-width': width(2, 34) } },
      { id: 'road-main', type: 'line', ...at('transportation'), filter: main, layout: round, paint: { 'line-color': c.main, 'line-width': width(1.2, 29) } },
      {
        id: 'buildings', type: 'fill-extrusion', ...at('building'), minzoom: 13,
        paint: {
          'fill-extrusion-color': c.wall,
          'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 13.8, ['coalesce', ['get', 'render_height'], 8]],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.94,
          'fill-extrusion-vertical-gradient': true,
        },
      },
      { id: 'road-name', type: 'symbol', ...at('transportation_name'), minzoom: 14, layout: { 'symbol-placement': 'line', 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': 11.5 }, paint: text },
      { id: 'place-small', type: 'symbol', ...at('place'), minzoom: 11, filter: cls('suburb', 'neighbourhood', 'quarter', 'village', 'hamlet'), layout: { 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-max-width': 8 }, paint: text },
      { id: 'place', type: 'symbol', ...at('place'), maxzoom: 13, filter: cls('city', 'town'), layout: { 'text-field': name, 'text-font': ['Noto Sans Bold'], 'text-size': ['match', ['get', 'class'], 'city', 17, 13] }, paint: text },
    ],
  };
}

export const TBILISI_CENTER: [number, number] = [44.7925, 41.7151];
