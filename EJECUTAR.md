# Ejecutar Satipo

1. Instala Node.js 22 o superior desde https://nodejs.org.
2. Extrae todo el ZIP. No abras guide.html directamente.
3. En Windows ejecuta INICIAR-WINDOWS.cmd; en macOS/Linux abre una terminal en la carpeta y ejecuta npm start. No requiere npm install.
4. Abre http://localhost:10000. Mantén la terminal abierta; Ctrl+C detiene el servidor.
5. Opcional: copia .env.example a .env y pon tu propia GEMINI_API_KEY. Reinicia el servidor. Nunca compartas .env. Las preguntas exactas del banco funcionan con el servidor local incluso sin clave; las respuestas nuevas de Gemini requieren clave e internet.
6. En otro equipo repite estos pasos. Las fotos y ediciones no se sincronizan.

En celulares usa la web HTTPS publicada: la cámara y geolocalización en una IP local HTTP pueden estar bloqueadas. Si el puerto 10000 está ocupado, define PORT en .env y abre ese puerto.
