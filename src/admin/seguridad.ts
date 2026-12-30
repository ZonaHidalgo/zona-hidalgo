import { prepararCampos, validarFormulario } from './validar';
import { conCarga } from '../lib/carga';
import type { Cliente } from './cliente';
import { el, boton, aviso, campo, marca } from './dom';

function codigo(
  form: HTMLFormElement,
  validar: (pin: string) => Promise<void>,
  cancelar: () => void,
  etiqueta = 'Verificar código',
) {
  const { c, input } = campo('Código de seis dígitos', 'text', 'codigo', '', 6);
  Object.assign(input, {
    inputMode: 'numeric',
    pattern: '[0-9]{6}',
    autocomplete: 'one-time-code',
  });
  const enviar = el('button', 'primario', etiqueta),
    estado = aviso();
  const volver = boton('Cancelar', cancelar, undefined, 'texto');
  form.append(c, enviar, volver, estado);
  prepararCampos(form);
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!validarFormulario(form)) return;
    if (enviar.disabled) return;
    enviar.disabled = volver.disabled = true;
    form.setAttribute('aria-busy', 'true');
    estado.textContent = 'Verificando…';
    const pin = input.value;
    input.value = '';
    try {
      await conCarga(validar(pin));
    } catch {
      estado.textContent =
        'No pudimos verificar el acceso. Revisa la conexión y prueba el siguiente código de la aplicación.';
      input.focus();
    } finally {
      enviar.disabled = volver.disabled = false;
      form.setAttribute('aria-busy', 'false');
    }
  };
}
async function confirmar(db: Cliente, factorId: string, code: string) {
  const { error } = await db.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) throw error;
  const { data } = await db.rpc('exigir_segundo_factor');
  if (!data) throw Error();
}

export async function segundoPaso(
  root: HTMLElement,
  db: Cliente,
  continuar: () => Promise<void>,
  salir: () => void,
) {
  const { data, error } = await db.auth.mfa.listFactors();
  if (error) throw error;
  if (!data.totp.length) return continuar();
  const nivel = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  if (nivel.error) throw nivel.error;
  if (nivel.data.currentLevel === 'aal2') return continuar();
  const login = el('div', 'login'),
    caja = el('div', 'acceso'),
    form = el('form', 'sesion');
  form.append(
    marca(),
    el('h1', '', 'Verifica tu identidad'),
    el(
      'p',
      'muted',
      'Abre la aplicación de autenticación y escribe el código actual de Zona Hidalgo Radio.',
    ),
  );
  let factor = data.totp[0].id;
  if (data.totp.length > 1) {
    const label = el('label', 'campo', 'Autenticador'),
      select = el('select');
    data.totp.forEach((f, i) =>
      select.add(new Option(f.friendly_name || 'Dispositivo ' + (i + 1), f.id)),
    );
    select.name = 'autenticador';
    select.onchange = () => (factor = select.value);
    label.append(select);
    form.append(label);
  }
  codigo(
    form,
    async (pin) => {
      await confirmar(db, factor, pin);
      await continuar();
    },
    salir,
  );
  caja.append(form);
  login.append(caja, el('div', 'paisaje'));
  root.replaceChildren(login);
  form.querySelector('input')!.focus();
}

export async function seguridad(
  zona: HTMLElement,
  db?: Cliente,
  resultado = '',
  alVincular?: () => Promise<void>,
) {
  const bloque = el('section', 'tarjeta datos'),
    msg = aviso();
  zona.append(el('h1', '', 'Seguridad'), bloque);
  bloque.append(
    el('h2', '', 'Verificación en dos pasos'),
    el(
      'p',
      'muted',
      'Añade un código temporal a tu contraseña con una aplicación de autenticación. Conserva un respaldo seguro de la aplicación antes de cambiar de teléfono.',
    ),
    msg,
  );
  if (!db) {
    msg.textContent =
      'Demostración local. La activación y los códigos reales solo están disponibles con una cuenta conectada.';
    const pasos = el('details');
    pasos.append(
      el('summary', '', 'Cómo preparar un respaldo'),
      el(
        'p',
        'muted',
        'En tu cuenta, activa la verificación y después vincula otra aplicación en un segundo dispositivo. Si pierdes el primero, elige el respaldo al entrar. Podrás retirar el dispositivo perdido confirmando el código del que conservas.',
      ),
    );
    bloque.append(pasos);
    return;
  }
  const mfa = db.auth.mfa;
  msg.textContent = 'Comprobando la cuenta…';
  const { data, error } = await mfa.listFactors();
  if (!bloque.isConnected) return;
  if (error) {
    msg.textContent = 'No pudimos consultar la cuenta. Vuelve a abrir Seguridad.';
    return;
  }
  function volver(texto = '') {
    if (!bloque.isConnected) return;
    zona.replaceChildren();
    void seguridad(zona, db, texto, alVincular);
  }
  const factores = data.totp;
  const nombre = (i: number) => factores[i].friendly_name || 'Dispositivo ' + (i + 1);
  const alta = factores.length === 0;
  msg.textContent =
    resultado ||
    (alta
      ? 'Elige un dispositivo de confianza. Nunca compartas la clave, el código ni una captura del QR.'
      : 'Verificación activada. Guarda los dispositivos por separado. Si pierdes uno, usa el otro para entrar.');
  for (const [i, factor] of factores.entries()) {
    const fila = el('div', 'barra cab');
    fila.append(el('strong', '', nombre(i)));
    if (factores.length === 2) {
      const otro = 1 - i;
      fila.append(
        boton(
          'Retirar ' + nombre(i),
          () => {
            const form = el('form', 'datos');
            form.append(
              el('h2', '', 'Retirar ' + nombre(i)),
              el(
                'p',
                'muted',
                'Escribe un código nuevo de «' +
                  nombre(otro) +
                  '», el dispositivo que conservarás. Se cerrarán tus demás sesiones.',
              ),
            );
            codigo(
              form,
              async (pin) => {
                if (!confirm('¿Retirar «' + nombre(i) + '» y cerrar las demás sesiones?')) return;
                await confirmar(db, factores[otro].id, pin);
                // Un cambio de dispositivo no debe dejar otras sesiones con acceso editorial.
                const cierre = await db.auth.signOut({ scope: 'others' });
                if (cierre.error)
                  return volver(
                    'No pudimos cerrar las otras sesiones. Inténtalo de nuevo antes de retirar el dispositivo.',
                  );
                const baja = await mfa.unenroll({ factorId: factor.id });
                if (baja.error)
                  return volver(
                    'No se confirmó la retirada. Comprueba la lista antes de volver a intentarlo.',
                  );
                volver('Dispositivo retirado. Se cerraron las otras sesiones.');
              },
              () => volver(),
              'Confirmar retirada',
            );
            bloque.replaceChildren(form);
            form.querySelector('input')!.focus();
          },
          undefined,
          'texto peligro',
        ),
      );
    }
    bloque.append(fila);
  }
  if (factores.length >= 2) return;
  const nombreAlta = alta ? 'Principal' : nombre(0) === 'Respaldo' ? 'Principal' : 'Respaldo';
  // Una pestaña cerrada a mitad del alta puede dejar el nombre reservado en Auth.
  const pendiente = data.all.find(
    (f) => f.factor_type === 'totp' && f.status === 'unverified' && f.friendly_name === nombreAlta,
  );
  if (pendiente) {
    msg.textContent =
      'Hay una vinculación sin terminar. Si ya cerraste la otra pantalla, descártala para generar un QR nuevo.';
    const descartar = boton('Descartar vinculación incompleta', async () => {
      if (!confirm('¿Descartar el código de configuración pendiente?')) return;
      descartar.disabled = true;
      const consulta = await mfa.listFactors();
      if (
        consulta.error ||
        !consulta.data.all.some((f) => f.id === pendiente.id && f.status === 'unverified')
      ) {
        volver('Vuelve a comprobar tus dispositivos.');
        return;
      }
      const baja = await mfa.unenroll({ factorId: pendiente.id });
      if (baja.error) {
        descartar.disabled = false;
        msg.textContent = 'No se pudo descartar la vinculación. Revisa la conexión.';
        return;
      }
      volver('Puedes empezar una nueva vinculación.');
    });
    bloque.append(descartar);
    return;
  }
  const activar = boton(
    alta ? 'Activar verificación' : 'Vincular otro dispositivo',
    async () => {
      activar.disabled = true;
      msg.textContent = 'Preparando el código…';
      const { error, data } = await conCarga(mfa.enroll({
        factorType: 'totp',
        issuer: 'Zona Hidalgo Radio · ' + nombreAlta,
        friendlyName: nombreAlta,
      }));
      if (error) {
        activar.disabled = false;
        msg.textContent =
          'No se pudo iniciar la configuración. Comprueba la conexión y los permisos de tu cuenta.';
        return;
      }
      const cancelar = async () => {
        // Solo cancelar un alta incompleta. Una respuesta de verificación puede perderse.
        const consulta = await mfa.listFactors();
        if (consulta.data?.all.some((f) => f.id === data.id && f.status === 'unverified')) {
          await mfa.unenroll({ factorId: data.id });
        }
        volver();
      };
      if (!bloque.isConnected) {
        await cancelar();
        return;
      }
      const form = el('form', 'datos'),
        qr = el('img', 'miniatura');
      qr.src = data.totp.qr_code;
      qr.alt = 'Código QR de configuración del autenticador';
      const detalle = el('details');
      detalle.append(
        el('summary', '', 'Usar clave manual en este teléfono'),
        el('code', 'secreto', data.totp.secret),
      );
      form.append(
        el('h2', '', 'Vincula tu aplicación · ' + nombreAlta),
        el(
          'p',
          'muted',
          'Escanea el QR o añade la clave manual como código basado en tiempo. No compartas estos datos. Escribe el código para terminar.',
        ),
        qr,
        detalle,
      );
      codigo(
        form,
        async (pin) => {
          await confirmar(db, data.id, pin);
          if (alVincular && alta) return alVincular();
          bloque.replaceChildren(
            el('h2', '', alta ? 'Verificación activada' : 'Dispositivo vinculado'),
            el(
              'p',
              'muted',
              alta
                ? 'Guarda tu aplicación de forma segura. A partir de ahora necesitarás un código para entrar.'
                : 'Antes de retirar otro dispositivo, prueba el nuevo en una sesión distinta.',
            ),
          );
          bloque.append(boton('Ver dispositivos', () => volver()));
        },
        () => void cancelar(),
      );
      bloque.replaceChildren(form);
    },
    undefined,
    'primario',
  );
  bloque.append(activar);
}
