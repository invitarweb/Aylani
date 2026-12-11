/* =========================================================================
   INVITACIÓN DESLIZABLE · secciones vistas
   Agrega .visto a cada .bloque cuando sube ~75 % de la pantalla, para que
   cada modelo encienda sus adornos (medallones, faroles, acuarelas…).
   ========================================================================= */
(() => {
  "use strict";

  document.addEventListener("invitacion:lista", () => {
    const bloques = document.querySelectorAll(".bloque");
    if (!("IntersectionObserver" in window)) {
      bloques.forEach((b) => b.classList.add("visto"));
      return;
    }
    const io = new IntersectionObserver((entradas) => {
      entradas.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("visto");
        io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -25% 0px", threshold: 0 });
    bloques.forEach((b) => io.observe(b));
  });
})();
