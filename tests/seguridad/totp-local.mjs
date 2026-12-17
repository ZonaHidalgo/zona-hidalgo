import { createHmac } from 'node:crypto';

// Simula la aplicación del usuario exclusivamente para la cuenta desechable de GoTrue local.
export function pin(clave) {
  const bits = Array.from(clave.replaceAll('=', ''), (c) =>
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0'),
  ).join('');
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const firma = createHmac('sha1', Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2))))
    .update(contador)
    .digest();
  return String((firma.readUInt32BE(firma[19] & 15) & 0x7fffffff) % 1000000).padStart(6, '0');
}
