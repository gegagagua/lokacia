/**
 * Google tag (the container sends page views to Google Analytics).
 * - Starts with the visitor's first touch, key or scroll, or 3.5 s after the page has loaded, so it never competes with the page itself.
 * - Never starts on a customer's booking link (the address is the key to the booking), the login page or the owner panel.
 * The id comes from GTM_ID on the server; without it nothing is rendered (development, tests).
 */
export function GoogleTag() {
  const id = process.env.GTM_ID ?? '';
  if (!/^GTM-[A-Z0-9]+$/.test(id)) return null;
  const code = `(function(w,d,i){var p=location.pathname.replace(/^\\/(en|ru)(?=\\/|$)/,'');if(/^\\/(b|panel|login)(\\/|$)/.test(p))return;w.dataLayer=w.dataLayer||[];w.gtag=function(){w.dataLayer.push(arguments)};var on=0;function go(){if(on)return;on=1;w.gtag('js',new Date());w.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});var s=d.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtm.js?id='+i;d.head.appendChild(s)}['pointerdown','keydown','touchstart','scroll'].forEach(function(e){w.addEventListener(e,go,{once:true,passive:true})});function later(){setTimeout(go,3500)}if(d.readyState==='complete')later();else w.addEventListener('load',later,{once:true})})(window,document,'${id}');`;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
