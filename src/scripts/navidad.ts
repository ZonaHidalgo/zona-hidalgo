// El cielo y la guirnalda pertenecen a la portada. La nieve cubre la ventana.
export function navidad(canvas: HTMLCanvasElement) {
  const zona = document.querySelector<HTMLElement>('.hero')!;
  const serie = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  serie.classList.add('guirnalda');
  serie.setAttribute('aria-hidden', 'true');
  zona.append(serie);
  zona.classList.add('navidad');
  const detener = animar(canvas, serie, zona);
  return () => {
    detener();
    serie.remove();
    zona.classList.remove('navidad', 'en-pausa');
  };
}

function animar(canvas: HTMLCanvasElement, serie: SVGSVGElement, zona: HTMLElement) {
  const ctx = canvas.getContext('2d');
  const reducir = matchMedia('(prefers-reduced-motion: reduce)');
  const eventos = new AbortController();
  const opciones = { signal: eventos.signal, passive: true };
  const trineo = zona.querySelector<SVGGElement>('.trineo')!;
  const cielo = trineo.ownerSVGElement!;
  let ancho = 0,
    alto = 0,
    cuadro = 0,
    previo = 0,
    segundos = 0;
  let x = 0,
    y = 0,
    contacto = -Infinity;
  type Copo = {
    x: number;
    y: number;
    radio: number;
    velocidad: number;
    fase: number;
    opacidad: number;
    plano: number;
  };
  let copos: Copo[] = [];

  // Recortes pequeños reutilizables. El borde frío mantiene el contraste sobre fondos claros.
  function textura(plano: number) {
    const imagen = document.createElement('canvas');
    imagen.width = imagen.height = 32;
    const c = imagen.getContext('2d')!;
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

  function dibujar(t: number) {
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
    const punto = (i: number) => [(i * ancho) / n, 2 + 15 * Math.sin(((i % 6) * Math.PI) / 6)];
    const cable = Array.from({ length: n * 4 + 1 }, (_, i) => punto(i / 4).join(',')).join(' ');
    const tonos = ['#ff7862', '#ffd78f', '#ffe3ad'];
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
    const final = (ancho - matriz.e) / matriz.a + (document.documentElement.classList.contains('reyes') ? 170 : 122);
    const texto = zona.querySelector<HTMLElement>('.presentacion')!;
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
    if (document.hidden || !w || !h) return;
    const movil = w < 760;
    const escala = Math.min(devicePixelRatio, movil ? 1.5 : 1.25);
    if (ancho === w && alto === h && canvas.width === Math.round(w * escala) &&
        canvas.height === Math.round(h * escala)) {
      ruta();
      iniciar();
      return;
    }
    if (ancho !== w) {
      ancho = w;
      guirnalda();
    }
    alto = h;
    ruta();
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

  function mover(e: PointerEvent) {
    if (reducir.matches) return;
    x = e.clientX;
    y = e.clientY;
    contacto = performance.now();
  }
  window.addEventListener('pointermove', mover, opciones);
  window.addEventListener('pointerdown', mover, opciones);
  window.addEventListener('resize', ajustar, opciones);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) iniciar();
    else ajustar();
  }, opciones);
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
