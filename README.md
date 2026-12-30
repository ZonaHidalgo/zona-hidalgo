# Zona Hidalgo Radio 2.0

Plataforma editorial de Tepeapulco, Hidalgo. El equipo necesita publicar coberturas sin editar HTML, dirigir al público a YouTube y mantener disponible la radio. La portada se genera con Astro. El propietario administra desde el navegador las coberturas, agenda, videos, programación, equipo, patrocinadores y contacto.

**Candidata en revisión.** [Resultados del panel](docs/validacion-panel-fase-6.md) · [Activación a distancia](docs/activacion-remota.md) · [Caso técnico sujeto a permiso](docs/portafolio.md). La versión pública sigue en mantenimiento. [Control de entrega](docs/entrega-fase-6.md) · [Manual ilustrado](docs/manual-panel.md) · [Auditoría](docs/auditoria-rc.md) · [Mantenimiento](docs/mantenimiento.md) · [Contribuciones](CONTRIBUTING.md)

## Arquitectura

```mermaid
flowchart LR
  G[GitHub Actions manual] -->|dist| P[GitHub Pages]
  P --> V[Visitante]
  P --> E[Panel del propietario]
  E -->|PKCE y TOTP| A[Supabase Auth]
  A -->|Correo de recuperación| S[SMTP]
  V -->|Lectura pública| R[PostgREST y RLS]
  E -->|JWT de usuario| R
  R --> D[(PostgreSQL)]
  V -->|Foto publicada| M[Edge Function medios]
  E -->|Sesión y MFA| M
  M --> A
  M --> R
  M --> B[Storage privado]
  V --> T[YouTube y radio]
```

Astro y TypeScript producen HTML estático, CSS con Tailwind y scripts del navegador. Los contenidos dinámicos requieren JavaScript y acceso a Supabase. Las coberturas usan enlaces por identificador y un máximo de dos WebP. La radio abre el destino externo. El diseño incluye navegación por teclado, pantalla de carga y temporada automática según la hora de Ciudad de México. La experiencia degradada evita volver a mostrar datos retirados.

El propietario usa el panel HTTPS y su cuenta ya vinculada. El operador puede ensayar el recorrido en Linux con `npm run test:remoto`, sin enviar correos externos. El registro de claves modernas para la entrega, la plantilla de correo y las copias se describen en [mantenimiento](docs/mantenimiento.md#cierre-de-validación).

## Arranque en Windows

Se necesitan Git, PowerShell, Node.js 24 y acceso a los registros oficiales. Para una primera copia usa una carpeta nueva.

```powershell
git clone --branch test/panel-local-fase-6 https://github.com/ZonaHidalgo/zona-hidalgo.git ZonaHidalgo-Fase6
Set-Location .\ZonaHidalgo-Fase6
```

Si ya tienes la carpeta, detén el servidor con Ctrl+C. En una nueva ventana usa este bloque. Revisa que la revisión coincida con la entrega antes de ejecutar el asistente.

```powershell
$dir = (Read-Host 'Ruta completa de ZonaHidalgo-Fase6').Trim('"')
Set-Location -LiteralPath $dir -ErrorAction Stop
if ((git branch --show-current) -ne 'test/panel-local-fase-6' -or (git status --porcelain)) { throw 'Comprueba rama y cambios locales' }
git pull --ff-only origin test/panel-local-fase-6
if ($LASTEXITCODE) { throw 'No se pudo actualizar' }
git rev-parse HEAD
```

```powershell
node scripts/panel-windows.mjs
```

El asistente usa Node 24.24.0 de la instalación local o descarga el ZIP oficial para x64 o ARM64 en una carpeta temporal nueva. Comprueba SHA-256 antes de extraerlo. Solo cambia el entorno de ese proceso, reinstala las dependencias de proyecto con el lockfile y abre el servidor en la interfaz local. No modifica la política de PowerShell. Si ya tienes esa versión y las dependencias instaladas, basta `npm.cmd run panel:local`.

- Practica sin credenciales en `http://127.0.0.1:3000/demo/`. Los contenidos son ejemplos de navegador.
- Para el ensayo autorizado entra en `http://127.0.0.1:3000/`, indica la clave publicable y abre el panel. Las operaciones del panel conectado afectan a datos reales. El puente local solo admite GET de fotografías publicadas con las claves públicas. Cierra sesión, desconecta la vista y detén el servidor al terminar.

## Desarrollo reproducible

Usa la versión de `.nvmrc` y su npm. En PowerShell escribe `npm.cmd` en lugar de `npm` si la ejecución de scripts está restringida.

```sh
npm ci --ignore-scripts --include=optional
npm run check:cadena
npm run check
npm test
npm run build
node node_modules/playwright/cli.js install chromium
npm run test:e2e
```

| Comando | Alcance |
| --- | --- |
| `npm run dev`, `npm run preview` | Desarrollo y revisión del build en la ruta /zona-hidalgo/. Mantener en loopback |
| `npm run panel:local` | Crea dist-privada y sirve el conector y la demo |
| `npm run titular:alta`, `npm run titular:verificar` | Preparan SQL local verificado para el operador. No crean cuentas ni ejecutan consultas |
| `npm run test:claves`, `npm run test:demo` | Clave moderna con red interceptada y recorrido del panel simulado |
| `npm run test:panel`, `npm run test:directorio`, `npm run test:titular` | Servicios efímeros con Bash, Docker Compose, Deno y Chromium en Linux |
| `npm run test:prepublicacion`, `npm run test:reversion-pages` | Medios y retorno de correo en aislamiento, cambio de artefactos y recuperación |
| `npm audit`, `npm audit signatures` | Avisos del registro, firmas y procedencia cuando hay acceso a los metadatos |
| `npm run build:entrega` | Genera y comprueba dist. No despliega |
| `node scripts/capacidad.mjs`, `npm run` | Escenarios de consumo y listado completo de tareas |

La compilación sin variables sirve para la variante estática. Para una entrega conectada en modo de compatibilidad, exportar en el proceso de compilación las dos variables **públicas** indicadas en [.env.example](.env.example). La primera identifica al cliente web y la segunda es la clave legacy anon del mismo proyecto para el gateway de medios. El verificador de entrega lee el entorno del proceso. Una variable de Astro por sí sola en un archivo local no basta. Nunca usar credenciales privadas o tokens de sesión. No publicar compilaciones de pruebas.

## Organización

| Ruta | Responsabilidad |
| --- | --- |
| src/pages, src/components, src/styles | Dos entradas Astro, componentes de portada y estilos del sitio y panel |
| src/content.config.ts, src/content, src/assets, public | Colecciones, originales aprobados y licencia de la tipografía Archivo |
| src/lib, src/scripts | Calendario, validadores compartidos, lectura pública, efectos y navegación |
| src/admin | Acceso, seguridad, formularios y adaptadores de datos tipados por módulo |
| supabase/migrations, supabase/functions, supabase/operaciones | Esquema versionado, medios y operaciones de recuperación |
| scripts, tests | Automatización, unidades, navegador, demo e integración aislada |
| .github/workflows, docs | Verificación, entrega controlada y guías |
| mantenimiento y recursos históricos de raíz | Material conservado fuera de la nueva publicación |

## Seguridad, publicación y recuperación

El registro debe permanecer cerrado. Las reglas de fila, los permisos por columna y la comprobación de sesión y segundo factor limitan la edición. La función valida WebP y versión antes de usar Storage privado. CSP restringe scripts y conexiones. La clave publicable no confiere acceso editorial.

GitHub Pages sirve la base `/zona-hidalgo/`. Solo tras aprobación, usar el flujo manual de la revisión exacta de main para publicar exclusivamente dist. Para volver a mantenimiento elegir **mantenimiento** en el mismo flujo. Antes de intervenir, guardar por separado PostgreSQL y los objetos privados en almacenamiento cifrado y probar la restauración en aislamiento. La reversión web deja esos datos intactos.

Consultar el [procedimiento de publicación](docs/entrega-fase-6.md), las [pruebas de restauración](docs/fase-5.md#respaldo-y-recuperación) y la [historia de integración](docs/fase-6.md). Se mantienen los créditos, la marca y la licencia de Archivo. El uso en portafolio requiere permiso previo del propietario.
