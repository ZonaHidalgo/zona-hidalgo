import type { Cliente } from './cliente';
import { el, boton, aviso, campo, marca } from './dom';

function codigo(
  form: HTMLFormElement,
  validar: (pin: string) => Promise<void>,
  cancelar: () => void,
) {
  const { c, input } = campo('Código de seis dígitos', 'text', 'codigo', '', 6);
  Object.assign(input, {
    inputMode: 'numeric',
    pattern: '[0-9]{6}',
    autoComplete: 'one-time-code',
  });
  const enviar = el('button', 'primario', 'Verificar código'),
    estado = aviso();
  const volver = boton('Cancelar', cancelar, undefined, 'texto');
  form.append(c, enviar, volver, estado);
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (enviar.disabled) return;
    enviar.disabled = volver.disabled = true;
    form.setAttribute('aria-busy', 'true');
    estado.textContent = 'Verificando…';
    const pin = input.value;
    input.value = '';
    try {
      await validar(pin);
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

export async function seguridad(zona: HTMLElement, db?: Cliente) {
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
  if (data.totp.length) {
    msg.textContent =
      'Activada. Necesitarás tu aplicación al volver a entrar. Si pierdes el acceso, solicita la recuperación al responsable del sitio.';
    return;
  }
  msg.textContent =
    'Elige un dispositivo de confianza. Nunca compartas la clave, el código ni una captura del QR.';
  const activar = boton(
    'Activar verificación',
    async () => {
      activar.disabled = true;
      msg.textContent = 'Preparando el código…';
      const { error, data } = await mfa.enroll({
        factorType: 'totp',
        issuer: 'Zona Hidalgo Radio',
      });
      if (error) {
        activar.disabled = false;
        msg.textContent =
          'No se pudo iniciar la configuración. Comprueba la conexión y los permisos de tu cuenta.';
        return;
      }
      const cancelar = async () => {
        await mfa.unenroll({ factorId: data.id });
        if (bloque.isConnected) {
          zona.replaceChildren();
          void seguridad(zona, db);
        }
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
        el('h2', '', 'Vincula tu aplicación'),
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
          bloque.replaceChildren(
            el('h2', '', 'Verificación activada'),
            el(
              'p',
              'muted',
              'Guarda tu aplicación de forma segura. A partir de ahora necesitarás un código para entrar.',
            ),
          );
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
