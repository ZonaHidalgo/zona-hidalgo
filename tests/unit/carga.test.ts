import { afterEach, expect, it, vi } from 'vitest';
import { conCarga } from '../../src/lib/carga';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
function preparar() {
  vi.useFakeTimers();
  vi.stubGlobal('window', Object.assign(new EventTarget(), { setTimeout }));
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const capa = {
    hidden: true,
    classList: { toggle: vi.fn(), add: vi.fn(), remove: vi.fn() },
    querySelector: () => new EventTarget(),
  };
  vi.stubGlobal('document', { getElementById: () => capa });
  return capa;
}

it('omite las tareas rápidas y propaga los errores sin dejar temporizadores', async () => {
  const capa = preparar();
  await expect(conCarga(Promise.resolve(1))).resolves.toBe(1);
  await expect(conCarga(Promise.reject(Error('fallo')))).rejects.toThrow('fallo');
  vi.runAllTimers();
  expect(capa.hidden).toBe(true);
  expect(capa.classList.toggle).not.toHaveBeenCalled();
});

it('espera a todas las tareas y retira la capa aunque una operación se atasque', async () => {
  const capa = preparar();
  let resolver!: () => void;
  const lenta = conCarga(new Promise<void>((r) => { resolver = r; }));
  vi.advanceTimersByTime(190);
  await conCarga(Promise.resolve());
  expect(capa.hidden).toBe(false);
  vi.advanceTimersByTime(8300);
  expect(capa.hidden).toBe(true);
  let siguiente!: () => void;
  const nueva = conCarga(new Promise<void>((r) => { siguiente = r; }));
  vi.advanceTimersByTime(190);
  resolver();
  await lenta;
  vi.advanceTimersByTime(300);
  expect(capa.hidden).toBe(false);
  siguiente();
  await nueva;
  vi.advanceTimersByTime(300);
  expect(capa.hidden).toBe(true);
});
