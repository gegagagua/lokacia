import { getTranslations } from 'next-intl/server';
import Link from '@/i18n/link';

/** The Google tag container id from GTM_ID on the server; empty (development, tests) = no tag and no cookie question. */
export function tagId(): string {
  const id = process.env.GTM_ID ?? '';
  return /^GTM-[A-Z0-9]+$/.test(id) ? id : '';
}

/**
 * Cookie question and the Google tag (the container sends page views to Google Analytics).
 * - The tag starts only after the visitor agrees; the answer is kept in the browser (localStorage `lokacia-consent`: yes / no).
 * - With consent it starts on the visitor's first touch, key or scroll, or 3.5 s after the page has loaded, so it never competes with the page itself.
 * - It never starts on a customer's booking link (the address is the key to the booking), the login page or the owner panel.
 *   Once it runs, a link into those pages is opened as a full page load, so the tag is not carried there by a client transition.
 * - Only analytics storage is granted; advertising storage stays denied.
 * - Without a yes, Google Analytics cookies left from an earlier visit are deleted.
 * The question is plain HTML switched by the inline script (no React state), so it is in the first paint and costs no client code.
 * Any element with data-consent="yes|no|ask" works as a control (the footer has the "ask" link).
 * Events: `window.lkTrack(name, params)` and a click on any element with `data-ev="name"` (its `data-ev-*` attributes are the parameters)
 * send a Google Analytics event, and only while the tag runs; see lib/track.ts.
 */
export async function GoogleTag() {
  const id = tagId();
  if (!id) return null;
  const t = await getTranslations('site.consent');
  const code = `(function(w,d,i){var K='lokacia-consent',bar=d.getElementById('consent'),on=0,armed=0;function get(){try{return localStorage.getItem(K)}catch(e){return null}}function set(v){try{localStorage.setItem(K,v)}catch(e){}}function priv(p){return /^\\/(b|panel|login)(\\/|$)/.test((p||location.pathname).replace(/^\\/(en|ru)(?=\\/|$)/,''))}function show(v){if(bar)bar.hidden=!v}function go(){if(on||get()!=='yes'||priv())return;on=1;w.dataLayer=w.dataLayer||[];w.gtag=function(){w.dataLayer.push(arguments)};w.gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});w.gtag('js',new Date());w.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});var s=d.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtm.js?id='+i;d.head.appendChild(s)}function arm(){if(armed)return;armed=1;['pointerdown','keydown','touchstart','scroll'].forEach(function(e){w.addEventListener(e,go,{once:true,passive:true})});function later(){setTimeout(go,3500)}if(d.readyState==='complete')later();else w.addEventListener('load',later,{once:true})}function wipe(){d.cookie.split(';').forEach(function(c){var n=c.split('=')[0].trim();if(n.indexOf('_ga')===0){var h=location.hostname;[h,'.'+h,'.'+h.split('.').slice(-2).join('.')].forEach(function(x){d.cookie=n+'=;path=/;max-age=0;domain='+x});d.cookie=n+'=;path=/;max-age=0'}})}w.lkTrack=function(n,p){if(!on||!n)return;var o={},k;for(k in p||{}){if(p[k]!==undefined&&p[k]!=='')o[k]=p[k]}w.gtag('event',n,o)};d.addEventListener('click',function(e){var b=e.target&&e.target.closest?e.target.closest('[data-ev]'):null;if(!b)return;go();var s=b.dataset,p={},k;for(k in s){if(k.length>2&&k.indexOf('ev')===0)p[k.charAt(2).toLowerCase()+k.slice(3)]=s[k]}w.lkTrack(s.ev,p)},true);d.addEventListener('click',function(e){var b=e.target&&e.target.closest?e.target.closest('[data-consent]'):null;if(!b)return;var v=b.getAttribute('data-consent');if(v==='yes'){set('yes');show(false);go()}else if(v==='no'){set('no');show(false);wipe();if(on)location.reload()}else{show(true);var f=bar&&bar.querySelector('button');if(f)f.focus()}});d.addEventListener('click',function(e){if(!on||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;var a=e.target&&e.target.closest?e.target.closest('a[href]'):null;if(!a||a.target==='_blank'||a.origin!==location.origin||!priv(a.pathname))return;e.preventDefault();e.stopPropagation();location.assign(a.href)},true);var c=get();if(c==='yes')arm();else{wipe();if(c!=='no'&&!priv())show(true)}})(window,document,'${id}');`;
  return (
    <>
      <section id="consent" hidden suppressHydrationWarning aria-label={t('label')} className="fixed inset-x-0 bottom-0 z-[90] border-t border-border-strong bg-surface">
        <div className="container-page flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
          <p className="text-[14px] leading-snug sm:text-[15px]">
            {t('text')}{' '}
            <Link href="/pages/privacy" prefetch={false} className="underline underline-offset-4">
              {t('more')}
            </Link>
          </p>
          <div className="flex shrink-0 gap-2">
            <button type="button" data-consent="no" className="btn btn-quiet min-h-11 flex-1 whitespace-nowrap px-4 py-2 text-[15px]">
              {t('decline')}
            </button>
            <button type="button" data-consent="yes" className="btn btn-quiet min-h-11 flex-1 whitespace-nowrap px-4 py-2 text-[15px]">
              {t('accept')}
            </button>
          </div>
        </div>
      </section>
      <script dangerouslySetInnerHTML={{ __html: code }} />
    </>
  );
}
