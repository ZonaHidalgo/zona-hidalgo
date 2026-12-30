const sleep = (ms) => new Promise((f) => setTimeout(f, ms));
export async function flujo(name, ejecutar) {
  async function esperar(criterio) {
    for (let i = 0; i < 40; i++) {
      if (await ejecutar('return !!(' + criterio + ')')) return;
      await sleep(150);
    }
    throw Error(
      'Esperando ' +
        criterio +
        ' ' +
        (await ejecutar('return document.body.innerText')).slice(-240),
    );
  }
  async function pulsar(btn) {
    const sel =
      "Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()===" +
      JSON.stringify(btn) +
      ')';
    await esperar(sel);
    await ejecutar(sel + '.click()');
  }
  await pulsar('Explorar el panel');
  await pulsar('Nueva cobertura');
  await pulsar('Guardar borrador');
  await esperar(
    "document.querySelectorAll('[aria-invalid=true]').length===5 && document.activeElement.name==='titulo'",
  );
  await esperar('document.querySelector("input[name=fecha]")');
  await ejecutar(`for(const [k,v] of Object.entries({titulo:'Prueba '+Date.now(),fecha:'2026-12-01',lugar:'Hidalgo',descripcion:'Texto de la prueba',video:'https://youtu.be/abcdefghijk'}))document.querySelector('[name='+k+']').value=v;
 const c=document.createElement('canvas');c.width=900;c.height=500;const ctx=c.getContext('2d');ctx.fillStyle='#943925';ctx.fillRect(0,0,c.width,c.height);
 c.toBlob(b=>{const e=document.querySelector('[type=file]'),dt=new DataTransfer(); dt.items.add(new File([b],'foto.png',{type:'image/png'}));dt.items.add(new File([b],'foto2.png',{type:'image/png'}));e.files=dt.files;e.dispatchEvent(new Event('change'));});`);
  await esperar('document.querySelectorAll(".pieza img").length===2');
  await pulsar('Vista previa');
  await esperar('document.querySelectorAll("dialog img").length===2');
  await pulsar('Cerrar');
  await pulsar('Guardar borrador');
  await esperar('document.body.innerText.includes("Borrador guardado")');
  await ejecutar('document.querySelector(".registro button[title=Editar]").click()');
  await pulsar('Publicar');
  await esperar('document.body.innerText.includes("Cobertura publicada")');
  console.log(
    name,
    'Ok, dos PNG a WebP, vista previa, borrador, edición, publicación. Ancho',
    await ejecutar('return [document.documentElement.scrollWidth,innerWidth]'),
  );
  const ir = async (n) => {
    await pulsar('Menú');
    await pulsar(n);
  };
  const rellenar = async (campos) =>
    ejecutar(
      'for(const [k,v] of Object.entries(' +
        JSON.stringify(campos) +
        "))document.querySelector('[name='+k+']').value=v;",
    );
  const texto = async (t) => esperar('document.body.innerText.includes(' + JSON.stringify(t) + ')');
  await ejecutar('window.confirm=()=>true');
  for (const [nombre, nuevo] of [
    ['Agenda', 'Nuevo evento'],
    ['Videos', 'Añadir video'],
    ['Programas', 'Nuevo programa'],
    ['Equipo', 'Añadir integrante'],
    ['Patrocinadores', 'Añadir patrocinador'],
  ]) {
    await ir(nombre);
    await pulsar(nuevo);
    const titulo = 'Ensayo ' + nombre;
    const simple = ['Videos', 'Agenda'].includes(nombre);
    if (simple)
      await rellenar(
        nombre === 'Agenda'
          ? { titulo, inicio: '2099-12-01T18:15', lugar: 'Hidalgo' }
          : { titulo, video: 'https://youtu.be/abcdefghijk' },
      );
    else {
      await rellenar({ nombre: titulo, descripcion: 'Ensayo sin red' });
      if (nombre === 'Programas') {
        await ejecutar('document.querySelector("[name=dias]").checked=true');
        await rellenar({ inicio: '12:00', fin: '13:00' });
      }
      if (nombre === 'Patrocinadores') await rellenar({ enlace: 'https://example.org' });
    }
    await pulsar('Publicar');
    await texto('Cambios publicados.');
    if (simple) await pulsar('Editar');
    else
      await ejecutar(
        "Array.from(document.querySelectorAll('.barra.cab')).find(e=>e.textContent.includes(" +
          JSON.stringify(titulo) +
          ")).querySelector('button').click()",
      );
    await pulsar('Eliminar');
    await texto(simple ? 'Elemento eliminado.' : 'Ficha eliminada.');
    console.log(name, nombre, 'alta, publicación, edición y baja');
  }
  await ir('Contacto y redes');
  await esperar('document.querySelector("[name=whatsapp]")');
  await rellenar({ whatsapp: '123' });
  await pulsar('Guardar contacto');
  await texto('8 a 15 dígitos');
  await rellenar({ whatsapp: '521234567890' });
  await pulsar('Guardar contacto');
  await texto('Contacto actualizado.');
  await ir('Seguridad');
  await texto('Seguridad');
  if (!(await ejecutar('return document.documentElement.scrollWidth<=innerWidth')))
    throw Error('Desbordamiento');
  console.log(name, 'Contacto válido e inválido, Seguridad abierta y sin desbordamiento.');
}
