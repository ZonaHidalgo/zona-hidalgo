import { afterEach, expect, it, vi } from 'vitest';
import { conectarCartelera } from '../../src/admin/cartelera';
import { conectarDirectorio } from '../../src/admin/directorio';
import type { Cliente } from '../../src/admin/cliente';
import type { Actual, Entrada, Fila } from '../../src/admin/tipos';

afterEach(() => vi.unstubAllEnvs());

it('impide escribir en el resto de módulos durante QA, antes de enviar solicitudes', async () => {
  vi.stubEnv('PUBLIC_QA_F6', '1');
  const peticion = vi.fn();
  const db = { from: peticion, functions: { invoke: peticion } } as unknown as Cliente;
  const directorio = conectarDirectorio(db);
  const cartelera = conectarCartelera(db);
  for (const clase of ['persona', 'programa', 'patrocinador']) {
    const ficha = { clase } as Fila;
    await expect(directorio.guardar(ficha)).rejects.toThrow(/restringida/);
    await expect(directorio.quitar(ficha)).rejects.toThrow(/restringida/);
  }
  for (const tipo of ['video', 'agenda']) {
    const nota = { tipo } as Entrada;
    await expect(cartelera.guardar(nota)).rejects.toThrow(/restringida/);
    await expect(cartelera.quitar(nota)).rejects.toThrow(/restringida/);
  }
  await expect(directorio.cambiar({} as Actual, 1)).rejects.toThrow(/restringida/);
  expect(peticion).not.toHaveBeenCalled();
});

it('no comunica éxito si la respuesta carece de registro guardado', async () => {
  vi.stubEnv('PUBLIC_QA_F6', '0');
  const db = {
    functions: {
      invoke: async () => ({
        data: {},
        error: null,
        response: { status: 200, json: async () => ({}) },
      }),
    },
  } as unknown as Cliente;
  await expect(conectarDirectorio(db).guardar({ clase: 'persona' } as Fila)).rejects.toThrow(
    /confirmar/,
  );
});
