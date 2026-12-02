# Meliodas Play API

API REST independiente para usar como respaldo de `!play`. Busca videos mediante `youtubei.js` (InnerTube), obtiene la URL exacta de YouTube y entrega el audio usando `fallen-yt`, sin convertirlo con FFmpeg.

## Endpoints

`GET /health` comprueba que el servicio está vivo.

`GET /v1/search?q=Billie%20Jean` devuelve metadatos y un `audioUrl` relativo. Si se configura `PLAY_API_KEY`, hay que enviar la clave en el header `x-api-key`.

`GET /v1/audio/VIDEO_ID` transmite el audio directamente. El límite de duración es de 10 minutos. El bot debe descargar como máximo unos 15 MB para WhatsApp.

## Render con Docker

Crea un servicio **Web Service** desde el repositorio y selecciona Docker. Si el proyecto contiene el bot y esta carpeta está dentro de `play-api`, configura `Root Directory` como `play-api`. Render usará el `Dockerfile` incluido y detectará automáticamente `PORT`.

Variables recomendadas:

```text
PLAY_API_KEY=crea_una_clave_larga_y_aleatoria
```

Después de desplegar, prueba:

```bash
curl https://TU-SERVICIO.onrender.com/health
curl -H 'x-api-key: TU_CLAVE' 'https://TU-SERVICIO.onrender.com/v1/search?q=Billie%20Jean'
```

En el bot se configurará la URL base como `PLAY_API_URL=https://TU-SERVICIO.onrender.com` y la misma clave como `PLAY_API_KEY=...`.

## Limitaciones

El servicio gratuito de Render puede suspenderse cuando está inactivo. La primera petición después de la suspensión puede tardar y superar el tiempo de espera del bot; por eso `!play` debe conservar Piped como fallback. También puede haber límites de CPU, memoria, tráfico y restricciones de YouTube. La API no convierte ni elimina protecciones de copyright: úsala solo con contenido que tengas derecho a descargar y distribuir.
