/* MARK: VISTA DE CELULAR EN PC
   El mismo demo se muestra dentro de un ancho móvil real. El parámetro
   vistaCelular evita que se vuelva a crear el marco dentro de sí mismo. */
(() => {
  "use strict";

  const url = new URL(window.location.href);
  if (url.searchParams.get("vistaCelular") === "1") return;
  // MARK: SOLO PC. Hasta 767 px la invitación ocupa la pantalla completa.
  if (window.innerWidth < 768) return;

  document.documentElement.classList.add("vista-celular-pc");

  document.addEventListener("DOMContentLoaded", () => {
    document.body.classList.add("vista-celular-pc");
    document.querySelectorAll("audio, video").forEach((media) => {
      media.pause();
      media.preload = "none";
    });

    url.searchParams.set("vistaCelular", "1");
    const frame = document.createElement("iframe");
    frame.className = "vista-celular-pc-marco";
    frame.title = "Invitación en vista de celular";
    frame.allow = "autoplay; fullscreen";
    frame.src = url.href;
    document.body.append(frame);
  }, { once: true });
})();
