import { iniciar, type Ambiente } from '../../src/scripts/escenas/motor';
import { civil, temporadas, type Fiesta } from '../../src/lib/temporadas';

const opciones = document.querySelector<HTMLSelectElement>('#elegir')!;
const ambiente = document.querySelector<HTMLSelectElement>('#luz')!;
const fecha = document.querySelector<HTMLInputElement>('#fecha')!;
const conectar = iniciar(true);
const local = () => new Date(civil(new Date())).toISOString().slice(0, 19);
for (const [id, nombre] of temporadas) opciones.add(new Option(nombre, id));
function ejecutar() {
  const ms = fecha.value ? Date.parse(fecha.value + 'Z') : undefined;
  if (!fecha.reportValidity()) return;
  conectar(
    opciones.value === 'nuevo' ? 'auto' : (opciones.value as Fiesta | 'original' | 'auto'),
    ambiente.value as Ambiente,
    ms,
  );
}
opciones.onchange = () => {
  fecha.value = '';
  if (opciones.value === 'nuevo') fecha.value = local().slice(0, 4) + '-12-31T23:59:50';
  ejecutar();
};
fecha.onchange = () => {
  opciones.value = 'auto';
  ejecutar();
};
ambiente.onchange = ejecutar;
document.querySelector<HTMLButtonElement>('#reiniciar')!.onclick = ejecutar;
document.querySelector<HTMLButtonElement>('#reloj')!.onclick = () => {
  opciones.value = 'auto';
  fecha.value = '';
  ejecutar();
};
document.querySelector<HTMLButtonElement>('#medianoche')!.onclick = () => {
  opciones.value = 'auto';
  fecha.value = local().slice(0, 4) + '-12-31T23:59:55';
  ejecutar();
};
opciones.value = 'feria';
ejecutar();
