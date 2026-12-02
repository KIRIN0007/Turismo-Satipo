# Fichas, mapa y rutas

Actualizado el 2 de diciembre de 2026.

Cada parada del catálogo abre una ficha visible con información, fuente, «Mostrar en el mapa», «Ver ruta» y alternativa en Google Maps. El chatbot reconoce nombres del catálogo y añade hasta tres tarjetas enlazadas. Una misma parada repetida en varios recorridos aparece una vez en la respuesta. Se conservan los 60 identificadores anteriores para no alterar recuerdos e itinerarios.

`public/data/place-details.json` añade 12 fichas investigadas y ocho recursos con coordenadas documentadas. Los puntos históricos se identifican en su fuente y no garantizan que sean accesos vehiculares actuales. Las paradas genéricas, como desayunos o cafeterías sin establecimiento identificado, conservan la búsqueda por nombre. No se convierten centros de distritos en ubicaciones de atractivos.

«Mostrar en mapa» sitúa un marcador cuando hay un punto documentado; en otro caso resalta la zona y explica que el punto exacto está por confirmar. «Ver ruta» abre el aviso de ubicación. El GPS solo se solicita al pulsar «Usar mi ubicación y trazar ruta». No se usa la ubicación de las fotos privadas como origen de navegación.

El servidor `/api/routes` resuelve el destino por ID de su catálogo, envía coordenadas a OSRM/FOSSGIS y devuelve una línea real de carretera, distancia y duración orientativas. El mapa avisa si el inicio o final queda alejado de la vía calculada. Los senderos, accesos a cataratas y trayectos fluviales deben comprobarse localmente. Google Maps puede buscar el destino y ofrecer navegación mediante su propia aplicación.

## Componentes

- `public/place-catalog.js`: catálogo compartido, alias, coincidencias de nombres y enlaces Google Maps.
- `public/journey-map.js` y `.css`: ficha lateral, marcadores, consentimiento, línea y resumen; mantiene las funciones de cámara y recuerdos.
- `public/assistant.js` y `chat-places.css`: tarjetas y acciones de los lugares mencionados.
- `server/routes.mjs`: proveedor fijo, origen de solicitud comprobado, validación de coordenadas y geometría, límites de tamaño, caché breve en memoria y control de frecuencia.

API interna de interfaz: `TurismoPlaces.ready`, `open(id)`, `showOnMap(id)`, `route(id)`. Esta última abre el consentimiento y no activa el GPS por sí misma.

## Conexión, privacidad y límites

Se requiere internet para calcular rutas y cargar mapas. El itinerario de texto descargado no equivale a navegación sin conexión. El aviso indica que se enviarán las coordenadas al proveedor; este publica su política sobre registros. El servidor de la aplicación conserva resultados en memoria durante dos minutos, con un máximo de 128 entradas, para reducir consultas; no escribe un historial de ubicación en la base de datos. No reenvía cookies, claves ni JWT al proveedor de rutas.

Se limita el proveedor público a una consulta cada 1.1 segundos en esta instancia y a 15 solicitudes por minuto por visitante. Si está ocupado o falla, aparece una explicación y la alternativa en Google Maps. Para escalar a varias instancias debe centralizarse el límite o contratar/alojar un proveedor propio.

Fuentes técnicas: https://routing.openstreetmap.de/about.html , https://project-osrm.org/docs/v5.24.0/api/ y https://developers.google.com/maps/documentation/urls/get-started . Cada ficha incluye sus fuentes turísticas MINCETUR o IIAP.

Las pruebas automatizadas comprueban consentimiento, errores de GPS, respuestas tardías, destino sin verificar, geometría y ausencia de credenciales al proveedor. La revisión visual local usa coordenadas públicas simuladas para no solicitar la ubicación real de la persona. Se distingue esa prueba de la consulta real al proveedor.
