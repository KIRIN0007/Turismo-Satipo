# Pagos de Turismo Satipo

Actualizado el 2 de diciembre de 2026. Precio: S/10.00 PEN, sin periodo de suscripción definido. El equivalente en USD es una referencia histórica fechada, no una moneda de cobro.

## Flujo para visitantes

1. Iniciar sesión y abrir Premium → Yape.
2. Escanear o descargar el QR proporcionado por Lorena, o ingresar **995451667** en Yape. Comprobar que el destinatario sea **Lorena Abigail Coca Ccorpa** y el importe S/10.00.
3. Realizar la transferencia en la aplicación Yape.
4. Registrar el nombre del remitente, número de operación y fecha en Turismo Satipo. El registro se asocia a la cuenta autenticada y permanece **En revisión**.
5. Usar «Actualizar estado» para consultar el resultado. La ventana abierta también comprueba el estado cada 20 segundos.

El QR no informa a esta web si una transferencia se completó. Un número de operación enviado por una persona no acredita el ingreso por sí solo. No se solicitan la contraseña de Yape ni códigos de autorización. La web no realiza el envío de dinero.

## Revisión privada

La cuenta de Lorena autorizada tiene acceso en **Mi cuenta → Revisar pagos de Yape**. La administradora debe comprobar el ingreso directamente en su aplicación Yape, comparando operación, fecha, nombre e importe. Después elige «Confirmar ingreso y activar Premium» y confirma la revisión. También puede rechazar un registro no comprobado.

La revisión y activación se guardan en una sola transacción; registra quién revisó y cuándo. Una operación aprobada no puede activar otra cuenta. Repetir la misma aprobación es idempotente. Rechazar un registro no activa Premium ni ejecuta un reembolso. El chat no verifica pagos y no puede aprobarlos.

## Estructura y permisos

- `public/yape-payments.js` y `.css`: QR, formulario, estados y panel administrativo; textos de usuarios se muestran como texto, no HTML.
- `server/accounts.mjs`: valida sesión y origen; delega con el JWT del usuario a la función privada existente.
- `server/payments.mjs`: valida campos y resultados; fija Yape, 1000 céntimos y PEN en el servidor.
- `supabase/functions/tourism-private/handler.mjs`: permite únicamente recursos de pagos previstos, vuelve a comprobar Auth y el perfil con RLS antes de acceder al servidor.
- `db/payments.sql`: tabla de solicitudes, administradores privados y RPC con permisos exclusivos del servicio. RLS permite a cada usuario leer solo sus solicitudes; no puede insertar, aprobar ni modificar su plan directamente.

Instalación: ejecutar primero `db/setup.sql`, luego `db/payments.sql`. Registrar por separado el UUID de la cuenta administradora verificada en `private.tourism_payment_admins` desde un contexto de administración. No usar correo enviado por el navegador ni `user_metadata` como autorización. Desplegar la función Edge incluyendo `server/payments.mjs` junto con sus dependencias actuales. Las claves privilegiadas permanecen en Supabase. Render conserva su conexión privada actual.

API autenticada: `GET/POST /api/payments`, `GET /api/payments/admin`, `POST /api/payments/:id/review`. Los POST exigen mismo origen. El servidor limita el cuerpo de pagos a 8 KB; no recibe fotos de comprobantes ni datos de tarjetas. Se permiten hasta cinco referencias pendientes por persona. El registro y su revisión son privados y no se publican en GitHub.

## Tarjeta y conexión futura

Plin se retiró. La tarjeta continúa como **demostración**, con valores ficticios fijos y sin cargos. Para cobrar con tarjeta y confirmar Yape sin revisión humana hace falta una pasarela comercial configurada, con confirmación autenticada e idempotente del proveedor. No se presenta la simulación como un pago real.

La titular aceptó este flujo de QR y aprobación privada. La documentación de Yape describe la comprobación de pagos QR en su aplicación: https://www.yape.com.pe/preguntas-frecuentes/enviar-y-recibir-yapeos/31--como-hago-un-pago-con-qr .

## Comprobaciones

Pruebas de interfaz, validación e integración BFF → Edge → backend cubren cambios de cuenta, solicitudes manipuladas, aislamiento de claves y aprobación no autorizada. También se comprobaron en la base real registro pendiente, aprobación, rechazo, repetición y RLS con datos temporales dentro de una transacción revertida. No se efectuó ninguna transferencia de dinero ni se conservó un pago ficticio.
