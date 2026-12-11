/* =========================================================================
   INVITACIÓN DESLIZABLE · desplazamiento automático
   Empieza después de abrir la invitación (avance.inicioMs), baja a
   avance.velocidad px por segundo y se pausa cuando la persona toca, desliza,
   usa la rueda o escribe; sigue sola tras avance.pausaMs.
   Si el demo carga /Assets/js/logica/pausa-autoscroll.js (botón Pausar/Seguir
   de todo el catálogo), ese archivo toma el control con PistacheAutoScrollMotor.
   ========================================================================= */
(() => {
  "use strict";

  const ns = window.InvitacionFormal;

  const estado = { cfg: null, cuadro: 0, reanudar: 0, ultimo: 0, y: 0, cedido: false, iniciado: false };

  const limite = () => Math.max(0, document.documentElement.scrollHeight - innerHeight);
  const ocupado = () => {
    const activo = document.activeElement;
    return document.hidden ||
      document.body.classList.contains("lightbox-open") ||
      !!activo?.matches?.("input, textarea, select");
  };

  function detener() {
    if (estado.cuadro) cancelAnimationFrame(estado.cuadro);
    estado.cuadro = 0;
  }

  function seguir() {
    if (estado.cedido || estado.cuadro || !estado.iniciado) return;
    estado.y = scrollY;
    estado.ultimo = 0;
    estado.cuadro = requestAnimationFrame(paso);
  }

  function esperar(ms) {
    detener();
    clearTimeout(estado.reanudar);
    estado.reanudar = setTimeout(seguir, ms);
  }

  function paso(ahora) {
    estado.cuadro = 0;
    if (estado.cedido) return;
    if (ocupado()) return esperar(900);
    const dt = estado.ultimo ? Math.min(ahora - estado.ultimo, 64) : 16;
    estado.ultimo = ahora;
    // Si la persona movió la página, se sigue desde ahí (nunca regresa).
    if (Math.abs(scrollY - estado.y) > 3) estado.y = scrollY;
    const tope = limite();
    if (estado.y >= tope - 1) return esperar(1500); // espera por fotos que aún cargan
    estado.y = Math.min(tope, estado.y + (estado.cfg.velocidad * dt) / 1000);
    window.scrollTo({ top: estado.y, left: 0, behavior: "instant" });
    estado.cuadro = requestAnimationFrame(paso);
  }

  function gesto(e) {
    if (!e.isTrusted || !estado.iniciado || estado.cedido) return;
    if (e.target.closest?.("#musica-boton")) return;
    esperar(estado.cfg.pausaMs);
  }

  ns.registrar("avance", (d) => {
    const j = d.json.avance || {};
    estado.cfg = {
      activo: j.activo !== false,
      inicioMs: Number(j.inicioMs ?? 1600),
      velocidad: Math.max(10, Number(j.velocidad ?? 42)),
      pausaMs: Math.max(1000, Number(j.pausaMs ?? 3600))
    };
    ["pointerdown", "touchstart", "wheel", "keydown"].forEach((tipo) =>
      addEventListener(tipo, gesto, { passive: true, capture: true }));
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) detener();
      else if (estado.iniciado) esperar(900);
    });
  });

  ns.avance = {
    iniciar() {
      if (!estado.cfg?.activo || estado.iniciado) return;
      estado.iniciado = true;
      esperar(estado.cfg.inicioMs);
    }
  };

  // El botón Pausar/Seguir compartido del catálogo detiene este motor y avanza con el suyo.
  window.PistacheAutoScrollMotor = {
    pausar() {
      estado.cedido = true;
      clearTimeout(estado.reanudar);
      detener();
    }
  };
  ["pistache:manual-navigation", "demo:manualNavigation"].forEach((nombre) =>
    addEventListener(nombre, () => window.PistacheAutoScrollMotor.pausar()));
})();
