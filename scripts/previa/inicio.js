const campo = (id) => document.getElementById(id);
const estado = document.querySelector('[role=status]');
function mostrar(listo) {
  campo('config').hidden = listo;
  campo('destinos').hidden = !listo;
  estado.textContent = listo ? 'Lectura de Supabase comprobada en esta pestaña.' : '';
}
const archivo = document.body.dataset.vista === 'inicio';
if (archivo) {
  campo('legacy').hidden = true;
  campo('demo').href = '?vista=demo';
  campo('panel').hidden = true;
  document.querySelector('main > p').textContent =
    'Consulta los datos publicados desde Supabase o explora el panel de demostración. La clave pública se usa solo en esta pestaña.';
  campo('legacy').after(
    'Esta copia sin servidor consulta los textos y muestra los recursos locales. Para fotos del bucket usa la vista en el escritorio de Cloud.',
  );
}
mostrar(Boolean(sessionStorage.getItem('zh-publica')));
campo('conectar').onclick = async () => {
  const key = campo('publica').value.trim(),
    anon = campo('anon').value.trim();
  if (!/^sb_publishable_[\w-]{20,150}$/.test(key)) {
    estado.textContent = 'Revisa la clave pública sb_publishable_.';
    return;
  }
  if (!archivo && anon) {
    try {
      if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(anon)) throw Error();
      const p = JSON.parse(atob(anon.split('.')[1].replaceAll('-', '+').replaceAll('_', '/')));
      if (
        p.role !== 'anon' ||
        p.ref !== 'xqakbslqwrujbiezzvqm' ||
        'sub' in p ||
        'session_id' in p ||
        !Number.isSafeInteger(p.exp) ||
        p.exp <= Date.now() / 1000
      )
        throw Error();
    } catch {
      estado.textContent = 'Usa la clave pública legacy anon vigente de este proyecto.';
      return;
    }
  }
  campo('conectar').disabled = true;
  estado.textContent = 'Consultando Supabase…';
  try {
    const res = await fetch(
      'https://xqakbslqwrujbiezzvqm.supabase.co/rest/v1/contacto?select=youtube&limit=1',
      {
        headers: { apikey: key },
        credentials: 'omit',
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!res.ok || !(await res.json())[0]?.youtube) throw Error();
    sessionStorage.setItem('zh-publica', key);
    if (!archivo && anon) sessionStorage.setItem('zh-anon', anon);
    else sessionStorage.removeItem('zh-anon');
    campo('publica').value = campo('anon').value = '';
    mostrar(true);
  } catch {
    estado.textContent =
      'No se pudo leer el contacto público. Revisa el proyecto, la clave y la conexión.';
  } finally {
    campo('conectar').disabled = false;
  }
};
campo('cerrar').onclick = (e) => {
  e.preventDefault();
  sessionStorage.removeItem('zh-publica');
  sessionStorage.removeItem('zh-anon');
  if (!archivo) localStorage.removeItem('zh-editor-v1-code-verifier');
  mostrar(false);
};
campo('sitio').onclick = () => (location.href = archivo ? '?vista=sitio' : '/zona-hidalgo/');
campo('panel').onclick = () => (location.href = archivo ? '?vista=panel' : '/zona-hidalgo/admin/');
window.addEventListener('pageshow', () => mostrar(Boolean(sessionStorage.getItem('zh-publica'))));
