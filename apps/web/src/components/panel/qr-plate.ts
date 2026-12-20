/** Printable address plate (PNG, A5 at 300 dpi): business name, QR code, link. */
export async function downloadPlate(name: string, slug: string, url: string) {
  const [{ encode }] = await Promise.all([import('uqr'), document.fonts.ready]);
  const W = 1748;
  const H = 2480;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const font = getComputedStyle(document.body).fontFamily;
  const box = (inset: number, r: number, fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(inset, inset, W - inset * 2, H - inset * 2, r);
    g.fill();
  };
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);
  box(40, 110, '#123f9c');
  box(80, 80, '#ffffff');
  box(100, 64, '#123f9c');
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const line = (text: string, y: number, size: number, weight: number) => {
    let s = size;
    do g.font = `${weight} ${s}px ${font}`;
    while (g.measureText(text).width > W - 360 && (s -= 4) > 30);
    g.fillText(text, W / 2, y);
  };
  line(name, 360, 150, 700);
  const qr = encode(url, { ecc: 'M', border: 0 });
  const side = 1180;
  const x0 = (W - side) / 2;
  const y0 = 600;
  g.beginPath();
  g.roundRect(x0 - 70, y0 - 70, side + 140, side + 140, 50);
  g.fill();
  g.fillStyle = '#0d1b33';
  const cell = side / qr.size;
  // whole pixels, so no hairlines appear between modules
  qr.data.forEach((row, y) =>
    row.forEach((on, x) => {
      if (on) g.fillRect(Math.floor(x0 + x * cell), Math.floor(y0 + y * cell), Math.ceil(cell), Math.ceil(cell));
    }),
  );
  g.fillStyle = '#ffffff';
  line(`lokacia.ge/${slug}`, 2130, 120, 700);
  const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('canvas'))), 'image/png'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `lokacia-${slug}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
