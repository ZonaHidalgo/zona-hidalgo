#!/usr/bin/env bash
# Solo la pila desechable iniciada por local.sh, con GoTrue en loopback.
set -euo pipefail
[[ "$COMPOSE_PROJECT_NAME" =~ ^zh_prueba_[0-9]+$ && "$ZH_INTEGRACION" == 1 ]]
sql(){ docker compose -f tests/seguridad/compose.yaml exec -T db psql -XqAt -v ON_ERROR_STOP=1 -U postgres "$@"; }
dir=$(mktemp -d)
trap 'rm -f "$dir"/*.sql "$dir"/Emergencia/*.sql "$dir"/error; rmdir "$dir"/Emergencia "$dir"' EXIT
node supabase/operaciones/panel/generar.mjs "$dir"
leer_sql(){ cat "$dir/$1.sql"; }
rechazar(){
  if sql -c "$(cat)" >"$dir/error" 2>&1 || ! grep -Fq "$1" "$dir/error"; then
    echo "No se obtuvo el rechazo esperado para $1" >&2
    exit 1
  fi
}
# Simular una excepción al final de la transacción con todos los cambios hechos.
leer_sql 02-aplicar | sed '/^commit;$/i select 1/0;' | rechazar 'division by zero'
test "$(sql -c "select to_regnamespace('zh_privado') is null and to_regclass('public.contacto') is null
 and not exists(select from storage.buckets) and (select count(*) from pg_policies where schemaname='public')=3
 and (select count(*) from pg_publication_tables where pubname='supabase_realtime')=2
 and has_table_privilege('anon','chat_messages','INSERT') and (select encode(sha256(convert_to(jsonb_agg(to_jsonb(s) order by id)::text,'UTF8')),'hex') from public.chat_settings s)='$ZH_HUELLA_AJUSTES'")" = t
echo 'Error anterior al COMMIT revertido. Esquema, bucket, chat, RLS, grants, Realtime y huella comprobados.'
leer_sql 02-aplicar | sed "s/$ZH_HUELLA_AJUSTES/$(printf '%064d' 0)/g" | rechazar 'Estado distinto del respaldo'
test "$(sql -c "$(leer_sql 02-aplicar)")" = 'SQL_VERIFICADO|0|0|0|f'
leer_sql 02-aplicar | rechazar 'DETENER'
test "$(sql -c "$(leer_sql 03-verificar)")" = 'SQL_VERIFICADO|0|0|0|f'
echo 'Huella alterada y reaplicación rechazadas. Lote confirmado y verificado sin administradores.'
id=$(node --input-type=module <<'JS'
const r = await fetch('http://127.0.0.1:15432/admin/users', {
  method: 'POST', redirect: 'error',
  headers: {Authorization: 'Bearer ' + process.env.ZH_SERVICE, 'Content-Type':'application/json'},
  body: JSON.stringify({email:'titular@example.invalid',password:crypto.randomUUID(),email_confirm:true})
});
if (!r.ok) throw Error('GoTrue local ' + r.status);
console.log((await r.json()).id);
JS
)
[[ "$id" =~ ^[0-9a-f-]{36}$ ]]
alta(){ leer_sql 04-vincular-titular | sed "s/PEGAR_UID_AQUI/$1/"; }
alta 00000000-0000-0000-0000-000000000000 | rechazar 'única cuenta nueva'
test "$(sql -c 'select count(*) from zh_privado.administradores')" = 0
test "$(sql -c "$(alta "$id")")" = 'SQL_VERIFICADO|1|0|0|f'
alta "$id" | rechazar 'única cuenta nueva'
test "$(sql -c "set role authenticated; select public.es_editor()")" = f
echo 'UID erróneo y alta duplicada rechazados. Cuenta confirmada vinculada con MFA obligatorio, sin acceso editorial sin sesión.'
test "$(sql -c "$(leer_sql Emergencia/pausar)")" = PAUSA_OK
test "$(sql -c "set role anon; select count(*) from public.contacto")" = 0
test "$(sql -c "set role authenticated; select count(*) from public.contacto")" = 0
test "$(sql -c "$(leer_sql Emergencia/reanudar)")" = 'SQL_VERIFICADO|1|0|0|f'
test "$(sql -c "set role anon; select count(*) from public.contacto")" = 1
echo 'Pausa y reanudación verificadas. Chat cerrado y titular conservado.'
