import Script from 'next/script';
import { CityCounters } from './CityCounters';

export function TrackingScripts({ city }: { city?: string }) {
  const cityCounterId =
    city === 'samara' ? 100325084 : city === 'togliatti' ? 100601350 : null;
  return (
    <>
      <Script id="varioqub" strategy="beforeInteractive">
        {`
        (function(v,a,r,i,o,q,u,b){
          v[o]=v[o]||function(){(v[o].a=v[o].a||[]).push(arguments)};
          q=a.createElement(r);
          q.async=true;
          q.src=i;
          u=a.getElementsByTagName(r)[0];
          u && u.parentNode && u.parentNode.insertBefore(q,u);
          q.addEventListener('error', function(){
            function fn(args){
              b=args[args.length - 1];
              if(typeof b === 'function'){
                b({ flags: {} });
              }
            }
            (v[o].a || []).forEach(fn);
            v[o] = function(){
              fn(arguments);
            };
          });
        })(window, document, 'script', 'https://abt.s3.yandex.net/expjs/latest/exp.js', 'ymab');
      `}
      </Script>

      {/* YM init (после интерактива) */}
      <Script id="ym-init" strategy="afterInteractive">
        {`
        (function(m,e,t,r,i,k,a){
          m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
          m[i].l=1*new Date();
          for (var j=0;j<document.scripts.length;j++){ if(document.scripts[j].src===r){ return; } }
          k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a);
        })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js', 'ym');

        ym(47085879, 'init', {
          clickmap:true,
          trackLinks:true,
          accurateTrackBounce:true,
          webvisor:true,
          defer:true,
          ecommerce:"dataLayer"
        });

      `}
      </Script>
      {cityCounterId && (
        <Script
          key={cityCounterId}
          id={`ym-city-${cityCounterId}`}
          strategy="afterInteractive"
        >
          {`ym(${cityCounterId}, 'init', {
          clickmap:true, trackLinks:true, accurateTrackBounce:true,
          defer:true, ecommerce:"dataLayer"
        });`}
        </Script>
      )}

      {/* Очередь событий готова сразу; внешний пиксель не задерживает загрузку страницы. */}
      <Script id="telegram-pixel" strategy="afterInteractive">
        {`
        (function(t,g){
          t[g] || (
            g = t[g] = function() {
              g.run ? g.run.apply(g, arguments) : g.queue.push(arguments);
            },
            g.queue = []
          );
        })(window, 'tgp');
        tgp('init', 'HbWMUPHc');
      `}
      </Script>
      <Script
        id="telegram-pixel-sdk"
        src="https://telegram.org/js/pixel.js"
        strategy="lazyOnload"
      />

      {/* Top.Mail по городу */}
      <CityCounters city={city} />
    </>
  );
}
