import Script from 'next/script';

export function CityCounters({ city }: { city?: string }) {
  const counters =
    city === 'togliatti'
      ? ['3321706', '3637103', '3646239']
      : city === 'samara'
        ? ['3588691', '3621394']
        : [];
  if (!counters.length) return null;
  return (
    <Script key={city} id={'tmr-' + city} strategy="afterInteractive">{`
      var _tmr = window._tmr || (window._tmr = []);
      ${JSON.stringify(counters)}.forEach(function (id) {
        _tmr.push({id: id, type: "pageView", start: (new Date()).getTime()});
      });
      (function (d, w, id) {
        if (d.getElementById(id)) return;
        var ts = d.createElement("script"); ts.type = "text/javascript"; ts.async = true; ts.id = id;
        ts.src = "https://top-fwz1.mail.ru/js/code.js";
        var f = function () {var s = d.getElementsByTagName("script")[0]; s.parentNode.insertBefore(ts, s);};
        if (w.opera == "[object Opera]") { d.addEventListener("DOMContentLoaded", f, false); } else { f(); }
      })(document, window, "tmr-code");
    `}</Script>
  );
}
