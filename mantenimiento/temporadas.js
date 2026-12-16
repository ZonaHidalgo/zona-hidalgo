(() => {
  'use strict';
  // El registro admite intervalos MM-DD que cruzan el cambio de año.
  const fiestas = [
    { clase: 'navidad', inicio: '12-01', fin: '01-06', nombre: 'Efectos navideños', montar: navidad },
  ];
  const fecha = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City',
    month: '2-digit',
    day: '2-digit',
  });
  const clave = 'zona-hidalgo:temporadas';
  const raiz = document.documentElement;
  const boton = document.createElement('button');
  boton.id = 'temporada';
  boton.hidden = true;
  boton.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" fill="none" stroke-width="1.6" stroke-linecap="round"><path id="copo" d="M12 1v22M9 3l3 3 3-3M9 21l3-3 3 3"/><use href="#copo" transform="rotate(60 12 12)"/><use href="#copo" transform="rotate(-60 12 12)"/></svg>';
  document.querySelector('header').append(boton);
  let activa, desmontar;
  let habilitada = true;
  try {
    habilitada = localStorage.getItem(clave) !== 'off';
  } catch {
    /* Navegación privada. */
  }

  function aplicar() {
    desmontar?.();
    desmontar = undefined;
    boton.hidden = !activa;
    if (!activa) return;
    boton.setAttribute('aria-label', activa.nombre);
    boton.setAttribute('aria-pressed', String(habilitada));
    boton.title = (habilitada ? 'Desactivar ' : 'Activar ') + activa.nombre.toLowerCase();
    if (habilitada) {
      const fiesta = activa;
      raiz.classList.add(fiesta.clase);
      const limpiar = fiesta.montar();
      desmontar = () => {
        limpiar();
        raiz.classList.remove(fiesta.clase);
      };
    }
  }
  function calendario() {
    raiz.classList.toggle('en-pausa', document.hidden);
    const partes = Object.fromEntries(fecha.formatToParts(new Date()).map((p) => [p.type, p.value]));
    const dia = partes.month + '-' + partes.day;
    const actual = fiestas.find(({ inicio, fin }) =>
      inicio <= fin ? inicio <= dia && dia <= fin : dia >= inicio || dia <= fin,
    );
    if (actual !== activa) {
      activa = actual;
      aplicar();
    }
  }
  boton.addEventListener('click', () => {
    habilitada = !habilitada;
    try {
      localStorage.setItem(clave, habilitada ? 'on' : 'off');
    } catch {
      /* Preferencia en memoria. */
    }
    aplicar();
  });

  function navidad() {
    const paisaje = document.querySelector('.paisaje');
    let estudio = document.querySelector('.estudio');
    const envolver = !estudio;
    if (envolver) {
      estudio = document.createElement('div');
      estudio.className = 'estudio';
      paisaje.replaceWith(estudio);
      estudio.append(paisaje);
    }
    const cielo = document.createElement('div');
    cielo.setAttribute('aria-hidden', 'true');
    cielo.innerHTML =
      '<div class="cielo"></div><canvas id="nieve"></canvas><svg class="guirnalda" xmlns="http://www.w3.org/2000/svg"></svg>';
    document.body.append(cielo);
    const ilustracion = document.createElement('div');
    ilustracion.setAttribute('aria-hidden', 'true');
    ilustracion.innerHTML = `
      <svg class="noche" viewBox="-3 0 668 550">
        <defs>
          <radialGradient id="halo"><stop stop-color="#ffecae" stop-opacity=".68"/><stop offset="1" stop-color="#ffdc99" stop-opacity="0"/></radialGradient>
          <linearGradient id="luna" x2="0" y2="1"><stop stop-color="#fffee8"/><stop offset="1" stop-color="#ffcc76"/></linearGradient>
          <path id="estrella" d="M0-10Q1-1 7 0 1 1 0 10-1 1-7 0-1-1 0-10"/>
          <g id="reno">
            <path d="M-20-4q-9-1-10-7l11 3q8-4 19 0l7-11-2-6 7 4 6 1 5 5-2 2-9-1-6 14q-4 5-17 0l-8 6-11 1 1-3 9-2-7-3Z"/>
            <path fill="none" stroke="currentColor" stroke-width="2.2" d="M-12-1l-3 8-9 6M1-2l10 4 4 8M3-3l10 1 9-4M13-20l-4-9-6-4m7 5 1-7m2 13 5-6 1-6m-1 6 5-2"/>
          </g>
        </defs>
        <circle cx="445" cy="40" r="149" fill="url(#halo)"/>
        <circle cx="445" cy="40" r="69" fill="url(#luna)"/>
        <g fill="#f7b861" opacity=".26">
          <circle cx="475" cy="1" r="10"/><circle cx="488" cy="18" r="5"/>
          <circle cx="405" cy="60" r="15"/><circle cx="424" cy="76" r="6"/>
        </g>
        <use href="#estrella" x="163" y="57"/><use href="#estrella" x="311" y="10"/>
        <use href="#estrella" x="63" y="131"/><use href="#estrella" x="577" y="33"/>
        <g class="trineo" fill="#08122a" color="#08122a">
          <path d="M-98-8q6-19 24-8l-6-6 12 4q9 6 4 17h-34Zm27 7q2-15 12-15-7-13 8-14l8 7-1 6-6 2 9 8 9-3 1 4-14 4v7Zm9-25-8 1q9-13 17-6Z"/>
          <circle cx="-70" cy="-24" r="2.8"/>
          <path d="M-114-13q26 9 65 13 15 1 20-6l-4 14q-4 7-21 6l-38-3q-11-3-12-15Z"/>
          <path d="M-106 13q55 11 78 5 9-2 5-10m-65 1-4 6m45-3-4 7" fill="none" stroke="currentColor" stroke-width="3"/>
          <path d="M-43-6Q7 21 92-13" stroke="currentColor" stroke-width="1.5" fill="none"/>
          <use href="#reno" transform="translate(11 0) rotate(5)"/>
          <use href="#reno" transform="translate(67 -6) rotate(-8)"/>
          <use href="#reno" transform="translate(122 -19) rotate(-14)"/>
          <circle cx="140" cy="-39" r="2" fill="#ff6642"/>
        </g>
      </svg>`;
    if (!envolver)
      ilustracion.innerHTML += `
      <svg class="acumulacion" viewBox="-3 0 668 550" fill="#eaf7ff">
        <g fill="#effaff" stroke="#c0def6" stroke-width="2">
          <path transform="rotate(-18 158 164)" d="M155 162q0-11 17-10 8-9 29-3 20-5 33 3 23-2 38 8-8 6-34 4-17 7-24 1-16-6-37 1-24 4-22-4Z"/>
          <path transform="rotate(-18 158 164)" d="M322 163q12-9 21-8 13-10 44-4 16-3 37 3 21 0 19 12-7 5-19 0-13-7-28-1-30-5-48 1Z"/>
          <path d="M113 136q5-23 31-17 30-3 39 21-16-8-24-5-12 4-20-1-9-5-26 2Z"/>
          <path d="M446 249q5-20 28-18 23-4 35 13-23-3-32 3-9-4-31 2Z"/>
          <path d="M545 258q11-20 28-12 26-5 35 18-16-8-24-5-15-5-23 1Z"/>
          <path d="M173 489q15-17 36-11 22-14 48-5 18-3 30 4 22-4 50 10-52 9-164 2ZM369 479q20-11 35-8 28-11 52-1 13-4 38 5-37 8-125 4Z"/>
        </g>
      </svg>`;
    estudio.append(ilustracion);
    const apagar = animar(cielo.querySelector('canvas'), cielo.querySelector('.guirnalda'), raiz);
    return () => {
      apagar();
      cielo.remove();
      ilustracion.remove();
      if (envolver) estudio.replaceWith(paisaje);
    };
  }

  function animar(canvas, serie, zona) {
    const ctx = canvas.getContext('2d');
    const reducir = matchMedia('(prefers-reduced-motion: reduce)');
    const eventos = new AbortController();
    const opciones = { signal: eventos.signal, passive: true };
    const trineo = zona.querySelector('.trineo');
    const cielo = trineo.ownerSVGElement;
    let ancho = 0,
      alto = 0,
      cuadro = 0,
      previo = 0,
      segundos = 0;
    let x = 0,
      y = 0,
      contacto = -Infinity;
    let copos = [];
    // Recortes pequeños reutilizables. El borde frío mantiene el contraste sobre fondos claros.
    function textura(plano) {
      const imagen = document.createElement('canvas');
      imagen.width = imagen.height = 32;
      const c = imagen.getContext('2d');
      const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, '#fff');
      g.addColorStop(plano === 2 ? 0.36 : 0.52, '#fffefa');
      g.addColorStop(0.68, plano === 2 ? '#e3f6ff99' : '#f3fbffda');
      g.addColorStop(0.78, '#8db7dc66');
      g.addColorStop(1, '#6992b000');
      c.fillStyle = g;
      c.fillRect(0, 0, 32, 32);
      return imagen;
    }
    const texturas = ctx ? [0, 1, 2].map(textura) : [];
    function dibujar(t) {
      if (!ctx || document.hidden) return;
      if (!reducir.matches) cuadro = requestAnimationFrame(dibujar);
      if (previo && t - previo < 30) return;
      const dt = previo ? Math.min(0.1, (t - previo) / 1000) : 0;
      previo = t;
      segundos += dt;
      const viento = 8 + 12 * Math.sin(segundos * 0.57);
      const impulso = Math.max(0, 1 - (t - contacto) / 650);
      ctx.clearRect(0, 0, ancho, alto);
      for (const p of copos) {
        const deriva = Math.sin(segundos * 0.95 + p.fase);
        p.x += dt * (viento + 12 * deriva) * (0.65 + 0.35 * p.plano);
        p.y += dt * (p.velocidad + 3 * deriva);
        if (impulso > 0) {
          const dx = p.x - x,
            dy = p.y - y;
          const d = Math.max(1, Math.hypot(dx, dy));
          const fuerza = (impulso * dt * 4 * Math.max(0, 130 - d)) / d;
          p.x += dx * fuerza;
          p.y += dy * fuerza;
        }
        if (p.y < -8) p.y = -8;
        if (p.y > alto + 8) {
          p.y -= alto + 16;
          p.x = Math.random() * ancho;
        }
        if (p.x > ancho + 8) p.x -= ancho + 16;
        if (p.x < -8) p.x += ancho + 16;
        const r = p.radio;
        ctx.globalAlpha = p.opacidad;
        ctx.drawImage(texturas[p.plano], p.x - r, p.y - r, 2 * r, 2 * r);
      }
    }
    function iniciar() {
      cancelAnimationFrame(cuadro);
      zona.classList.toggle('en-pausa', document.hidden);
      previo = 0;
      dibujar(performance.now());
    }
    function guirnalda() {
      const n = Math.max(2, Math.round(ancho / 260)) * 6;
      const punto = (i) => [(i * ancho) / n, 2 + 15 * Math.sin(((i % 6) * Math.PI) / 6)];
      const cable = Array.from({ length: n * 4 + 1 }, (_, i) => punto(i / 4).join(',')).join(' ');
      const tonos = ['#ff8065', '#ffcf72', '#fee8aa', '#73e4cd', '#ffbc56'];
      let dibujo = '<defs>';
      tonos.forEach((tono, i) => {
        dibujo += `<radialGradient id="luz-${i}"><stop stop-color="${tono}" stop-opacity=".74"/>
        <stop offset=".4" stop-color="${tono}" stop-opacity=".28"/>
        <stop offset="1" stop-color="${tono}" stop-opacity="0"/></radialGradient>`;
      });
      dibujo += `</defs><polyline fill="none" stroke="#936438" stroke-width="1.6" points="${cable}"/>`;
      for (let i = 1; i < n; i++) {
        const [cx, cy] = punto(i);
        const color = i % tonos.length;
        // Dos circuitos intercalados y una onda de encendido a lo largo del cable.
        const fase = (i % 2) * 2.4 + (i % 12) * 0.18;
        dibujo += `<g transform="translate(${cx} ${cy}) rotate(${10 * Math.cos(i)})">
        <rect x="-2" width="4" height="6" fill="#b38d54"/>
        <ellipse cy="10" rx="3.8" ry="5.8" fill="${tonos[color]}" opacity=".25"/>
        <g class="bombilla" style="animation-delay:-${fase}s">
          <circle cy="10" r="21" fill="url(#luz-${color})"/>
          <ellipse cy="10" rx="3.7" ry="5.6" fill="${tonos[color]}"/>
          <ellipse cy="10" rx="1.7" ry="3.4" fill="#fff9de"/>
        </g></g>`;
      }
      serie.innerHTML = dibujo;
    }
    function ruta() {
      // Convierte los bordes de la ventana a las coordenadas del dibujo.
      const matriz = cielo.getScreenCTM();
      if (!matriz?.a) return;
      const inicio = -matriz.e / matriz.a - 155;
      const final = (ancho - matriz.e) / matriz.a + 122;
      const texto = zona.querySelector('.mensaje');
      const limite = texto.getBoundingClientRect();
      const arriba =
        limite.right < matriz.e + 40 ? Math.min(40, (limite.top - matriz.f) / matriz.a - 34) : 40;
      trineo.style.setProperty('--inicio', inicio + 'px');
      trineo.style.setProperty('--medio', (inicio + final) / 2 + 'px');
      trineo.style.setProperty('--cruce', (inicio + 3 * final) / 4 + 'px');
      trineo.style.setProperty('--fin', final + 'px');
      trineo.style.setProperty('--altura', arriba + 'px');
    }
    function ajustar() {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      if (ancho !== w) {
        ancho = w;
        guirnalda();
      }
      alto = h;
      ruta();
      const movil = ancho < 760;
      const escala = Math.min(devicePixelRatio, movil ? 1.5 : 1.25);
      canvas.width = Math.round(ancho * escala);
      canvas.height = Math.round(alto * escala);
      ctx?.scale(escala, escala);
      const cantidad = Math.min(
        movil ? 160 : 460,
        Math.max(90, Math.round((ancho * alto) / (movil ? 2700 : 3400))),
      );
      copos = Array.from({ length: cantidad }, (_, i) => {
        const plano = i % 10 < 4 ? 0 : i % 10 < 8 ? 1 : 2;
        return {
          x: Math.random() * ancho,
          y: Math.random() * alto,
          plano,
          fase: Math.random() * Math.PI * 2,
          radio: (1.45 + plano * 1.45 + Math.random() * 1.2) * (movil ? 0.83 : 1),
          velocidad: 26 + plano * 24 + Math.random() * 26,
          opacidad: 0.44 + plano * 0.14 + Math.random() * 0.23,
        };
      });
      iniciar();
    }
    function mover(e) {
      if (reducir.matches) return;
      x = e.clientX;
      y = e.clientY;
      contacto = performance.now();
    }
    window.addEventListener('pointermove', mover, opciones);
    window.addEventListener('pointerdown', mover, opciones);
    window.addEventListener('resize', ajustar, opciones);
    document.addEventListener('visibilitychange', iniciar, opciones);
    reducir.addEventListener('change', iniciar, opciones);
    const observador = new ResizeObserver(ruta);
    observador.observe(cielo);
    observador.observe(zona);
    ajustar();
    return () => {
      eventos.abort();
      observador.disconnect();
      cancelAnimationFrame(cuadro);
      ctx?.clearRect(0, 0, ancho, alto);
    };
  }
  calendario();
  setInterval(calendario, 15000);
  document.addEventListener('visibilitychange', calendario);
})();
