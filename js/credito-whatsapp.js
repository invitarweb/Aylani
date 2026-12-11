// Botón «¿Quieres una así?» debajo del crédito de Pistache Girasol: abre el WhatsApp de ventas con un
// mensaje propio, para saber cuántas clientas llegan por la invitación de alguien más.
// · Solo sale en las invitaciones de clientas (/Invitaciones/). Los demos cargan este archivo para que
//   las invitaciones nuevas ya nazcan con el botón, pero ahí no se ve.
// · No se carga en esquelas ni en invitaciones de Nery. Si el crédito está apagado, tampoco sale.
// · Toma el color y la letra del crédito de cada invitación.
(() => {
  "use strict";

  const WHATSAPP_VENTAS = "5217226779552";
  const TEXTO_BOTON = "¿Quieres una así?";
  // En 5V › Estadísticas, quien llega con este mensaje se cuenta en «Vio una invitación».
  const MENSAJE = "¡Hola! Vi una invitación y quiero una así 😍";
  // Cuenta cuántas veces se vio el botón y cuántas lo tocaron. Solo suma números: no guarda quién fue.
  const CONTEO = "https://control.wlv.com.mx/api/estadisticas/web.php";
  const CREDITO = [
    "#pistache-credit-link",
    "#design-credit-link",
    "#credit-link",
    "#credito-enlace",
    "a.pistache-credit",
    ".pistache-credit a",
    ".design-credit a",
    ".credito a",
    'a[href*="pistachegirasol.com/Enlaces.html"]'
  ].join(",");

  if (!/^\/Invitaciones\//i.test(location.pathname)) return;

  const ESTILO = `
    :host { display: block; box-sizing: border-box; width: 100%; margin: 12px 0 10px; padding: 0; text-align: center; }
    a {
      display: inline-flex; align-items: center; gap: 7px; box-sizing: border-box; min-height: 34px; padding: 7px 15px;
      border: 1px solid color-mix(in srgb, currentColor 42%, transparent); border-radius: 999px;
      background: var(--fondo, color-mix(in srgb, currentColor 7%, transparent)); color: inherit;
      font-size: 13px; line-height: 1.2; letter-spacing: .02em; text-decoration: none; white-space: nowrap;
      -webkit-tap-highlight-color: transparent; transition: opacity .2s ease;
    }
    a:hover, a:active { opacity: .8; }
    a:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
    svg { width: 15px; height: 15px; flex: none; fill: currentColor; }
  `;
  const ICONO = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>`;

  function contar(tipo) {
    if (!/(^|\.)pistachegirasol\.com$/.test(location.hostname)) return;
    navigator.sendBeacon?.(CONTEO, JSON.stringify({ pagina: "invitacion", tipo }));
  }

  // "rgba(90, 16, 22, 0.68)" → "rgb(90, 16, 22)". Vacío si el color casi no se ve.
  function colorFirme(color) {
    const [rojo, verde, azul, opacidad = 1] = (color.match(/^rgba?\((.+)\)$/)?.[1] || "").split(/[\s,/]+/).map(Number);
    return Number.isFinite(azul) && opacidad > 0.4 ? `rgb(${rojo}, ${verde}, ${azul})` : "";
  }

  // El color del texto del crédito. Las letras con degradado son transparentes: ahí se busca el siguiente.
  function colorDe(enlace) {
    const textos = [...enlace.querySelectorAll("span, strong"), enlace, enlace.parentElement];
    for (const texto of textos) {
      const estilo = getComputedStyle(texto);
      const color = colorFirme(estilo.webkitTextFillColor || estilo.color);
      if (color) return color;
    }
    return getComputedStyle(document.body).color;
  }

  // Si el crédito está dentro de un renglón, el botón va debajo del renglón y no a un lado.
  function bloqueDe(enlace) {
    let bloque = enlace;
    while (bloque.parentElement && bloque.parentElement !== document.body) {
      const estilo = getComputedStyle(bloque.parentElement);
      const enRenglon = /flex/.test(estilo.display) && estilo.flexDirection.startsWith("row");
      if (!enRenglon && bloque.parentElement.tagName !== "P") break;
      bloque = bloque.parentElement;
    }
    return bloque;
  }

  // Si el crédito trae su propia placa de color, el botón lleva el mismo fondo para que se lea igual.
  function fondoDe(enlace, bloque) {
    for (let capa = enlace; capa && bloque.contains(capa); capa = capa.parentElement) {
      const estilo = getComputedStyle(capa);
      if (colorFirme(estilo.backgroundColor)) return estilo.backgroundColor;
      const degradado = estilo.backgroundImage.match(/gradient\(.*?(rgba?\([^)]+\))/)?.[1] || "";
      if (colorFirme(degradado)) return degradado;
    }
    return "";
  }

  function ponerBoton(enlace) {
    if (document.querySelector("[data-pedir-una-asi]") || !/(^|\.)pistachegirasol\.com$/.test(enlace.hostname)) return;
    const bloque = bloqueDe(enlace);
    // Invitaciones de una sola hoja: el crédito va clavado abajo y el botón lo encimaría con lo demás.
    if ([bloque, bloque.parentElement].some((capa) => /absolute|fixed/.test(getComputedStyle(capa).position))) return;
    const fondo = fondoDe(enlace, bloque);
    const caja = document.createElement("div");
    caja.dataset.pedirUnaAsi = "";
    caja.style.color = colorDe(enlace);
    caja.style.fontFamily = getComputedStyle(enlace.querySelector("span") || enlace).fontFamily;
    if (fondo) caja.style.setProperty("--fondo", fondo);

    const invitacion = location.origin + location.pathname.replace(/index\.html$/i, "");
    const boton = document.createElement("a");
    boton.href = `https://wa.me/${WHATSAPP_VENTAS}?text=${encodeURIComponent(`${MENSAJE}\n${invitacion}`)}`;
    boton.target = "_blank";
    boton.rel = "noopener noreferrer";
    boton.innerHTML = ICONO;
    boton.append(TEXTO_BOTON);
    boton.addEventListener("click", () => contar("whatsapp"));

    const estilo = document.createElement("style");
    estilo.textContent = ESTILO;
    caja.attachShadow({ mode: "open" }).append(estilo, boton);
    bloque.after(caja);
    contar("visita");
  }

  // Se pone cuando la persona se acerca al crédito: para entonces la invitación ya llenó sus textos y colores.
  function iniciar() {
    const enlace = [...document.querySelectorAll(CREDITO)].pop();
    if (!enlace) return;
    const observador = new IntersectionObserver((entradas) => {
      if (!entradas.some((entrada) => entrada.isIntersecting)) return;
      observador.disconnect();
      ponerBoton(enlace);
    }, { rootMargin: "400px 0px" });
    observador.observe(enlace);
  }

  if (document.readyState === "complete") iniciar();
  else window.addEventListener("load", iniciar, { once: true });
})();
