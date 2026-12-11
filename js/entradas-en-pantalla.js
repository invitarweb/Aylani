/* =========================================================================
   MARK: ENTRADAS EN PANTALLA (todos los demos)

   Regla de la casa: los efectos de entrada (secciones, fotos, cortinas,
   corazones, tarjetas…) empiezan cuando el bloque ya subió hasta ~75 % de la
   pantalla, para que la persona los VEA. Antes muchos demos los disparaban en
   cuanto el bloque asomaba por abajo y el efecto terminaba fuera de la vista.

   Va al principio del <head> (sin defer) para ajustar las herramientas antes
   de que el demo las use. No hay que tocar cada demo:

   1. IntersectionObserver (entradas .section-reveal, .revelar, etc.):
      la zona de entrada termina 25 % arriba del borde inferior.
      - No toca observadores con margen positivo (precargan fotos o música),
        con contenedor propio, ni los que ya usan -25 % o más.
      - Baja el umbral a 15 % como máximo para que las secciones muy altas
        también aparezcan.
      - Al llegar al final de la página, lo que está a la vista y no ha
        aparecido (créditos, botones finales) aparece de inmediato.

   2. GSAP ScrollTrigger (scroll-magia.js y efectos especiales):
      si un efecto empezaba más abajo del 75 % ("top bottom", "top 88%"…),
      se recorre para empezar en "top 75%". Si además tenía un final
      ("top 55%"), se recorre lo mismo para que todo el efecto pase en pantalla.
      - No toca efectos que acompañan todo el recorrido (parallax con final
        "bottom top", "max", "bottom bottom"…) ni los que ya empiezan arriba.

   Para apagarlo en un demo: <html data-entradas-originales>.

   Al final del archivo va además la versión del paquete en el catálogo
   (QR para fotos y simulación de pases según el enlace).
   ========================================================================= */
(() => {
  "use strict";
  if (window.__pistacheEntradasEnPantalla) return;
  window.__pistacheEntradasEnPantalla = true;
  if (document.documentElement?.hasAttribute("data-entradas-originales")) return;

  const LINEA_ENTRADA = 75;       // % de la pantalla donde empieza el efecto
  const UMBRAL_MAXIMO = 0.15;     // para que secciones altas también aparezcan
  const FINAL_MINIMO = 10;        // un final recorrido nunca baja de "top 10%"

  // MARK: 1. INTERSECTION OBSERVER
  function expandirMargen(margen) {
    const partes = String(margen || "0px").trim().split(/\s+/).filter(Boolean);
    if (partes.length === 1) return [partes[0], partes[0], partes[0], partes[0]];
    if (partes.length === 2) return [partes[0], partes[1], partes[0], partes[1]];
    if (partes.length === 3) return [partes[0], partes[1], partes[2], partes[1]];
    return partes.slice(0, 4);
  }

  function ajustarOpciones(opciones) {
    if (!opciones || typeof opciones !== "object") opciones = {};
    if (opciones.root) return opciones;
    const margen = expandirMargen(opciones.rootMargin);
    if (margen.some(parte => parseFloat(parte) > 0)) return opciones;

    const abajo = margen[2];
    const yaCumple = /%$/.test(abajo) && parseFloat(abajo) <= -(100 - LINEA_ENTRADA);
    if (yaCumple) return opciones;

    margen[2] = `-${100 - LINEA_ENTRADA}%`;
    const umbral = opciones.threshold;
    const limitar = valor => (typeof valor === "number" ? Math.min(valor, UMBRAL_MAXIMO) : valor);
    return {
      ...opciones,
      rootMargin: margen.join(" "),
      threshold: Array.isArray(umbral) ? umbral.map(limitar) : limitar(umbral ?? 0)
    };
  }

  // Red de seguridad: lo último de la página (créditos, botones finales) nunca
  // sube hasta el 75 % porque ya no hay más que bajar. Al llegar al final, lo
  // que está a la vista y no ha aparecido se entrega como visible.
  const observadoresAjustados = new Set();

  function alFinalDeLaPagina() {
    const raiz = document.scrollingElement || document.documentElement;
    return raiz && window.scrollY + window.innerHeight >= raiz.scrollHeight - 4;
  }

  function revisarFinal() {
    if (!observadoresAjustados.size || !alFinalDeLaPagina()) return;
    observadoresAjustados.forEach(observador => observador.entregarPendientesVisibles());
  }

  const ObservadorOriginal = window.IntersectionObserver;
  if (typeof ObservadorOriginal === "function") {
    class ObservadorEnPantalla extends ObservadorOriginal {
      constructor(callback, opciones) {
        const ajustadas = ajustarOpciones(opciones);
        const estado = new Map();
        super((entradas, observador) => {
          entradas.forEach(entrada => estado.set(entrada.target, entrada.isIntersecting));
          return callback(entradas, observador);
        }, ajustadas);
        this.__estado = estado;
        this.__callback = callback;
        if (ajustadas !== opciones) observadoresAjustados.add(this);
      }

      observe(objetivo) {
        if (!this.__estado.has(objetivo)) this.__estado.set(objetivo, false);
        return super.observe(objetivo);
      }

      unobserve(objetivo) {
        this.__estado.delete(objetivo);
        return super.unobserve(objetivo);
      }

      disconnect() {
        this.__estado.clear();
        observadoresAjustados.delete(this);
        return super.disconnect();
      }

      entregarPendientesVisibles() {
        const pendientes = [];
        this.__estado.forEach((visible, objetivo) => {
          if (visible || !objetivo.isConnected) return;
          const caja = objetivo.getBoundingClientRect();
          if (caja.height <= 0 || caja.bottom <= 0 || caja.top >= window.innerHeight) return;
          this.__estado.set(objetivo, true);
          pendientes.push({
            target: objetivo,
            isIntersecting: true,
            intersectionRatio: 1,
            boundingClientRect: caja,
            intersectionRect: caja,
            rootBounds: null,
            time: performance.now()
          });
        });
        if (pendientes.length) this.__callback(pendientes, this);
      }
    }
    window.IntersectionObserver = ObservadorEnPantalla;
    ["scroll", "resize", "touchend"].forEach(evento => window.addEventListener(evento, revisarFinal, { passive: true }));
    window.setInterval(revisarFinal, 1200);
  }

  // MARK: 2. GSAP SCROLLTRIGGER
  const FINALES_DE_RECORRIDO = /^(max|bottom\s+(top|0%|bottom|100%)|center\s+top)$/i;

  function porcentaje(posicionVentana) {
    const texto = String(posicionVentana).trim().toLowerCase();
    if (texto === "bottom") return 100;
    if (texto === "center") return 50;
    if (texto === "top") return 0;
    const match = texto.match(/^(-?\d+(?:\.\d+)?)%$/);
    return match ? parseFloat(match[1]) : null;
  }

  function ajustarScrollTrigger(vars) {
    if (!vars || typeof vars !== "object" || vars.__pistacheEnPantalla) return vars;
    const { start, end } = vars;
    if (typeof start !== "string") return vars;
    const inicio = start.trim().match(/^(top|center|bottom)\s+(\S+)$/i);
    if (!inicio) return vars;
    const inicioVentana = porcentaje(inicio[2]);
    if (inicioVentana === null || inicioVentana <= LINEA_ENTRADA) return vars;
    if (typeof end === "string" && FINALES_DE_RECORRIDO.test(end.trim())) return vars;
    if (end !== undefined && typeof end !== "string") return vars;

    const corrimiento = inicioVentana - LINEA_ENTRADA;
    const ajustado = { ...vars, start: `${inicio[1]} ${LINEA_ENTRADA}%`, __pistacheEnPantalla: true };
    if (typeof end === "string") {
      const fin = end.trim().match(/^(top|center|bottom)\s+(\S+)$/i);
      const finVentana = fin ? porcentaje(fin[2]) : null;
      if (finVentana === null) return vars;
      ajustado.end = `${fin[1]} ${Math.max(FINAL_MINIMO, finVentana - corrimiento)}%`;
    }
    return ajustado;
  }

  // «once: true» hace que el efecto se borre solo al dispararse. Si la sección
  // ya está a la vista cuando el demo crea sus efectos, se borra mientras
  // ScrollTrigger todavía los recorre y la librería truena (error «pin»): todos
  // los efectos siguientes se quedan invisibles (familia, ubicaciones…).
  // Para animaciones sin funciones propias se usa el equivalente seguro:
  // se reproduce una vez y se queda, sin borrarse.
  const CALLBACKS = ["onEnter", "onLeave", "onEnterBack", "onLeaveBack", "onToggle", "onUpdate", "onRefresh", "onScrubComplete"];

  function unaVezSegura(vars, animacion) {
    if (!animacion || !vars || typeof vars !== "object" || vars.once !== true) return vars;
    if (CALLBACKS.some(nombre => typeof vars[nombre] === "function")) return vars;
    return { ...vars, once: false, toggleActions: "play none none none" };
  }

  function envolverScrollTrigger(ScrollTrigger) {
    if (!ScrollTrigger || ScrollTrigger.__pistacheEnPantalla || typeof ScrollTrigger.create !== "function") return;
    const crearOriginal = ScrollTrigger.create;
    ScrollTrigger.create = function create(vars, animacion) {
      return crearOriginal.call(this, unaVezSegura(ajustarScrollTrigger(vars), animacion), animacion);
    };
    ScrollTrigger.__pistacheEnPantalla = true;
  }

  // ScrollTrigger se carga después: se ajusta en cuanto la librería se instala en window.
  if (window.ScrollTrigger) {
    envolverScrollTrigger(window.ScrollTrigger);
  } else {
    let instalado;
    try {
      Object.defineProperty(window, "ScrollTrigger", {
        configurable: true,
        enumerable: true,
        get() { return instalado; },
        set(valor) { instalado = valor; envolverScrollTrigger(valor); }
      });
    } catch (error) {
      document.addEventListener("DOMContentLoaded", () => envolverScrollTrigger(window.ScrollTrigger));
    }
  }

  window.PistacheEntradasEnPantalla = { ajustarOpciones, ajustarScrollTrigger };
})();

/* =========================================================================
   MARK: VERSIÓN DEL PAQUETE EN EL CATÁLOGO (todos los demos)

   Va aquí porque este archivo ya está en todos los demos: así cada demo existe
   una sola vez y el enlace decide qué paquete enseña, sin copias ni tocar cada
   index.html. Solo actúa en /Catalogo-Formal/ (la invitación de una clienta,
   copiada del demo, queda igual):

   · Demos de la Elegante (Catalogo-Formal/<Evento>/): el QR para fotos (#qr-fotos)
     no se ve en ninguna versión, porque en los tres paquetes Elegante cuesta aparte.
     Los diseños plus (<Evento>-TM-GOLD) sí lo enseñan: la Temática lo incluye. Con
     ?pase=ninguno (Invitación plus, solo la invitación) o ?pase=cantidad tampoco,
     porque ahí se cobra.
   · Carga la simulación de pases (/Assets/js/logica/pase-gold-demo.js), que pone
     sola la del paquete antes de los créditos: ?pase=premium el Pase Premium,
     ?pase=gold el Pase Gold y ?pase=cantidad el pase de cantidad, que es un extra.
     La Elegante sin ?pase= no enseña ninguno, porque no los incluye. Los diseños
     plus sin ?pase= solo la cargan si traen su sección escrita.
   ========================================================================= */
(() => {
  "use strict";

  const ruta = decodeURIComponent(window.location.pathname).toLowerCase();
  if (!ruta.includes("https://pistachegirasol.com/catalogo-formal/")) return;
  const esPlus = /\/catalogo-formal\/[^/]+-tm-gold\//.test(ruta);
  const pase = (new URLSearchParams(window.location.search).get("pase") || "").toLowerCase();

  if (!esPlus || pase === "cantidad" || pase === "ninguno") {
    const estilo = document.createElement("style");
    estilo.id = "version-paquete-sin-qr";
    estilo.textContent = "#qr-fotos { display: none !important; }";
    document.head.appendChild(estilo);
  }

  const conPase = pase === "premium" || pase === "gold" || pase === "cantidad";
  if (!conPase) return;

  document.addEventListener("DOMContentLoaded", () => {
    // En computadora la página de afuera solo hace de marco: el demo vive en el iframe.
    if (document.documentElement.classList.contains("vista-celular-pc")) return;
    if (!document.querySelector("link[href*='pase-gold-demo.css']")) {
      const hoja = document.createElement("link");
      hoja.rel = "stylesheet";
      hoja.href = "css/pase-gold-demo.css";
      document.head.appendChild(hoja);
    }
    const cargar = (src) => {
      if (document.querySelector(`script[src*='${src.split("?")[0]}']`)) return;
      const script = document.createElement("script");
      script.src = src;
      script.async = false;
      document.body.appendChild(script);
    };
    if (pase === "gold") cargar("js/qrcode-generator.js");
    cargar("js/pase-gold-demo.js");
  }, { once: true });
})();

/* =========================================================================
   MARK: FOTOS SIN DESCARGA (invitaciones de clientas)

   Orden de la usuaria (10 dic 2026): nadie puede guardar las fotos de una
   invitación de clienta. Desde ese mismo día las carpetas ya no llevan «-p»,
   así que vale para toda carpeta Invitaciones/<grupo>/<Nombre>/, pagada o no.
   · Sin menú al dejar el dedo sobre una foto (celular) ni con clic derecho.
   · Sin arrastrar las fotos a otra ventana o al escritorio.
   Los campos del formulario siguen funcionando normal. No impide una captura
   de pantalla. <html data-proteger-fotos> lo fuerza en otra página;
   <html data-sin-proteger-fotos> lo apaga en una invitación.
   ========================================================================= */
(() => {
  "use strict";
  if (window.__pistacheFotosProtegidas) return;
  const html = document.documentElement;
  if (!html || html.hasAttribute("data-sin-proteger-fotos")) return;
  const ruta = decodeURIComponent(window.location.pathname);
  const deClienta = /\/invitaciones\/[^/]+\/[^/]+(\/|$)/i.test(ruta);
  if (!deClienta && !html.hasAttribute("data-proteger-fotos")) return;
  window.__pistacheFotosProtegidas = true;

  html.classList.add("fotos-protegidas");
  const estilo = document.createElement("style");
  estilo.id = "fotos-protegidas";
  estilo.textContent = ".fotos-protegidas img, .fotos-protegidas video { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; -webkit-user-drag: none; }";
  (document.head || html).appendChild(estilo);

  const esCampo = (el) => el instanceof Element && !!el.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])");
  document.addEventListener("contextmenu", (e) => { if (!esCampo(e.target)) e.preventDefault(); }, true);
  document.addEventListener("dragstart", (e) => { if (!esCampo(e.target)) e.preventDefault(); }, true);
})();
