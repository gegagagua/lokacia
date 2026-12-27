/** Opens the visitor's own maps app with the route; works with the address alone when the place has no point. */
export const routeUrl = (p: { lat: number | null; lng: number | null; address: string }) =>
  `https://www.google.com/maps/dir/?api=1&destination=${p.lat !== null && p.lng !== null ? `${p.lat},${p.lng}` : encodeURIComponent(p.address)}`;
