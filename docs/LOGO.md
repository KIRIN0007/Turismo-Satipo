# Logo turístico y mascotas

La identidad de Turismo Satipo combina un marcador de ubicación verde, un centro crema y una ruta dorada con la cara de la mascota elegida. El nombre «Turismo Satipo» se conserva en la cabecera y en el pie. Las cinco variantes SVG son editables y autocontenidas, sin fuentes ni imágenes externas:

- `public/assets/brand/tour-squirrel.svg`: ardilla.
- `public/assets/brand/tour-gallito.svg`: gallito de las rocas.
- `public/assets/brand/tour-toucan.svg`: tucán.
- `public/assets/brand/tour-coati.svg`: coatí.
- `public/assets/brand/tour-capybara.svg`: capibara.

`public/branding.js` escucha el evento `turismo:account` y también lee el estado inicial de la cuenta, por si llega antes de cargar el módulo. Actualiza el favicon y las dos imágenes del logo cuando cambia la mascota. Al cerrar sesión o ante una mascota no válida vuelve a la ardilla. Solo admite los cinco recursos del catálogo; no guarda datos ni modifica la cuenta. `public/branding.css` adapta la marca a escritorio y celular. Los recursos se incluyen al guardar la guía sin conexión.

El archivo `public/favicon.svg` ofrece la versión general de ardilla para las peticiones de icono heredadas. La interfaz utiliza un enlace de favicon con una URL distinta para cada mascota. Los SVG se verificaron como XML y se renderizaron a 16, 32 y 128 píxeles para revisar su legibilidad.
