// Arranque exclusivo de la copia descargada, incluso si hay un host Cloud en el entorno.
delete process.env.CODEX_PREVIEW_HOST;
const { crearVista } = await import('./servidor.mjs');
const servidor = crearVista();
servidor.on('error', (error) => {
  console.error(
    error.code === 'EADDRINUSE'
      ? 'Puerto 3000 ocupado. No introduzcas claves. Cierra la otra aplicación antes de reintentar.'
      : 'No se pudo iniciar la vista privada.',
  );
  process.exitCode = 1;
});
servidor.listen(3000, '127.0.0.1', () => {
  console.log('Vista local lista. Abre http://127.0.0.1:3000/ en tu navegador.');
  console.log('Conserva esta ventana abierta. Para terminar, pulsa Ctrl+C.');
});
