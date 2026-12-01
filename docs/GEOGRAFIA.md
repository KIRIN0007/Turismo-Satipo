# Geografía del mapa de recuerdos de Turismo Satipo

La capa `public/data/satipo-geography.json` contiene los nueve distritos de la provincia de Satipo como GeoJSON WGS84. Se descargó el 30 de noviembre de 2026 desde un servicio público primario del SERFOR, capa `Distrito_INEI`, cuyo origen declarado es INEI. Los atributos originales se conservan en `properties.sourceAttributes`.

## Fuente y alcance

- Capa: https://geo.serfor.gob.pe/geoservicios/rest/services/Visor/Limites_Politicos_Administrativos/MapServer/2
- Documento registrado por la capa: OFICIO 033872-2025-INEI-DNCE.
- Fecha de registro de los nueve objetos: 28 de octubre de 2025.
- La consulta exacta está en `metadata.source.downloadUrl` del JSON.
- Marco de referencia municipal: https://www.gob.pe/21701-acceder-al-mapa-de-satipo-a-traves-de-la-plataforma-nacional-de-datos-geo-referenciados-geo-peru . La municipalidad explica el carácter referencial de los límites INEI y de las ubicaciones mostradas.
- Atribución a conservar: **Fuente INEI, capa Distrito_INEI publicada por SERFOR. Límites censales referenciales.** El mapa base, si usa OpenStreetMap, debe conservar además su atribución propia.

La capa no establece un deslinde legal. Su metadato no muestra una licencia explícita de reutilización; se conserva la procedencia, la consulta y los alcances de la entidad. No se atribuye una licencia abierta inventada.

## Distritos y catálogo del boletín

| Ubigeo | Distrito | Índice de ruta del boletín |
|---|---|---:|
| 120601 | Satipo | 0 |
| 120602 | Coviriali | 5 |
| 120603 | Llaylla | 3 |
| 120604 | Mazamari | 2 |
| 120605 | Pampa Hermosa | 6 |
| 120606 | Pangoa | 4 |
| 120607 | Río Negro | 1 |
| 120608 | Río Tambo | 7 |
| 120609 | Vizcatán del Ene | Sin ruta en el boletín |

El manual proporciona ocho rutas y 60 nombres de paradas, pero no coordenadas. Esta entrega **no inventa posiciones de atractivos**. Se puede mostrar el catálogo por distrito y vincular voluntariamente un recuerdo a un nombre; la posición de la fotografía debe seguir siendo el GPS observado. Vincular un nombre no prueba que el visitante estuvo en ese atractivo.

## Contrato para mapa y geocerca

- El archivo es un `FeatureCollection` con nueve `features`; cada objeto tiene `id` y `properties.ubigeo` de seis dígitos, `name`, `district`, `province`, `department`, `manualRouteIndex` y `labelAnchor`.
- Cada `geometry` es un `Polygon` o `MultiPolygon` estándar; la posición GeoJSON es `[longitud, latitud]`. Leaflet suele recibir `[latitud, longitud]` en sus marcadores: invertir los ejes al usar `labelAnchor`.
- Para pertenencia geográfica, comprobar el anillo exterior y excluir todos los anillos interiores, para cada polígono de un `MultiPolygon`. Una foto pertenece a la provincia si cae dentro de uno de los nueve distritos.
- No usar el rectángulo `bbox` como geocerca definitiva; solo sirve para encuadrar y descartar puntos evidentemente externos.
- `labelAnchor` es un punto interior derivado de la geometría para rotular el distrito. **No es una capital distrital ni un atractivo**. No se incluyeron capitales al no verificar una fuente puntual primaria en esta tarea.
- El redondeo es a seis decimales; no se aplicó simplificación adicional de la geometría de origen.
- Validar latitud, longitud, precisión y límites de carga en servidor. El navegador puede enviar coordenadas alteradas: la geocerca no certifica presencia real ni sustituye controles antifraude.
- El GPS puede oscilar cerca de un límite. Mostrar la precisión y una explicación comprensible; no presentar una clasificación distrital como una certificación legal.

## Comprobaciones realizadas

Se comprobaron nueve ubigeos únicos de la provincia `1206`, geometrías poligonales, coordenadas dentro de un rango razonable para Satipo y puntos interiores para los rótulos. Un punto de referencia en la ciudad de Satipo cae dentro de la capa; un punto de Lima queda fuera. Estas comprobaciones verifican coherencia del archivo y no constituyen una medición topográfica.
