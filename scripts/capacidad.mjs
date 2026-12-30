// Cuerpos HTTP sin compresión. Una visita equivale a una portada hasta la galería.
// Medidas locales de tests/seguridad/consumo.mjs y escenarios conservadores, sin CDN.
const gb = (n) => (n / 1e9).toFixed(6);
console.log(
  'escenario,visitas,pages_movil_GB,pages_escritorio_GB,consultas_portada,invocaciones,api_GB,fotos_GB,supabase_sin_cache_GB,supabase_cache_CDN_GB,porcentaje_sin_cache,externos_automaticos_prueba_GB',
);
for (const [escenario, json, fotos, kib] of [
  ['semilla', 1395, 0, 0],
  ['moderado', 20000, 2, 100],
  ['intenso', 20000, 9, 180],
]) {
  for (const v of [1000, 5000, 10000]) {
    const media = v * fotos * kib * 1024,
      api = v * json;
    console.log(
      [
        escenario,
        v,
        gb(v * 568437),
        gb(v * 621695),
        v * 4,
        v * fotos,
        gb(api),
        gb(media),
        gb(api + media),
        0,
        ((api + media) / 5e7).toFixed(2),
        0,
      ].join(','),
    );
  }
}
