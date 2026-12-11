/* =========================================================================
   INVITACIÓN DESLIZABLE · apertura y música
   - La pantalla de apertura cubre todo hasta que la persona toca.
   - Al abrir: suena la música del JSON y empieza el avance automático.
   - Al salir de la pestaña se pausa; al volver sigue solo si estaba sonando.
     La pausa manual siempre se respeta.
   ========================================================================= */
(() => {
  "use strict";

  const ns = window.InvitacionFormal;
  const h = ns.h;

  if ("scrollRestoration" in history) history.scrollRestoration = "manual";

  ns.registrar("musica-y-apertura", (d) => {
    const apertura = h.id("apertura");
    const audio = h.id("musica");
    const boton = h.id("musica-boton");
    const cfg = d.json.musica || {};
    let pausaManual = false;
    let sonabaAlSalir = false;

    window.scrollTo(0, 0);
    document.body.classList.add("cerrada");

    function pintarBoton() {
      const sonando = !audio.paused;
      boton.setAttribute("aria-pressed", String(sonando));
      boton.setAttribute("aria-label", sonando ? "Pausar música" : "Reproducir música");
    }

    function reproducir() {
      if (!audio.src) return;
      const intento = audio.play();
      if (intento?.catch) intento.catch(() => pintarBoton());
    }

    audio.addEventListener("play", pintarBoton);
    audio.addEventListener("pause", pintarBoton);

    if (cfg.archivo) {
      audio.src = cfg.archivo;
      audio.volume = Math.min(1, Math.max(0, Number(cfg.volumen ?? 0.7)));
    }

    boton.addEventListener("click", () => {
      if (audio.paused) {
        pausaManual = false;
        reproducir();
      } else {
        pausaManual = true;
        audio.pause();
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        sonabaAlSalir = !audio.paused;
        audio.pause();
      } else if (sonabaAlSalir && !pausaManual) {
        reproducir();
      }
    });

    // Un toque arranca el video (y la música); al terminar se abre la invitación.
    const video = h.id("apertura-video");
    let iniciada = false;
    let respaldo = 0;

    function abrir() {
      if (apertura.classList.contains("abierta")) return;
      window.clearTimeout(respaldo);
      video?.pause();
      apertura.classList.add("abierta");
      apertura.setAttribute("aria-hidden", "true");
      document.body.classList.remove("cerrada");
      h.id("invitacion").focus({ preventScroll: true });
      ns.avance?.iniciar();
    }

    function iniciar() {
      if (iniciada || apertura.classList.contains("abierta")) return;
      iniciada = true;
      if (cfg.archivo) {
        boton.hidden = false;
        reproducir();
      }
      if (!video || !video.getAttribute("src")) return abrir();
      apertura.classList.add("reproduciendo");
      video.addEventListener("ended", abrir, { once: true });
      video.addEventListener("error", abrir, { once: true });
      respaldo = window.setTimeout(abrir, 8500);
      try { video.currentTime = 0; } catch (_) {}
      const intento = video.play();
      if (intento?.catch) intento.catch(abrir);
    }

    apertura.addEventListener("click", iniciar);
    apertura.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        iniciar();
      }
    });
    apertura.focus({ preventScroll: true });
  });
})();
