/** Decorative plan of a few streets: numbered plates around the visitor's dot. */
const PLATES = [
  { x: 92, y: 74, n: 7 },
  { x: 330, y: 58, n: 12 },
  { x: 388, y: 206, n: 33 },
  { x: 120, y: 232, n: 8 },
];
export function StreetMap() {
  return (
    <svg viewBox="0 0 480 300" aria-hidden className="w-full rounded-photo bg-surface-3 max-md:order-first">
      <g stroke="var(--surface)" strokeLinecap="round" fill="none">
        <path strokeWidth="22" d="M-10 128C90 118 150 170 250 152S410 96 500 120" />
        <path strokeWidth="16" d="M196-10C206 70 232 100 250 152S236 250 262 310" />
        <path strokeWidth="9" d="M60-10 78 124M-10 210 198 190M350-10 342 118M410 112 430 310M262 236 440 252M120 310 140 196M210 60 346 40" />
      </g>
      {PLATES.map((p) => (
        <g key={p.n} transform={`translate(${p.x} ${p.y})`}>
          <rect width="48" height="34" rx="7" fill="#123f9c" />
          <rect x="3" y="3" width="42" height="28" rx="4.6" fill="none" stroke="#fff" strokeWidth="1.6" />
          <text x="24" y="23" textAnchor="middle" fill="#fff" fontWeight="700" fontSize="16">
            {p.n}
          </text>
        </g>
      ))}
      <circle cx="250" cy="152" r="34" fill="var(--accent)" opacity=".22" />
      <circle cx="250" cy="152" r="12" fill="var(--accent)" stroke="#fff" strokeWidth="4" />
    </svg>
  );
}
