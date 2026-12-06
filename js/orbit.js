/* ==========================================================================
   EcoBusiness AI - Controles de los gráficos 3D
   Arrastrar: girar 360°.  Rueda, flecha arriba/abajo o W/S: acercar y alejar.
   Las teclas actúan sobre el gráfico que está bajo el mouse.
   ========================================================================== */
(function () {
  'use strict';
  let active = null;   // gráfico bajo el mouse o seleccionado

  window.addEventListener('keydown', (e) => {
    if (!active || !active.el.isConnected || !active.el.offsetParent) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
    const k = e.key.toLowerCase();
    const f = k === 'arrowup' || k === 'w' ? 1.12 : k === 'arrowdown' || k === 's' ? 1 / 1.12 : 0;
    if (f && active.zoom(f)) e.preventDefault();
  });

  window.Orbit = function (el, view, opts) {
    const o = Object.assign({ min: 0.5, max: 2.5, isOver: () => true, onChange: () => {} }, opts);
    const home = { yaw: view.yaw, pitch: view.pitch, zoom: view.zoom };
    const local = (e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const api = {
      el,
      zoom(f) {   // devuelve false si ya llegó al límite
        const z = Math.min(o.max, Math.max(o.min, view.zoom * f));
        if (Math.abs(z - view.zoom) < 1e-4) return false;
        view.zoom = z; o.onChange(); return true;
      },
      reset() { Object.assign(view, home); o.onChange(); },
    };
    let drag = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      drag = [e.clientX, e.clientY];
      active = api;
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
      el.classList.add('grabbing');
    });
    el.addEventListener('pointermove', (e) => {
      const [x, y] = local(e);
      if (drag) {
        view.yaw -= (e.clientX - drag[0]) * 0.009;
        view.pitch = Math.max(-1.4, Math.min(1.4, view.pitch + (e.clientY - drag[1]) * 0.007));
        drag = [e.clientX, e.clientY];
        o.onChange();
      } else if (o.isOver(x, y)) active = api;
      else if (active === api) active = null;
    });
    const end = () => { drag = null; el.classList.remove('grabbing'); };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('pointerleave', () => { if (!drag && active === api) active = null; });
    el.addEventListener('focus', () => { active = api; });
    el.addEventListener('wheel', (e) => {
      const [x, y] = local(e);
      if (!o.isOver(x, y)) return;                 // fuera del gráfico la página baja normal
      if (api.zoom(Math.exp(-e.deltaY * 0.0012))) e.preventDefault();
    }, { passive: false });
    return api;
  };
})();
