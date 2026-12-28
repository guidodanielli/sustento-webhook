/*
 * Próximos horarios libres de la llamada, para mostrar fuera de /agenda/.
 * Lo usan la home y el cierre de /metodo/. Estilos en /turnos.css. Necesita /origen.js y /agenda/agenda.js cargados antes.
 * Tocar un horario abre la agenda con ese turno ya elegido (?turno=).
 * Si la agenda no responde, el bloque no aparece y quedan los botones.
 */
(function () {
  'use strict';
  function limpiar(v) {
    return String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  }
  // Mismo formato que agendaConUtm() de /metodo/: así las reservas se comparan.
  function link(donde, turno) {
    var fuente = limpiar(window.origenSustento && window.origenSustento.source) || 'directo';
    return '/agenda/?utm_source=' + encodeURIComponent(fuente)
      + '&utm_medium=landing&utm_campaign=metodo&utm_content=' + encodeURIComponent(donde)
      + (turno ? '&turno=' + encodeURIComponent(turno) : '');
  }
  var caja = document.querySelector('[data-turnos]');
  // De dónde salió la reserva: "home-turno" en la home, "reservar-turno" en /metodo/.
  var donde = caja ? caja.getAttribute('data-turnos') : '';

  // Los botones de la home. Los de /metodo/ los arma su propio agendaConUtm().
  if (donde === 'home-turno') {
    Array.prototype.forEach.call(document.querySelectorAll('a[data-cta][href="/agenda/"]'), function (a) {
      a.href = link('home-' + a.getAttribute('data-cta'));
    });
  }

  var A = window.Agenda;
  if (!caja || !A) return;
  A.api('/api/agenda/horarios', { cache: 'no-store' }).then(function (r) {
    var turnos = r.status === 200 && Array.isArray(r.json.turnos) ? r.json.turnos : [];
    var tz = A.zona(), dias = [], porDia = {}, elegidos = [];
    turnos.forEach(function (t) {
      var d = A.claveDia(t.inicio, tz);
      if (!porDia[d]) { porDia[d] = []; dias.push(d); }
      porDia[d].push(t);
    });
    if (!dias.length) return;
    var lista = caja.querySelector('ul');
    // Tres días. De cada uno, tres horarios repartidos (el primero, uno del
    // medio y el último) y cuántos más hay: con uno solo parecía el único.
    dias.slice(0, 3).forEach(function (d) {
      var libres = porDia[d], n = libres.length;
      var ver = n <= 4 ? libres : [libres[0], libres[Math.floor(n / 2)], libres[n - 1]];
      var dia = A.cap(A.diaCorto(libres[0].inicio, tz));
      var horas = ver.map(function (t) {
        elegidos.push(t);
        var hora = A.hora(t.inicio, tz);
        var a = A.h('a', { href: link(donde, t.inicio), 'aria-label': dia + ', ' + hora + ' h', texto: hora });
        a.addEventListener('click', function () { A.track('turno_tocado', { donde: donde }); });
        return a;
      });
      if (n > ver.length) {
        horas.push(A.h('a', { href: link(donde), 'class': 'mas', 'aria-label': dia + ', ver ' + (n - ver.length) + ' horarios más', texto: '+' + (n - ver.length) + ' más' }));
      }
      lista.appendChild(A.h('li', {}, [A.h('strong', { texto: dia }), A.h('div', {}, horas)]));
    });
    if (elegidos.some(function (t) { return A.difiere(t.inicio); })) {
      caja.querySelector('[data-zona]').textContent = 'En tu hora local.';
    }
    caja.hidden = false;
  }).catch(function () {});
})();
