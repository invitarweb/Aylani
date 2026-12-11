/* =========================================================================
   INVITACIÓN DESLIZABLE · confirmación de asistencia por WhatsApp
   Número, mensaje inicial y "Número de invitados" (oculto por defecto)
   se cambian en "datos" del JSON del body.
   ========================================================================= */
(() => {
  "use strict";

  const ns = window.InvitacionFormal;
  const h = ns.h;

  ns.registrar("formulario", (d) => {
    const form = h.id("formulario-confirmacion");
    if (!form || !d.confirmacion.activa) return;
    const j = d.json.confirmacion || {};
    const e = j.etiquetas || {};
    const m = j.mensajes || {};
    const r = (t) => h.rellenar(t);

    h.texto("conf-nombre-etiqueta", e.nombre || "Nombre completo");
    h.texto("conf-asistencia-etiqueta", e.asistencia || "¿Nos acompañas?");
    h.texto("conf-si-texto", e.si || "Sí asistiré");
    h.texto("conf-no-texto", e.no || "No asistiré");
    h.texto("conf-invitados-etiqueta", e.invitados || "Número de invitados");
    h.texto("conf-mensaje-etiqueta", e.mensaje || "Mensaje (opcional)");
    h.texto("conf-enviar", e.enviar || "Enviar confirmación");

    const campoInvitados = h.id("campo-invitados");
    const invitados = h.id("conf-invitados");
    campoInvitados.hidden = !d.confirmacion.invitados;
    invitados.replaceChildren(...Array.from({ length: d.confirmacion.maxInvitados }, (_, i) => {
      const o = h.crear("option", "", String(i + 1));
      o.value = String(i + 1);
      return o;
    }));

    const aviso = h.id("formulario-aviso");
    const avisar = (texto, error) => {
      aviso.textContent = texto || "";
      aviso.classList.toggle("error", !!error);
    };

    // Con dos números de confirmación, el invitado elige a quién enviar su respuesta.
    const contactos = d.confirmacion.contactos || [];
    if (contactos.length > 1) {
      const destino = h.crear("fieldset", "asistencia");
      destino.append(h.crear("legend", "", e.destino || "Enviar mi respuesta a"));
      contactos.forEach((c, i) => {
        const opcion = h.crear("label", "opcion");
        const input = h.crear("input");
        Object.assign(input, { type: "radio", name: "destino", value: c.numero, required: i === 0 });
        opcion.append(input, h.crear("span", "", c.nombre || `WhatsApp ${i + 1}`));
        destino.append(opcion);
      });
      aviso.before(destino);
    }

    // Con "No asistiré" no se pregunta el número de invitados.
    form.addEventListener("change", () => {
      const asiste = form.elements.asistencia.value;
      if (d.confirmacion.invitados) campoInvitados.hidden = asiste === "no";
      avisar("");
    });

    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const nombre = form.elements.nombre.value.trim();
      const asiste = form.elements.asistencia.value;
      if (nombre.length < 3) {
        avisar(m.faltaNombre || "Escribe tu nombre completo, por favor.", true);
        form.elements.nombre.focus();
        return;
      }
      if (!asiste) {
        avisar(m.faltaAsistencia || "Elige si podrás acompañarnos.", true);
        form.querySelector('input[name="asistencia"]').focus();
        return;
      }
      const numero = contactos.length > 1 ? form.elements.destino.value : d.confirmacion.whatsapp;
      if (!numero) {
        avisar(m.faltaDestino || "Elige a quién enviar tu respuesta.", true);
        form.querySelector('input[name="destino"]').focus();
        return;
      }
      const lineas = [
        r(d.confirmacion.mensaje) || `Hola, te comparto mi respuesta para ${d.festejados}.`,
        "",
        `${e.nombre || "Nombre"}: ${nombre}`,
        `${e.respuesta || "Respuesta"}: ${asiste === "si" ? (e.si || "Sí asistiré") : (e.no || "No asistiré")}`
      ];
      if (d.confirmacion.invitados && asiste === "si") lineas.push(`${e.invitados || "Número de invitados"}: ${invitados.value}`);
      const mensaje = form.elements.mensaje.value.trim();
      if (mensaje) lineas.push(`${e.mensajeCorto || "Mensaje"}: ${mensaje}`);
      const url = `https://wa.me/${numero}?text=${encodeURIComponent(lineas.join("\n"))}`;
      window.open(url, "_blank", "noopener");
      avisar(m.enviado || "Se abrió WhatsApp con tu respuesta. ¡Gracias!");
    });
  });
})();
