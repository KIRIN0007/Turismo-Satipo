# Turismo Satipo

Guía turística del grupo basada en las 13 páginas del Boletín Turístico 2025 y el proyecto `tutor_idiomas` entregado por la usuaria: ocho recorridos distritales, 60 paradas, itinerarios, asistente cultural y recuerdos de viaje. Esta versión conserva las mejoras del grupo del repositorio [TRABAJO-GRUPAL](https://github.com/asax3374-sys/TRABAJO-GRUPAL), sus logotipos, la ardilla y los materiales de consulta. El repositorio de esta nueva versión es [KIRIN0007/Turismo-Satipo](https://github.com/KIRIN0007/Turismo-Satipo).

Publicación: [Turismo Satipo](https://turismo-satipo.onrender.com). Las cuentas requieren completar la configuración de Supabase del servicio descrita más abajo.

## Funciones y planes

| Función | Básico / visita sin pagar | Premium |
|---|---|---|
| Explorar ocho rutas y 60 paradas del boletín | Incluido | Incluido |
| Ver las 13 páginas y descargar el PDF original | Incluido | Incluido |
| Preparar itinerarios y abrir tramos en Google Maps | Incluido | Incluido |
| Descargar itinerario de texto y guardar la guía pública sin conexión | Incluido | Incluido |
| Consultar el asistente y dictar preguntas, según navegador | Incluido | Incluido |
| Español e inglés; expresiones documentadas en asháninka y quechua | Incluido, con los límites lingüísticos indicados | Mismo alcance lingüístico |
| Guardar, eliminar y exportar fotos locales con ubicación | En este dispositivo | En este dispositivo |
| Editar y exportar una copia local de los textos de portada | Incluido | Incluido |
| Registrar cuenta y recuperar preferencias en otro equipo | Incluido | Incluido |
| Elegir ardilla, gallito de las rocas, tucán, coatí o capibara animados | Primera elección permanente al crear la cuenta | Puede cambiarse |
| Cambiar el nombre de la mascota | Nombre inicial del catálogo | Personalizable |
| Elegir paleta selva, lavanda, rosa, océano o atardecer | Paleta selva | Personalizable |
| Elegir una voz para las respuestas | Voz automática disponible | Voces instaladas en el navegador |
| Cámara en vivo dentro de la web y recuerdos privados en la cuenta | No incluido | Foto, GPS y distrito, con acceso entre dispositivos |
| Grabar una pregunta, revisar su transcripción y enviarla al chatbot | Dictado sencillo | Panel de grabación y revisión, según soporte del navegador |

**Importe mostrado: S/ 10 (PEN), sin periodo de suscripción definido.** Equivalencia orientativa: **US$ 2.89**, calculada con S/ 3.465 por dólar, tipo de cambio venta del 27 de noviembre de 2026, último dato válido consultado de la [serie PD04640PD del BCRP](https://estadisticas.bcrp.gob.pe/estadisticas/series/diarias/PD04640PD/html). El pago sigue siendo en soles; esta referencia fechada no fija el tipo de cambio de una operación bancaria.

Tarjeta ofrece una demostración que no recibe datos reales ni realiza cargos. Yape muestra el número **995451667** para pago manual con verificación posterior. Plin no está disponible. El estado inicial es «Pago por realizar»; no hay cobros automáticos. Seleccionar un método no activa Premium. La condición Premium procede de la base de datos validada por el servidor; el navegador no puede concedérsela.

La primera mascota básica se guarda con una operación atómica en PostgreSQL. Las preferencias y los recuerdos privados requieren iniciar sesión; guardar la guía pública permite consultar el material ya descargado cuando no hay internet.

El catálogo conserva la ardilla y reúne **cinco mascotas**. La capibara usa el identificador `capybara` y el nombre inicial **Rumi**. El estudio de [fauna de Satipo del IIAP](https://www.iiap.gob.pe/Archivos/publicaciones/Publicacion_1502.pdf) documenta al ronsoco, registrado como *Hydrochaeris hydrochaeris*, en el bosque de ribera de Río Tambo. Es una referencia para el personaje ilustrado, sin garantía de avistamiento.

## Ejecutar en una computadora

Se necesita **Node.js 22 o posterior**. El servidor utiliza bibliotecas nativas y no necesita `npm install`.

1. Descarga o clona el repositorio y abre una terminal en su carpeta.
2. Copia `.env.example` a `.env` y completa solo las variables de los servicios que usarás. No publiques ese archivo.
3. Ejecuta `npm start`.
4. Abre [http://localhost:10000](http://localhost:10000). Si cambias `PORT`, usa el puerto correspondiente.
5. Mantén abierta la terminal. `Ctrl+C` detiene el servidor.

No abras `public/guide.html` como archivo suelto: las rutas de la API necesitan el servidor. Para usar cámara, micrófono y GPS desde un celular, utiliza la publicación HTTPS. Los navegadores pueden bloquear estas funciones en una dirección de red local con HTTP. En el mismo equipo, `localhost` admite los permisos que permita el navegador.

## Cuentas, datos y variables privadas

Aplica [db/setup.sql](db/setup.sql) en un proyecto dedicado de Supabase. Crea perfiles, reglas RLS, la elección atómica de mascota, los registros de recuerdos y el depósito privado `recuerdos`. Configura en el servidor:

En una base existente con cuatro mascotas, aplica [db/migrations/20261201_add_capybara.sql](db/migrations/20261201_add_capybara.sql): amplía la restricción de mascotas y el RPC, conserva la primera elección básica y no modifica usuarios ni estados Premium.

| Variable | Utilidad |
|---|---|
| `PORT` | Puerto HTTP; por defecto, `10000`. |
| `GEMINI_API_KEY` | Clave privada de Gemini para preguntas que requieren generación. |
| `GEMINI_MODEL` | Modelo habilitado en la cuenta; predeterminado `gemini-3.5-flash-lite`. |
| `SUPABASE_URL` | Dirección del proyecto dedicado de Supabase. |
| `SUPABASE_PUBLISHABLE_KEY` | Clave moderna `sb_publishable_…` usada por el servidor para Auth y la lectura del propio perfil con RLS. |
| `SUPABASE_PRIVATE_FUNCTION_URL` | Backend privado autenticado del mismo proyecto, en `/functions/v1/tourism-private`. Habilita preferencias y fotos sin copiar una clave privilegiada a Render. |
| `SUPABASE_SECRET_KEY` | Clave moderna privilegiada `sb_secret_…`, exclusivamente en el servidor. Nunca va en archivos públicos. |
| `SUPABASE_ANON_KEY` | Compatibilidad legacy cuando falta `SUPABASE_PUBLISHABLE_KEY`. |
| `SUPABASE_SERVICE_ROLE_KEY` | Compatibilidad legacy cuando falta `SUPABASE_SECRET_KEY`; exclusivamente en el servidor. |

El registro y el inicio de sesión requieren la URL y la clave pública. La consulta del perfil utiliza la sesión del usuario y RLS. Para cambiar mascota/preferencias y gestionar fotografías privadas, configura el [backend privado de Supabase](docs/BACKEND_PRIVADO.md) o una clave privada local. El backend valida nuevamente la sesión y utiliza sus credenciales internas exclusivamente dentro de Supabase. Cuando está configurado tiene prioridad sobre la clave privada local. Si faltan ambos, esas funciones se indican como pendientes, sin bloquear el acceso a la cuenta. La confirmación por correo de Supabase se conserva.
| `PUBLIC_URL` | Origen de la web, utilizado para el enlace de confirmación del correo. |

El modelo predeterminado `gemini-3.5-flash-lite` corresponde al código estable de la [documentación oficial de Google](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite), verificada el 1 de diciembre de 2026. `GEMINI_MODEL` permite seleccionar otro modelo habilitado en la cuenta.

Se prefieren las claves modernas de Supabase. Cada petición lleva `apikey`; `Authorization: Bearer` se reserva para el token del usuario o una clave JWT legacy. Las claves modernas no son JWT y no se envían como bearer, según la [documentación oficial de claves API](https://supabase.com/docs/guides/api/api-keys). Esta aplicación conserva ambas claves configuradas en el servidor y no las devuelve en su API pública.

Mantén la confirmación de correo en Supabase Auth. En la configuración de URLs, añade el origen de producción y la dirección local que se utilizará a las redirecciones permitidas. `PUBLIC_URL` debe corresponder al entorno que envía el correo. Al regresar del enlace, la web entrega los tokens de confirmación a su servidor, retira el fragmento de la dirección y recibe una cookie `HttpOnly`. Si la configuración de cuentas falta, la guía pública continúa disponible y el registro se identifica como pendiente de conexión.

En Render, guarda las claves como variables privadas y define `PUBLIC_URL` con la URL HTTPS definitiva. El ZIP original de `tutor_idiomas`, sus archivos `.env` y las credenciales de otras cuentas no se copian al repositorio. La configuración y el contrato de la API están en [docs/CUENTAS.md](docs/CUENTAS.md). El importe informativo es S/ 10 (PEN). Antes de habilitar cobros automáticos se necesitan credenciales comerciales, confirmación auténtica del proveedor y un proceso de cancelación. La verificación manual de Yape tampoco se sustituye con una selección del navegador.

## Estructura

- `public/guide.html`, `style.css`, `color.css` y `journey.css`: interfaz, boletín, planes y cuenta.
- `public/app.js`: rutas del boletín, itinerarios, edición local y fotos en IndexedDB.
- `public/pets.js`, `mascot.js` y `membership.js`: ilustraciones animadas, acompañantes y preferencias de cuenta.
- `public/journey-map.js`, `journey-map.css` y `public/data/satipo-geography.json`: mapa distrital y recuerdos privados.
- `public/assistant.js` y `voice-recorder.js`: conversación, lectura, dictado y revisión de preguntas grabadas.
- `server.mjs`: servidor HTTP. `server/accounts.mjs`: Auth, perfiles, permisos, recuerdos privados y estado de pagos.
- `server/assistant.mjs`: asistente listo para Node, incluidas las mejoras del grupo. `lib/`: fuentes del asistente; revisar su correspondencia antes de recompilar para conservar esas mejoras.
- `db/setup.sql`: esquema y permisos de Supabase. `data/`: material turístico y lingüístico sin credenciales. `tests/`: pruebas del asistente, idiomas y cuentas.
- `public/sw.js`: descarga explícita de recursos públicos para consulta sin conexión. La sesión y las respuestas privadas de la API no forman parte de esa descarga.

## Alcance y límites

El asistente usa el boletín, referencias lingüísticas y Google Gemini cuando hace falta generar una respuesta. El banco de ejemplos y las reglas de consulta no equivalen a entrenar o ajustar los pesos de un modelo. El material multilingüe contiene 166 ejemplos de referencia; las variantes de asháninka, el quechua sureño y las traducciones extensas conservan fuentes y necesitan revisión de hablantes. Las voces instaladas no garantizan pronunciación validada de lenguas originarias. Consulta [IDIOMAS.md](IDIOMAS.md) e [INVESTIGACION.md](INVESTIGACION.md).

Los fallos temporales de IA pueden producir una respuesta de referencia o respaldo claramente identificada. La generación necesita internet y una clave válida; la recuperación del banco disponible funciona con el servidor local. Los navegadores varían en soporte de grabación, dictado y síntesis de voz. Una grabación no implica una traducción automática certificada.

La cartografía tiene los **nueve distritos** de Satipo, incluido Vizcatán del Ene, que no tiene recorrido en el catálogo de ocho rutas del boletín. Procede de INEI, capa `Distrito_INEI` publicada por SERFOR. Son límites censales referenciales: no sirven para deslindes ni decisiones legales. Los rótulos distritales son puntos interiores derivados, no capitales ni atractivos. Conserva atribuciones y consulta [docs/GEOGRAFIA.md](docs/GEOGRAFIA.md).

El boletín proporciona nombres de paradas, sin coordenadas verificadas. Google Maps realiza búsquedas por nombre; cafeterías y desayunos genéricos requieren seleccionar un establecimiento concreto. Vincular una foto a una parada no certifica una visita. Los recuerdos privados validan el GPS enviado contra los polígonos y requieren precisión de 200 metros o mejor, pero el navegador puede falsear sus coordenadas. No se utiliza el GPS antiguo de una fotografía.

El itinerario descargado contiene texto y enlaces, sin trazado GPX ni navegación garantizada sin señal. El mapa base, las rutas de Google Maps, las cuentas y la IA necesitan sus propias conexiones o descargas. Río Tambo incluye transporte fluvial que Google Maps no sustituye. Confirma horarios, contactos, precios, accesos y condiciones con operadores locales.

Las fotos locales y ediciones se conservan en ese navegador: borrarlo puede eliminarlas. Los recuerdos de cuenta están en un depósito privado; sus enlaces firmados duran 15 minutos. El propietario puede eliminarlos desde su galería. No hay galería pública ni panel de administración compartido.

Las páginas originales del boletín se conservan para consulta. Algunas imágenes de portada se restauraron con IA y se identifican como tales; no son fotografías documentales nuevas. La procedencia está en [IMAGENES.md](IMAGENES.md). Los animales son personajes ilustrados y no garantizan avistamientos en una ruta.

## Verificación

Ejecuta `npm test` para las pruebas configuradas del asistente y material multilingüe. La suite de cuentas puede ejecutarse directamente con `node --test tests/accounts.test.mjs`; comprueba sesión, permisos básicos/Premium, propiedad de recuerdos, origen de solicitudes, fotos y geocerca con un proveedor simulado. Las pruebas aisladas no reemplazan comprobar el correo real, permisos de cámara/GPS ni la configuración de producción.


Actualización 02/12/2026: Yape incorpora QR, registro privado de operaciones y revisión por la administradora. La aprobación del ingreso activa Premium mediante una transacción de base de datos. Consulta `docs/PAGOS-YAPE.md`. Las fichas del catálogo y del chat abren información, mapa y rutas; consulta `docs/LUGARES-Y-RUTAS.md`.
