# Ilustraciones y animaciones de mascotas

La colección incluye ardilla, gallito de las rocas, tucán, coatí y capibara (Rumi). La ardilla original del grupo se conserva. Las otras cuatro ilustraciones se generaron con la herramienta integrada de imágenes a partir de las referencias entregadas en `Mascotas_Satipo.zip`.

Son personajes artísticos. El [estudio de fauna de Satipo del IIAP](https://terra.iiap.gob.pe/assets/files/meso/08_zee_satipo/10_Fauna.pdf) documenta fauna de la provincia, incluido el ronsoco en Río Tambo (página PDF 48); las mascotas no garantizan avistamientos en una ruta.

Los originales PNG se conservan fuera del repositorio, en la carpeta del proyecto `turismo-satipo-referencias/generadas`. Las copias web de 640 píxeles, con transparencia, están en `public/assets/pets/*-hd.webp`. Solo se redimensionaron y codificaron para web, sin ampliar imágenes pequeñas. Las animaciones `*-motion.webp` proceden del ZIP: aleteo de tucán y gallito, caminar de coatí y capibara.

La galería muestra las nuevas ilustraciones y permite alternar a los clips con «Ver animación». La preferencia del sistema de reducir movimiento detiene los efectos y oculta ese control. Las imágenes acompañan también al selector de mascota y al perfil; el bloqueo de la primera elección del plan básico se mantiene en el servidor y en la base de datos.

## Indicaciones de generación

Herramienta: generación de imágenes integrada, fondo transparente, una referencia de cada animal. Instrucción común: crear un único personaje de cuerpo completo, alta definición, bordes limpios, aspecto de película de animación y libro ilustrado, expresión amable, detalles suaves de pelaje o plumas, luz cálida, sin texto, sin fondo y sin objetos adicionales. Conservar los rasgos reconocibles del ejemplar y evitar recortar cola, patas o pico.

- Tucán: plumaje oscuro suave, pico amarillo anaranjado amplio, ojo expresivo y un ala levantada.
- Coatí: pelaje cálido marrón y crema, hocico alargado, cola anillada completa y una pata levantada.
- Gallito de las rocas: cresta redondeada naranja intensa, alas oscuras, postura amable y ala levantada.
- Capibara: pelaje dorado marrón, hocico ancho, cuerpo sentado y expresión tranquila.

Las ilustraciones y los clips son recursos públicos del sitio. Las fotos privadas de viajeros permanecen en el almacenamiento privado de Supabase y no se incluyen en la caché pública.
