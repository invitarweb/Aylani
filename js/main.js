/* =========================================================================
   INVITACIÓN DESLIZABLE · motor
   1. Lee los datos del JSON del body (clave "datos") (fuente única de nombres, fecha,
      hora, lugares, galería, confirmación y WhatsApp).
   2. Carga el JSON de body[data-demo-json] (textos, secciones, itinerario…).
      Sirve para boda (data-novia + data-novio) o un solo festejado
      (data-nombre: bautizo, XV, cumpleaños). Los diseños viven aparte
      (p. ej. /Assets/olivo/css, /Assets/pergamino/css).
   3. Cada archivo de js/secciones.js registra cómo se pinta su sección.
   4. Apaga las secciones en false, pone las orillas rasgadas y activa entradas.
   ========================================================================= */
(() => {
  "use strict";

  const ns = window.InvitacionFormal = window.InvitacionFormal || {};
  const pintores = [];
  ns.registrar = (nombre, fn) => pintores.push({ nombre, fn });

  // MARK: AYUDAS
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const mayuscula = (t) => t ? t.charAt(0).toUpperCase() + t.slice(1) : "";

  const h = ns.h = {
    id: (id) => document.getElementById(id),
    texto(id, valor) {
      const el = typeof id === "string" ? h.id(id) : id;
      if (!el) return null;
      const limpio = valor == null ? "" : String(valor).trim();
      el.textContent = limpio;
      el.hidden = !limpio;
      return el;
    },
    crear(etiqueta, clase, texto) {
      const el = document.createElement(etiqueta);
      if (clase) el.className = clase;
      if (texto != null) el.textContent = texto;
      return el;
    },
    url(valor) {
      if (!valor || typeof valor !== "string") return "";
      try {
        const u = new URL(valor, location.href);
        return /^(https?:|mailto:|tel:)$/.test(u.protocol) ? u.href : "";
      } catch (_) {
        return "";
      }
    },
    // "17:00" o "5:00 p. m." → { hora: "5:00", periodo: "p. m." }
    hora(valor) {
      const texto = String(valor || "").trim();
      const m = /^(\d{1,2}):(\d{2})\s*([ap])?\.?\s*(m\.?)?$/i.exec(texto);
      if (!m) return { hora: texto, periodo: "" };
      const hh = Number(m[1]);
      if (m[3]) return { hora: `${hh}:${m[2]}`, periodo: m[3].toLowerCase() === "a" ? "a. m." : "p. m." };
      return { hora: `${hh % 12 || 12}:${m[2]}`, periodo: hh < 12 ? "a. m." : "p. m." };
    },
    horaTexto(valor) {
      const f = h.hora(valor);
      return [f.hora, f.periodo].filter(Boolean).join(" ");
    },
    // Reemplaza {nombre}, {festejados}, {novia}, {novio}, {ceremonia}, {fechaLarga}… en los textos del JSON.
    rellenar(texto) {
      return String(texto ?? "").replace(/\{(\w+)\}/g, (todo, clave) =>
        ns.datos && ns.datos.marcas[clave] != null ? ns.datos.marcas[clave] : todo);
    }
  };

  // MARK: 1. DATOS DE LA INVITACIÓN (clave "datos" del JSON del body)
  function leerDatosEditables(json) {
    // Todo se trata como texto, igual que antes con los data-* del HTML.
    const d = Object.fromEntries(Object.entries(json.datos || {}).map(([k, v]) => [k, String(v)]));
    const si = (v, base = true) => v == null || v === "" ? base : !/^(false|no|0)$/i.test(v);
    const lugar = (clave) => ({
      activo: si(d[`${clave}Activa`]),
      tipo: d[`${clave}Tipo`] || "",
      nombre: d[`${clave}Nombre`] || "",
      hora: d[`${clave}Hora`] || "",
      direccion: d[`${clave}Direccion`] || "",
      mapa: d[`${clave}Mapa`] || "",
      foto: d[`${clave}Foto`] || ""
    });
    const fecha = d.fecha || "";
    const hora = d.hora || "00:00";
    const [anio, mes, dia] = fecha.split("-").map(Number);
    const fechaObjeto = anio ? new Date(anio, (mes || 1) - 1, dia || 1) : null;
    return {
      // Todo data-* queda disponible como {marca} y data-dato (p. ej. data-mama → {mama}).
      extras: { ...d },
      nombre: d.nombre || "",
      novia: d.novia || "",
      novio: d.novio || "",
      festejados: d.nombre || [d.novia, d.novio].filter(Boolean).join(" y "),
      iniciales: d.nombre ? d.nombre.charAt(0) : `${(d.novia || "").charAt(0)}${(d.novio || "").charAt(0)}`,
      fecha,
      hora,
      inicio: fechaObjeto ? new Date(`${fecha}T${hora.padStart(5, "0")}:00`) : null,
      fechaCorta: fechaObjeto ? `${String(dia).padStart(2, "0")} · ${String(mes).padStart(2, "0")} · ${anio}` : "",
      fechaLarga: fechaObjeto ? `${mayuscula(DIAS[fechaObjeto.getDay()])} ${dia} de ${MESES[mes - 1]} de ${anio}` : "",
      lugares: { ceremonia: lugar("ceremonia"), recepcion: lugar("recepcion") },
      galeria: {
        activa: si(d.galeria),
        carpeta: d.galeriaCarpeta || "album/",
        fotos: Math.max(0, parseInt(d.galeriaFotos, 10) || 0),
        extension: (d.galeriaExtension || "jpg").replace(/^\./, ""),
        cache: (d.galeriaCache || "").trim()
      },
      confirmacion: {
        activa: si(d.confirmacion),
        antes: d.confirmarAntes || "",
        whatsapp: (d.whatsapp || "").replace(/\D/g, ""),
        // Segundo número opcional (data-whatsapp2, cada uno con su -nombre): el invitado elige a quién escribir.
        contactos: [[d.whatsapp, d.whatsappNombre], [d.whatsapp2, d.whatsapp2Nombre]]
          .map(([numero, nombre]) => ({ numero: (numero || "").replace(/\D/g, ""), nombre: (nombre || "").trim() }))
          .filter((c) => c.numero),
        mensaje: d.whatsappMensaje || "",
        invitados: si(d.mostrarInvitados, false),
        maxInvitados: Math.max(1, parseInt(d.maxInvitados, 10) || 5)
      }
    };
  }

  // MARK: 2. JSON DE LA INVITACIÓN
  // Vive dentro del body: <script type="application/json" id="invitacion-json">.
  // Si no existe, cae al archivo de body[data-demo-json] como antes.
  async function cargarJson() {
    const bloque = document.getElementById("invitacion-json");
    if (bloque) {
      try {
        return JSON.parse(bloque.textContent);
      } catch (error) {
        console.warn("[Invitación] El JSON del body tiene un error:", error);
        return {};
      }
    }
    const ruta = document.body.dataset.demoJson;
    if (!ruta) return {};
    try {
      const r = await fetch(ruta, { cache: "no-cache" });
      return r.ok ? await r.json() : {};
    } catch (error) {
      console.warn("[Invitación] No se pudo leer el JSON:", error);
      return {};
    }
  }

  // MARK: 3. ORILLAS RASGADAS SEGÚN LOS VECINOS VISIBLES
  function ponerOrillas() {
    const bloques = [...document.querySelectorAll("#invitacion > .bloque")].filter((b) => !b.hidden);
    let papeles = 0;
    bloques.forEach((b, i) => {
      const antes = bloques[i - 1];
      const despues = bloques[i + 1];
      const papel = b.classList.contains("tono-papel");
      b.classList.remove("borde-arriba", "borde-abajo", "rasgo-2", "tras-papel", "antes-de-flores");
      if (papel) {
        if (antes && !antes.classList.contains("tono-papel")) {
          b.classList.add("borde-arriba");
          if (papeles++ % 2) b.classList.add("rasgo-2");
        }
        if (despues && !despues.classList.contains("tono-papel")) b.classList.add("borde-abajo");
      } else if (antes?.classList.contains("tono-papel")) {
        b.classList.add("tras-papel");
      }
      if (despues?.querySelector(":scope > .flores-borde")) b.classList.add("antes-de-flores");
    });
  }

  // MARK: 4. ENTRADAS (aparecen al subir ~75 % de la pantalla)
  function activarEntradas() {
    const elementos = document.querySelectorAll(".entra:not(.visible)");
    if (!("IntersectionObserver" in window)) {
      elementos.forEach((el) => el.classList.add("visible"));
      return;
    }
    const io = new IntersectionObserver((entradas) => {
      entradas.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("visible");
        io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -25% 0px", threshold: 0.12 });
    elementos.forEach((el) => io.observe(el));
  }

  // MARK: ARRANQUE
  async function iniciar() {
    // En computadora, la página exterior solo muestra el marco de celular.
    if (document.documentElement.classList.contains("vista-celular-pc")) return;
    const json = await cargarJson();
    const editables = leerDatosEditables(json);
    const datos = ns.datos = { ...editables, json, secciones: json.secciones || {} };
    datos.marcas = {
      ...datos.extras,
      nombre: datos.nombre,
      festejados: datos.festejados,
      novia: datos.novia,
      novio: datos.novio,
      fecha: datos.fechaCorta,
      fechaLarga: datos.fechaLarga,
      hora: h.horaTexto(datos.hora),
      ceremonia: h.horaTexto(datos.lugares.ceremonia.hora),
      recepcion: h.horaTexto(datos.lugares.recepcion.hora),
      confirmarAntes: datos.confirmacion.antes
    };

    // Nombres y fecha en todos los lugares marcados con data-dato.
    document.querySelectorAll("[data-dato]").forEach((el) => {
      const valor = { ...datos.extras, nombre: datos.nombre, festejados: datos.festejados, novia: datos.novia, novio: datos.novio, iniciales: datos.iniciales, fecha: datos.fechaCorta, fechaLarga: datos.fechaLarga }[el.dataset.dato];
      if (valor != null) el.textContent = valor;
    });
    const iniciales = h.id("apertura-iniciales");
    if (iniciales) iniciales.textContent = datos.iniciales;

    // Cada sección: false en el JSON la apaga; si no, la pinta su función.
    // Una función que devuelve false (p. ej. sin datos) también la oculta.
    document.querySelectorAll("[data-seccion]").forEach((seccion) => {
      const nombre = seccion.dataset.seccion;
      let visible = datos.secciones[nombre] !== false;
      const pintor = pintores.find((p) => p.nombre === nombre);
      if (visible && pintor) {
        try {
          visible = pintor.fn(datos, seccion) !== false;
        } catch (error) {
          console.error(`[Invitación] Sección ${nombre}:`, error);
          visible = false;
        }
      }
      seccion.hidden = !visible;
    });
    // Funciones generales (música, avance, visor…) que no son una sección.
    pintores.filter((p) => !document.querySelector(`[data-seccion="${p.nombre}"]`)).forEach((p) => {
      try { p.fn(datos); } catch (error) { console.error(`[Invitación] ${p.nombre}:`, error); }
    });

    ponerOrillas();
    activarEntradas();
    document.dispatchEvent(new CustomEvent("invitacion:lista", { detail: datos }));
  }

  // Los scripts son "defer": se espera a que todos registren su sección.
  let arrancado = false;
  const arrancar = () => {
    if (arrancado) return;
    arrancado = true;
    iniciar();
  };
  document.addEventListener("DOMContentLoaded", arrancar, { once: true });
  window.addEventListener("load", arrancar, { once: true });
  if (document.readyState === "complete") setTimeout(arrancar, 0);
})();
