import { createElement, type IconNode } from 'lucide';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase = '', text = '') {
  const n = document.createElement(tag);
  n.className = clase;
  n.textContent = text;
  return n;
}
export function icono(icon: IconNode) {
  return createElement(icon, { 'aria-hidden': 'true', 'stroke-width': 1.8, width: 20, height: 20 });
}
export function boton(text: string, fn: () => void, icon?: IconNode, cls = 'secundario') {
  const b = el('button', cls);
  b.type = 'button';
  if (icon) b.append(icono(icon));
  b.append(text);
  b.onclick = fn;
  return b;
}
export function campo(label: string, type: string, name: string, value = '', max = 160) {
  const c = el('label', 'campo', label);
  const input = el('input');
  Object.assign(input, { name, type, value, required: true, maxLength: max });
  input.addEventListener('input', () => input.setCustomValidity(''));
  c.append(input);
  return { c, input };
}
export function aviso() {
  const msg = el('p', 'aviso');
  msg.setAttribute('role', 'status');
  return msg;
}
export const logo = () =>
  document.querySelector<HTMLImageElement>('#marca')!.cloneNode() as HTMLImageElement;
export function marca() {
  const img = logo();
  img.removeAttribute('id');
  img.hidden = false;
  return img;
}
