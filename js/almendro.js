/* =========================================================================
   MODELO ALMENDRO · efectos GSAP + ScrollTrigger
   1. Apertura: el video de entrada termina y aparece la portada.
   2. Portada: la corona de almendro brota, los nombres llegan letra por letra
      y, fijada un momento corto, la corona gira mientras se dibuja el anillo.
   3. Rama lateral que se dibuja con el recorrido y brota flores.
   4. Pétalos que caen con ráfagas de viento según la velocidad del scroll.
   5. Títulos escritos con tinta y subrayado de pincel.
   6. Cuenta regresiva en flores que se abren; los segundos laten.
   7. Itinerario como rama: cada momento brota una flor (scrub).
   8. Fotos tipo luna: máscara circular que se expande y anillo dorado.
   9. Galería en mosaico que sube con pétalos sueltos y parallax interno.
  10. Flor grande de la despedida que gira y se abre con el scroll.
   Los datos vienen del motor (evento "invitacion:lista"); aquí solo efectos.
   ========================================================================= */
(() => {
  "use strict";

  // En computadora, la página exterior solo muestra el marco de celular.
  if (document.documentElement.classList.contains("vista-celular-pc")) return;

  const reducir = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NS = "http://www.w3.org/2000/svg";
  const $ = (s, raiz = document) => raiz.querySelector(s);
  const $$ = (s, raiz = document) => [...raiz.querySelectorAll(s)];

  function svg(etiqueta, atributos = {}, padre) {
    const el = document.createElementNS(NS, etiqueta);
    Object.entries(atributos).forEach(([k, v]) => el.setAttribute(k, v));
    if (padre) padre.append(el);
    return el;
  }

  // Pieza del sprite centrada en (x, y) dentro de un grupo girado.
  function pieza(padre, id, x, y, tam, giro, clase) {
    const g = svg("g", { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${giro.toFixed(1)})` }, padre);
    return svg("use", { href: `#${id}`, x: -tam / 2, y: -tam / 2, width: tam, height: tam, class: clase || "" }, g);
  }

  // Azar con semilla: la corona y la rama salen iguales en cada visita.
  function azar(semilla) {
    let s = semilla;
    return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  }

  // Curva suave que pasa por todos los puntos (Catmull-Rom a Bézier).
  function curva(puntos) {
    let d = `M${puntos[0][0].toFixed(1)} ${puntos[0][1].toFixed(1)}`;
    for (let i = 0; i < puntos.length - 1; i++) {
      const p0 = puntos[i - 1] || puntos[i];
      const p1 = puntos[i];
      const p2 = puntos[i + 1];
      const p3 = puntos[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    return d;
  }

  // MARK: CORONA DE ALMENDRO ALREDEDOR DE LA FOTO DE PORTADA
  function construirCorona() {
    const lienzo = $("#corona-flores");
    if (!lienzo || lienzo.childElementCount) return [];
    const r = azar(7);
    const C = 170;
    const anillo = (radio, onda, fase, desde, hasta) => {
      const puntos = [];
      for (let a = desde; a <= hasta; a += 12) {
        const t = (a * Math.PI) / 180;
        const rr = radio + Math.sin(t * 3 + fase) * onda;
        puntos.push([C + Math.cos(t) * rr, C + Math.sin(t) * rr]);
      }
      return curva(puntos);
    };
    svg("path", { class: "tallo-corona", d: anillo(134, 4, 0, -100, 250) }, lienzo);
    svg("path", { class: "tallo-corona fino", d: anillo(140, 5, 2, 60, 400) }, lienzo);

    const brotes = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 360 + r() * 8;
      const t = (a * Math.PI) / 180;
      const rr = 140 + (r() - .5) * 14;
      brotes.push(pieza(lienzo, "hoja", C + Math.cos(t) * rr, C + Math.sin(t) * rr, 20 + r() * 6, a + 90 + (r() > .5 ? 40 : -40), "brote-corona"));
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 360 + 30 + r() * 10;
      const t = (a * Math.PI) / 180;
      brotes.push(pieza(lienzo, "capullo", C + Math.cos(t) * 148, C + Math.sin(t) * 148, 30, a + 90, "brote-corona"));
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 360 - 80 + r() * 9;
      const t = (a * Math.PI) / 180;
      const rr = 135 + (r() - .5) * 10;
      const tam = i % 3 === 0 ? 46 : 30 + r() * 10;
      brotes.push(pieza(lienzo, ["flor", "flor-rosa", "flor-blanca"][i % 3], C + Math.cos(t) * rr, C + Math.sin(t) * rr, tam, r() * 72, "brote-corona"));
    }
    // Se ordenan por ángulo para que broten alrededor, como una ola.
    return brotes.sort((a, b) => {
      const ang = (u) => {
        const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(u.parentNode.getAttribute("transform"));
        return (Math.atan2(m[2] - C, m[1] - C) + Math.PI * 2.5) % (Math.PI * 2);
      };
      return ang(a) - ang(b);
    });
  }

  // MARK: LETRAS SEPARADAS A MANO (sin SplitText)
  function separar(el) {
    if (!el) return [];
    const letras = [];
    const partir = (nodo) => {
      const texto = nodo.textContent;
      nodo.textContent = "";
      [...texto].forEach((c) => {
        const s = document.createElement("span");
        s.className = "letra";
        s.textContent = c;
        s.setAttribute("aria-hidden", "true");
        nodo.append(s);
        letras.push(s);
      });
    };
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    const hijos = [...el.children];
    if (hijos.length) hijos.forEach(partir);
    else partir(el);
    return letras;
  }

  // MARK: RAMA LATERAL (se dibuja de arriba abajo con todo el recorrido)
  const rama = { tallo: null, largo: 0, flores: [], base: 0, avance: 0, alto: 0 };

  function construirRama() {
    const lienzo = $("#rama-lateral");
    if (!lienzo) return;
    const alto = Math.round(lienzo.getBoundingClientRect().height || innerHeight);
    if (Math.abs(alto - rama.alto) < 60 && rama.tallo) return;
    rama.alto = alto;
    lienzo.replaceChildren();
    lienzo.setAttribute("viewBox", `0 0 54 ${alto}`);
    const r = azar(31);
    const puntos = [];
    const pasos = Math.max(6, Math.round(alto / 85));
    for (let i = 0; i <= pasos; i++) {
      puntos.push([11 + Math.sin(i * 1.25) * 5 + (r() - .5) * 2, -12 + (i / pasos) * (alto + 24)]);
    }
    rama.tallo = svg("path", { class: "tallo-lateral", d: curva(puntos) }, lienzo);
    rama.largo = rama.tallo.getTotalLength();
    rama.tallo.style.strokeDasharray = `${rama.largo} ${rama.largo}`;
    rama.flores = [];
    const cuantas = Math.max(6, Math.round(alto / 92));
    for (let i = 0; i < cuantas; i++) {
      const f = (i + .55) / cuantas;
      const p = rama.tallo.getPointAtLength(f * rama.largo);
      const lado = i % 2 ? 1 : -.4;
      const fx = Math.min(21, Math.max(8, p.x + lado * 11));
      const fy = p.y + 6;
      const ramilla = svg("path", { class: "ramilla", d: `M${p.x.toFixed(1)} ${p.y.toFixed(1)}Q${((p.x + fx) / 2).toFixed(1)} ${(p.y - 6).toFixed(1)} ${fx.toFixed(1)} ${fy.toFixed(1)}` }, lienzo);
      const hoja = pieza(lienzo, "hoja", p.x + 5, p.y - 9, 13, 40 + r() * 30, "brote-lateral");
      const flor = pieza(lienzo, ["flor", "flor-rosa", "flor-blanca"][i % 3], fx, fy, 17 + r() * 5, r() * 72, "brote-lateral");
      rama.flores.push({ f, els: [ramilla, hoja, flor] });
    }
    pintarRama();
  }

  function pintarRama() {
    if (!rama.tallo) return;
    const dibujado = rama.base + (1 - rama.base) * rama.avance * Math.min(1, rama.base / .12);
    rama.tallo.style.strokeDashoffset = String(rama.largo * (1 - dibujado));
    rama.flores.forEach((fl) => fl.els.forEach((el) => el.classList.toggle("brota", dibujado >= fl.f)));
  }

  // MARK: SUBRAYADO DE PINCEL BAJO CADA TÍTULO
  function ponerPincel(titulo) {
    const lienzo = svg("svg", { class: "pincel", viewBox: "0 0 200 26", "aria-hidden": "true", focusable: "false" });
    const trazo = svg("path", { class: "trazo", pathLength: "1", d: "M8 16C40 8 72 19 104 13S166 6 192 12" }, lienzo);
    const filete = svg("path", { class: "filete", pathLength: "1", d: "M30 21C70 16 120 22 172 17" }, lienzo);
    [trazo, filete].forEach((p) => { p.style.strokeDasharray = "1 1"; p.style.strokeDashoffset = "1"; });
    titulo.after(lienzo);
    return { trazo, filete };
  }

  // MARK: FLOR DE PÉTALOS REALES DETRÁS DE CADA CELDA DE LA CUENTA REGRESIVA
  function florCelda() {
    const lienzo = svg("svg", { class: "flor-celda", viewBox: "-50 -50 100 100", "aria-hidden": "true", focusable: "false" });
    const giro = svg("g", { class: "giro" }, lienzo);
    const abre = svg("g", { class: "abre" }, giro);
    // Pétalos fotográficos reales, alternando blanco y rosa.
    for (let i = 0; i < 6; i++) {
      svg("image", {
        href: `${i % 2 ? "petalo-rosa" : "petalo"}.webp`,
        x: -18, y: -48, width: 36, height: 41, transform: `rotate(${i * 60})`
      }, abre);
    }
    return lienzo;
  }

  // MARK: RAMA DEL ITINERARIO (se rehace al medir la lista)
  const itin = { tallo: null, largo: 0, flores: [], alto: 0 };

  function construirItinerario() {
    const lienzo = $("#itinerario-rama");
    const lista = $("#itinerario-lista");
    if (!lienzo || !lista || lista.closest("[hidden]")) return;
    const alto = lista.offsetHeight;
    if (!alto || alto === itin.alto) return;
    itin.alto = alto;
    lienzo.replaceChildren();
    lienzo.setAttribute("viewBox", `0 0 56 ${alto}`);
    const items = [...lista.children];
    const puntos = [[28, 0]];
    items.forEach((li, i) => {
      puntos.push([28 + (i % 2 ? 7 : -7), li.offsetTop + li.offsetHeight * .5]);
    });
    puntos.push([28, alto]);
    itin.tallo = svg("path", { class: "tallo-itin", d: curva(puntos) }, lienzo);
    itin.largo = itin.tallo.getTotalLength();
    itin.tallo.style.strokeDasharray = `${itin.largo} ${itin.largo}`;
    itin.tallo.style.strokeDashoffset = String(itin.largo);
    itin.flores = items.map((li, i) => {
      const y = li.offsetTop + 30;
      const x = 28 + (i % 2 ? 4 : -4);
      const hoja = pieza(lienzo, "hoja", x + (i % 2 ? -13 : 13), y + 15, 18, i % 2 ? -50 : 50, "flor-itin");
      const flor = pieza(lienzo, ["flor", "flor-rosa", "flor-blanca"][i % 3], x, y, 38, i * 23, "flor-itin");
      return { y: y / alto, els: [flor, hoja] };
    });
  }

  function pintarItinerario(p) {
    if (!itin.tallo) return;
    itin.tallo.style.strokeDashoffset = String(itin.largo * (1 - p));
    itin.flores.forEach((fl) => fl.els.forEach((el) => el.classList.toggle("brota", p >= fl.y - .02)));
  }

  // MARK: ARRANQUE
  document.addEventListener("invitacion:lista", () => {
    const g = window.gsap;
    const ST = window.ScrollTrigger;
    const brotesCorona = construirCorona();
    const titulos = $$("#invitacion .titulo, #invitacion .titulo-script").filter((t) => !t.closest("[hidden]") && !t.hidden);
    const pinceles = titulos.map(ponerPincel);
    $$(".contador-celda").forEach((c) => c.prepend(florCelda()));
    construirRama();
    construirItinerario();

    // Sin GSAP o con movimiento reducido: todo queda quieto y visible.
    if (!g || !ST || reducir) {
      rama.base = 1;
      rama.avance = 1;
      pintarRama();
      pintarItinerario(1);
      pinceles.forEach((p) => { p.trazo.style.strokeDashoffset = "0"; p.filete.style.strokeDashoffset = "0"; });
      $$(".corona-anillo circle, .luna-anillo circle").forEach((c) => { c.style.strokeDashoffset = "0"; });
      return;
    }

    g.registerPlugin(ST);
    ST.config({ ignoreMobileResize: true });
    const clamp = g.utils.clamp;

    // MARK: 1. APERTURA (el video termina y se abre la invitación)
    const apertura = $("#apertura");

    // Portada lista para su entrada (oculta tras la apertura).
    const letrasNombres = separar($("#portada-nombres"));
    const letrasFecha = separar($("#portada-fecha"));
    g.set(letrasNombres, { opacity: 0, y: 46, rotation: -14, scale: .7 });
    g.set(letrasFecha, { opacity: 0, y: 12 });
    g.set("#portada-eyebrow", { opacity: 0, y: 14 });
    g.set(brotesCorona, { scale: 0, rotation: -90, transformOrigin: "50% 50%" });
    g.set("#portada-imagen", { clipPath: "circle(0% at 50% 50%)" });

    function entradaPortada() {
      g.timeline()
        .to("#portada-eyebrow", { opacity: 1, y: 0, duration: .9, ease: "power2.out" }, 0)
        .to("#portada-imagen", { clipPath: "circle(72% at 50% 50%)", duration: 1.6, ease: "power2.inOut" }, 0)
        .to(brotesCorona, { scale: 1, rotation: 0, duration: .8, ease: "back.out(2)", stagger: .035 }, .25)
        .to(letrasNombres, { opacity: 1, y: 0, rotation: 0, scale: 1, duration: .9, ease: "back.out(1.8)", stagger: .075 }, .55)
        .to(letrasFecha, { opacity: 1, y: 0, duration: .5, ease: "power2.out", stagger: .045 }, 1.3);
    }

    let abierta = false;
    function florecer() {
      if (abierta) return;
      abierta = true;
      g.delayedCall(.35, entradaPortada);
      // La rama lateral asoma mientras la portada aparece.
      g.to(rama, { base: .12, duration: 2.2, ease: "power2.out", delay: .3, onUpdate: pintarRama });
      g.delayedCall(1.5, () => ST.refresh());
    }
    if (apertura.classList.contains("abierta")) florecer();
    else new MutationObserver((cambios, vigia) => {
      if (!apertura.classList.contains("abierta")) return;
      vigia.disconnect();
      florecer();
    }).observe(apertura, { attributes: true, attributeFilter: ["class"] });

    // MARK: 2. MOMENTO FIJADO: LA CORONA GIRA Y EL ANILLO SE DIBUJA
    g.timeline({
      scrollTrigger: { trigger: "#portada-escena", start: "top top", end: "+=55%", pin: true, scrub: .8, anticipatePin: 1 }
    })
      .to("#corona-flores", { rotation: 32, ease: "none" }, 0)
      .fromTo(".corona-anillo circle", { strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: "none" }, 0)
      .fromTo("#portada-foto", { scale: 1 }, { scale: 1.06, ease: "none" }, 0)
      .fromTo("#portada-nombres", { y: 0 }, { y: -12, ease: "none" }, 0);

    // MARK: 3. PARALLAX DE LAS RAMAS DE LA PORTADA
    g.to(".rama-portada.rp1", { y: -90, ease: "none", scrollTrigger: { trigger: ".portada", start: "top top", end: "bottom top", scrub: true } });
    g.to(".rama-portada.rp2", { y: 70, x: 30, ease: "none", scrollTrigger: { trigger: ".portada", start: "top top", end: "bottom top", scrub: true } });

    // MARK: 4. RAMA LATERAL + VIENTO EN LOS PÉTALOS (un solo ScrollTrigger)
    const viento = $("#petalos-viento");
    const vientoX = g.quickTo(viento, "x", { duration: .9, ease: "power3.out" });
    const vientoInclina = g.quickTo(viento, "skewX", { duration: .9, ease: "power3.out" });
    let calma = 0;
    ST.create({
      start: 0,
      end: "max",
      onUpdate(self) {
        rama.avance = self.progress;
        pintarRama();
        const v = self.getVelocity();
        vientoX(clamp(-90, 90, -v / 20));
        vientoInclina(clamp(-12, 12, -v / 200));
        clearTimeout(calma);
        calma = setTimeout(() => { vientoX(0); vientoInclina(0); }, 180);
      }
    });

    // MARK: 5. TÍTULOS CON TINTA Y SUBRAYADO DE PINCEL
    titulos.forEach((t, i) => {
      g.timeline({ scrollTrigger: { trigger: t, start: "top 75%", toggleActions: "play none none none" } })
        .fromTo(t, { clipPath: "inset(-25% 112% -35% -12%)", y: 10 }, { clipPath: "inset(-25% -12% -35% -12%)", y: 0, duration: 1.5, ease: "power2.inOut" })
        .fromTo(pinceles[i].trazo, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: .9, ease: "power2.out" }, "-=.55")
        .fromTo(pinceles[i].filete, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: .8, ease: "power2.out" }, "-=.6");
    });

    // MARK: 6. CUENTA REGRESIVA: CADA CELDA FLORECE
    const celdas = $$(".contador-celda");
    if (celdas.length) {
      g.timeline({ scrollTrigger: { trigger: "#contador", start: "top 75%", toggleActions: "play none none none" } })
        .fromTo(celdas, { scale: .4, opacity: 0 }, { scale: 1, opacity: 1, duration: .8, ease: "back.out(1.8)", stagger: .14 })
        .fromTo($$(".flor-celda .abre"), { scale: 0, rotation: -120, svgOrigin: "0 0" }, { scale: 1, rotation: 0, duration: 1.3, ease: "back.out(1.4)", stagger: .14 }, .15);
      const segundos = celdas[3]?.querySelector("strong");
      let viendo = false;
      new IntersectionObserver(([e]) => { viendo = e.isIntersecting; }).observe($("#contador"));
      if (segundos && segundos.animate) {
        new MutationObserver(() => {
          if (viendo) segundos.animate([{ transform: "scale(1.2)" }, { transform: "scale(1)" }], { duration: 600, easing: "ease-out" });
        }).observe(segundos, { childList: true, characterData: true, subtree: true });
      }
    }

    // MARK: 7. ITINERARIO: LA RAMA SE DIBUJA Y BROTA UNA FLOR POR MOMENTO
    if (itin.tallo) {
      ST.create({
        trigger: "#itinerario-lista",
        start: "top 70%",
        end: "bottom 62%",
        scrub: .6,
        onUpdate: (self) => pintarItinerario(self.progress),
        onRefresh: (self) => { construirItinerario(); pintarItinerario(self.progress); }
      });
    }

    // MARK: 8. FOTOS TIPO LUNA (máscara circular que se expande)
    const luna = (img, final, extra) => {
      if (!img || img.closest("[hidden]")) return;
      const tl = g.timeline({ scrollTrigger: { trigger: img.closest(".foto"), start: "top 75%", toggleActions: "play none none none" } })
        .fromTo(img, { clipPath: "circle(0% at 50% 50%)", scale: 1.12 }, { clipPath: `circle(${final} at 50% 50%)`, scale: 1, duration: 1.7, ease: "power2.inOut", clearProps: "clipPath,transform" });
      if (extra) extra(tl);
    };
    luna($("#recuerdo-imagen"), "72%", (tl) => tl.fromTo(".luna-anillo circle", { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.8, ease: "power2.out" }, .5));
    luna($("#vestimenta-imagen"), "75%");
    $$(".lugar .foto img").forEach((img) => luna(img, "75%"));
    const recuerdo = $("#recuerdo-foto");
    if (recuerdo && !recuerdo.hidden) {
      g.fromTo(recuerdo, { y: 40 }, { y: -30, ease: "none", scrollTrigger: { trigger: recuerdo, start: "top bottom", end: "bottom top", scrub: true } });
    }

    // MARK: 9. GALERÍA: MOSAICO QUE SUBE CON PÉTALOS
    const rejilla = $("#galeria-rejilla");
    const fotos = $$(".foto", rejilla);
    fotos.forEach((f) => f.classList.remove("entra"));
    g.set(fotos, { opacity: 0, y: 80 });
    const soltarPetalos = (figura) => {
      const r = azar(fotos.indexOf(figura) * 13 + 5);
      const x0 = figura.offsetLeft;
      const y0 = figura.offsetTop;
      const w = figura.offsetWidth;
      for (let i = 0; i < 6; i++) {
        const p = document.createElement("span");
        p.className = "petalo-suelto";
        p.style.left = `${x0 + r() * w}px`;
        p.style.top = `${y0 + 10}px`;
        rejilla.append(p);
        g.fromTo(p, { opacity: 0, scale: .4, rotation: 0 }, {
          opacity: 1, scale: 1, rotation: (r() - .5) * 540, x: (r() - .5) * 90, y: -40 - r() * 70,
          duration: 1.4, ease: "power2.out", delay: i * .05,
          onComplete: () => g.to(p, { opacity: 0, y: "+=40", duration: .8, onComplete: () => p.remove() })
        });
      }
    };
    ST.batch(fotos, {
      start: "top 75%",
      onEnter: (lote) => {
        g.to(lote, { opacity: 1, y: 0, duration: 1.2, ease: "power3.out", stagger: .16 });
        lote.forEach((f, i) => {
          const img = f.querySelector("img");
          g.fromTo(img, { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.3, ease: "power3.inOut", delay: i * .16, clearProps: "clipPath" });
          g.delayedCall(.3 + i * .16, () => soltarPetalos(f));
        });
      }
    });
    fotos.forEach((f, i) => {
      g.fromTo(f.querySelector("img"), { yPercent: -5, scale: 1.12 }, {
        yPercent: 5, scale: 1.12, ease: "none",
        scrollTrigger: { trigger: f, start: "top bottom", end: "bottom top", scrub: i % 2 ? .4 : true }
      });
    });

    // MARK: 10. DESPEDIDA: LA FLOR GRANDE GIRA Y SE ABRE
    const florFinal = $("#despedida-flor");
    if (florFinal && !florFinal.closest("[hidden]")) {
      g.fromTo(florFinal, { scale: .55, rotation: -70 }, {
        scale: 1.08, rotation: 30, ease: "none",
        scrollTrigger: { trigger: "#despedida", start: "top bottom", end: "bottom top", scrub: .5 }
      });
    }

    // MARK: REFRESCOS (fotos que cargan después cambian las alturas)
    let espera = 0;
    const refrescar = () => {
      clearTimeout(espera);
      espera = setTimeout(() => { construirRama(); ST.refresh(); }, 300);
    };
    $$("img", rejilla).concat($$(".lugar img, #recuerdo-imagen, #vestimenta-imagen")).forEach((img) => {
      if (!img.complete) img.addEventListener("load", refrescar, { once: true });
    });
    if (document.readyState === "complete") refrescar();
    else addEventListener("load", refrescar, { once: true });
    document.fonts?.ready.then(refrescar);
  }, { once: true });
})();
