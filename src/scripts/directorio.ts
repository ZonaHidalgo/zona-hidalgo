import { cargarFoto } from './foto-publica';
import { dias } from '../lib/horario';
import { canales, reglas, sitio, urlPerfil } from '../lib/directorio';
import type { Contacto, Fila } from '../admin/tipos';

function contacto(c: Contacto) {
  for (const k of Object.keys(reglas) as (keyof Contacto)[]) {
    const v = c[k];
    if (v === null && ['instagram', 'facebook', 'tiktok', 'twitch'].includes(k)) continue;
    if (!v || !reglas[k].test(v)) throw Error();
  }
  const tel = document.querySelector<HTMLAnchorElement>('[data-telefono]')!;
  const mail = document.querySelector<HTMLAnchorElement>('[data-correo]')!;
  tel.textContent = c.telefono.replace(/^52(\d{3})(\d{3})(\d{4})$/, '52 $1 $2 $3');
  tel.prepend('+');
  tel.href = 'tel:+' + c.telefono;
  mail.href = 'mailto:' + c.correo;
  mail.textContent = c.correo;
  tel.hidden = mail.hidden = false;
  for (const enlace of document.querySelectorAll<HTMLAnchorElement>('[data-whatsapp]')) {
    enlace.href = 'https://wa.me/' + c.whatsapp;
    enlace.hidden = false;
  }
  for (const red of canales) {
    const enlace = document.querySelector<HTMLAnchorElement>('[data-red=' + red + ']')!;
    const v = c[red];
    if (v) {
      enlace.href = v;
      enlace.hidden = false;
    } else enlace.remove();
  }
  for (const a of document.querySelectorAll<HTMLAnchorElement>('.hero .boton,#videos .tira')) {
    a.href = c.youtube;
    a.hidden = false;
  }
  document.querySelector('#contacto [data-espera]')?.remove();
  const nombre = new URL(c.youtube).pathname.split('/')[1];
  document.querySelector('#videos .tira span')!.textContent = nombre.startsWith('@')
    ? nombre
    : 'Canal oficial';
}

function directorio(filas: Fila[]) {
  const programas = document.querySelector<HTMLElement>('#programacion')!;
  const personas = document.querySelector<HTMLElement>('.personas')!;
  const patrocinadores = document.querySelector<HTMLElement>('#patrocinadores')!;
  const plantilla = programas.querySelector('template')!.content.querySelector('article')!;
  const retratos = personas.querySelector('template')!.content;
  const modelo = retratos.querySelector('details')!;
  const marca = document.querySelector<HTMLImageElement>('.sello')!.src;
  const radio = document.createDocumentFragment(),
    equipo = document.createDocumentFragment(),
    marcas = document.createDocumentFragment();
  for (const f of filas) {
    const src = f.foto1 ? urlPerfil(f.id, f.version) : marca;
    if (f.clase === 'programa') {
      const tarjeta = plantilla.cloneNode(true) as HTMLElement;
      tarjeta.id = f.origen ?? 'programa-' + f.id;
      const img = tarjeta.querySelector('img')!;
      img.alt = f.nombre;
      if (f.foto1 || !f.origen) {
        img.removeAttribute('srcset');
        img.removeAttribute('src');
        if (f.foto1) cargarFoto(img, src);
        else img.src = src;
        img.loading = 'lazy';
      }
      tarjeta.querySelector('h3')!.textContent = f.nombre;
      tarjeta.querySelector('.etiqueta')!.textContent =
        f.dias.map((d) => dias[d]).join(' / ') + ' · ' + f.inicio + ' – ' + f.fin;
      tarjeta.querySelector('details p')!.textContent = f.descripcion;
      const compartir = tarjeta.querySelector('button')!;
      compartir.dataset.id = tarjeta.id;
      compartir.setAttribute('aria-label', 'Compartir ' + f.nombre);
      radio.append(tarjeta);
    } else if (f.clase === 'persona') {
      const base = Array.from(retratos.querySelectorAll('details')).find(
        (d) => d.dataset.persona === f.origen,
      );
      const ficha = (base ?? modelo).cloneNode(true) as HTMLDetailsElement;
      ficha.dataset.persona = f.origen ?? f.id;
      if (f.foto1 || !base) {
        const foto = document.createElement('img');
        if (f.foto1) cargarFoto(foto, src);
        else foto.src = src;
        foto.alt = '';
        foto.loading = 'lazy';
        const retrato = ficha.querySelector('.retrato')!;
        retrato.classList.remove('con-rotulo');
        retrato.replaceChildren(foto);
        if (!f.foto1) foto.className = 'sin-retrato';
      }
      const nombre = ficha.querySelector('.nombre')!;
      nombre.replaceChildren(f.nombre, nombre.querySelector('svg')!);
      ficha.querySelector('p')!.textContent = f.descripcion;
      equipo.append(ficha);
    } else if (f.clase === 'patrocinador') {
      const tarjeta = document.createElement('article');
      if (f.foto1) {
        const img = document.createElement('img');
        img.alt = '';
        img.loading = 'lazy';
        cargarFoto(img, src);
        tarjeta.append(img);
      }
      const nombre = document.createElement('h3'),
        texto = document.createElement('p');
      nombre.textContent = f.nombre;
      texto.textContent = f.descripcion;
      tarjeta.append(nombre, texto);
      if (f.enlace && sitio.test(f.enlace)) {
        const link = document.createElement('a');
        link.href = f.enlace;
        link.textContent = 'Visitar ' + f.nombre;
        link.className = 'underline';
        link.rel = 'sponsored noreferrer noopener';
        link.target = '_blank';
        tarjeta.append(link);
      }
      marcas.append(tarjeta);
    }
  }
  programas.querySelector('[data-espera]')?.remove();
  if (!radio.childElementCount) radio.append('Próximamente anunciaremos nuevos horarios.');
  programas.append(radio);
  if (!equipo.childElementCount) equipo.append('Próximamente compartiremos más información.');
  personas.replaceChildren(equipo);
  patrocinadores.hidden = !marcas.childElementCount;
  patrocinadores.querySelector('.coberturas')!.replaceChildren(marcas);
  document.querySelector<HTMLElement>('.guia')!.dataset.horarios = JSON.stringify(
    filas.filter((f) => f.clase === 'programa'),
  );
  document.dispatchEvent(new Event('zh-horarios'));
  const objetivo = document.getElementById(location.hash.slice(1));
  if (objetivo?.matches('.programa') && window.scrollY === 0) objetivo.scrollIntoView();
}

export async function cargarDirectorio(clave: string) {
  async function leer(ruta: string) {
    const r = await fetch('https://xqakbslqwrujbiezzvqm.supabase.co/rest/v1/' + ruta, {
      headers: { apikey: clave },
      cache: 'no-store',
      signal: AbortSignal.timeout(4500),
    });
    if (!r.ok || r.status === 206) throw Error();
    return r.json();
  }
  function fallo(selector: string) {
    for (const p of document.querySelectorAll(selector)) {
      p.textContent = 'Información temporalmente no disponible. ';
      const reintentar = document.createElement('button');
      reintentar.className = 'underline';
      reintentar.textContent = 'Reintentar';
      reintentar.onclick = () => location.reload();
      p.append(reintentar);
    }
  }
  await Promise.allSettled([
    leer(
      'contacto?select=telefono,whatsapp,correo,youtube,instagram,facebook,tiktok,twitch&limit=1',
    )
      .then((rows) => contacto(rows[0]))
      .catch(() => fallo('#contacto [data-espera]')),
    leer(
      'directorio?select=id,clase,origen,nombre,descripcion,dias,inicio,fin,enlace,foto1,version&publicado=eq.true&order=espacio.asc,id.asc&limit=90',
    )
      .then(directorio)
      .catch(() => fallo('#equipo [data-espera],#programacion [data-espera]')),
  ]);
}
