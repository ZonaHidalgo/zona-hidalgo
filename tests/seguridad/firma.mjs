import { createHmac } from 'node:crypto';
const encode = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
const base =
  encode({ alg: 'HS256', typ: 'JWT' }) +
  '.' +
  encode({
    role: process.argv[2],
    ref:
      process.env.ZH_FOTOS === '1' && process.argv[2] === 'anon'
        ? 'xqakbslqwrujbiezzvqm'
        : undefined,
    exp: Math.floor(Date.now() / 1000) + 3600,
  });
process.stdout.write(
  base + '.' + createHmac('sha256', process.env.ZH_JWT).update(base).digest('base64url'),
);
