// Un único lienzo decorativo. La nieve queda detrás de textos y controles.
export function navidad(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const reducir = matchMedia('(prefers-reduced-motion: reduce)');
  const zona = canvas.parentElement!;
  const raton = { x: -200, y: -200 };
  let ancho = 0,
    alto = 0,
    cuadro = 0,
    anterior = 0;
  let visible = false;
  type Copo = { x: number; y: number; r: number; dx: number; fase: number };
  let nieve: Copo[] = [];

  function luces(c: CanvasRenderingContext2D) {
    const ondas = Math.max(2, Math.round(ancho / 280));
    const paso = ancho / (ondas * 6);
    const y = (n: number) => 1 + Math.sin((Math.PI * (n % 6)) / 6) * 13;
    c.save();
    c.beginPath();
    for (let i = 0; i <= ondas * 6; i += 0.125) c.lineTo(paso * i, y(i));
    c.strokeStyle = '#806849';
    c.stroke();
    for (let i = 1; i < ondas * 6; i++) {
      const x = paso * i;
      const tono = i % 3 ? '#ffd78f' : '#ff7862';
      c.fillStyle = '#957c59';
      c.fillRect(x - 2, y(i), 4, 5);
      c.beginPath();
      c.ellipse(x, y(i) + 8, 2.8, 4.4, 0, 0, Math.PI * 2);
      c.shadowColor = tono;
      c.shadowBlur = 12;
      c.fillStyle = tono;
      c.fill();
      c.shadowBlur = 0;
    }
    c.restore();
  }

  function pintar(t: number) {
    if (!reducir.matches && t - anterior < 32 && anterior !== 0) {
      cuadro = requestAnimationFrame(pintar);
      return;
    }
    const dt = Math.min(0.05, (t - anterior) / 1000);
    anterior = t;
    const c = ctx!;
    c.clearRect(0, 0, ancho, alto);
    luces(c);
    for (const p of nieve) {
      const distancia = Math.hypot(p.x - raton.x, p.y - raton.y);
      const impulso = Math.max(0, 1 - distancia / 125) * (p.x - raton.x);
      p.dx += (impulso - p.dx) * 0.09;
      p.y += dt * (12 + p.r * 14);
      if (p.y > alto + 4) p.y = -4;
      const x = p.x + p.dx + 11 * Math.sin(t / 1350 + p.fase);
      c.fillStyle = 'rgba(255,248,223,' + (0.22 + p.r * 0.18) + ')';
      c.beginPath();
      c.arc(x, p.y, p.r, 0, Math.PI * 2);
      c.fill();
    }
    if (!reducir.matches) cuadro = requestAnimationFrame(pintar);
  }

  function ajustar() {
    cancelAnimationFrame(cuadro);
    anterior = 0;
    if (!visible || document.hidden) return;
    ancho = canvas.clientWidth;
    alto = canvas.clientHeight;
    const escala = Math.min(devicePixelRatio, 2);
    canvas.width = ancho * escala;
    canvas.height = alto * escala;
    ctx!.scale(escala, escala);
    nieve = Array.from({ length: ancho < 800 ? 24 : 78 }, () => ({
      x: Math.random() * ancho,
      y: Math.random() * alto,
      r: 0.65 + Math.random() * 1.85,
      fase: Math.random() * 6.28,
      dx: 0,
    }));
    pintar(0);
  }
  function mover(e: PointerEvent) {
    if (reducir.matches || e.pointerType !== 'mouse') return;
    const rect = canvas.getBoundingClientRect();
    raton.x = e.clientX - rect.left;
    raton.y = e.clientY - rect.top;
  }
  function salir() {
    raton.x = -200;
  }
  const tamano = new ResizeObserver(ajustar);
  const interseccion = new IntersectionObserver(([estado]) => {
    visible = estado.isIntersecting;
    ajustar();
  });
  interseccion.observe(canvas);
  tamano.observe(canvas);
  zona.addEventListener('pointermove', mover);
  zona.addEventListener('pointerleave', salir);
  document.addEventListener('visibilitychange', ajustar);
  reducir.addEventListener('change', ajustar);
  return () => {
    cancelAnimationFrame(cuadro);
    tamano.disconnect();
    interseccion.disconnect();
    zona.removeEventListener('pointermove', mover);
    zona.removeEventListener('pointerleave', salir);
    document.removeEventListener('visibilitychange', ajustar);
    reducir.removeEventListener('change', ajustar);
    ctx.clearRect(0, 0, ancho, alto);
  };
}
