# Borrador de caso técnico para portafolio

**Uso sujeto a autorización del propietario.** No reutilizar marca, fotografías, datos, enlaces operativos, capturas ni testimonios sin permiso. Este borrador describe únicamente el trabajo técnico.

## De sitio de radio a plataforma editorial autoadministrable

Una estación regional necesitaba difundir sus coberturas y videos, mantener accesible su transmisión y actualizar la programación desde un teléfono. Cada corrección editorial debía poder hacerse sin intervenir en el código. El presupuesto adicional era cero.

La solución combina una portada estática con Astro y TypeScript, administración en el navegador y un backend administrado de Supabase. La separación permite conservar la información esencial durante una interrupción. Los videos permanecen en YouTube. Una cobertura admite dos fotografías optimizadas a WebP. La función de medios consulta permisos y versiones antes de entregar una imagen de un bucket privado.

Las decisiones de ingeniería incluyen acceso individual con segundo factor, controles por fila y columna, recuperación mediante correo y PKCE, instalación reproducible y reversión de la web sin restaurar la base. La automatización prepara el entorno local, comprueba la integridad de las plantillas SQL y restringe el artefacto publicable. La publicación requiere una revisión explícita.

La candidata superó pruebas unitarias, recorridos de navegador, pruebas de permisos con servicios desechables y una vuelta local a la portada estable. Se ensayó además la activación a distancia y la administración de dos fotografías en borrador desde un navegador móvil simulado. Las mediciones corresponden a laboratorio. El operador confirmó la recepción de correo y un borrador en el servicio alojado. GitHub Actions verificó por HTTPS la integridad del panel temporal. El cierre de QA, el acceso del titular y la publicación final siguen pendientes. El alojamiento estático limita las cabeceras HTTP y las vistas sociales por cobertura. El consumo de transferencia depende de las fotografías vistas. No hay resultados de tráfico, negocio ni impacto comercial verificables.
