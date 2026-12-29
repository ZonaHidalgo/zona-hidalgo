import { validarFormulario } from './validar';
import { conCarga } from '../lib/carga';
import {
  consumirSolicitud,
  guardarSolicitud,
  limpiarVerificadores,
  pkce,
  solicitud,
} from '../lib/recuperacion';
import { seguridad, segundoPaso } from './seguridad';
import { ArrowRight, Eye, EyeOff, Radio } from 'lucide';
import { aviso, boton, campo, el, icono, marca } from './dom';
import { conectar, configurado, type Cliente } from './cliente';

export type Abrir = (db: Cliente, correo: string, salir: () => Promise<void>) => Promise<void>;
// Solo indica la pantalla al recargar. La autorización siempre se consulta al servidor.
const cambioPendiente = 'zh-cambio-pendiente';
const fallo = 'No pudimos verificar tu acceso. Revisa tus datos y la conexión.';
const enlaceInvalido =
  'El enlace no es válido o caducó. Abre el más reciente en el mismo navegador y perfil donde lo pediste.';
class AvisoAcceso extends Error {}
type Modo = 'entrar' | 'recuperar' | 'cambiar' | 'demo';

export function portada(
  root: HTMLElement,
  modo: Modo,
  enviar: (correo: string, pass: string) => Promise<void>,
  alternar: () => void,
  texto = '',
) {
  const login = el('div', 'login'),
    foto = el('div', 'paisaje'),
    cuadro = el('div', 'acceso'),
    form = el('form', 'sesion');
  const sello = el('span', 'sello', 'Tepeapulco, Hidalgo');
  sello.prepend(icono(Radio));
  foto.append(sello);
  const nombres = {
    entrar: 'Iniciar sesión',
    recuperar: 'Recuperar contraseña',
    cambiar: 'Nueva contraseña',
    demo: 'Explorar el panel',
  };
  const titulo = el('h1', '', modo === 'demo' ? 'Panel editorial' : nombres[modo]);
  const msg = aviso();
  const email = campo('Correo electrónico', 'email', 'email', '', 254);
  email.input.autocomplete = 'username';
  email.input.pattern = '.+@.+[.].+';
  email.input.title = 'Usa tu dirección completa de correo electrónico.';
  const pass = campo(
    modo === 'cambiar' ? 'Contraseña nueva' : 'Contraseña',
    'password',
    'password',
    '',
    256,
  );
  pass.input.autocomplete = modo === 'cambiar' ? 'new-password' : 'current-password';
  if (modo === 'cambiar') {
    pass.input.minLength = 12;
    pass.input.placeholder = 'Al menos 12 caracteres';
  }
  const ver = boton(
    '',
    () => {
      const mostrar = pass.input.type === 'password';
      pass.input.type = mostrar ? 'text' : 'password';
      ver.setAttribute('aria-label', mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña');
      ver.replaceChildren(icono(mostrar ? EyeOff : Eye));
    },
    Eye,
    'icono',
  );
  ver.setAttribute('aria-label', 'Mostrar contraseña');
  const entrada = el('div', 'clave');
  entrada.append(pass.input, ver);
  pass.c.htmlFor = pass.input.id = 'password';
  const conjunto = el('div');
  conjunto.append(pass.c, entrada);
  const enviarBtn = el(
    'button',
    'primario',
    modo === 'recuperar'
      ? 'Enviar enlace'
      : modo === 'cambiar'
        ? 'Guardar contraseña'
        : nombres[modo],
  );
  enviarBtn.append(icono(ArrowRight));
  form.append(marca(), el('p', 'ceja', 'Zona Hidalgo Radio'), titulo);
  if (modo === 'demo')
    form.append(
      el(
        'p',
        'muted',
        'Demostración local. Crea y edita coberturas de prueba sin usar tu contraseña ni publicar en el sitio.',
      ),
    );
  if (modo === 'entrar' || modo === 'recuperar') form.append(email.c);
  if (modo === 'entrar' || modo === 'cambiar') form.append(conjunto);
  if (modo === 'recuperar')
    form.append(
      el('p', 'muted', 'Abre el enlace del correo en este navegador y conserva esta pestaña.'),
    );
  msg.textContent = texto;
  form.append(enviarBtn, msg);
  if (modo !== 'demo')
    form.append(
      boton(
        modo === 'entrar' ? 'Olvidé mi contraseña' : 'Volver al inicio de sesión',
        alternar,
        undefined,
        'texto',
      ),
    );
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!validarFormulario(form)) return;
    if (enviarBtn.disabled) return;
    if (
      modo === 'cambiar' &&
      (Array.from(pass.input.value).length < 12 || !pass.input.value.trim())
    ) {
      msg.textContent = 'Elige una contraseña de al menos 12 caracteres que no sean solo espacios.';
      pass.input.focus();
      return;
    }
    const botones = form.querySelectorAll('button');
    botones.forEach((b) => (b.disabled = true));
    form.setAttribute('aria-busy', 'true');
    msg.textContent = 'Un momento…';
    try {
      await conCarga(enviar(email.input.value.trim(), pass.input.value));
    } catch (error) {
      msg.textContent = error instanceof AvisoAcceso ? error.message : fallo;
    } finally {
      form.removeAttribute('aria-busy');
      botones.forEach((b) => (b.disabled = false));
      pass.input.value = '';
    }
  };
  cuadro.append(form);
  login.append(cuadro, foto);
  root.replaceChildren(login);
}

export async function acceso(root: HTMLElement, abrir: Abrir) {
  const url = new URL(location.href);
  const code = url.searchParams.get('code');
  const errorEnlace =
    url.searchParams.has('error') || new URLSearchParams(url.hash.slice(1)).has('error');
  const retorno = url.searchParams.has('code') || errorEnlace;
  // También limpiar el historial si el correo se abrió en otro perfil.
  if (retorno || url.hash.includes('access_token='))
    history.replaceState(null, '', location.pathname);
  if (!configurado) {
    root.replaceChildren(
      el(
        'p',
        'aviso',
        retorno
          ? enlaceInvalido
          : 'Panel pendiente de configuración. El sitio público sigue disponible.',
      ),
    );
    return;
  }
  const db = conectar(),
    auth = db.auth;
  const interrupcion = aviso();
  interrupcion.hidden = true;
  root.before(interrupcion);
  function avisar() {
    interrupcion.hidden = false;
    interrupcion.textContent =
      'Servicio interrumpido. Conserva tu texto y revisa la lista antes de repetir una operación. ';
    interrupcion.append(
      boton(
        'Comprobar conexión',
        async () => {
          try {
            const { error } = await db.from('contacto').select('version').limit(1);
            if (!error) {
              interrupcion.hidden = true;
              await revisar();
            }
          } catch {
            /* conservar el aviso */
          }
        },
        undefined,
        'texto',
      ),
    );
  }
  window.addEventListener('offline', avisar);
  window.addEventListener('zh-interrupcion', avisar);
  if (!navigator.onLine) avisar();
  // El verificador PKCE debe estar disponible si el correo abre otra pestaña.
  let abierta = false;
  let revision = 0;
  let alarma: number | undefined;
  function limpiar() {
    revision++;
    abierta = false;
    clearTimeout(alarma);
    document.querySelectorAll('dialog').forEach((d) => d.remove());
  }
  async function expirar() {
    if (!abierta) return;
    limpiar();
    root.replaceChildren(el('p', 'aviso', 'Verificando sesión…'));
    try {
      await auth.signOut({ scope: 'local' });
    } finally {
      sessionStorage.removeItem('zh-editor-v1');
      mostrar('entrar', 'La sesión terminó o cambió tu permiso. Vuelve a iniciar sesión.');
    }
  }
  // También limpiar una petición vencida si se cerró la pestaña antes del temporizador.
  try {
    solicitud();
  } catch {
    // El bloqueo del almacenamiento persistente no impide el acceso normal.
  }

  async function revisar() {
    const turno = ++revision;
    if (!abierta) return;
    const {
      data: { session },
      error,
    } = await auth.getSession();
    if (!abierta || turno !== revision) return;
    if (error) avisar();
    if (!session || !session.expires_at || session.expires_at * 1000 <= Date.now())
      return expirar();
    const permiso = await db.rpc('es_editor');
    if (!abierta || turno !== revision) return;
    if (permiso.data === false || [401, 403].includes(permiso.status)) return expirar();
    if (permiso.error) {
      avisar();
      clearTimeout(alarma);
      alarma = window.setTimeout(
        revisar,
        Math.min(30000, Math.max(1000, session.expires_at * 1000 - Date.now())),
      );
      return;
    }
    programar(session.expires_at);
  }
  function programar(caduca?: number) {
    clearTimeout(alarma);
    if (abierta && caduca)
      alarma = window.setTimeout(revisar, Math.max(1000, caduca * 1000 - Date.now() + 500));
  }
  auth.onAuthStateChange((evento, sesion) => {
    if (evento === 'SIGNED_OUT' && abierta) setTimeout(expirar, 0);
    if (evento === 'TOKEN_REFRESHED') programar(sesion?.expires_at);
  });
  window.addEventListener('zh-caducada', expirar);
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) void revisar();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void revisar();
  });
  async function salir(global = false) {
    limpiar();
    root.replaceChildren(el('p', 'aviso', 'Cerrando sesión…'));
    let cerrado = false;
    try {
      const { error } = await conCarga(auth.signOut({ scope: global ? 'global' : 'local' }));
      cerrado = !error;
    } finally {
      sessionStorage.removeItem('zh-editor-v1');
      limpiarVerificadores();
      sessionStorage.removeItem(cambioPendiente);
      if (!cerrado) sessionStorage.setItem('zh-aviso-cierre', '1');
      location.replace(location.pathname);
    }
  }
  async function comprobar() {
    const { data, error, status } = await db.rpc('es_editor');
    // Una interrupción no demuestra revocación. Tampoco autoriza a abrir el panel.
    if (error && (!status || status === 429 || status >= 500)) {
      avisar();
      throw new AvisoAcceso('Servicio interrumpido. Recupera la conexión y recarga esta pestaña.');
    }
    if (error || data !== true) {
      await auth.signOut({ scope: 'local' });
      throw Error(fallo);
    }
  }
  async function entrar() {
    await comprobar();
    const {
      data: { user },
    } = await auth.getUser();
    if (!user?.email) throw Error(fallo);
    abierta = true;
    programar((await auth.getSession()).data.session?.expires_at);
    await abrir(db, user.email, () => salir());
  }
  function mostrar(modo: Exclude<Modo, 'demo'> = 'entrar', texto = '') {
    portada(
      root,
      modo,
      async (email, password) => {
        if (modo === 'recuperar') {
          try {
            const { error } = await auth.resetPasswordForEmail(email, {
              redirectTo: location.origin + location.pathname,
            });
            if (error?.status === 429)
              throw new AvisoAcceso(
                'Se alcanzó el límite de solicitudes. Espera unos minutos antes de reintentar.',
              );
            if (error && (error.status === 0 || !error.status || error.status >= 500))
              throw new AvisoAcceso(
                'No pudimos confirmar el envío. Revisa tu conexión o inténtalo más tarde.',
              );
            // Mantener la misma respuesta para cuentas desconocidas o no habilitadas.
            if (!error) guardarSolicitud();
          } finally {
            limpiarVerificadores();
          }
          mostrar(
            'entrar',
            'Si la cuenta está habilitada, recibirás un enlace. Revisa también el correo no deseado.',
          );
        } else if (modo === 'cambiar') {
          const { error } = await auth.updateUser({ password });
          if (error?.code === 'same_password')
            throw new AvisoAcceso('Elige una contraseña distinta de la anterior.');
          if (error?.code === 'weak_password')
            throw new AvisoAcceso('Usa una contraseña más segura de al menos 12 caracteres.');
          if (
            error?.code === 'reauthentication_needed' ||
            error?.code === 'session_not_found' ||
            error?.status === 401 ||
            error?.code === 'insufficient_aal'
          )
            throw new AvisoAcceso(
              'Vuelve al inicio y solicita un enlace nuevo en este navegador. Verifica el segundo factor.',
            );
          if (error?.status === 429)
            throw new AvisoAcceso('Demasiados intentos. Espera unos minutos.');
          if (error)
            throw new AvisoAcceso(
              'No se confirmó el cambio. Comprueba tu conexión y prueba iniciar sesión antes de repetirlo.',
            );
          await salir(true);
        } else {
          const { error } = await auth.signInWithPassword({ email, password });
          if (error?.status === 429)
            throw new AvisoAcceso('Demasiados intentos. Espera unos minutos.');
          if (error && (!error.status || error.status >= 500))
            throw new AvisoAcceso(
              'No hay conexión con el servicio de acceso. Inténtalo más tarde.',
            );
          if (error) throw error;
          sessionStorage.removeItem(cambioPendiente);
          await segundoPaso(root, db, entrar, () => salir());
        }
      },
      () =>
        modo === 'cambiar' ? void salir() : mostrar(modo === 'entrar' ? 'recuperar' : 'entrar'),
      texto,
    );
  }
  const cierrePendiente = sessionStorage.getItem('zh-aviso-cierre');
  sessionStorage.removeItem('zh-aviso-cierre');
  try {
    if (retorno) {
      const guardada = solicitud();
      if (!guardada || !code || errorEnlace) return mostrar('entrar', enlaceInvalido);
      try {
        sessionStorage.setItem(pkce, guardada.verificador);
        const { error, data } = await auth.exchangeCodeForSession(code);
        if (error || !data.session) throw Error();
        sessionStorage.setItem(cambioPendiente, '1');
        consumirSolicitud(guardada);
      } finally {
        limpiarVerificadores();
      }
    }
    const sesion = (await auth.getSession()).data.session;
    if (!sesion) sessionStorage.removeItem(cambioPendiente);
    if (sesion && sessionStorage.getItem(cambioPendiente) === '1') {
      const cambiar = async () => {
        await comprobar();
        mostrar('cambiar');
      };
      // La activación solo se ofrece al canjear un enlace PKCE de la cuenta
      // individual prevista. AAL1 nunca abre el panel de preproducción.
      const factores = await auth.mfa.listFactors();
      if (factores.error) throw factores.error;
      if (!factores.data.totp.length) {
        const pendiente = await db.rpc('activacion_pendiente');
        if (pendiente.data === true && !pendiente.error) {
          const login = el('div', 'login'),
            caja = el('div', 'acceso'),
            zona = el('div', 'sesion');
          caja.append(
            zona,
            boton('Cerrar sesión', () => salir(), undefined, 'texto'),
          );
          login.append(caja, el('div', 'paisaje'));
          root.replaceChildren(login);
          await seguridad(zona, db, '', cambiar);
          return;
        }
      }
      await segundoPaso(root, db, cambiar, () => salir());
    } else if (sesion) await segundoPaso(root, db, entrar, () => salir());
    else
      mostrar(
        'entrar',
        cierrePendiente
          ? 'Se cerró el acceso en esta pestaña. No pudimos confirmar el cierre en el servidor. Contacta al responsable si sospechas de otra sesión.'
          : '',
      );
  } catch (e) {
    mostrar('entrar', e instanceof AvisoAcceso ? e.message : retorno ? enlaceInvalido : fallo);
  }
}
