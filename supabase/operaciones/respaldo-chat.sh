#!/usr/bin/env bash
# Usar un servicio libpq privado con sslmode=verify-full y credenciales fuera del repositorio.
set -euo pipefail
umask 077
: "${PGSERVICE:?Falta el servicio de origen}" "${DESTINO_PRIVADO:?Falta directorio cifrado externo}"
cd "$DESTINO_PRIVADO"
carpeta="chat-$(date -u +%Y%m%dT%H%M%SZ)-$$"
mkdir "$carpeta"
cd "$carpeta"
pg_dump -Fc --no-publications -t public.chat_messages -t public.chat_settings -f chat.dump
pg_restore --list chat.dump > inventario.txt
psql -XAt -v ON_ERROR_STOP=1 -c "select pubname,tablename from pg_publication_tables where schemaname='public' and tablename in ('chat_settings','chat_messages')" > publicaciones.txt
sha256sum chat.dump publicaciones.txt inventario.txt > SHA256SUMS
sha256sum -c SHA256SUMS
