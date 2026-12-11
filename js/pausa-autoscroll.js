/* =========================================================================
   MARK: AUTO-SCROLL UNIFICADO + BOTON PAUSAR / SEGUIR (todos los demos)

   Cada demo trae su propio motor de auto-scroll (hay decenas de versiones y
   muchas avanzan a tirones). Este archivo toma el control en todos:

   1. Espera a que el motor original del demo intente bajar (así se respeta
      qué demos tienen auto-scroll activo y cuáles no).
   2. Lo detiene (API window.PistacheAutoScrollMotor si existe; si no, con el
      gesto que todos respetan: un "toque" simulado sostenido) y le bloquea
      los pasitos que intente escribir después.
   3. ANTES de bajar muestra el botón con un globo que explica
      "Pausar para detenerla / Seguir para continuar".
   4. Avanza con un solo motor suave: un paso por cuadro de pantalla,
      por tiempo real y con subpíxeles.

   MARK: REGLA DEL DESPLAZAMIENTO MANUAL
   - Tocar SIN deslizar (abrir una foto, la música, un botón): pausa corta y
     sigue sola tras REANUDAR_TOQUE_MS.
   - Deslizar con el dedo, la rueda, el panel táctil, la barra o las teclas de
     desplazamiento: el avance se detiene AL INSTANTE y ya NO vuelve solo.
     El botón queda en «▶ Seguir» por si la persona quiere reactivarlo.
   - iPhone / Safari: el motor se suelta en el mismo pointerdown/touchstart
     (antes de que el dedo arrastre) y nada escribe el scroll mientras dura la
     inercia; escribirlo ahí es lo que cortaba la inercia y daba tirones.
   No actúa en ?capture / ?screenshot ni en el marco exterior de PC.

   MARK: VELOCIDAD POR INVITACIÓN (opcional)
   <html data-velocidad-avance="0.88"> fija los px por cada 16 ms de esa
   página (entre 0.6 y 1.3). Sin el atributo, todo sigue igual que siempre.
   ========================================================================= */
(() => {
  "use strict";

  const params = new URLSearchParams(location.search);
  if (params.has("capture") || params.has("screenshot")) return;
  if (document.documentElement?.classList.contains("vista-celular-pc")) return;

  // MARK: AJUSTES
  const EXPLICACION_MS = 4200;     // tiempo del globo antes de empezar a bajar
  const REANUDAR_TOQUE_MS = 3600;  // tras un toque SIN deslizar, sigue sola después de esto
  const VELOCIDAD_BASE = 0.75;     // px por cada 16 ms (la misma de los motores originales)
  const UMBRAL_ARRASTRE = 10;      // px verticales del dedo para contar como desplazamiento
  const VENTANA_TOQUE_MS = 1500;   // tras un clic se permiten saltos de botones (Volver al inicio…)
  const INERCIA_MS = 2500;         // lo que puede seguir moviéndose la página tras soltar el dedo
  const SIMULADO = "__pistachePausa";
  const AVISO_VIEJO = /avanzar[aá]\s+autom[aá]ticamente|bajar[aá]\s+sola|desplazar[aá]\s+autom/i;
  const TECLAS_DESPLAZAMIENTO = /^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| |Spacebar)$/;

  const estado = {
    fase: "detectando",          // detectando → explicando → avanzando
    pausadoBoton: false,         // botón Pausar o desplazamiento manual: no se reanuda solo
    pausadoToque: false,         // toque sin deslizar: pausa corta
    reanudar: 0,
    cuadro: 0,
    ultimoPaso: 0,
    objetivo: 0,
    velocidad: VELOCIDAD_BASE,
    ultimoGesto: 0,              // cualquier gesto real
    ultimoToque: 0,              // último clic (toque sin deslizar)
    ultimoDesplazamiento: 0,     // última rueda, tecla de desplazamiento o arrastre del dedo
    recorridoManual: 0,          // px movidos a mano antes de tomar el control
    sosten: 0
  };
  const dedo = { activo: false, arrastre: false, x: 0, y: 0 };
  let ratonEnBarra = false;
  let boton = null;
  let globo = null;

  // MARK: ESCRITURA PROPIA DEL SCROLL
  // behavior "instant" ignora cualquier scroll-behavior: smooth del CSS o de
  // otros scripts (con smooth cada paso se volvía una mini animación a tirones).
  const nativo = { scrollTo: window.scrollTo.bind(window), scrollBy: window.scrollBy.bind(window) };
  const irA = top => nativo.scrollTo({ top, left: 0, behavior: "instant" });

  // MARK: BLOQUEO DE MOTORES VIEJOS
  // Mientras este motor tiene el control se ignoran los pasitos (hasta 12 px,
  // hacia arriba o abajo) y las ráfagas que escriba cualquier otro auto-scroll,
  // también mientras la persona desliza o la página sigue por inercia.
  // Solo pasan los saltos sueltos y lo que siga a un clic ("Volver al inicio",
  // menú, "Ver de nuevo").
  const escriturasAjenas = [];
  function pasoAjeno(destino) {
    if (typeof destino !== "number" || !isFinite(destino)) return false;
    // Antes de tomar el control se deja mover al motor original (así se le
    // detecta), salvo que la persona ya se haya desplazado a mano.
    if (estado.fase === "detectando" && !estado.pausadoBoton) return false;
    // ScrollTrigger, al recalcular, sube la página a 0 y la regresa: eso
    // nunca se bloquea (si no, la página se quedaba arriba).
    if (window.ScrollTrigger?.isRefreshing) return false;
    const ahora = performance.now();
    // Solo si el clic fue lo último que hizo la persona (no si después deslizó).
    if (ahora - estado.ultimoToque < VENTANA_TOQUE_MS && estado.ultimoToque > estado.ultimoDesplazamiento) return false;
    const diferencia = Math.abs(destino - scrollY);
    if (diferencia <= 0.01) return false;            // no mueve nada (p. ej. recálculos)
    // Un auto-scroll escribe en cada cuadro: varias escrituras en medio segundo
    // son de un motor viejo y se ignoran aunque el salto sea grande (con su
    // objetivo atrasado jalaría la página hacia atrás).
    escriturasAjenas.push(ahora);
    while (escriturasAjenas.length && ahora - escriturasAjenas[0] > 600) escriturasAjenas.shift();
    const esMotor = escriturasAjenas.length >= 4 || diferencia <= 12;
    // La persona se desplazó antes de que arrancara el motor original: se le
    // bloquea desde el primer paso y, al reconocerlo, aparece el botón en «Seguir».
    if (esMotor && estado.fase === "detectando" && escriturasAjenas.length >= 5) setTimeout(tomarControl, 0);
    return esMotor;
  }
  const destinoDe = (a, b, base) => (a && typeof a === "object") ? (a.top ?? NaN) + base : (typeof b === "number" ? b + base : NaN);
  window.scrollTo = window.scroll = function (a, b) {
    if (pasoAjeno(destinoDe(a, b, 0))) return;
    return nativo.scrollTo.apply(window, arguments);
  };
  window.scrollBy = function (a, b) {
    if (pasoAjeno(destinoDe(a, b, scrollY))) return;
    return nativo.scrollBy.apply(window, arguments);
  };
  // También cuando escriben sobre el elemento raíz (document.scrollingElement.scrollTo...).
  const esRaiz = el => el === document.scrollingElement || el === document.documentElement || el === document.body;
  ["scrollTo", "scroll", "scrollBy"].forEach(metodo => {
    const original = Element.prototype[metodo];
    if (typeof original !== "function") return;
    Element.prototype[metodo] = function (a, b) {
      if (esRaiz(this) && pasoAjeno(destinoDe(a, b, metodo === "scrollBy" ? scrollY : 0))) return;
      return original.apply(this, arguments);
    };
  });
  const descTop = Object.getOwnPropertyDescriptor(Element.prototype, "scrollTop");
  if (descTop?.set) {
    Object.defineProperty(Element.prototype, "scrollTop", {
      configurable: true,
      enumerable: descTop.enumerable,
      get() { return descTop.get.call(this); },
      set(valor) {
        if (esRaiz(this) && pasoAjeno(valor)) return;
        descTop.set.call(this, valor);
      }
    });
  }

  // MARK: GESTOS REALES
  const real = evento => evento.isTrusted && !evento[SIMULADO];
  const delBoton = evento => !!boton && (evento.target === boton || boton.contains(evento.target));
  const enControl = () => estado.fase !== "detectando";
  const escribiendo = el => !!el?.closest?.("input, textarea, select, [contenteditable='true']");
  const opciones = { passive: true, capture: true };

  // Dedo o ratón abajo: el motor se suelta en ese mismo instante.
  addEventListener("pointerdown", evento => {
    if (!real(evento) || delBoton(evento)) return;
    // Clic sobre la barra de desplazamiento de la página.
    if (evento.pointerType === "mouse") {
      ratonEnBarra = evento.target === document.documentElement || evento.clientX >= document.documentElement.clientWidth;
    }
    alBajarDedo();
  }, opciones);

  addEventListener("touchstart", evento => {
    if (!real(evento) || delBoton(evento)) return;
    const toque = evento.touches[0];
    dedo.activo = true;
    dedo.arrastre = false;
    dedo.x = toque ? toque.clientX : 0;
    dedo.y = toque ? toque.clientY : 0;
    // Si lo tocado se redibuja (p. ej. la cuenta regresiva cada segundo), el
    // touchend ya no sube a la ventana: se escucha también en el propio elemento.
    const tocado = evento.target;
    if (tocado?.addEventListener && tocado !== window && tocado !== document) {
      const fin = e => {
        tocado.removeEventListener("touchend", fin);
        tocado.removeEventListener("touchcancel", fin);
        alLevantarDedo(e);
      };
      tocado.addEventListener("touchend", fin, { passive: true });
      tocado.addEventListener("touchcancel", fin, { passive: true });
    }
    alBajarDedo();
  }, opciones);

  // El dedo se mueve en vertical: es desplazamiento manual, se apaga ya
  // (antes de que Safari empiece a mover la página).
  addEventListener("touchmove", evento => {
    if (!real(evento) || !dedo.activo || dedo.arrastre) return;
    const toque = evento.touches[0];
    if (!toque) return;
    const dy = Math.abs(toque.clientY - dedo.y);
    if (dy < UMBRAL_ARRASTRE || dy < Math.abs(toque.clientX - dedo.x)) return;
    dedo.arrastre = true;
    estado.ultimoDesplazamiento = performance.now();
    if (enControl() && !galeriaAbierta()) desplazamientoManual();
  }, opciones);

  ["touchend", "touchcancel"].forEach(tipo => addEventListener(tipo, alLevantarDedo, opciones));

  function alLevantarDedo(evento) {
    if (!real(evento) || !dedo.activo || evento.touches.length) return;   // aún queda otro dedo
    if (dedo.arrastre) estado.ultimoDesplazamiento = performance.now();  // empieza la inercia
    dedo.activo = false;
    dedo.arrastre = false;
    alSoltarDedo();
  }

  ["pointerup", "pointercancel"].forEach(tipo => addEventListener(tipo, evento => {
    if (!real(evento)) return;
    ratonEnBarra = false;
    if (delBoton(evento)) return;
    // En pantallas táctiles el navegador cancela el puntero al empezar a
    // deslizar; el dedo sigue abajo y lo controlan touchend / touchcancel.
    // Un pointerup táctil sí es un toque que terminó sin deslizar.
    if (evento.pointerType === "touch") {
      if (evento.type === "pointerup" && dedo.activo && !dedo.arrastre) {
        dedo.activo = false;
        alSoltarDedo();
      } else if (enControl()) {
        setTimeout(sostenerMotorViejo, 0);
      }
      return;
    }
    alSoltarDedo();
  }, opciones));

  // El clic solo llega cuando fue un toque sin deslizar.
  addEventListener("click", evento => {
    if (real(evento)) estado.ultimoToque = performance.now();
  }, opciones);

  addEventListener("wheel", evento => {
    if (!real(evento) || delBoton(evento)) return;
    estado.ultimoGesto = estado.ultimoDesplazamiento = performance.now();
    if (enControl() && !galeriaAbierta()) desplazamientoManual();
    if (enControl()) setTimeout(sostenerMotorViejo, 0);
  }, opciones);

  addEventListener("keydown", evento => {
    if (!real(evento) || delBoton(evento)) return;
    estado.ultimoGesto = performance.now();
    const enBoton = !!evento.target?.closest?.("button, a, [role='button']");
    if (TECLAS_DESPLAZAMIENTO.test(evento.key) && !escribiendo(evento.target) && !(evento.key === " " && enBoton)) {
      estado.ultimoDesplazamiento = estado.ultimoGesto;
      if (enControl() && !galeriaAbierta()) desplazamientoManual();
    } else if (estado.fase === "avanzando") {
      pausaCorta(true);
    }
    if (enControl()) setTimeout(sostenerMotorViejo, 0);
  }, opciones);

  function alBajarDedo() {
    estado.ultimoGesto = performance.now();
    // Se suelta ya; la pausa corta se programa hasta que se levante el dedo.
    if (estado.fase === "avanzando") pausaCorta(false);
    if (enControl()) setTimeout(sostenerMotorViejo, 0);
  }

  function alSoltarDedo() {
    estado.ultimoGesto = performance.now();
    if (estado.fase === "avanzando") pausaCorta(true);
    if (enControl()) setTimeout(sostenerMotorViejo, 0);
  }

  // MARK: 1. DETECTAR EL MOTOR ORIGINAL (y si la persona ya bajó a mano)
  let movimientos = 0;
  let inicioMov = 0;
  let yInicio = 0;
  let ultimaY = scrollY;
  addEventListener("scroll", () => {
    const y = scrollY;
    const bajo = y - ultimaY;
    ultimaY = y;
    const ahora = performance.now();
    const porPersona = dedo.arrastre || ratonEnBarra || ahora - estado.ultimoDesplazamiento < 300;

    if (estado.fase !== "detectando") {
      // Con el control tomado, nada más escribe mientras el dedo está abajo:
      // si la página se mueve, la movió la persona.
      if (bajo && (porPersona || dedo.activo) && !galeriaAbierta()) desplazamientoManual();
      // Si el motor original vuelve a mover la página (sin que la persona toque),
      // se le vuelve a detener. No se usa un temporizador fijo para no molestar
      // a otros scripts con toques simulados.
      const sinGesto = ahora - estado.ultimoGesto > 1200;
      if (bajo > 0 && sinGesto && (!estado.cuadro || y > estado.objetivo + 1.5)) {
        sostenerMotorViejo();
      }
      return actualizarFinal();
    }

    // La persona ya se desplazó a mano: el avance no arrancará solo.
    if (bajo && porPersona && y > 0) {
      estado.recorridoManual += Math.abs(bajo);
      if (estado.recorridoManual > 40) estado.pausadoBoton = true;
    }

    // El auto-scroll avanza 1–3 px por paso; un dedo, la rueda o un salto a
    // una sección se mueven mucho más. La cola lenta de la inercia también da
    // pasitos, por eso se ignora todo lo que llegue poco después de deslizar.
    const reciente = ahora - estado.ultimoGesto < 400 || ahora - estado.ultimoDesplazamiento < INERCIA_MS ||
      dedo.activo || ratonEnBarra;
    if (bajo <= 0 || bajo > 4 || reciente) {
      movimientos = 0;
      return;
    }
    if (movimientos === 0) inicioMov = ahora, yInicio = y;
    else if (movimientos >= 5) return tomarControl(y - yInicio, ahora - inicioMov);
    movimientos++;
  }, { passive: true });

  // MARK: 2. DETENER EL MOTOR ORIGINAL
  function tomarControl(px = 0, ms = 0) {
    if (estado.fase !== "detectando") return;
    estado.fase = "explicando";
    // Velocidad que traía el demo (acotada a valores razonables).
    const medida = ms > 30 ? (px / ms) * 16 : VELOCIDAD_BASE;
    // Mínimo 1 px por cuadro: en páginas que solo admiten píxeles enteros, un
    // avance menor alterna 0/1 px y se ve a tirones.
    estado.velocidad = Math.min(1.3, Math.max(1, medida || VELOCIDAD_BASE));
    // Velocidad pedida para una invitación en particular (ver cabecera).
    const pedida = parseFloat(document.documentElement.dataset.velocidadAvance);
    if (pedida > 0) estado.velocidad = Math.min(1.3, Math.max(0.6, pedida));
    sostenerMotorViejo();
    // Motores que entienden "navegación manual" se apagan por completo.
    ["pistache:manual-navigation", "demo:manualNavigation"].forEach(nombre =>
      window.dispatchEvent(new Event(nombre)));
    ocultarAvisosViejos();
    const vigia = setInterval(ocultarAvisosViejos, 400);
    setTimeout(() => clearInterval(vigia), 15000);
    crearBoton();
    if (estado.pausadoBoton) {
      // Ya se desplazó a mano: no se explica ni arranca; el botón queda en «Seguir».
      estado.fase = "avanzando";
      return pintar();
    }
    mostrarGlobo();
    setTimeout(() => {
      ocultarGlobo();
      estado.fase = "avanzando";
      if (estado.pausadoBoton) pintar();
      else iniciar();
    }, EXPLICACION_MS);
  }

  function sostenerMotorViejo() {
    if (estado.fase === "detectando") return;
    const ahora = performance.now();
    if (ahora - estado.sosten < 250) return;
    estado.sosten = ahora;
    // Algunos demos cargan dos motores: se detiene el que tiene API y además
    // se "toca" la pantalla para los demás.
    window.PistacheAutoScrollMotor?.pausar();
    let evento;
    try { evento = new (window.PointerEvent || Event)("pointerdown", { bubbles: true }); }
    catch (_) { evento = new Event("pointerdown", { bubbles: true }); }
    evento[SIMULADO] = true;
    document.body?.dispatchEvent(evento);
  }

  function ocultarAvisosViejos() {
    document.querySelectorAll('[role="status"], [class*="notice"], [class*="aviso"], [class*="hint"], [class*="toast"]').forEach(el => {
      if (el === globo || globo?.contains(el)) return;
      if (AVISO_VIEJO.test(el.textContent || "")) el.style.setProperty("display", "none", "important");
    });
  }

  // MARK: 4. MOTOR SUAVE
  function iniciar() {
    if (estado.fase !== "avanzando" || estado.pausadoBoton || estado.cuadro || dedo.activo) return;
    estado.pausadoToque = false;
    estado.objetivo = scrollY;
    estado.ultimoPaso = 0;
    document.documentElement.style.scrollBehavior = "auto";
    estado.cuadro = requestAnimationFrame(paso);
  }

  function detener() {
    clearTimeout(estado.reanudar);
    if (estado.cuadro) cancelAnimationFrame(estado.cuadro);
    estado.cuadro = 0;
    document.documentElement.style.scrollBehavior = "";
  }

  function paso(ahora) {
    estado.cuadro = 0;
    if (bloqueado()) {
      // Galería abierta, escribiendo en el formulario o pestaña oculta: espera.
      detener();
      estado.reanudar = setTimeout(iniciar, 900);
      return;
    }
    const transcurrido = estado.ultimoPaso ? Math.min(ahora - estado.ultimoPaso, 64) : 16;
    estado.ultimoPaso = ahora;
    const limite = limiteScroll();
    const y = scrollY;
    const salto = y - Math.min(estado.objetivo, limite);
    // La página se movió sin un clic de por medio (barra de desplazamiento,
    // buscar en la página…): fue la persona, se detiene y no vuelve sola.
    if ((salto < -6 || salto > 40) && performance.now() - estado.ultimoToque > VENTANA_TOQUE_MS) {
      return desplazamientoManual();
    }
    // Un salto tras un clic ("Volver al inicio", menú): se sigue desde ahí, nunca se regresa.
    if (Math.abs(salto) > 3) estado.objetivo = y;
    if (estado.objetivo >= limite - 1) {
      // Llegó al final: espera por si carga más contenido (fotos lazy).
      detener();
      estado.reanudar = setTimeout(() => { if (limiteScroll() > limite + 8) iniciar(); }, 1500);
      actualizarFinal();
      return;
    }
    estado.objetivo = Math.min(limite, estado.objetivo + estado.velocidad * (transcurrido / 16));
    irA(estado.objetivo);
    estado.cuadro = requestAnimationFrame(paso);
  }

  // Toque sin deslizar: se detiene un momento y sigue sola.
  function pausaCorta(programar) {
    if (estado.pausadoBoton) return;
    estado.pausadoToque = true;
    detener();
    if (!programar) return;
    estado.reanudar = setTimeout(() => {
      estado.pausadoToque = false;
      iniciar();
    }, REANUDAR_TOQUE_MS);
  }

  // Desplazamiento a mano: se detiene al instante y ya no vuelve solo.
  function desplazamientoManual() {
    estado.ultimoDesplazamiento = performance.now();
    estado.pausadoToque = false;
    detener();
    if (estado.pausadoBoton) return;
    estado.pausadoBoton = true;
    if (!enControl()) return;
    ocultarGlobo();
    if (boton) pintar();
  }

  const galeriaAbierta = () =>
    document.body.classList.contains("lightbox-open") ||
    document.body.classList.contains("lightbox-abierto") ||
    !!document.querySelector(".lightbox:not([hidden]).is-open, .lightbox.active, .lightbox.open");

  function bloqueado() {
    return document.hidden || galeriaAbierta() || escribiendo(document.activeElement);
  }

  const limiteScroll = () =>
    Math.max(0, (document.scrollingElement || document.documentElement).scrollHeight - innerHeight);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) detener();
    else if (estado.fase === "avanzando" && !estado.pausadoBoton) setTimeout(iniciar, 900);
  });

  // MARK: 3. BOTON PAUSAR / SEGUIR
  function crearBoton() {
    if (boton || !document.body) return;
    estilos();
    boton = document.createElement("button");
    boton.type = "button";
    boton.className = "pst-pausa";
    boton.innerHTML = '<span class="pst-pausa__icono" aria-hidden="true"></span><span class="pst-pausa__texto"></span>';
    boton.addEventListener("click", evento => {
      evento.stopPropagation();
      ocultarGlobo();
      if (estado.pausadoBoton) {
        estado.pausadoBoton = false;
        if (estado.fase === "avanzando") iniciar();
      } else {
        estado.pausadoBoton = true;
        detener();
      }
      pintar();
    });
    ["pointerdown", "touchstart", "pointerup", "touchend"].forEach(tipo =>
      boton.addEventListener(tipo, evento => evento.stopPropagation(), { passive: true }));
    document.body.append(boton);
    // MARK: ESPACIO AL FINAL - la pastilla (y el botón de música) no deben
    // quedar encima de los botones finales ("Ver de nuevo", "Actualizar"...).
    // Se agrega dentro del último bloque que tenga fondo propio (p. ej. un pie
    // oscuro), para que no quede una franja de otro color al final.
    const destino = ultimoBloque();
    const extra = parseFloat(getComputedStyle(destino).paddingBottom) || 0;
    destino.style.paddingBottom = `${extra + 76}px`;
    destino.dataset.pstEspacio = "76";
    pintar();
    requestAnimationFrame(() => boton.classList.add("is-visible"));
  }

  function ultimoBloque() {
    const visible = el => {
      if (!(el instanceof HTMLElement) || el === boton || el === globo) return false;
      const c = getComputedStyle(el);
      return c.display !== "none" && c.visibility !== "hidden" && c.position !== "fixed" &&
        c.position !== "absolute" && el.getBoundingClientRect().height > 0;
    };
    const conFondo = el => {
      const c = getComputedStyle(el);
      return c.backgroundImage !== "none" || !/rgba\(0, 0, 0, 0\)|transparent/.test(c.backgroundColor);
    };
    // Solo cuenta como "bloque" un contenedor ancho; nunca un botón, enlace,
    // imagen o pastilla (si no, el espacio extra deforma ese botón).
    const NO_BLOQUE = /^(BUTTON|A|IMG|PICTURE|VIDEO|IFRAME|SVG|INPUT|LABEL|SPAN|STRONG|EM|B|I|SMALL|P|H[1-6]|LI)$/;
    const bloque = el => visible(el) && !NO_BLOQUE.test(el.tagName.toUpperCase()) &&
      !/^inline/.test(getComputedStyle(el).display) &&
      el.getBoundingClientRect().width >= Math.min(window.innerWidth, document.documentElement.clientWidth) * 0.7;
    let el = [...document.body.children].reverse().find(bloque);
    if (!el) return document.body;
    // Baja por el último hijo mientras el bloque no tenga fondo propio.
    while (!conFondo(el)) {
      const hijo = [...el.children].reverse().find(bloque);
      if (!hijo) break;
      el = hijo;
    }
    return conFondo(el) ? el : document.body;
  }

  function pintar() {
    if (!boton) return;
    const p = estado.pausadoBoton;
    boton.setAttribute("aria-pressed", String(p));
    boton.setAttribute("aria-label", p ? "Seguir bajando la invitación" : "Pausar la invitación");
    boton.querySelector(".pst-pausa__icono").textContent = p ? "▶" : "Ⅱ";
    boton.querySelector(".pst-pausa__texto").textContent = p ? "Seguir" : "Pausar";
    boton.classList.toggle("is-pausado", p);
    actualizarFinal();
  }

  function actualizarFinal() {
    if (!boton) return;
    boton.classList.toggle("is-final", !estado.pausadoBoton && estado.fase === "avanzando" && scrollY >= limiteScroll() - 60);
  }

  // MARK: GLOBO EXPLICATIVO (antes de empezar a bajar)
  function mostrarGlobo() {
    globo = document.createElement("div");
    globo.className = "pst-globo";
    globo.setAttribute("role", "status");
    globo.innerHTML =
      '<strong>La invitación bajará sola ✨</strong>' +
      '<span>Si te desplazas tú, se detiene. Con este botón: <b>Ⅱ Pausar</b> o <b>▶ Seguir</b>.</span>';
    globo.addEventListener("click", ocultarGlobo);
    document.body.append(globo);
    requestAnimationFrame(() => globo?.classList.add("is-visible"));
  }

  function ocultarGlobo() {
    if (!globo) return;
    const g = globo;
    globo = null;
    g.classList.remove("is-visible");
    setTimeout(() => g.remove(), 350);
  }

  // MARK: ESTILOS (neutros: combinan con cualquier tema)
  function estilos() {
    if (document.getElementById("pst-pausa-estilos")) return;
    const css = document.createElement("style");
    css.id = "pst-pausa-estilos";
    css.textContent = `
      .pst-pausa{position:fixed;z-index:2147483000;left:50%;bottom:max(14px,env(safe-area-inset-bottom));
        display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:104px;height:38px;padding:0 16px;
        border:1px solid rgba(255,255,255,.6);border-radius:999px;background:rgba(24,18,28,.8);color:#fff;
        font:600 13px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:.02em;
        box-shadow:0 6px 18px rgba(0,0,0,.3);cursor:pointer;-webkit-tap-highlight-color:transparent;
        transform:translate(-50%,16px);opacity:0;transition:opacity .3s ease,transform .3s ease}
      .pst-pausa.is-visible{opacity:1;transform:translate(-50%,0)}
      .pst-pausa.is-final{opacity:0;pointer-events:none}
      .pst-pausa.is-pausado{background:rgba(255,255,255,.95);color:#1d1620;border-color:rgba(0,0,0,.2)}
      .pst-pausa__icono{font-size:14px;line-height:1}
      .pst-pausa:focus-visible{outline:2px solid #fff;outline-offset:3px}
      .pst-globo{position:fixed;z-index:2147483001;left:50%;bottom:calc(max(14px,env(safe-area-inset-bottom)) + 52px);
        width:min(300px,calc(100vw - 32px));padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.97);color:#241c28;
        box-shadow:0 10px 28px rgba(0,0,0,.3);font:400 13px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center;
        transform:translate(-50%,10px);opacity:0;transition:opacity .3s ease,transform .3s ease}
      .pst-globo.is-visible{opacity:1;transform:translate(-50%,0)}
      .pst-globo strong{display:block;margin-bottom:4px;font-size:14px}
      .pst-globo b{white-space:nowrap}
      .pst-globo::after{content:"";position:absolute;left:50%;bottom:-7px;width:14px;height:14px;margin-left:-7px;
        background:inherit;transform:rotate(45deg);border-radius:2px}
      body.lightbox-open .pst-pausa,body.lightbox-open .pst-globo{opacity:0;pointer-events:none}
      @media print{.pst-pausa,.pst-globo{display:none}}`;
    document.head.append(css);
  }
})();
