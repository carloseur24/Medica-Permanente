# Guía TWA (Google Play Store) con Bubblewrap — Medica Permanente

## 1. Requisitos previos
- Dominio HTTPS desplegado en Netlify (ej. `https://medicapermanente.com`).
- Node.js 18+ y Java JDK 17 instalados en tu máquina de desarrollo.

## 2. Generar el proyecto Android TWA (.aab)
```bash
npm install -g @bubblewrap/cli
mkdir medica-permanente-twa && cd medica-permanente-twa
bubblewrap init --manifest=https://TU-DOMINIO.netlify.app/manifest.webmanifest
```
Durante el asistente:
- **Package ID:** `ve.medicapermanente.app`
- **App Name:** `Medica Permanente`
- Guarda la keystore (`.keystore`) y su contraseña en un lugar seguro.

## 3. Compilar el App Bundle para Google Play
```bash
bubblewrap build
```
Esto genera `app-release-bundle.aab` y `app-release-signed.apk` junto con tu huella **SHA-256**.

## 4. Activar pantalla completa sin barra de Chrome (`assetlinks.json`)
1. Copia el **SHA-256** impreso por Bubblewrap (y, una vez subido a Google Play Console, añade también el SHA-256 de **Play App Signing** en *Configuración → Integridad de la app*).
2. Pégalos en `public/.well-known/assetlinks.json` dentro de `sha256_cert_fingerprints`.
3. Haz deploy en Netlify y verifica en el navegador que `https://TU-DOMINIO/.well-known/assetlinks.json` devuelve JSON limpio (`200 OK`).
