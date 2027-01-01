// Draws the profile picture and the Facebook cover of the social pages into video/out/social/ (run from the repo root: node e2e/social-images.mjs).
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
const font = (f) => `url(data:font/woff2;base64,${readFileSync(new URL(`../video/public/fonts/${f}`, import.meta.url)).toString('base64')})`;
const css = `@font-face{font-family:F;font-weight:400;src:${font('firago-ka-400.woff2')}}@font-face{font-family:F;font-weight:500;src:${font('firago-site-500.woff2')}}
*{margin:0;box-sizing:border-box}body{font-family:F,system-ui,sans-serif;color:#15172b}`;
const pin = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 32 32"><path d="M3 29V16A13 13 0 1 1 16 29Z" fill="#CF1F47"/><circle cx="16" cy="16" r="4.9" fill="#fff"/></svg>`;
const shots = {
  'profile.png': [1024, 1024, `<div style="width:1024px;height:1024px;background:#f5f6fa;display:grid;place-items:center">${pin(520)}</div>`],
  // Facebook shows the middle of the cover on phones: everything sits in the centre 60 %.
  'cover.png': [1640, 924, `<div style="width:1640px;height:924px;background:#f5f6fa;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:30px;text-align:center;padding-bottom:170px">
    <div style="display:flex;align-items:center;gap:22px">${pin(96)}<span style="font-size:88px;font-weight:500">lokacia.ge</span></div>
    <div style="font-size:50px;font-weight:500;max-width:1000px;line-height:1.25">ბიზნესის გვერდი და ონლაინ ჩაწერა ერთ ლინკში</div>
    <div style="font-size:32px;color:#565b74;max-width:940px;line-height:1.4">სალონებისთვის, ბარბერშოპებისთვის და გეიმ რუმებისთვის. ჯავშნის SMS უფასოა.</div>
  </div>`],
};
const b = await chromium.launch({ channel: 'chrome' });
for (const [name, [w, h, html]] of Object.entries(shots)) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.setContent(`<style>${css}</style>${html}`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: `video/out/social/${name}` });
}
await b.close();
