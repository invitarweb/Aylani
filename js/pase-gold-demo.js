// MARK: SIMULACIÓN DE PASES (CANTIDAD, PREMIUM Y GOLD)
// Muestra dentro del demo cómo recibe cada familia su pase. El pase de cantidad (un extra de la
// Elegante y de la Invitación plus) solo dice para cuántas personas es, como el Pase.php real. El Premium y el Gold
// traen su nombre, cuántos lugares tiene, su mesa y la confirmación con su WhatsApp; el Gold, al
// confirmar, entrega además su QR de entrada y el Premium aparta su lugar (sin QR, como el sistema
// real). Es una demostración: no guarda nada ni llama a ningún servidor (los pases reales viven en
// Pase.php y en las carpetas Pases-Gold y Pases-Premium). Como en los reales, cada respuesta del
// Premium y del Gold (confirmar o cancelar) abre WhatsApp hacia el número de confirmación del demo.
//
// MARK: QUÉ PASE SE VE (el enlace decide el paquete; cada demo existe una sola vez)
//   · sin ?pase=          → la Elegante: ninguno, porque no los incluye (8 dic 2026). Los diseños plus
//                           (<Evento>-TM-GOLD) siguen enseñando la que traen escrita.
//   · ?pase=cantidad      → el pase de cantidad, para quien lo quiere agregar; sin el QR para fotos.
//   · ?pase=premium       → Elegante Premium o Temática Ilusión: solo el Pase Premium.
//   · ?pase=gold          → Elegante Gold o Temática Esplendor: solo el Pase Gold.
//   · ?pase=ninguno       → ninguna (la Invitación plus, solo la invitación: tampoco lleva el QR para fotos).
// No hay que tocar cada demo: /Assets/js/logica/entradas-en-pantalla.js (que ya está en todos) carga
// este archivo, su hoja y el generador de QR, y si el demo no trae la sección de ese pase, aquí se crea
// sola justo arriba de la confirmación (despedida, pase, confirmación, créditos). El ícono del Premium y
// del Gold sale de la carpeta del demo: Pases-Premium/pase.webp o Pases-Gold/pase.webp (si solo tiene
// uno, se usa ese; nunca uno genérico ni de otro demo). Sin ninguno de los dos, el pase se ve sin ícono.
// El de cantidad no lleva ícono: su número de personas va en un círculo con el color del botón.
// En un Pase.php real (con ?nh=), que ya enseña su boleto, el de cantidad no se agrega.
//
// Un demo también puede traer la sección escrita (para cambiar el invitado, la mesa o el ícono):
//   <section class="… pase-gold-demo" id="pase-gold-demo" data-pase-gold-demo
//            data-invitado="Familia Hernández López" data-adultos="2" data-ninos="2" data-mesa="7"
//            data-icono="Pases-Gold/pase.webp"></section>
//   (Premium: id="pase-premium-demo" data-pase-premium-demo; cantidad: id="pase-cantidad-demo"
//   data-pase-cantidad-demo data-personas="4").
//
// Solo se ve en los demos del catálogo (/Catalogo-Formal/). En la invitación de una clienta (que se
// copia del demo) se queda oculta sola; con data-pase-gold-demo="false" (o el de su tipo en "false")
// se apaga también en el demo, y con "siempre" se ve en cualquier versión.
//
// MARK: SIN DOBLE CONFIRMACIÓN
// El Premium y el Gold ya traen la confirmación de cada familia: cuando se ve uno de ellos, la
// confirmación general del demo se oculta (no se borra del HTML) y los enlaces del menú que llevaban a
// ella llevan al pase. Si comparte bloque con el pase o con los créditos (las comuniones), solo se oculta
// lo suyo. El pase de cantidad no confirma: con él, la confirmación general sigue igual.
// La escena propia de la confirmación no se pierde: lo que lleve data-pase-escena="antes" (o "despues")
// se muda al pase, antes (o después) de su tarjeta. Para que cada modelo ponga su efecto, el pase avisa
// con los eventos «pase-demo:listo» (montado) y «pase-demo:respuesta» (al confirmar o cancelar; en
// detail van tipo y situacion), que suben hasta document.
(function () {
  "use strict";

  if (window.PistachePaseDemo) return;
  window.PistachePaseDemo = true;

  const SELECTOR = "[data-pase-gold-demo], [data-pase-premium-demo], [data-pase-cantidad-demo]";
  const RUTA = decodeURIComponent(window.location.pathname).toLowerCase();
  const EN_CATALOGO = RUTA.includes("https://pistachegirasol.com/catalogo-formal/");
  const ES_PLUS = /\/catalogo-formal\/[^/]+-tm-gold\//.test(RUTA);
  // Pase que pide el enlace: "premium", "gold", "cantidad", "ninguno" o "" (sin pedir).
  const PEDIDO = (new URLSearchParams(window.location.search).get("pase") || "").toLowerCase();
  const CON_PASE_DE_CANTIDAD = EN_CATALOGO && PEDIDO === "cantidad";
  // Un Pase.php con ?nh= ya enseña su boleto real: no se le pone el de muestra.
  const conPaseReal = () => Boolean(document.body?.dataset.paseCantidad || document.getElementById("boleto-pase"));
  const vacio = (v) => !v || v === "none" || v === "normal" || v === "rgba(0, 0, 0, 0)" || v === "transparent";
  const conTexto = (n) => (n.textContent || "").trim() !== "";

  // Textos de cada tipo de pase: lo único que cambia entre Gold y Premium.
  const TIPOS = {
    gold: {
      nombre: "Pase Gold",
      texto: (personas) => `Pase Gold para ${personas}. Confirma con tu WhatsApp y recibe tu QR de entrada.`,
      confirmado: "¡Listo! Tu asistencia quedó confirmada. Si cambias de plan, puedes cancelarla aquí mismo.",
      nota: "Con los Pases Gold, cada familia recibe su pase así. Tú ves en tu panel quién confirmó, sus mesas y la lista en PDF, y en la puerta se escanea su QR."
    },
    premium: {
      nombre: "Pase Premium",
      texto: (personas) => `Pase Premium para ${personas}. Confirma tu asistencia con tu WhatsApp y tu lugar queda apartado.`,
      confirmado: "¡Listo! Tu asistencia quedó confirmada y tu mesa está apartada. Si cambias de plan, puedes cancelarla aquí mismo.",
      nota: "Con los Pases Premium, cada familia recibe su pase con su nombre. Tú ves en tu panel quién confirmó, sus mesas y la lista en PDF, y con un botón les mandas un recordatorio."
    },
    cantidad: {
      nombre: "pase de cantidad",
      nota: `Los pases de cantidad se agregan a tu invitación: recibes un enlace para cada número de personas (de 1 a 16) y a cada familia le mandas el suyo. Al abrir su invitación, ve cuántos lugares tiene.`
    }
  };
  const tipoDe = (section) => {
    if (section.hasAttribute("data-pase-cantidad-demo")) return "cantidad";
    return section.hasAttribute("data-pase-premium-demo") ? "premium" : "gold";
  };
  const ATRIBUTOS = { gold: "data-pase-gold-demo", premium: "data-pase-premium-demo", cantidad: "data-pase-cantidad-demo" };

  const valorDe = (section) => String(section.getAttribute(ATRIBUTOS[tipoDe(section)]) ?? "").toLowerCase();

  function activa(section) {
    const valor = valorDe(section);
    if (valor === "false") return false;
    if (valor === "siempre") return true;
    if (!EN_CATALOGO) return false;
    const tipo = tipoDe(section);
    if (tipo === "cantidad") return CON_PASE_DE_CANTIDAD && !conPaseReal();
    if (PEDIDO === "premium" || PEDIDO === "gold") return tipo === PEDIDO;
    if (PEDIDO === "ninguno" || PEDIDO === "cantidad") return false;
    return ES_PLUS;
  }

  // MARK: SECCIÓN QUE SE CREA SOLA
  // Si el enlace pide un pase y el demo no trae su sección, se crea justo arriba de la confirmación:
  // el invitado ve primero su pase (para cuántas personas es, su mesa) y luego confirma. Orden de la
  // casa: despedida, pase, confirmación, créditos y botones finales. Sin confirmación, antes de los
  // créditos.
  const CREDITOS = ["section.pistache-credit", "#credito", "[data-section='credito']", "#pistache-credit-link", ".pistache-credit", ".demo-final-controls", "footer"];

  // La confirmación general del demo (un bloque, no un enlace o botón que lleve a ella).
  function confirmacionGeneral() {
    return CONFIRMACION_GENERAL.flatMap((sel) => [...document.querySelectorAll(sel)])
      .find((nodo) => nodo.matches("section, div, article, form") && !nodo.closest(SELECTOR));
  }

  function arribaDeLaConfirmacion(section) {
    const confirmacion = confirmacionGeneral();
    if (!confirmacion) return false;
    // Si comparte bloque con los créditos (las comuniones, una página por sección), el pase va dentro
    // de esa misma página, arriba de todo lo de la confirmación (su etiqueta, su título y su formulario).
    const compartida = CONSERVAR.some((sel) => sel !== SELECTOR && confirmacion.querySelector(sel));
    if (!compartida) {
      confirmacion.before(section);
      return true;
    }
    const formulario = confirmacion.querySelector("form");
    if (!formulario?.parentElement) return false;
    formulario.parentElement.prepend(section);
    return true;
  }

  function crearSeccionPedida() {
    if (!EN_CATALOGO) return;
    const pedido = PEDIDO === "premium" || PEDIDO === "gold" ? PEDIDO : (CON_PASE_DE_CANTIDAD && !conPaseReal() ? "cantidad" : "");
    if (!pedido) return;
    const yaEsta = [...document.querySelectorAll(SELECTOR)].some((s) => tipoDe(s) === pedido && valorDe(s) !== "false");
    if (yaEsta) return;
    const section = document.createElement("section");
    section.className = "pase-gold-demo pase-gold-demo--auto";
    section.id = `pase-${pedido}-demo`;
    section.setAttribute(ATRIBUTOS[pedido], "");
    section.setAttribute("aria-label", `Simulación de ${TIPOS[pedido].nombre}`);
    if (pedido === "gold") section.dataset.icono = "Pases-Gold/pase.webp|Pases-Premium/pase.webp";
    if (pedido === "premium") section.dataset.icono = "Pases-Premium/pase.webp|Pases-Gold/pase.webp";
    // El Premium y el Gold van junto a la sección del otro pase si el demo la trae (su escena propia).
    // Si no, y siempre con el de cantidad (que deja la confirmación a la vista), arriba de la confirmación.
    const otra = document.querySelector(SELECTOR);
    if (otra && pedido !== "cantidad") {
      otra.before(section);
      return;
    }
    if (arribaDeLaConfirmacion(section)) return;
    const creditos = CREDITOS.map((sel) => document.querySelector(sel)).find(Boolean);
    let antesDe = otra || creditos;
    // Si el enlace de créditos vive dentro de su propio bloque (section.design-credit…), el pase va
    // antes de ese bloque y no adentro, donde tomaría sus letras y colores.
    while (!otra && antesDe?.parentElement && /credit/i.test(`${antesDe.parentElement.id} ${antesDe.parentElement.className}`)) {
      antesDe = antesDe.parentElement;
    }
    if (antesDe) antesDe.before(section);
    else (document.querySelector("main") || document.body).appendChild(section);
  }

  // MARK: TEMA DE LA INVITACIÓN
  // Copia en la sección los colores y letras reales del demo (título, etiqueta, texto, tarjeta y
  // botón), con los mismos nombres --gp-* que usa el Pase Gold real, para que se vea igual.
  function buscar(section, selectores, filtro) {
    let respaldo = null;
    for (const selector of selectores) {
      for (const nodo of document.querySelectorAll(selector)) {
        if (section.contains(nodo)) continue;
        if (filtro && !filtro(nodo)) continue;
        // La confirmación que oculta el pase sigue dando sus colores y letras, como antes.
        if (nodo.offsetParent !== null || nodo.closest("[data-pase-oculta]")) return nodo;
        if (!respaldo) respaldo = nodo;
      }
    }
    return respaldo;
  }

  // Contraste entre dos colores rgb()/rgba() (fórmula WCAG), para no dejar letras ilegibles.
  function rgba(color) {
    const m = String(color || "").match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return { r, g, b, a };
  }
  function luminancia({ r, g, b }) {
    const [lr, lg, lb] = [r, g, b].map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  }
  function contraste(a, b) {
    const [la, lb] = [luminancia(a), luminancia(b)];
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }

  function adaptar(section) {
    const estilo = (el) => getComputedStyle(el);
    const poner = (nombre, valor) => { if (!vacio(valor)) section.style.setProperty(nombre, valor); };
    const titulo = buscar(section, ["#confirmacion h2", "#despedida h2", "main h2", "h2"], conTexto);
    const fuenteTitulo = titulo ? estilo(titulo).fontFamily : "";
    const etiqueta = buscar(section, ["#confirmacion .eyebrow", ".eyebrow", ".antetitulo", ".etiqueta", "[class*='eyebrow']"], conTexto);
    const texto = buscar(section, ["#confirmacion p", "#despedida p", "main p"], (n) => conTexto(n) && estilo(n).fontFamily !== fuenteTitulo);
    // La tarjeta se copia solo de la confirmación, que está junto al pase y tiene su mismo
    // fondo; si ahí no hay una, el pase usa un cristal acorde al color del título.
    const tarjeta = buscar(section, ["#confirmacion form", "#confirmacion .tarjeta", "#confirmacion [class*='tarjeta']", "#confirmacion .glass-card", "#confirmacion .card"], (n) => {
      const s = estilo(n);
      return !vacio(s.backgroundColor) || !vacio(s.backgroundImage);
    });
    const boton = buscar(section, ["#confirmacion button[type='submit']", "#confirmacion button", ".boton-lleno", ".primary-button", "main button"]);
    const colorTitulo = titulo ? rgba(estilo(titulo).color) : null;
    if (titulo) { const s = estilo(titulo); poner("--gp-title", s.color); poner("--gp-title-font", s.fontFamily); }
    if (etiqueta) { const s = estilo(etiqueta); poner("--gp-accent", s.color); poner("--gp-accent-font", s.fontFamily); }
    if (texto) { const s = estilo(texto); poner("--gp-text", s.color); poner("--gp-text-font", s.fontFamily); }

    let fondoTarjeta = null;
    if (tarjeta) {
      const s = estilo(tarjeta);
      fondoTarjeta = rgba(s.backgroundColor);
      poner("--gp-card-bg", s.backgroundColor);
      poner("--gp-card-img", s.backgroundImage);
      if (s.borderTopWidth !== "0px") poner("--gp-border", s.borderTopColor);
      poner("--gp-radius", s.borderTopLeftRadius);
    }
    const tituloClaro = colorTitulo ? luminancia(colorTitulo) > 0.4 : true;
    const tarjetaIlegible = fondoTarjeta && colorTitulo && fondoTarjeta.a >= 0.5 && contraste(colorTitulo, fondoTarjeta) < 2.6;
    if (!tarjeta || tarjetaIlegible) {
      section.style.setProperty("--gp-card-bg", tituloClaro ? "rgba(8, 10, 26, .5)" : "rgba(255, 255, 255, .72)");
      section.style.setProperty("--gp-card-img", "none");
    }

    if (boton) {
      const s = estilo(boton);
      poner("--gp-button-bg", vacio(s.backgroundImage) ? s.backgroundColor : s.backgroundImage);
      poner("--gp-button-text", s.color);
      poner("--gp-button-radius", s.borderTopLeftRadius);
      const fondo = rgba(s.backgroundColor);
      const letra = rgba(s.color);
      // Algunos botones pintan su letra sobre una textura propia: si con su color de fondo no se
      // leería, la letra pasa a blanco o a oscuro según el fondo.
      if (fondo && letra && fondo.a >= 0.5 && contraste(fondo, letra) < 3) {
        section.style.setProperty("--gp-button-text", luminancia(fondo) > 0.35 ? "#1b1206" : "#ffffff");
      }
      // Botón transparente (solo borde) o del mismo tono que la tarjeta: la opción elegida no se
      // distinguiría. Se rellena con el color de acento de la invitación y la letra contrasta con él.
      const baseTarjeta = fondoTarjeta && fondoTarjeta.a >= 0.5 && !tarjetaIlegible
        ? fondoTarjeta
        : (tituloClaro ? { r: 8, g: 10, b: 26, a: 1 } : { r: 255, g: 255, b: 255, a: 1 });
      const seConfunde = fondo && fondo.a >= 0.5 && contraste(fondo, baseTarjeta) < 1.6;
      if (vacio(s.backgroundImage) && (!fondo || fondo.a < 0.5 || seConfunde)) {
        section.style.removeProperty("--gp-button-bg");
        const acento = etiqueta ? rgba(estilo(etiqueta).color) : colorTitulo;
        section.style.setProperty("--gp-button-text", acento && luminancia(acento) > 0.35 ? "#1b1206" : "#ffffff");
        if (acento) section.style.setProperty("--gp-button-bg", `rgb(${acento.r}, ${acento.g}, ${acento.b})`);
      }
    }
  }

  // MARK: CONFIRMACIÓN GENERAL (se oculta con el Premium o el Gold)
  const CONFIRMACION_GENERAL = ["#confirmacion", "#seccion-confirmacion", "[data-seccion='confirmacion']", "[data-section='confirmacion']", "#confirm-link"];
  // Lo que puede vivir dentro de la confirmación y nunca se oculta con ella.
  const CONSERVAR = [SELECTOR, ".pistache-credit", "#credito", "[id^='pistache-credit']", ".demo-final-controls", "#qr-fotos", "footer"];
  const seConserva = (nodo) => CONSERVAR.some((sel) => nodo.matches(sel));
  const contieneConservado = (nodo) => CONSERVAR.some((sel) => nodo.querySelector(sel));

  function ocultarConfirmacion(nodo) {
    if (seConserva(nodo)) return;
    if (contieneConservado(nodo)) {
      [...nodo.children].forEach(ocultarConfirmacion);
      return;
    }
    nodo.setAttribute("data-pase-oculta", "");
    nodo.style.setProperty("display", "none", "important");
  }

  function sinDobleConfirmacion(pase) {
    const primero = pase.firstElementChild;
    let ultimo = pase.querySelector(".pase-gold-demo__tarjeta") || pase.lastElementChild;
    const generales = new Set(CONFIRMACION_GENERAL.flatMap((sel) => [...document.querySelectorAll(sel)]));
    generales.forEach((general) => {
      if (general.closest(SELECTOR)) return;
      // Primero se muda la escena propia de la confirmación al pase, en su mismo orden.
      general.querySelectorAll("[data-pase-escena]").forEach((escena) => {
        if (escena.dataset.paseEscena === "despues") {
          if (ultimo) ultimo.after(escena); else pase.append(escena);
          ultimo = escena;
        } else if (primero) primero.before(escena);
        else pase.prepend(escena);
        pase.classList.add("pase-gold-demo--con-escena");
      });
      ocultarConfirmacion(general);
    });
    document.querySelectorAll("a[href='#confirmacion'], a[href='#seccion-confirmacion']").forEach((a) => a.setAttribute("href", `#${pase.id}`));
    document.documentElement.dataset.paseConfirma = tipoDe(pase);
    requestAnimationFrame(() => window.ScrollTrigger?.refresh?.());
  }

  // MARK: QR
  function qrDataUrl(texto) {
    if (typeof window.qrcode !== "function") return "";
    try {
      const codigo = window.qrcode(0, "M");
      codigo.addData(texto);
      codigo.make();
      return codigo.createDataURL(8, 4);
    } catch {
      return "";
    }
  }

  const soloDigitos = (valor) => String(valor || "").replace(/\D+/g, "");

  // MARK: WHATSAPP DE RESPALDO
  // Igual que en los Pases Premium y Gold reales: al confirmar o cancelar se abre WhatsApp con la
  // respuesta hacia el número de confirmación del demo, sin código de pase ni datos internos del panel.
  // El número sale de DATOS EDITABLES (data-whatsapp) o del JSON del demo (confirmacion.telefono,
  // confirmacion.whatsapp o confirmacion.whatsapp.numero); si el demo no trae ninguno, el del catálogo.
  // Se busca al montar el pase, para abrir WhatsApp en el mismo toque (si no, el celular lo bloquea).
  // El WhatsApp de los demos es el 722 677 9552; el enlace lo necesita con el 52 de México delante.
  const NUMERO_CATALOGO = "527226779552";
  let numeroConfirmacion = "";

  // Deja el número como lo pide wa.me: 10 dígitos de México → 52 delante; el viejo 521… → 52….
  function numeroParaWhatsApp(valor) {
    const digitos = soloDigitos(valor);
    if (digitos.length === 10) return `52${digitos}`;
    if (digitos.length === 13 && digitos.startsWith("521")) return `52${digitos.slice(3)}`;
    return digitos;
  }

  function numeroDelJson(datos) {
    const confirmacion = (datos && datos.confirmacion) || {};
    const whatsapp = confirmacion.whatsapp;
    return numeroParaWhatsApp(confirmacion.telefono
      || (whatsapp && typeof whatsapp === "object" ? whatsapp.numero || whatsapp.telefono : whatsapp)
      || (datos && datos.whatsapp));
  }

  function leerDatosJson() {
    try { return JSON.parse(document.getElementById("invitacion-json")?.textContent || "{}").datos || {}; }
    catch (_) { return {}; }
  }

  function buscarNumeroConfirmacion() {
    const editable = numeroParaWhatsApp(leerDatosJson().whatsapp);
    if (editable.length >= 8) {
      numeroConfirmacion = editable;
      return;
    }
    const ruta = document.body?.dataset.demoJson;
    if (!ruta) return;
    fetch(ruta)
      .then((respuesta) => (respuesta.ok ? respuesta.json() : null))
      .then((datos) => {
        const numero = numeroDelJson(datos);
        if (numero.length >= 8) numeroConfirmacion = numero;
      })
      .catch(() => {});
  }

  function abrirWhatsAppRespaldo({ tipo, invitado, personas, mesa, evento, asiste, telefonoInvitado }) {
    const numero = numeroConfirmacion || (EN_CATALOGO ? NUMERO_CATALOGO : "");
    if (!numero) return false;
    const lineas = [asiste
      ? "¡Hola! 😊 Confirmamos con mucho gusto nuestra asistencia."
      : "¡Hola! 😊 Con mucha pena les avisamos que no podremos acompañarlos en esta ocasión."];
    if (evento) lineas.push(`💌 ${evento}`);
    lineas.push(`🎟️ ${tipo.nombre}: ${invitado}.`);
    if (asiste) {
      lineas.push(`👥 ${personas} · Mesa ${mesa}.`);
      if (telefonoInvitado) lineas.push(`📱 WhatsApp de contacto: ${telefonoInvitado}.`);
    }
    window.open(`https://wa.me/${numero}?text=${encodeURIComponent(lineas.join("\n"))}`, "_blank", "noopener");
    return true;
  }

  // MARK: PASE DE CANTIDAD
  // Como el boleto del Pase.php real: para cuántas personas es y que lo presenten en la entrada.
  function montarCantidad(section) {
    const total = Math.max(1, Number(section.dataset.personas) || 4);
    const personas = `${total} ${total === 1 ? "persona" : "personas"}`;
    const uid = section.id || "pase-cantidad-demo";
    section.dataset.tipo = "cantidad";
    section.innerHTML = `
      <p class="eyebrow pase-gold-demo__eyebrow">Así llega tu ${TIPOS.cantidad.nombre}</p>
      <article class="pase-gold-demo__tarjeta pase-gold-demo__boleto" aria-labelledby="${uid}-titulo">
        <span class="pase-gold-demo__sello">Demostración</span>
        <span class="pase-gold-demo__cantidad" aria-hidden="true">${total}</span>
        <h2 id="${uid}-titulo">Pase para ${personas}</h2>
        <p class="pase-gold-demo__texto">No olvides presentar este pase en la entrada.</p>
        <p class="pase-gold-demo__nota">${TIPOS.cantidad.nota}</p>
      </article>`;
  }

  // MARK: PASE
  function montar(section) {
    if (tipoDe(section) === "cantidad") {
      montarCantidad(section);
      return;
    }
    const invitado = section.dataset.invitado || "Familia Hernández López";
    const adultos = Number(section.dataset.adultos || 2);
    const ninos = Number(section.dataset.ninos || 2);
    const total = adultos + ninos || 1;
    const mesa = section.dataset.mesa || "7";
    // data-icono puede traer varias opciones separadas por «|»: se usa la primera que exista.
    const iconos = String(section.dataset.icono || "").split("|").map((s) => s.trim()).filter(Boolean);
    const icono = iconos[0] || "";
    const evento = (document.title || "").split("|")[0].trim();
    const personas = `${total} ${total === 1 ? "persona" : "personas"}`;
    const uid = section.id || "pase-gold-demo";
    const tipo = TIPOS[tipoDe(section)];
    section.dataset.tipo = tipoDe(section);

    section.innerHTML = `
      <p class="eyebrow pase-gold-demo__eyebrow">Así llega tu ${tipo.nombre}</p>
      <article class="pase-gold-demo__tarjeta" aria-labelledby="${uid}-titulo">
        <span class="pase-gold-demo__sello">Demostración</span>
        ${icono ? `<img class="pase-gold-demo__icono" src="${icono}" alt="" aria-hidden="true" decoding="async" loading="lazy">` : ""}
        <h2 id="${uid}-titulo">${invitado}</h2>
        <p class="pase-gold-demo__texto">${tipo.texto(personas)}</p>
        <div class="pase-gold-demo__resumen">
          <span><strong>${total}</strong><small>Personas</small></span>
          <span><strong>${adultos}</strong><small>Adultos</small></span>
          <span><strong>${ninos}</strong><small>Niños</small></span>
          <span><strong>${mesa}</strong><small>Mesa</small></span>
          <span class="pase-gold-demo__estado"><strong data-estado>Pendiente</strong><small>Estado</small></span>
        </div>
        <figure class="pase-gold-demo__qr" hidden>
          <img alt="QR de entrada de ${invitado}">
          <figcaption>Presenta este QR en la entrada</figcaption>
        </figure>
        <div class="pase-gold-demo__apartado" hidden>
          <strong>Mesa ${mesa}</strong>
          <span>Tu lugar está apartado</span>
        </div>
        <form class="pase-gold-demo__form" novalidate>
          <label class="pase-gold-demo__etiqueta" for="${uid}-whatsapp">WhatsApp personal del invitado</label>
          <input id="${uid}-whatsapp" type="tel" inputmode="tel" autocomplete="off" placeholder="Escribe tu número de WhatsApp">
          <div class="pase-gold-demo__opciones" role="radiogroup" aria-label="Confirmar asistencia">
            <label data-opcion="asistire"><input type="radio" name="${uid}-asistencia" value="asistire" checked> Asistiré</label>
            <label data-opcion="no"><input type="radio" name="${uid}-asistencia" value="no-asistire"> No asistiré</label>
          </div>
          <button class="pase-gold-demo__boton" type="submit">Confirmar asistencia</button>
        </form>
        <p class="pase-gold-demo__mensaje" role="status" aria-live="polite"></p>
        <button class="pase-gold-demo__repetir" type="button" hidden>Ver la demostración otra vez</button>
        <p class="pase-gold-demo__nota">${tipo.nota}</p>
      </article>`;

    const imagenIcono = section.querySelector(".pase-gold-demo__icono");
    if (imagenIcono) {
      let siguiente = 1;
      imagenIcono.addEventListener("error", () => {
        if (siguiente < iconos.length) imagenIcono.src = iconos[siguiente++];
        else imagenIcono.remove();
      });
    }

    const form = section.querySelector("form");
    const telefono = section.querySelector("input[type='tel']");
    const etiquetaTel = section.querySelector(".pase-gold-demo__etiqueta");
    const opcionSi = section.querySelector("[data-opcion='asistire']");
    const boton = section.querySelector(".pase-gold-demo__boton");
    const mensaje = section.querySelector(".pase-gold-demo__mensaje");
    const estado = section.querySelector("[data-estado]");
    const qr = section.querySelector(".pase-gold-demo__qr");
    const apartado = section.querySelector(".pase-gold-demo__apartado");
    const repetir = section.querySelector(".pase-gold-demo__repetir");
    const esGold = tipoDe(section) === "gold";
    let situacion = "pendiente";

    const eligeAsistir = () => form.querySelector("input[value='asistire']").checked;
    // El WhatsApp solo se pide al confirmar; para cancelar no hace falta.
    const sincronizarTelefono = () => {
      const pide = situacion === "pendiente" && eligeAsistir();
      telefono.hidden = !pide;
      etiquetaTel.hidden = !pide;
      telefono.required = pide;
    };

    function pintar() {
      estado.textContent = { pendiente: "Pendiente", confirmado: "Confirmado", cancelado: "Cancelado" }[situacion];
      section.dataset.situacion = situacion;
      if (situacion === "confirmado") {
        // Gold: su QR de entrada. Premium: su lugar apartado (el sistema Premium no lleva QR).
        if (esGold) {
          const src = qrDataUrl(`Pase Gold de demostración · ${invitado} · ${personas} · Mesa ${mesa}${evento ? ` · ${evento}` : ""}`);
          if (src) { qr.querySelector("img").src = src; qr.hidden = false; }
        } else {
          apartado.hidden = false;
        }
        opcionSi.hidden = true;
        form.querySelector("input[value='no-asistire']").checked = true;
        boton.textContent = "Cancelar asistencia";
        mensaje.textContent = tipo.confirmado;
      } else if (situacion === "cancelado") {
        qr.hidden = true;
        apartado.hidden = true;
        form.hidden = true;
        repetir.hidden = false;
        mensaje.textContent = "Tu asistencia fue cancelada. Gracias por avisar con tiempo.";
      } else {
        qr.hidden = true;
        apartado.hidden = true;
        form.hidden = false;
        repetir.hidden = true;
        opcionSi.hidden = false;
        form.querySelector("input[value='asistire']").checked = true;
        boton.textContent = "Confirmar asistencia";
        mensaje.textContent = "";
        telefono.value = "";
      }
      sincronizarTelefono();
    }

    // Cada respuesta enviada avisa al modelo (p. ej. la carta que vuelve a su sobre).
    const responder = (nueva) => {
      situacion = nueva;
      pintar();
      section.dispatchEvent(new CustomEvent("pase-demo:respuesta", { bubbles: true, detail: { tipo: tipoDe(section), situacion } }));
    };

    // Respaldo por WhatsApp de cada respuesta, como en los pases reales.
    const avisarPorWhatsApp = (asiste, telefonoInvitado = "") => {
      if (abrirWhatsAppRespaldo({ tipo, invitado, personas, mesa, evento, asiste, telefonoInvitado })) {
        mensaje.textContent += " Se abrió WhatsApp para enviar tu respuesta.";
      }
    };

    form.addEventListener("change", sincronizarTelefono);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (situacion === "confirmado" || !eligeAsistir()) {
        responder("cancelado");
        avisarPorWhatsApp(false);
        return;
      }
      if (soloDigitos(telefono.value).length < 8) {
        mensaje.textContent = "Escribe tu WhatsApp (al menos 8 dígitos) para confirmar.";
        telefono.focus();
        return;
      }
      const telefonoInvitado = telefono.value.trim();
      responder("confirmado");
      avisarPorWhatsApp(true, telefonoInvitado);
    });
    repetir.addEventListener("click", () => {
      situacion = "pendiente";
      pintar();
      telefono.focus();
    });
    pintar();
  }

  function iniciar() {
    crearSeccionPedida();
    const activas = [...document.querySelectorAll(SELECTOR)].filter((section) => {
      if (activa(section)) return true;
      section.hidden = true;
      return false;
    });
    activas.forEach((section) => {
      section.hidden = false;
      montar(section);
    });
    // Con un pase que confirma (Premium o Gold), la confirmación general se oculta.
    const confirma = activas.find((section) => tipoDe(section) !== "cantidad");
    if (confirma) {
      buscarNumeroConfirmacion();
      sinDobleConfirmacion(confirma);
      window.addEventListener("load", () => sinDobleConfirmacion(confirma), { once: true });
    }
    activas.forEach((section) => {
      section.dispatchEvent(new CustomEvent("pase-demo:listo", { bubbles: true, detail: { tipo: tipoDe(section) } }));
      const repetirAdaptar = () => { adaptar(section); setTimeout(() => adaptar(section), 700); };
      repetirAdaptar();
      window.addEventListener("load", repetirAdaptar);
      // Los demos con sobre se abren con un toque: el tema completo ya está puesto después.
      document.addEventListener("click", () => setTimeout(() => adaptar(section), 400), { once: true, capture: true });
      if ("IntersectionObserver" in window) {
        new IntersectionObserver((entradas) => {
          if (entradas.some((e) => e.isIntersecting)) adaptar(section);
        }).observe(section);
      }
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
