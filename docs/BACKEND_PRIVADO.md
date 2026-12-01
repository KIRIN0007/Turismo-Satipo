# Backend privado de Turismo Satipo

La función `tourism-private` ejecuta el mismo `accountAPI` de `server/accounts.mjs` dentro de Supabase Edge Functions. Render conserva el inicio de sesión y delega las operaciones privadas usando el JWT de la sesión. Las claves privadas quedan en las variables autoinyectadas de Supabase; no se copian a Render ni al navegador.

## Contrato HTTP

URL: `https://<proyecto>.supabase.co/functions/v1/tourism-private`.

| Método | Consulta | Acción |
| --- | --- | --- |
| PATCH | `?resource=profile` | Guardar mascota, nombre, tema o voz |
| GET | `?resource=memories` | Leer recuerdos propios y enlaces temporales |
| POST | `?resource=memories` | Guardar una fotografía JPEG y GPS dentro de Satipo |
| DELETE | `?resource=memories&id=<UUID>` | Eliminar un recuerdo propio |

Todas requieren `Authorization: Bearer <JWT de usuario>`. Los cuerpos PATCH y POST son los mismos JSON que recibe la API de Render. No hay endpoints de administración, registro, pagos o cambio de Premium en esta función. No se aceptan rutas adicionales ni parámetros de identidad, URL, destino o claves externas. Se ignoran cookies, `apikey`, Origin y otros headers recibidos: la solicitud interna se construye únicamente con el JWT validable y variables del runtime.

Antes de cada operación, el core consulta Auth GetUser y el perfil usando el JWT y la clave pública bajo RLS del propietario. Después, el mismo core vuelve a autenticar la operación; los RPC y Storage usan la clave interna del servicio con el propietario obtenido de Auth. Las verificaciones de Premium, catálogo de mascotas, titularidad del recuerdo, límites del JPEG y geocerca se mantienen en el core. El GeoJSON se importa estáticamente y se pasa como `SATIPO_GEOGRAPHY`, sin lectura de archivos en el runtime.

El wrapper limita el cuerpo a 3 MiB mientras lo lee. El core limita cada imagen a 2 MiB y valida su formato. No se leen cuerpos antes de verificar la cuenta. Los errores del proveedor no exponen sus detalles ni variables. Las respuestas son JSON `Cache-Control: no-store`, sin `Set-Cookie` ni cabeceras CORS. El wrapper no renueva sesiones: un JWT vencido devuelve 401 y Render debe manejar su sesión habitual.

## Configuración y publicación

`index.ts` lee exclusivamente `SUPABASE_URL` y las claves autoinyectadas: `SUPABASE_PUBLISHABLE_KEYS` y `SUPABASE_SECRET_KEYS` (diccionarios JSON, clave `default`), sus variantes singulares si existen, o los valores legacy `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY`. No lee la URL de delegación de Render y no puede delegar de vuelta a sí mismo.

Publicar la función con `verify_jwt: false` según el contrato de esta integración: el handler valida siempre mediante Auth GetUser y RLS, y rechaza JWT de claves de API. Desactivar la comprobación de la plataforma no reemplaza esta autenticación. La documentación actual también admite y recomienda la validación de plataforma con JWT de usuario; aquí se conserva la validación propia explícita y cerrada ante fallos. Al desplegar con API/MCP deben incluirse los imports locales `handler.mjs`, `server/accounts.mjs` y `public/data/satipo-geography.json` en el grafo de archivos. No hace falta exportar ni copiar secretos.

Render usa `SUPABASE_PRIVATE_FUNCTION_URL` con la URL fija anterior. Su BFF mantiene la validación de origen, toma el JWT de la cookie HttpOnly del usuario y envía solo `Authorization` y el JSON permitido. No expone tokens en las respuestas. Una prueba funcional debe confirmar tanto la lectura del perfil como cada operación privada con una cuenta propia; los tests locales no sustituyen esa comprobación publicada.

## Pruebas locales y fuentes

`node --test tests/tourism-private.test.mjs` ejecuta el core real contra un proveedor HTTP simulado: GetUser, SELECT de perfil del propietario y operaciones privadas están comprobados; no se sustituye la autenticación del core. También cubre rutas, cookies externas, JWT inválidos, límites del cuerpo, ausencia de CORS/cookies de respuesta y claves modernas/legacy.

Compatibilidad comprobada: [dependencias de Edge Functions](https://supabase.com/docs/guides/functions/dependencies), [variables autoinyectadas](https://supabase.com/docs/guides/functions/secrets), [headers y autenticación](https://supabase.com/docs/guides/functions/auth-headers), [módulos e imports JSON de Deno](https://docs.deno.com/runtime/fundamentals/modules/) y [Node en Deno](https://docs.deno.com/runtime/fundamentals/node/). `accounts.mjs` importa `Buffer` explícitamente desde `node:buffer`; `node:crypto` y `node:fs/promises` son compatibles, aunque la geocerca Edge se suministra por import estático. No se necesita un shim global ni paquetes adicionales.
