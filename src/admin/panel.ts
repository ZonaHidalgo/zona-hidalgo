import { gestionar, type Cartelera } from './cartelera';
import {
  LayoutDashboard,
  Images,
  CalendarDays,
  Mic2,
  Users,
  Clapperboard,
  Handshake,
  AtSign,
  Plus,
  LogOut,
  Menu,
  ArrowRight,
  Eye,
  Pencil,
  Share2,
  FilePenLine,
  Globe,
  Camera,
  Radio,
  Search,
  X,
  BookOpen,
  type IconNode,
} from 'lucide';
import { aviso, boton, el, icono, marca } from './dom';
import { editor, vista, compartir } from './editor';
import type { Resumen, Registro } from './tipos';
import { enlace, fechaTexto, type Archivo } from './coberturas';
import programas from '../content/programas.json';
import equipo from '../content/equipo.json';
import { estacion } from '../lib/estacion';

const secciones: [string, IconNode][] = [
  ['Inicio', LayoutDashboard],
  ['Coberturas', Images],
  ['Agenda', CalendarDays],
  ['Programas', Mic2],
  ['Equipo', Users],
  ['Videos', Clapperboard],
  ['Patrocinadores', Handshake],
  ['Contacto y redes', AtSign],
];
const dias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const horario = (p: (typeof programas)[number]) =>
  p.dias.map((i) => dias[i]).join(' y ') + ' · ' + p.inicio + ' – ' + p.fin;
const lectura: Record<string, string[][]> = {
  Programas: programas.map((p) => [p.nombre, horario(p), p.descripcion]),
  Equipo: equipo.map((p) => [p.nombre, p.bio]),
  'Contacto y redes': [
    ['Teléfono', '+' + estacion.telefono],
    ['Correo', estacion.correo],
    ...Object.entries(estacion.redes),
  ],
};

export function panel(
  root: HTMLElement,
  db: Archivo,
  email: string,
  salir: () => void,
  cartelera: Cartelera,
  demo = false,
) {
  const shell = el('div', 'panel'),
    side = el('aside'),
    nav = el('nav'),
    main = el('div', 'principal'),
    top = el('header'),
    zona = el('div', 'zona');
  const logo = marca(),
    cerrar = boton('Cerrar menú', () => menu(false), X, 'movil');
  const marcaPanel = el('div', 'identidad');
  marcaPanel.append(logo, cerrar);
  const links = secciones.map(([nombre, icon], i) => boton(nombre, () => abrir(i), icon, 'nav'));
  nav.append(
    el('p', 'ceja', 'Panel'),
    ...links.slice(0, 2),
    el('p', 'ceja', 'Contenido'),
    ...links.slice(2, 7),
    el('p', 'ceja', 'Configuración'),
    links[7],
  );
  function dejarFormulario() {
    if (zona.querySelector('form[aria-busy="true"]')) return false;
    return (
      !zona.querySelector('form[data-cambios]') || confirm('¿Descartar los cambios sin guardar?')
    );
  }
  const salirBtn = boton(
    'Cerrar sesión',
    () => {
      if (dejarFormulario()) salir();
    },
    LogOut,
    'nav salir',
  );
  side.append(marcaPanel, nav, salirBtn);
  const hamburguesa = boton('Menú', () => menu(true), Menu, 'movil');
  const capa = boton('', () => menu(false), undefined, 'capa');
  capa.setAttribute('aria-label', 'Cerrar navegación');
  capa.tabIndex = -1;
  function menu(abierto: boolean) {
    shell.classList.toggle('abierto', abierto);
    hamburguesa.setAttribute('aria-expanded', String(abierto));
    main.inert = abierto;
    if (abierto) cerrar.focus();
    else hamburguesa.focus();
  }
  shell.onkeydown = (e) => {
    if (e.key === 'Escape' && shell.classList.contains('abierto')) menu(false);
  };
  const cuenta = el('div', 'cuenta'),
    perfil = el('div', 'perfil');
  perfil.append(el('strong', '', 'Administración'), el('small', 'muted', email));
  cuenta.append(el('span', 'avatar', email.slice(0, 1).toUpperCase()), perfil);
  const migas = el('span', 'migas');
  top.append(
    hamburguesa,
    migas,
    el('span', 'estado', demo ? 'Demo local' : 'Sesión activa'),
    cuenta,
  );
  zona.tabIndex = -1;
  main.append(top, zona);
  shell.append(side, capa, main);
  root.replaceChildren(shell);
  let turno = 0;
  function accion(r: Resumen, fn: (dato: Registro) => void, estado: HTMLElement) {
    const t = turno;
    estado.textContent = 'Abriendo…';
    db.leer(r.id)
      .then((data) => {
        if (t === turno) {
          estado.textContent = '';
          fn(data);
        }
      })
      .catch(() => (estado.textContent = 'No se pudo abrir la cobertura. Actualiza la lista.'));
  }
  function editar(r?: Registro) {
    turno++;
    links[0].removeAttribute('aria-current');
    links[1].setAttribute('aria-current', 'page');
    migas.textContent = 'Panel editorial / Coberturas';
    editor(zona, db, demo, (mensaje) => abrir(1, mensaje), r);
    zona.focus();
    window.scrollTo(0, 0);
  }
  function lista(rows: Resumen[], inicio: boolean) {
    const wrap = el('section', 'tarjeta listado'),
      barra = el('div', 'barra'),
      items = el('div'),
      estado = aviso();
    barra.append(el('h2', '', inicio ? 'Coberturas recientes' : 'Todas las coberturas'));
    if (inicio) barra.append(boton('Ver todas', () => abrir(1), ArrowRight, 'texto reverso'));
    wrap.append(barra, estado);
    function pintar(datos: Resumen[]) {
      items.replaceChildren();
      if (!datos.length)
        items.append(
          el(
            'p',
            'vacio',
            rows.length
              ? 'No hay coincidencias.'
              : 'Aún no hay coberturas. Empieza con «Nueva cobertura».',
          ),
        );
      for (const r of datos) {
        const linea = el('div', 'registro'),
          detalle = el('div', 'detalle'),
          tools = el('div', 'tools');
        detalle.append(
          el('h3', '', r.titulo),
          el('span', 'muted', fechaTexto(r.fecha) + ' · ' + r.lugar),
        );
        const cam = el('span', 'num', String(r.fotos));
        cam.prepend(icono(Camera));
        const botones: [string, IconNode, () => void][] = [
          ['Vista previa', Eye, () => accion(r, (d) => vista(d, demo), estado)],
          ['Editar', Pencil, () => accion(r, editar, estado)],
        ];
        if (r.publicado)
          botones.push([
            'Compartir',
            Share2,
            () =>
              compartir(
                demo
                  ? location.href.split('#')[0] + '#' + r.id
                  : new URL('../' + enlace(r.id), location.href).href,
                demo,
              ),
          ]);
        for (const [label, icon, fn] of botones) {
          const b = boton('', fn, icon, 'icono');
          b.title = label;
          b.setAttribute('aria-label', label + ' · ' + r.titulo);
          tools.append(b);
        }
        linea.append(
          cam,
          detalle,
          el('span', 'tag ' + (r.publicado ? 'ok' : ''), r.publicado ? 'Publicada' : 'Borrador'),
          tools,
        );
        items.append(linea);
      }
    }
    if (!inicio) {
      const controles = el('div', 'filtros'),
        busca = el('input'),
        filtro = el('select');
      busca.type = 'search';
      busca.placeholder = 'Buscar por título o ubicación';
      busca.setAttribute('aria-label', 'Buscar coberturas');
      filtro.setAttribute('aria-label', 'Estado');
      for (const text of ['Todos los estados', 'Publicadas', 'Borradores'])
        filtro.add(new Option(text));
      const filtrar = () =>
        pintar(
          rows.filter(
            (r) =>
              (!filtro.selectedIndex || r.publicado === (filtro.selectedIndex === 1)) &&
              (r.titulo + ' ' + r.lugar).toLowerCase().includes(busca.value.trim().toLowerCase()),
          ),
        );
      busca.oninput = filtro.onchange = filtrar;
      controles.append(icono(Search), busca, filtro);
      wrap.append(controles);
    }
    wrap.append(items);
    pintar(inicio ? rows.slice(0, 4) : rows);
    return wrap;
  }
  async function abrir(i: number, mensaje = '') {
    if (!mensaje && !dejarFormulario()) return;
    const t = ++turno;
    if (shell.classList.contains('abierto')) menu(false);
    links.forEach((link, n) => {
      if (n === i) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    const nombre = secciones[i][0];
    migas.textContent = 'Panel editorial  /  ' + nombre;
    const titulo = el('h1', '', nombre);
    zona.replaceChildren();
    window.scrollTo(0, 0);
    zona.focus();
    if (i === 2 || i === 5) {
      gestionar(zona, cartelera, i === 2 ? 'agenda' : 'video', (msg) => abrir(i, msg), mensaje);
      return;
    }
    if (i > 1) {
      const bloque = el('section', 'tarjeta datos');
      const info = lectura[nombre];
      bloque.append(
        el('p', 'ceja', info ? 'Solo consulta' : 'En preparación'),
        el(
          'p',
          'muted',
          info
            ? 'Datos actuales del sitio. La edición se habilitará en una próxima etapa.'
            : 'El módulo de ' + nombre.toLowerCase() + ' se habilitará en una próxima etapa.',
        ),
      );
      for (const [titulo, ...lineas] of info ?? [])
        bloque.append(el('h2', '', titulo), ...lineas.map((l) => el('p', '', l)));
      zona.append(titulo, bloque);
      return;
    }
    const nueva = boton('Nueva cobertura', () => editar(), Plus, 'primario');
    if (i === 0) {
      const hero = el('section', 'hero'),
        texto = el('div');
      const fecha = el(
        'p',
        'fecha',
        new Intl.DateTimeFormat('es-MX', {
          dateStyle: 'full',
          timeZone: 'America/Mexico_City',
        }).format(new Date()),
      );
      fecha.prepend(icono(CalendarDays));
      titulo.textContent = 'Resumen editorial';
      texto.append(fecha, titulo, nueva);
      hero.append(texto);
      zona.append(hero);
    } else {
      const barra = el('div', 'barra cab');
      barra.append(titulo, nueva);
      zona.append(barra);
    }
    const estado = aviso();
    estado.textContent = 'Consultando coberturas…';
    zona.append(estado);
    try {
      const rows = await db.listar();
      if (t !== turno) return;
      estado.textContent = mensaje;
      if (i === 0) {
        const numeros = el('div', 'metricas');
        const n = rows.filter((r) => r.publicado).length;
        const cartas: [string, number, IconNode][] = [
          ['Publicadas', n, Globe],
          ['Borradores', rows.length - n, FilePenLine],
          ['Fotografías', rows.reduce((s, r) => s + r.fotos, 0), Camera],
        ];
        for (const [label, total, icon] of cartas) {
          const card = el('div', 'tarjeta metrica'),
            ico = el('span', 'burbuja'),
            datos = el('div');
          datos.append(el('p', 'muted', label), el('strong', '', String(total)));
          ico.append(icono(icon));
          card.append(ico, datos);
          numeros.append(card);
        }
        zona.append(numeros);
      }
      zona.append(lista(rows, i === 0));
      if (i === 0) {
        const pie = el('div', 'pie'),
          programa = el('section', 'tarjeta recurso'),
          ayuda = el('section', 'tarjeta recurso');
        programa.append(icono(Radio), el('h2', '', 'Programación de radio'));
        for (const p of programas)
          programa.append(
            el('strong', '', p.nombre),
            el('p', 'muted', horario(p) + ' · Ciudad de México'),
          );
        ayuda.append(
          icono(BookOpen),
          el('h2', '', 'Archivo de coberturas'),
          el('strong', '', rows.length + ' de 300 espacios'),
          el('p', 'muted', 'Cada ficha admite dos fotos de hasta 180 KiB.'),
        );
        const uso = el('p', 'muted');
        ayuda.append(uso);
        if (rows.length >= 240)
          ayuda.append(
            el(
              'p',
              'aviso',
              'Quedan ' + (300 - rows.length) + ' espacios. Revisa el archivo antes de añadir más.',
            ),
          );
        if (db.uso) {
          uso.textContent = 'Consultando el espacio…';
          db.uso()
            .then((bytes) => {
              uso.textContent =
                'Fotos en ' +
                (demo ? 'la demo' : 'Storage') +
                ' · ' +
                (bytes / 1048576).toFixed(2) +
                ' MiB ' +
                (demo ? 'estimados' : 'medidos');
              if (!demo && bytes >= 800000000)
                ayuda.append(el('p', 'aviso', 'Revisa la cuota de Storage antes de continuar.'));
            })
            .catch(() => (uso.textContent = 'Medición de fotos no disponible.'));
        }
        pie.append(programa, ayuda);
        zona.append(pie);
      }
    } catch {
      estado.textContent = 'No pudimos cargar las coberturas. ';
      estado.append(boton('Reintentar', () => abrir(i), undefined, 'texto'));
    }
  }
  void abrir(0);
}
