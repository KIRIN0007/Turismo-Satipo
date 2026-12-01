# Cuentas y recuerdos de Turismo Satipo

El servidor utiliza Supabase Auth, PostgreSQL y un depósito privado de imágenes. No se guardan contraseñas en el aplicativo. La clave de servicio se usa exclusivamente en el servidor y nunca se incluye en `/api/account` ni en el código público.

## Configuración

Aplicar `db/setup.sql` en el proyecto dedicado. Configurar `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`) y `SUPABASE_SECRET_KEY` (`sb_secret_…`) como variables del servidor. La clave secreta se guarda exclusivamente como variable privada del servicio. Como compatibilidad, si falta una variable moderna se usa `SUPABASE_ANON_KEY` o `SUPABASE_SERVICE_ROLE_KEY`, respectivamente. Cuando existen ambas, tiene prioridad la moderna; puede migrarse cada clave por separado.

Todas las solicitudes a Supabase llevan la clave de aplicación en `apikey`. Las claves modernas no son JWT y nunca van en `Authorization: Bearer`. Ese encabezado contiene el JWT de la sesión al validar al usuario; en la compatibilidad legacy también se utiliza para las antiguas claves JWT. El perfil, el RPC y el almacenamiento privado utilizan la clave privilegiada solo después de validar al usuario y su autorización. La API del aplicativo no exporta claves de configuración. Fuente: [Supabase, claves API](https://supabase.com/docs/guides/api/api-keys).

`PUBLIC_URL` fija la dirección pública utilizada en los correos de registro; si falta se usa el origen de la petición. Añadir ese dominio HTTPS a los redirect URLs permitidos por Supabase Auth. No desactivar la confirmación de correo para simular registros completos.

El servidor sirve `accountAPI(request, env)` desde `server/accounts.mjs`. Al reenviar respuestas hay que conservar todos los encabezados de `Set-Cookie`; el módulo usa una única cookie de sesión `ts_session`, `HttpOnly`, `SameSite=Lax`, `Path=/` y `Secure` en producción/HTTPS. La cookie dura como máximo 30 días; en cada petición se comprueba el token mediante Supabase Get User. Un token inválido puede renovarse con el refresh token, y si no se puede renovar se elimina la cookie. Ningún token de sesión se devuelve en JSON al navegador.

## Contrato HTTP

- `GET /api/account`: `{ configured, user: {id,email} | null, profile | null }`. Perfil con `id`, `display_name`, `pet_id`, `pet_name`, `theme`, `voice`, `is_premium`.
- `POST /api/account/signup`: `{email,password,displayName}`. Devuelve sesión o HTTP 202 con `confirmationRequired: true`. El enlace del correo debe enviar los tokens a `/api/account/confirm` antes de retirarlos de la URL.
- `POST /api/account/signin`: `{email,password}`. Devuelve usuario/perfil y cookie; errores de credenciales no distinguen si existe la cuenta.
- `POST /api/account/confirm`: `{accessToken,refreshToken}`. Valida con Supabase antes de emitir la cookie.
- `POST /api/account/signout`: elimina sesión local y solicita revocación de la sesión en Auth.
- `PATCH /api/account/profile`: `{petId?,petName?,theme?,voice?}`. Devuelve `{profile}`. Se rechazan campos desconocidos, incluido `is_premium`.
- `GET /api/memories`: `{memories:[{id,lat,lng,accuracy,district,placeId,caption,createdAt,imageUrl}]}`. Máximo 200 registros recientes; `imageUrl` es temporal, 15 minutos.
- `POST /api/memories`: `{image,lat,lng,accuracy,district?,placeId?,caption?}`. Requiere Premium confirmado en la BD y una imagen JPEG base64 de hasta 2 MB. Devuelve `{memory}`.
- `DELETE /api/memories?id=<uuid>` o `/api/memories/<uuid>`: exige propiedad de la fila y elimina primero el objeto privado.
- `GET /api/payments/options`: ofrece tarjeta, PayPal y Plin como `available:false` hasta configurar precio y comercio. No existe una ruta pública para activar Premium y ningún método seleccionado concede privilegios.

Las operaciones de escritura exigen `Origin` exactamente igual al origen del aplicativo. Hay límites de tamaño de mensajes y de intentos de autenticación; los errores no muestran cuerpos privados del proveedor.

## Reglas que también aplica PostgreSQL

El plan básico elige una mascota una sola vez entre `squirrel`, `gallito`, `toucan` y `coati`. La función `update_tourism_profile` bloquea la fila durante el cambio para evitar dos elecciones iniciales concurrentes. Premium permite cambiar mascota, nombre, tema y voz. Los temas son `selva`, `lavanda`, `rosa`, `oceano` y `atardecer`.

Las tablas tienen RLS y las cuentas autenticadas solo pueden leer sus propias filas. Las escrituras se realizan desde el servidor validado. El RPC es `SECURITY INVOKER` y solo tiene EXECUTE para `service_role`. El trigger de registro vive en el esquema privado, con ruta de búsqueda vacía. Ningún dato editable de `user_metadata` determina Premium.

## Ubicación y privacidad

La geocerca carga polígonos reales GeoJSON WGS84 desde `public/data/satipo-geography.json`. Comprueba Polygon/MultiPolygon y excluye huecos; si faltan los datos se rechaza la captura. El distrito se determina en el servidor y se rechaza una selección que no coincida. La precisión GPS debe ser de 200 metros o mejor. Esto valida la posición enviada, pero un navegador puede falsear datos GPS: no equivale a una prueba antifraude de presencia física.

Para pruebas aisladas puede pasarse `env.SATIPO_GEOFENCE(lat,lng)` que devuelva `{inside:true,district:'Satipo'}`. Esta función nunca procede de una petición del usuario. Las imágenes no son públicas; sus URL firmadas son temporales y no deben compartirse con otras personas.

Antes de habilitar cobros se necesitan precio, moneda, cuentas del comercio, verificación del proveedor y un proceso de cancelación/devolución. El estado premium debe establecerse a partir de una confirmación auténtica de pago, nunca desde un botón o bandera del navegador.
