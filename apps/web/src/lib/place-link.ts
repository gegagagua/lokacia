/**
 * A directory entry (a place without a page here) links to the place's own card on Google Maps, in a new tab:
 * there a visitor gets directions or calls. The card's address comes from the API; a search by name and address stands in when it is missing.
 */
export const placeUrl = (p: { name: string; address: string; mapUrl?: string }) => p.mapUrl ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${p.address}`)}`;

/** +995555201414 → +995 555 20 14 14, +995322772474 → +995 32 277 24 74; any other number is shown as it is. */
export function phoneLabel(phone: string): string {
  const n = /^\+995(\d{9})$/.exec(phone)?.[1];
  if (!n) return phone;
  return n.startsWith('32') ? `+995 32 ${n.slice(2, 5)} ${n.slice(5, 7)} ${n.slice(7)}` : `+995 ${n.slice(0, 3)} ${n.slice(3, 5)} ${n.slice(5, 7)} ${n.slice(7)}`;
}
