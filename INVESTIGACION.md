# Preguntas para preparar la visita a Satipo

Actualización del 18 de noviembre de 2026. Banco de 38 temas, 152 variantes de preguntas turísticas en español e inglés y 14 expresiones documentadas en lenguas originarias: 166 ejemplos en total.

## Método

Se consultaron publicaciones oficiales de PROMPERÚ y MINCETUR y se revisó el comportamiento real de la web. Los estudios de demanda son nacionales: orientan temas, pero no establecen cuáles son las preguntas más frecuentes específicamente en Satipo. Las preguntas añadidas son ejemplos redactados, no respuestas de personas encuestadas. No se entrenaron los pesos de Gemini; se amplió el banco de referencia y la recuperación contextual.

## Fuentes

- PROMPERÚ · Perfil del Vacacionista Nacional 2023
  https://www.promperu.gob.pe/turismoin/archivos/reportespdf/2023_perfil%20del%20vacacionista%20nacional.pdf
  Alcance: Nacional, no específico de Satipo; 1720 encuestas y submuestra de 832 vacacionistas. El 69% de vacacionistas buscó información.

- PROMPERÚ · El Viaje del Peruano 2025 (comunicado)
  https://www.gob.pe/institucion/promperu/noticias/1293668-promperu-da-a-conocer-estudio-el-viaje-del-peruano-2025
  Alcance: Resumen público; no se obtuvo la base de microdatos ni el informe completo.

- PROMPERÚ Ruta de cataratas en Satipo
  https://target2.promperu.gob.pe/blog-viajero/junin/ruta-de-cataratas-en-satipo-5-destinos-que-no-te-puedes-perder
  Recomendaciones orientativas de temporada, equipaje y llegada. No son alertas ni datos actuales de acceso.

- MINCETUR Recomendaciones para viajar seguro
  https://www.gob.pe/institucion/mincetur/noticias/1315929-mincetur-brinda-recomendaciones-y-herramientas-para-viajar-seguro-en-estas-vacaciones
  Formalidad, condiciones de contratación y actividades de aventura.

## Actualización

Editar data/multilingual-guide.json conservando fuente, fecha, alcance y advertencias. Para modificar los datos que consulta el servidor se debe regenerar server/assistant.mjs desde lib/satipo-assistant.ts con esbuild, con bundle, platform=node y format=esm. Ejecutar npm test y npm run build antes de publicar. No basta con modificar el JSON si no se regenera el módulo compilado. No publicar claves ni .env. Las traducciones nuevas en asháninka y quechua necesitan revisión de un hablante de la variedad local.
