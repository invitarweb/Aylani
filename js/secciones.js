/* =========================================================================
   INVITACIÓN DESLIZABLE · secciones
   Cada bloque registra cómo se pinta con los datos ya mezclados:
   datos.* = "datos" del JSON del body · datos.json = el JSON completo
   Devolver false oculta la sección (por ejemplo, si no tiene contenido).
   ========================================================================= */
(() => {
  "use strict";

  const ns = window.InvitacionFormal;
  const h = ns.h;
  const r = (t) => h.rellenar(t);

  function foto(figura, src, alt) {
    const img = figura?.querySelector("img");
    if (!img || !src) return false;
    img.src = src;
    img.alt = alt || "";
    figura.tabIndex = 0;
    figura.setAttribute("role", "button");
    figura.setAttribute("aria-label", `Ver en grande: ${alt || "foto"}`);
    return true;
  }
  ns.foto = foto;

  // MARK: APERTURA
  ns.registrar("apertura", (d) => {
    const j = d.json.apertura || {};
    h.texto("apertura-kicker", r(j.kicker));
    h.texto("apertura-pista", r(j.pista));
  });

  // MARK: PORTADA
  ns.registrar("portada", (d, seccion) => {
    const j = d.json.portada || {};
    const img = d.json.imagenes || {};
    const conFoto = foto(h.id("portada-foto"), img.principal, d.festejados);
    h.id("portada-foto").hidden = !conFoto;
    seccion.classList.toggle("sin-foto", !conFoto);
    h.texto("portada-eyebrow", r(j.eyebrow));
    h.texto("portada-kicker", r(j.kicker));
    h.texto("portada-texto", r(j.texto));
    h.texto("portada-frase", r(j.frase));
  });

  // MARK: MENSAJE (texto libre: título, mensaje y frase)
  ns.registrar("mensaje", (d) => {
    const j = d.json.mensaje || {};
    if (!j.titulo && !j.texto) return false;
    h.texto("mensaje-titulo", r(j.titulo));
    h.texto("mensaje-texto", r(j.texto));
    h.texto("mensaje-frase", r(j.frase));
  });

  // MARK: FAMILIA
  ns.registrar("familia", (d) => {
    const j = d.json.familia || {};
    const grupos = (j.grupos || []).filter((g) => g && g.activo !== false && (g.nombres || []).length);
    if (!grupos.length) return false;
    h.texto("familia-titulo", r(j.titulo));
    h.texto("familia-texto", r(j.texto));
    const lista = h.id("familia-lista");
    lista.replaceChildren(...grupos.map((g) => {
      const grupo = h.crear("div", "familia-grupo entra");
      grupo.append(h.crear("h3", "", r(g.titulo)));
      g.nombres.forEach((n) => {
        const persona = typeof n === "string" ? { nombre: n } : n;
        const p = h.crear("p", "", r(persona.nombre));
        // "finado" es interno: solo agrega la cruz, nunca se muestra como texto.
        if (persona.finado) p.append(" ", h.crear("span", "cruz", "✝"));
        grupo.append(p);
      });
      return grupo;
    }));
  });

  // MARK: CUENTA REGRESIVA
  ns.registrar("cuenta", (d) => {
    const j = d.json.cuenta || {};
    if (!d.inicio || isNaN(d.inicio)) return false;
    h.texto("cuenta-titulo", r(j.titulo));
    h.texto("cuenta-fecha", `${d.fechaLarga} · ${h.horaTexto(d.hora)}`);

    const unidades = j.unidades || ["Días", "Horas", "Min", "Seg"];
    const contador = h.id("contador");
    const celdas = unidades.map((u) => {
      const celda = h.crear("div", "contador-celda");
      const numero = h.crear("strong", "", "00");
      celda.append(numero, h.crear("span", "", u));
      return numero;
    });
    contador.replaceChildren(...celdas.map((n) => n.parentElement));
    contador.setAttribute("aria-label", r(j.titulo) || "Cuenta regresiva");

    const pintar = () => {
      const resta = d.inicio - Date.now();
      if (resta <= 0) {
        contador.replaceChildren(h.crear("p", "contador-listo", r(j.listo) || "¡Hoy es el gran día!"));
        return false;
      }
      const s = Math.floor(resta / 1000);
      [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]
        .forEach((v, i) => { celdas[i].textContent = String(v).padStart(2, "0"); });
      return true;
    };
    if (pintar()) {
      const reloj = setInterval(() => { if (!pintar()) clearInterval(reloj); }, 1000);
    }

    // Agregar al calendario (Google Calendar) con la fecha y hora editables.
    const boton = h.id("cuenta-calendario");
    const fin = new Date(d.inicio.getTime() + 6 * 3600 * 1000);
    const formato = (f) => `${f.getFullYear()}${String(f.getMonth() + 1).padStart(2, "0")}${String(f.getDate()).padStart(2, "0")}T${String(f.getHours()).padStart(2, "0")}${String(f.getMinutes()).padStart(2, "0")}00`;
    const lugar = d.lugares.ceremonia.activo ? d.lugares.ceremonia : d.lugares.recepcion;
    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: r(j.evento) || d.festejados,
      dates: `${formato(d.inicio)}/${formato(fin)}`,
      details: r(j.detalle) || "",
      location: [lugar.nombre, lugar.direccion].filter(Boolean).join(", ")
    });
    boton.href = `https://calendar.google.com/calendar/render?${params}`;
    h.texto(boton, r(j.calendario));
  });

  // MARK: FOTO RECUERDO
  ns.registrar("recuerdo", (d) => {
    const src = (d.json.imagenes || {}).recuerdo;
    return foto(h.id("recuerdo-foto"), src, `Recuerdo de ${d.festejados}`);
  });

  // MARK: ITINERARIO
  ns.registrar("itinerario", (d) => {
    const j = d.json.itinerario || {};
    const eventos = (j.eventos || []).filter((e) => e && e.activo !== false && e.titulo);
    if (!eventos.length) return false;
    h.texto("itinerario-titulo", r(j.titulo));
    h.id("itinerario-lista").replaceChildren(...eventos.map((e) => {
      const li = h.crear("li", "itinerario-item entra");
      const f = h.hora(r(e.hora));
      if (f.hora) {
        const hora = h.crear("time", "itinerario-hora", f.hora);
        if (f.periodo) hora.append(" ", h.crear("small", "", f.periodo));
        li.append(hora);
      }
      li.append(h.crear("strong", "itinerario-titulo", r(e.titulo)));
      if (e.texto) li.append(h.crear("span", "itinerario-texto", r(e.texto)));
      return li;
    }));
  });

  // MARK: VESTIMENTA
  ns.registrar("vestimenta", (d) => {
    const j = d.json.vestimenta || {};
    h.texto("vestimenta-titulo", r(j.titulo));
    h.texto("vestimenta-tipo", r(j.tipo));
    h.texto("vestimenta-texto", r(j.texto));
    h.texto("vestimenta-nota", r(j.nota));
    // Cada color lleva su nombre escrito junto al círculo (permitidos y reservados).
    const pintarColores = (lista, colores) => {
      if (!lista) return;
      lista.hidden = !colores.length;
      lista.replaceChildren(...colores.map((c) => {
        const li = h.crear("li", "color");
        const circulo = h.crear("span", "color-circulo");
        circulo.style.setProperty("--color", c.color);
        circulo.setAttribute("aria-hidden", "true");
        li.append(circulo, h.crear("span", "color-nombre", r(c.nombre)));
        return li;
      }));
    };
    pintarColores(h.id("vestimenta-colores"), (j.colores || []).filter((c) => c && c.color));
    const reservados = (j.reservados || []).filter((c) => c && c.color);
    pintarColores(h.id("vestimenta-reservados"), reservados);
    h.texto("vestimenta-reservados-titulo", reservados.length ? r(j.reservadosTitulo) || "Reservado" : "");
    const img = (d.json.imagenes || {}).vestimenta;
    h.id("vestimenta-foto").hidden = !foto(h.id("vestimenta-foto"), img, r(j.fotoTexto) || "Mesa de la recepción");
  });

  // MARK: UBICACIONES
  ns.registrar("ubicaciones", (d) => {
    const j = d.json.ubicaciones || {};
    const lugares = Object.values(d.lugares).filter((l) => l.activo && l.nombre);
    if (!lugares.length) return false;
    h.texto("ubicaciones-titulo", r(j.titulo));
    // Opcional (baby shower): fecha y hora juntas arriba del lugar.
    h.texto("ubicaciones-fecha", `${d.fechaLarga} · ${h.horaTexto(d.hora)}`);
    h.id("ubicaciones-lista").replaceChildren(...lugares.map((l, i) => {
      const art = h.crear("article", "lugar");
      const arriba = h.crear("div", "bloque-contenido");
      arriba.append(
        h.crear("p", "lugar-tipo entra", l.tipo),
        h.crear("h3", "lugar-nombre entra", l.nombre)
      );
      if (l.hora) arriba.append(h.crear("p", "lugar-hora entra", h.horaTexto(l.hora)));
      art.append(arriba);

      if (l.foto) {
        const figura = h.crear("figure", `foto foto-ancha rasgado r-arriba r-abajo entra${i % 2 ? " r-alterno" : ""}`);
        const img = h.crear("img");
        img.loading = "lazy";
        img.decoding = "async";
        figura.append(img);
        foto(figura, l.foto, l.nombre);
        art.append(figura);
      }

      const abajo = h.crear("div", "bloque-contenido");
      if (l.direccion) abajo.append(h.crear("p", "lugar-direccion entra", l.direccion));
      const mapa = h.url(l.mapa);
      if (mapa) {
        const a = h.crear("a", "boton entra", r(j.boton) || "Cómo llegar");
        a.href = mapa;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.setAttribute("aria-label", `${r(j.boton) || "Cómo llegar"} a ${l.nombre}`);
        abajo.append(a);
      }
      art.append(abajo);
      return art;
    }));
  });

  // MARK: REGALOS
  ns.registrar("regalos", (d) => {
    const j = d.json.regalos || {};
    const opciones = (j.opciones || []).filter((o) => o && o.activo !== false && o.titulo);
    if (!opciones.length && !j.texto) return false;
    h.texto("regalos-titulo", r(j.titulo));
    h.texto("regalos-texto", r(j.texto));
    h.id("regalos-lista").replaceChildren(...opciones.map((o) => {
      const caja = h.crear("article", "regalo entra");
      caja.append(h.crear("h3", "", r(o.titulo)));
      (Array.isArray(o.texto) ? o.texto : [o.texto]).filter(Boolean)
        .forEach((t) => caja.append(h.crear("p", "", r(t))));
      const enlace = h.url(o.url);
      if (enlace) {
        const a = h.crear("a", "boton", r(o.boton) || "Ver");
        a.href = enlace;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        caja.append(a);
      }
      return caja;
    }));
  });

  // MARK: DETALLES
  ns.registrar("detalles", (d) => {
    const j = d.json.detalles || {};
    const lista = (j.lista || []).filter((x) => x && x.activo !== false && (x.titulo || x.texto));
    if (!lista.length) return false;
    h.texto("detalles-titulo", r(j.titulo));
    h.id("detalles-lista").replaceChildren(...lista.map((x) => {
      const li = h.crear("li", "detalle entra");
      if (x.titulo) li.append(h.crear("h3", "", r(x.titulo)));
      if (x.texto) li.append(h.crear("p", "", r(x.texto)));
      return li;
    }));
  });

  // MARK: GALERÍA (la última foto, y la penúltima si el total es par, a todo lo ancho)
  ns.registrar("galeria", (d) => {
    const g = d.galeria;
    const j = d.json.galeria || {};
    if (!g.activa || !g.fotos) return false;
    h.texto("galeria-titulo", r(j.titulo));
    h.texto("galeria-texto", r(j.texto));
    const total = g.fotos;
    const rejilla = h.id("galeria-rejilla");
    rejilla.replaceChildren(...Array.from({ length: total }, (_, i) => {
      const figura = h.crear("figure", "foto entra");
      if (i === total - 1 || (total % 2 === 0 && i === total - 2)) figura.classList.add("completa");
      figura.dataset.grupo = "album";
      const img = h.crear("img");
      img.loading = "lazy";
      img.decoding = "async";
      figura.append(img);
      // galeria-cache (opcional) se sube al cambiar fotos con el mismo nombre: así nadie ve las viejas.
      const cache = g.cache ? `?=${g.cache}` : "";
      foto(figura, `${g.carpeta}${i + 1}.${g.extension}${cache}`, `Foto ${i + 1} de ${d.festejados}`);
      // Si una foto no existe, se quita para no dejar huecos.
      img.addEventListener("error", () => { figura.remove(); reacomodar(rejilla); }, { once: true });
      return figura;
    }));
  });

  function reacomodar(rejilla) {
    const fotos = [...rejilla.children];
    if (!fotos.length) rejilla.closest("[data-seccion]").hidden = true;
    fotos.forEach((f, i) => f.classList.toggle("completa",
      i === fotos.length - 1 || (fotos.length % 2 === 0 && i === fotos.length - 2)));
  }

  // MARK: DESPEDIDA (sin repetir los nombres)
  ns.registrar("despedida", (d) => {
    const j = d.json.despedida || {};
    if (!j.titulo && !j.texto) return false;
    h.texto("despedida-titulo", r(j.titulo));
    h.texto("despedida-texto", r(j.texto));
  });

  // MARK: CONFIRMACIÓN (textos; el envío está en logica/confirmacion.js)
  ns.registrar("confirmacion", (d) => {
    if (!d.confirmacion.activa || !d.confirmacion.whatsapp) return false;
    const j = d.json.confirmacion || {};
    h.texto("confirmacion-titulo", r(j.titulo));
    h.texto("confirmacion-fecha", `${d.fechaCorta} · ${h.horaTexto(d.hora)}`);
    h.texto("confirmacion-texto", r(j.texto));
  });

  // MARK: CRÉDITOS Y BOTONES FINALES
  ns.registrar("credito", (d) => {
    const c = d.json.credito || {};
    const enlace = h.id("pistache-credit-link");
    enlace.href = h.url(c.url) || "https://pistachegirasol.com/Enlaces.html";
    h.texto("pistache-credit-text", c.texto || "Diseño digital por");
    h.texto("pistache-credit-brand", c.marca || "Pistache Girasol");
  });

  ns.registrar("botones-finales", (d) => {
    const b = d.json.botones || {};
    h.texto("final-volver", b.volver || "Volver al inicio");
    h.texto("final-repetir", b.repetir || "Ver de nuevo");
    h.texto("final-actualizar", b.actualizar || "Actualizar");
    const arriba = () => window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    h.id("final-volver").addEventListener("click", arriba);
    h.id("final-repetir").addEventListener("click", () => {
      arriba();
      location.reload();
    });
    h.id("final-actualizar").addEventListener("click", () => location.reload());
  });
})();
