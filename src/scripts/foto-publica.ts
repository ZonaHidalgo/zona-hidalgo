// Solo imágenes dinámicas. Evitar que el margen de carga del navegador solicite
// todo el directorio antes de que la persona se acerque a la sección.
let observador: IntersectionObserver | undefined;
export function cargarFoto(img: HTMLImageElement, src: string) {
  img.decoding = 'async';
  img.loading = 'lazy';
  img.crossOrigin = 'anonymous';
  if (!('IntersectionObserver' in window)) {
    img.src = src;
    return;
  }
  observador ??= new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        if (!e.isIntersecting) continue;
        const n = e.target as HTMLImageElement;
        observador!.unobserve(n);
        const url = n.dataset.foto;
        delete n.dataset.foto;
        if (url && n.isConnected) n.src = url;
      }
    },
    { rootMargin: '160px 0px' },
  );
  img.dataset.foto = src;
  observador.observe(img);
}
