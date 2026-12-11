/* =========================================================================
   INVITACIÓN DESLIZABLE · fotos en grande
   Toda foto con clase .foto se abre en grande. Las del álbum (data-grupo)
   permiten pasar a la anterior/siguiente deslizando, con flechas visibles
   y con las teclas ← →, sin cerrar la ventana.
   ========================================================================= */
(() => {
  "use strict";

  const ns = window.InvitacionFormal;
  const h = ns.h;

  ns.registrar("visor", () => {
    const visor = h.id("visor");
    const imagen = h.id("visor-imagen");
    const contador = h.id("visor-contador");
    const anterior = h.id("visor-anterior");
    const siguiente = h.id("visor-siguiente");
    let grupo = [];
    let indice = 0;
    let origen = null;
    let inicioX = null;

    const fotosDe = (figura) => {
      const nombre = figura.dataset.grupo;
      if (!nombre) return [figura];
      return [...document.querySelectorAll(`.foto[data-grupo="${nombre}"]`)].filter((f) => f.isConnected && !f.closest("[hidden]"));
    };

    function mostrar(i) {
      indice = (i + grupo.length) % grupo.length;
      const img = grupo[indice].querySelector("img");
      imagen.src = img.currentSrc || img.src;
      imagen.alt = img.alt || "Foto ampliada";
      const varias = grupo.length > 1;
      anterior.hidden = siguiente.hidden = contador.hidden = !varias;
      contador.textContent = `${indice + 1} / ${grupo.length}`;
    }

    function abrir(figura) {
      const img = figura.querySelector("img");
      if (!img?.getAttribute("src")) return;
      origen = figura;
      grupo = fotosDe(figura);
      visor.hidden = false;
      document.body.classList.add("lightbox-open");
      mostrar(grupo.indexOf(figura));
      h.id("visor-cerrar").focus({ preventScroll: true });
    }

    function cerrar() {
      visor.hidden = true;
      imagen.removeAttribute("src");
      document.body.classList.remove("lightbox-open");
      origen?.focus({ preventScroll: true });
    }

    document.addEventListener("click", (e) => {
      const figura = e.target.closest?.(".foto");
      if (figura && !visor.contains(figura)) abrir(figura);
    });
    document.addEventListener("keydown", (e) => {
      if (!visor.hidden) {
        if (e.key === "Escape") cerrar();
        else if (e.key === "ArrowLeft" && grupo.length > 1) mostrar(indice - 1);
        else if (e.key === "ArrowRight" && grupo.length > 1) mostrar(indice + 1);
        return;
      }
      const figura = e.target.closest?.(".foto");
      if (figura && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        abrir(figura);
      }
    });

    h.id("visor-cerrar").addEventListener("click", cerrar);
    anterior.addEventListener("click", () => mostrar(indice - 1));
    siguiente.addEventListener("click", () => mostrar(indice + 1));
    visor.addEventListener("click", (e) => { if (e.target === visor || e.target.classList.contains("visor-marco")) cerrar(); });

    // Deslizar a los lados para cambiar de foto.
    visor.addEventListener("pointerdown", (e) => { inicioX = e.clientX; });
    visor.addEventListener("pointerup", (e) => {
      if (inicioX == null || grupo.length < 2) return;
      const dx = e.clientX - inicioX;
      inicioX = null;
      if (Math.abs(dx) > 45) mostrar(indice + (dx < 0 ? 1 : -1));
    });
    visor.addEventListener("pointercancel", () => { inicioX = null; });
  });
})();
