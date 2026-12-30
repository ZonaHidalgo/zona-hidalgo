#!/usr/bin/env bash
# Solo contenedor de pruebas. Compilación Linux con las cabeceras del PostgreSQL aislado.
set -euo pipefail
[[ ${COMPOSE_PROJECT_NAME:-} =~ ^zh_prueba_[0-9]+$ ]]
db=$(docker compose -f tests/seguridad/compose.yaml ps -q db)
test -n "$db"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
if [[ -n ${ZH_SAFEUPDATE_C:-} ]]; then
  cp "$ZH_SAFEUPDATE_C" "$tmp/safeupdate.c"
else
  curl -fsS --max-time 20 https://raw.githubusercontent.com/eradman/pg-safeupdate/master/safeupdate.c -o "$tmp/safeupdate.c"
fi
echo "1351fc18b9a1e2dcc72185d349c178244458b5d9eb30007609c3d599b38aeb38  $tmp/safeupdate.c" | sha256sum -c -
docker cp "$db":/usr/local/include/postgresql/server "$tmp/server"
gcc -shared -fPIC -I"$tmp/server" "$tmp/safeupdate.c" -o "$tmp/safeupdate.so"
chmod 755 "$tmp/safeupdate.so"
docker cp "$tmp/safeupdate.so" "$db":/tmp/safeupdate.so
# Como en el gateway alojado, solo las sesiones de la API precargan la protección.
docker exec -i "$db" psql -U postgres -Xq -v ON_ERROR_STOP=1 <<'SQL'
alter role gateway set session_preload_libraries = '/tmp/safeupdate';
SQL
docker exec -i "$db" psql -U gateway -d postgres -Xq -v ON_ERROR_STOP=1 <<'SQL'
create temp table test_guardia(id int);
do $$
begin
 if current_setting('safeupdate.enabled') <> 'on' then raise exception 'Falta safeupdate'; end if;
 begin
   update test_guardia set id=1;
   raise exception 'UPDATE sin filtro aceptado';
 exception when cardinality_violation then
   if sqlerrm <> 'UPDATE requires a WHERE clause' then raise; end if;
 end;
 begin
   delete from test_guardia;
   raise exception 'DELETE sin filtro aceptado';
 exception when cardinality_violation then
   if sqlerrm <> 'DELETE requires a WHERE clause' then raise; end if;
 end;
end $$;
SQL
echo 'safeupdate activo en gateway. UPDATE y DELETE sin WHERE rechazados.'
