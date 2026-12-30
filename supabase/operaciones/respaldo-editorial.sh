#!/usr/bin/env bash
# Pausar ediciones hasta completar también fotos.mjs. No incluye usuarios de Auth.
set -euo pipefail
umask 077
: "${PGSERVICE:?Falta servicio libpq}" "${DESTINO_PRIVADO:?Falta directorio cifrado externo}"
cd "$DESTINO_PRIVADO"
mkdir editorial
cd editorial
pg_dump --strict-names -Fc --data-only -t public.coberturas -t public.cartelera \
  -t public.directorio -t public.contacto -t zh_privado.administradores -f datos.dump
pg_restore --list datos.dump > inventario.txt
test "$(grep -c ' TABLE DATA ' inventario.txt)" -eq 5
psql -XAt -v ON_ERROR_STOP=1 -c "select ruta from (
 select foto1 ruta from public.directorio union all select foto1 from public.coberturas
 union all select foto2 from public.coberturas) fotos where ruta is not null order by ruta" > rutas.txt
sha256sum datos.dump rutas.txt inventario.txt > SHA256SUMS
sha256sum -c SHA256SUMS
