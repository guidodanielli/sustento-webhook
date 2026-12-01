/*
 * Google Analytics 4 (G-XWB479SER1) + aviso de cookies. Desde el 01/12/2026.
 *
 * Por qué GA además de Vercel: Vercel Hobby guarda 31 días y no separa por
 * utm. GA guarda 14 meses y atribuye cada visita y cada reserva a su campaña.
 *
 * GA usa cookies, así que NO se carga hasta que la persona acepta. El <head>
 * de cada página define gtag() con todo el consentimiento en "denied" y deja
 * la URL del script en window.GA_SRC. Este archivo:
 *   - si ya aceptó (localStorage "sustento_cookies" = "si"): carga GA;
 *   - si ya rechazó ("no"): no hace nada;
 *   - si no eligió: muestra el aviso abajo de la pantalla.
 * Sin aceptar, gtag.js no se descarga y no sale ningún dato a Google.
 *
 * UTMs: GA lee los utm_* de la URL del primer hit de la sesión. Si la persona
 * entró con utm y aceptó recién en la segunda página, esa URL ya no los tiene.
 * Por eso el primer hit de la pestaña usa el utm guardado por origen.js
 * (sessionStorage "sustento_origen"), que es la primera página de la visita.
 *
 * El parámetro "t" (token de /agenda/gestionar/) nunca va a Google.
 *
 * Para reabrir el aviso: window.cookiesSustento.abrir() (link en /privacidad/).
 */
(function () {
  var ID = 'G-XWB479SER1';
  var CLAVE = 'sustento_cookies';
  var cargado = false;

  window.dataLayer = window.dataLayer || [];
  if (!window.gtag) window.gtag = function () { window.dataLayer.push(arguments); };

  function leer() {
    try { return localStorage.getItem(CLAVE); } catch (e) { return null; }
  }
  function guardar(v) {
    try { localStorage.setItem(CLAVE, v); } catch (e) {}
  }

  // URL que ve GA: sin el token de la agenda y, en el primer hit de la
  // pestaña, con el utm de la página de entrada si esta no lo trae.
  function paginaParaGA() {
    var p = new URLSearchParams(location.search);
    p.delete('t');
    if (!p.get('utm_source')) {
      var yaUsado = false;
      try { yaUsado = sessionStorage.getItem('sustento_ga_utm') === '1'; } catch (e) {}
      if (!yaUsado) {
        var o = null;
        try { o = JSON.parse(sessionStorage.getItem('sustento_origen') || 'null'); } catch (e) {}
        if (o && o.utm) {
          ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].forEach(function (k) {
            if (o.utm[k]) p.set(k, o.utm[k]);
          });
        }
      }
    }
    try { sessionStorage.setItem('sustento_ga_utm', '1'); } catch (e) {}
    var q = p.toString();
    return location.origin + location.pathname + (q ? '?' + q : '') + location.hash;
  }

  function cargarGA() {
    if (cargado) return;
    cargado = true;
    gtag('consent', 'update', { analytics_storage: 'granted' });
    gtag('js', new Date());
    gtag('config', ID, { page_location: paginaParaGA() });
    var s = document.createElement('script');
    s.async = true;
    s.src = window.GA_SRC || ('https://www.googletagmanager.com/gtag/js?id=' + ID);
    document.head.appendChild(s);
  }

  // ---------- El aviso ----------
  var CSS = ''
    + '.ck{position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483000;max-width:520px;margin:0 auto;'
    + 'background:#f5eee0;color:#1f2a1d;border:1px solid #e2d5bb;border-radius:14px;'
    + 'box-shadow:0 10px 30px rgba(15,58,14,.18);padding:16px 18px;'
    + "font-family:'DM Sans',system-ui,-apple-system,sans-serif;font-size:14.5px;line-height:1.45;"
    + 'transform:translateY(12px);opacity:0;transition:transform .35s cubic-bezier(.22,1,.36,1),opacity .35s}'
    + '.ck.ck-on{transform:none;opacity:1}'
    + '.ck p{margin:0 0 12px}'
    + '.ck a{color:#1e6f1d;text-decoration:underline}'
    + '.ck-btns{display:flex;gap:8px;flex-wrap:wrap}'
    + '.ck button{font:inherit;font-weight:600;border-radius:999px;padding:9px 18px;cursor:pointer;border:1.5px solid #1e6f1d}'
    + '.ck .ck-si{background:#1e6f1d;color:#fff}'
    + '.ck .ck-si:hover{background:#0f3a0e;border-color:#0f3a0e}'
    + '.ck .ck-no{background:transparent;color:#1e6f1d}'
    + '.ck .ck-no:hover{background:#ede3ce}'
    + '.ck button:focus-visible{outline:2px solid #c47b3a;outline-offset:2px}'
    + '@media (prefers-reduced-motion:reduce){.ck{transition:none}}';

  var caja = null;

  function cerrar() {
    if (!caja) return;
    var c = caja;
    caja = null;
    c.classList.remove('ck-on');
    setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); }, 350);
  }

  function elegir(v) {
    guardar(v);
    if (v === 'si') cargarGA();
    else if (cargado) {
      // Rechazó después de haber aceptado: se corta lo que queda de la visita.
      gtag('consent', 'update', { analytics_storage: 'denied' });
    }
    cerrar();
  }

  function abrir() {
    if (caja || !document.body) return;
    if (!document.getElementById('ck-css')) {
      var st = document.createElement('style');
      st.id = 'ck-css';
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    caja = document.createElement('div');
    caja.className = 'ck';
    caja.setAttribute('role', 'region');
    caja.setAttribute('aria-label', 'Aviso de cookies');
    caja.innerHTML = '<p>Uso cookies de Google Analytics para saber cómo llegás a la web y qué te sirve. '
      + 'No te identifican y no las uso para publicidad. <a href="/privacidad/#cookies">Más info</a></p>'
      + '<div class="ck-btns"><button type="button" class="ck-si">Aceptar</button>'
      + '<button type="button" class="ck-no">No, gracias</button></div>';
    caja.querySelector('.ck-si').addEventListener('click', function () { elegir('si'); });
    caja.querySelector('.ck-no').addEventListener('click', function () { elegir('no'); });
    document.body.appendChild(caja);
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (caja) caja.classList.add('ck-on'); }); });
  }

  window.cookiesSustento = { abrir: abrir };

  try {
    var v = leer();
    if (v === 'si') cargarGA();
    else if (v !== 'no') {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', abrir);
      else abrir();
    }
  } catch (e) {}
})();
