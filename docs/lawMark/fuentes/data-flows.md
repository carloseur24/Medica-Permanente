# Inventario de flujos de datos — Medica Permanente

**Propósito.** Fijar, con evidencia citable, qué bytes se guardan en el dispositivo, cuáles salen de él y hacia dónde. Este archivo no es la política: es la fuente que la política no puede contradecir.

**Fecha:** 2026-12-13.

**Documentos que soporta:** `docs/lawMark/privacidad.md` y `docs/lawMark/terminos.md`, que se escriben en la Fase 3 de `plans/legal-google-oauth.md`.

**Alcance:** el bundle que se publica en Netlify (`netlify.toml:1-3`) más el service worker (`public/sw.js`). No describe funciones futuras, planes de pago ni intenciones.

**Regla de lectura:** cada afirmación lleva `archivo:línea`. Cuando algo no se pudo establecer en esta fase, dice `No verificado` y **no puede sostener una frase publicada**. Una frase de la política que no tenga fila en la tabla final de este archivo es una frase sin evidencia.

---

## Almacenamiento local

Base de datos IndexedDB `MedicaPermanenteDB`, versión 1, sin historial de esquema (`src/db/dexie.ts:29-41`).

| Store | Qué contiene | Cifrado o claro | Vida útil | Qué lo borra |
| :--- | :--- | :--- | :--- | :--- |
| `vaultMeta` (IndexedDB) | `saltB64`, `iterations` (600 000 por defecto), `wrappedDekPin`, `wrappedDekRecovery`, campos opcionales de passkey (`wrappedDekPasskey`, `passkeyCredentialIdB64`, `passkeyPrfSaltB64`), `recoveryAcknowledgedAt`, `createdAt` (`src/crypto/vault.ts:3-14`). Son envolturas de la DEK, no la DEK. | **Claro.** No es dato clínico ni identificatorio: sal + llave envuelta (`src/crypto/vault.ts:147-154`). | Hasta que se borre el sitio. | Nada en la app: `src/db/dexie.ts` no tiene ninguna operación de borrado sobre `vaultMeta` (único archivo que la declara, `src/db/dexie.ts:22`). Solo desaparece al borrar los datos del sitio en el navegador. |
| `doctorSettings` (IndexedDB) | `DoctorIdentity` cifrado: nombre completo, especialidad, universidad, certificaciones, registro MPPS/colegio/C.I., nombre y teléfono y dirección del consultorio, marca de agua en base64 (`src/types/index.ts:26-38`, guardado en `src/db/dexie.ts:115-132`). | **Cifrado** AES-GCM 256 con la DEK; en claro quedan `id` y `updatedAt` (`src/db/dexie.ts:126-130`). | Hasta que se sobrescriba o se borre el sitio. | Solo `saveDoctorIdentity` lo reemplaza (`src/db/dexie.ts:115-132`); no hay borrado. |
| `preferences` (IndexedDB) | `watermarkOpacity`, `defaultFontFamily`, `licenseTier`, `updatedAt` (`src/types/index.ts:44-50`). | **Claro, por diseño:** se leen antes de desbloquear (`src/db/dexie.ts:87-91`). No identifican a nadie (`src/types/index.ts:41-43`). | Hasta que se sobrescriba o se borre el sitio. | `savePreferences` (`src/db/dexie.ts:93-104`); no hay borrado. |
| `patients` (IndexedDB) | `Patient` cifrado: nombre, cédula, fecha de nacimiento, edad, sexo, teléfono, correo, dirección, ocupación, contacto de emergencia (`src/types/index.ts:71-85`, guardado en `src/db/dexie.ts:154-172`). | **Cifrado.** En claro quedan `id` y `updatedAt` (`src/db/dexie.ts:166-170`). | Hasta que se borre el paciente o el sitio. | `deletePatientData`, que borra paciente e historias en una transacción (`src/db/dexie.ts:284-293`), tras el modal de confirmación escrita. |
| `consultations` (IndexedDB) | `Consultation` cifrada: número de historia, plantilla, fecha, `doctorSnapshot`, todos los `values` clínicos, dibujos, comentarios y formato de impresión (`src/types/index.ts:117-132`). | **Cifrado el contenido.** En claro quedan `id`, **`patientId`**, **`templateId`** y `updatedAt` (`src/db/dexie.ts:201-207`) y están indexados (`src/db/dexie.ts:38`). Es decir: sin la llave se ve *cuántas* historias tiene un paciente y de qué plantilla, no qué dicen. | Hasta que se borre la historia o el sitio. | `deleteConsultation` (`src/db/dexie.ts:276-281`) o `deletePatientData` (`src/db/dexie.ts:289`). |
| `customExtensions` (IndexedDB) | `CustomFieldExtension` cifrada: campos personalizados de una plantilla (`src/db/dexie.ts:241-256`). | **Cifrado.** En claro `id`, `templateId`, `updatedAt` (`src/db/dexie.ts:249-254`). | Hasta que se borre la extensión o el sitio. | `deleteCustomExtension` (`src/db/dexie.ts:271-273`). |
| `mp.session.v1` (sessionStorage) | La **DEK en claro**, exportada en crudo y en base64, más `lastActivity` (`src/lib/session.ts:11`, `14-17`, `36-47`). | **Claro.** Es la llave que abre todo lo cifrado. Vive una pestaña, no el disco. | Hasta cerrar la pestaña, o 30 minutos sin actividad (`src/lib/session.ts:10`, `102-131`). Recargar **no** la borra (`src/lib/session.ts:1-8`). | `clearSession()` al bloquear (`src/lib/session.ts:78-84`), al vencer la inactividad (`src/lib/session.ts:51-53`) o al cerrar la pestaña. |
| `mp.drive.token.v1` (sessionStorage) | Token de acceso OAuth de Google (`value`) y su vencimiento (`expiresAt`) (`src/lib/googleDrive.ts:22`, `240-264`). | **Claro.** Es una credencial de acceso a la cuenta de Google del médico, no un dato clínico. | Hasta el vencimiento que declare Google, menos 60 s de margen (`src/lib/googleDrive.ts:255-258`). | Se sobrescribe al renovar; la pestaña cerrada lo elimina. **No hay `removeItem` ni desconexión en el código** (`src/lib/googleDrive.ts` solo escribe). |
| `mp.drive.v1` (localStorage) | `connected`, `lastBackupAt`, `backupDay`, `backupCount` (`src/lib/googleDrive.ts:21`, `47-54`, `111-145`). | **Claro.** Metadatos de respaldo; ningún contenido clínico. | Persistente. | Solo se sobrescribe (`src/lib/googleDrive.ts:137-145`); sin borrado en la app. |
| `mp.onboarded.v1` (localStorage) | El valor `'1'`: la instalación ya pasó por el onboarding (`src/lib/onboarding.ts:6-21`). | **Claro.** Un booleano. | Permanente por diseño (`src/lib/onboarding.ts:1-5`). | Solo borrando los datos del sitio. |
| `mp.firstRun.v1` (localStorage) | El valor `'1'`: ya se creó (o se descartó) el paciente de demostración (`src/db/firstRun.ts:14`, `29-49`). | **Claro.** Un booleano. | Permanente. | Solo borrando los datos del sitio. |
| `mp.demoNotice.v1` (localStorage) | El valor `'1'`: ya se mostró el aviso del paciente de demostración (`src/components/patients/PatientsPage.tsx:27`, `42-56`). | **Claro.** Un booleano. | Permanente. | Solo borrando los datos del sitio. |
| `mp.recentTemplates.v1` (localStorage) | Hasta 5 identificadores de plantilla usados recientemente (`src/lib/recentTemplates.ts:6-27`). | **Claro.** Identificadores de formato, sin dato clínico. | Persistente. | Se reescribe al usar una plantilla (`src/lib/recentTemplates.ts:20-27`). |
| Caché del service worker `medica-permanente-v3` (Cache Storage) | Cascarón de la app, manifiesto, marca de agua e imágenes, y las 8 fuentes woff2 (`public/sw.js:1-15`). | **Claro**, pero son activos públicos del producto. | Hasta que se active una versión nueva de caché (`public/sw.js:23-29`). | La activación de una caché con otro nombre (`public/sw.js:25-27`). |

**Tres consecuencias de esta tabla, para que la política no las contradiga:**

1. **La app no tiene borrado total.** No existe una acción que elimine `vaultMeta`, `doctorSettings`, `preferences` ni las claves de `localStorage` (`src/db/dexie.ts` no borra `vaultMeta`; no hay `removeItem` en `src/lib/googleDrive.ts`). El borrado completo es una acción del navegador o del sistema operativo, no de la app.
2. **El vínculo paciente↔historia es visible sin llave.** `patientId` se guarda e indexa en claro (`src/db/dexie.ts:38`, `201-207`). Cualquier frase del tipo «sin la llave no se puede saber nada» es falsa en ese punto concreto.
3. **La llave abierta está en `sessionStorage` en claro** (`src/lib/session.ts:36-47`). Es lo que permite que recargar no cierre la sesión; también significa que un script ejecutándose en la página mientras está desbloqueada podría leerla. La CSP restringe `script-src` a `'self'` y `accounts.google.com` (`netlify.toml:36`).

---

## Transferencias a terceros

Cuatro destinos. Cada uno con lo que sale, qué lo dispara, quién lo recibe, si el médico lo pidió y si se puede apagar. El quinto, el dictado, se retiró el 2026-12-13 y se conserva al final como registro.

### 1. El origen del sitio — Netlify

| Campo | Detalle |
| :--- | :--- |
| Qué sale | La petición HTTP de la propia página: IP, `User-Agent`, `Referer`, ruta solicitada. No viaja contenido clínico. |
| Qué lo dispara | Abrir la app, recargar, o cualquier navegación; el service worker también consulta la red en cada navegación (`public/sw.js:36-48`). |
| Quién lo recibe | Netlify, que sirve `dist/` (`netlify.toml:1-3`, `18-21`). |
| ¿Opt-in? | No. Es inherente a usar un sitio web. |
| ¿Se puede desactivar? | No. Solo dejar de usar la app. |

**La política no puede afirmar que la visita es anónima para el proveedor de hosting.** El código no envía nada extra —no hay balizas ni píxeles—, pero el servidor que entrega los archivos ve la conexión. La `Referrer-Policy` es `strict-origin-when-cross-origin` (`netlify.toml:34`), así que las peticiones a otros dominios llevan solo el origen, nunca la ruta.

### 2. Google Identity Services

| Campo | Detalle |
| :--- | :--- |
| Qué sale | `client_id`, el scope solicitado, el origen de la página y la identidad de la cuenta de Google del médico; vuelve un token de acceso. |
| Qué lo dispara | (a) La carga del script remoto se pide **al arrancar la app**, sin acción del médico, si `VITE_GOOGLE_CLIENT_ID` está configurado (`src/App.tsx:96-97`, `src/lib/googleDrive.ts:156-158`, `208-234`). (b) El consentimiento y el token, solo cuando el médico guarda la llave o un respaldo. |
| Quién lo recibe | `accounts.google.com` (script y consentimiento) y `oauth2.googleapis.com` (token) (`src/lib/googleDrive.ts:16`, `280-296`; `netlify.toml:36`). |
| ¿Opt-in? | La carga del script: **no**, ocurre al abrir. El consentimiento: sí, el médico lo ve y puede cancelarlo (`src/lib/googleDrive.ts:291-293`). |
| ¿Se puede desactivar? | Parcialmente: sin `VITE_GOOGLE_CLIENT_ID` la app no carga el script (`src/lib/googleDrive.ts:156-158`, `208-213`). Con el cliente configurado, no hay interruptor en la interfaz. |

El script se inyecta como `<script src="https://accounts.google.com/gsi/client">` (`src/lib/googleDrive.ts:219-226`), permitido por `script-src` (`netlify.toml:36`). Google puede fijar cookies propias en su dominio durante ese flujo; eso ocurre en `accounts.google.com`, no en el dominio de la app, y su detalle exacto es documentación de Google: `No verificado` en esta fase.

### 3. Google Drive API

| Campo | Detalle |
| :--- | :--- |
| Qué sale | (a) El respaldo cifrado completo: `vaultMeta`, `doctorSettings`, `preferences`, `patients`, `consultations`, `customExtensions` (`src/db/dexie.ts:295-322`), como archivo `respaldo-vlt_XXXXXXXX-AAAA-MM-DD-HHMM.mpenc` (`src/lib/googleDrive.ts:408-423`, nombre armado en `src/lib/backupNaming.ts`). El segmento `vlt_XXXXXXXX` es el identificador aleatorio de la bóveda (`src/crypto/vault.ts`), no identifica a ninguna persona. (b) **La llave de respaldo en texto claro** (`src/lib/googleDrive.ts:389-402`). (c) Nombres de carpeta `medica_permanente`, `llave`, `respaldos` (`src/lib/googleDrive.ts:17-19`, `350-357`). |
| Qué lo dispara | Subida manual desde Configuración (`src/components/settings/SettingsAndPlansView.tsx:191`) o **automática**: al abrir la app, si hay sesión de Drive y cupo, se suben hasta 3 respaldos al día, uno cada 6 h, sin acción del médico (`src/components/ui/DriveAutoBackup.tsx:25-48`, `src/lib/googleDrive.ts:92-96`, `182-197`). |
| Quién lo recibe | `www.googleapis.com` (`src/lib/googleDrive.ts:301-302`), es decir, Google, en la cuenta de Drive **del propio médico**. |
| ¿Opt-in? | Sí en origen: el médico conecta Drive y autoriza el scope `drive.file` (`src/lib/googleDrive.ts:15`, `389-402`). Después de conectarlo, las subidas automáticas **no** piden confirmación (`src/components/ui/DriveAutoBackup.tsx:34-39`). |
| ¿Se puede desactivar? | No hay botón de desconexión ni de revocación en la app (`src/lib/googleDrive.ts` no borra el estado ni el token). La revocación real es en `myaccount.google.com/permissions`, fuera de la app. |

`drive.file` limita lo que **la app** puede ver a los archivos que ella misma creó (`src/lib/googleDrive.ts:7-10`). No limita lo que Google puede leer en esa cuenta, ni lo que puede leer cualquiera que tenga acceso a la cuenta de Drive del médico. La semántica exacta del permiso es documentación de Google y no se re-verificó aquí: `No verificado`.

#### 3.1 El archivo de la llave de respaldo, en claro, dentro del Drive del médico

Este es el flujo que un revisor va a cuestionar, así que se describe completo.

**Qué contiene el archivo.** Un `.txt` llamado `medica-permanente-llave-de-respaldo.txt` (`src/i18n/es.json:113`) con un título, dos frases de instrucción y la línea `Llave: XXXX-XXXX-…` más la fecha de creación (`src/lib/recoveryKeyFile.ts:11-22`; textos en `src/i18n/es.json:108-113`). La llave son 24 bytes aleatorios en hexadecimal, agrupados en bloques de 4 (`src/crypto/vault.ts:35-39`).

**Por qué va en claro.** La llave de respaldo **es** una segunda clave derivadora: con ella se deriva un KEK y se desenvuelve `wrappedDekRecovery` (`src/crypto/vault.ts:165-172`, `130-157`). Si el archivo estuviera cifrado con la bóveda, no serviría para abrir la bóveda: sería la misma cosa cerrándose a sí misma. El diseño es explícito: la llave recupera el acceso cuando se olvidó el PIN.

**El riesgo exacto, sin adornos.** El respaldo `.mpenc` incluye `vaultMeta` (`src/db/dexie.ts:307-321`), y `vaultMeta` incluye la DEK envuelta con la llave de respaldo (`src/crypto/vault.ts:3-14`, `144-145`). Por tanto **el archivo de la llave más cualquier respaldo del mismo Drive permiten descifrar todo el contenido clínico**. Ambos viven en la misma carpeta raíz de ese Drive (`src/lib/googleDrive.ts:17-19`). Quien tenga acceso a esa cuenta de Google —o quien la comprometa— tiene las dos mitades. La protección real es la seguridad de la cuenta de Google del médico, no el cifrado del archivo.

**Lo que no se puede afirmar.** Que la llave «no sirve sola»: cierto, necesita el respaldo. Que el archivo «no revela nada»: falso, revela una vía de entrada. Que el proveedor de la app pueda leerlo: falso, el proveedor no tiene acceso a ese Drive.

### 4. Dictado por voz — retirado el 2026-12-13

**Retirado el 2026-12-13.** El reconocimiento de voz del navegador envía el audio a un servicio del proveedor, así que la función se eliminó para que ningún contenido clínico salga del equipo por esa vía. Lo que sigue documenta el estado anterior; el código citado ya no existe.

Esta es la transferencia que un lector no espera. Va en su propia sección porque falsificaba cualquier frase de «cero solicitudes a terceros» que la política quisiera escribir.

**Qué hace la app, verificado en código.**

- Usa la Web Speech API del navegador: `window.SpeechRecognition ?? window.webkitSpeechRecognition` (`src/lib/voice.tsx:39-46`), sin ninguna dependencia añadida (`src/lib/voice.tsx:1-12` no importa ninguna librería de voz; `package.json:18-28` no incluye paquete de reconocimiento).
- Fija `recognition.lang = 'es-VE'`, `continuous = false`, `interimResults = false` (`src/lib/voice.tsx:127-129`).
- **No** pide procesamiento local: la propiedad `processLocally` no aparece en el repositorio. Su valor por defecto es `false`, es decir, «el agente de usuario decide si procesa en local o en remoto» (documentación de MDN citada abajo).
- **Se niega a empezar sin red**: si `navigator.onLine` es `false`, muestra el aviso y no arranca (`src/lib/voice.tsx:111-114`), con el texto «El dictado necesita señal. Escribe a mano o usa el micrófono de tu teclado.» (`src/i18n/es.json:520`). La app misma declara que el dictado depende de la red; eso solo tiene sentido si el reconocimiento ocurre fuera del dispositivo.
- **Solo arranca si el médico pulsa el micrófono.** No hay `start()` al montar ni al enfocar: el botón aparece al enfocar un campo (`src/components/ui/FormControls.tsx:80-92`, `162-181`) y el flotante cuando la pantalla tiene campos dictables (`src/lib/voice.tsx:176-202`). Sin pulsación no hay micrófono activo.
- **La capacidad está activada por defecto** en todo `TextField` de texto: `voice = true` es el valor por defecto (`src/components/ui/FormControls.tsx:56`) y solo se desactiva explícitamente (`73`). Por eso el micrófono existe en la historia clínica, en el formulario de paciente (nombre, cédula, teléfono, dirección), en las búsquedas y en Configuración; se apaga en los campos de contraseña, fecha, número y en las celdas de matriz (`src/components/ui/FormControls.tsx:73`; `src/components/editor/ConsultationWorkspace.tsx:375`; `src/components/auth/VaultLockScreen.tsx:87-98`; `src/components/ui/ConfirmDeleteModal.tsx:106`; `src/components/onboarding/OnboardingWizard.tsx:182-193`).
- **No se detiene al perder el foco.** `handleBlur` solo cambia estado local (`src/components/ui/FormControls.tsx:87-90`); no llama a `stop()`. El icono se oculta, pero la captura sigue hasta que el navegador termina por pausa (`recognition.onend`, `src/lib/voice.tsx:144`) o el médico pulsa detener (`src/lib/voice.tsx:102-106`).
- **Qué hace con la transcripción:** la añade al campo activo (`src/lib/voice.tsx:130-139` → `src/components/ui/FormControls.tsx:74-78`), y de ahí sigue el camino normal: estado del formulario, autoguardado, cifrado y escritura en IndexedDB (`src/db/dexie.ts:154-172`, `189-209`). **La app nunca envía la transcripción a ningún sitio**: el único `fetch` del bundle es a la API de Drive (`src/lib/googleDrive.ts:309-320`).

**Qué hace el navegador, según la documentación de la plataforma.** MDN lo describe así: «The browser decides where speech recognition is performed. Depending on the browser, your audio might be sent to a server-based recognition service, in which case recognition won't work offline, or it might be processed on the user's device.» Y añade que exigir procesamiento local «ensures that neither the audio nor the transcribed speech is sent to a third-party service for processing» (MDN, *Using the Web Speech API*: <https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API>). La misma página de referencia del API lo repite: «By default, the browser decides whether recognition happens on a remote service or on the user's device» (<https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API>).

| Campo | Detalle |
| :--- | :--- |
| Qué sale | El audio del micrófono mientras el dictado está activo. En un consultorio eso incluye nombres de pacientes, edades, hallazgos y tratamientos. También, según el navegador, la transcripción. |
| Qué lo dispara | Una pulsación del médico en el micrófono de un campo o en el botón flotante (`src/lib/voice.tsx:108-153`, `181-200`). |
| Quién lo recibe | El servicio de reconocimiento que elija el navegador, es decir, el proveedor de ese navegador. **Qué host exacto usa cada navegador: `No verificado`.** No se encontró una página del proveedor que lo nombre para `webkitSpeechRecognition`; MDN solo establece que puede ser remoto y que, por defecto, lo decide el navegador. |
| ¿Opt-in? | Por uso, sí: hay que pulsar el micrófono cada vez. Por configuración, no: la función está disponible por defecto en todos los campos de texto (`src/components/ui/FormControls.tsx:56`). |
| ¿Se puede desactivar? | Dentro de la app no hay interruptor. El médico puede no pulsar el micrófono, o negar el permiso de micrófono al navegador (`netlify.toml:35` permite `microphone=(self)`, así que el permiso lo pide el navegador, no la app: no hay `getUserMedia` en el código). |

**Por qué la CSP no lo cubre.** `connect-src` enumera `'self'`, `accounts.google.com`, `oauth2.googleapis.com` y `www.googleapis.com` (`netlify.toml:36`). Esa directiva gobierna `fetch`, XHR y WebSocket; el audio del reconocimiento de voz no es ninguna de las tres cosas, así que **la CSP puede estar perfectamente cerrada y el audio salir igual**. La lista de destinos de este archivo no se puede validar solo con la CSP: hay que leer `src/lib/voice.tsx`.

**Lo que no se puede afirmar.** Que el dictado funcione sin conexión (la app lo bloquea, `src/lib/voice.tsx:111-114`). Que el audio se quede en el dispositivo (el valor por defecto de `processLocally` es `false`). Que la función exista en todos los navegadores: si el constructor no está, el botón no se dibuja (`src/lib/voice.tsx:48-50`, `src/components/ui/FormControls.tsx:92`) y el médico no ve ningún aviso de que la función existe en otro navegador. Qué navegadores concretos la ofrecen: `No verificado` en esta fase.

### 5. El enlace de WhatsApp del concierge

| Campo | Detalle |
| :--- | :--- |
| Qué sale | Un mensaje prerredactado con saludo, intención (`logo`, `pro`, `founder`, `team`, `university`, `backup`, `support`), nombre del médico, nombre del consultorio, especialidad y, si el médico lo escribió, un detalle libre (`src/print/watermarkPromptConfig.ts:96-122`). |
| Qué lo dispara | **Una pulsación del médico sobre un enlace.** No hay llamada automática: la URL se construye y se ofrece (`src/print/watermarkPromptConfig.ts:110-122`; uso en `src/components/settings/SettingsAndPlansView.tsx:211`). |
| Quién lo recibe | WhatsApp (Meta), y quien atienda el número del concierge, `584124675911` (`netlify.toml:6-7`; respaldo en `src/print/watermarkPromptConfig.ts:69`, `80-81`). |
| ¿Opt-in? | Sí, doble: hay que pulsar el enlace y luego enviar el mensaje en WhatsApp. |
| ¿Se puede desactivar? | Sí: no pulsando el enlace. No se envía nada por el simple hecho de abrir Configuración. |

El mensaje **no** incluye datos de pacientes: los campos que lo alimentan son del médico y del consultorio (`src/print/watermarkPromptConfig.ts:100-121`). Si el médico escribe un dato de paciente en el campo de detalle, ese dato sí viaja; la app no lo impide ni lo advierte.

---

## Lo que no existe

Todo lo de esta sección se verificó por ausencia en el código y en la configuración. Es lo que permite que la política haga afirmaciones negativas sin mentir.

| Categoría | Estado | Evidencia |
| :--- | :--- | :--- |
| Analítica (GA, GTM, Plausible, PostHog, Mixpanel, Umami) | **Ausente.** | No hay paquete de analítica en `package.json:18-28`; ninguna coincidencia de `gtag`, `googletagmanager`, `plausible`, `posthog`, `mixpanel` o `umami` en `src/`; `index.html:16` solo carga el módulo propio. |
| Reporte de errores (Sentry, Bugsnag, Rollbar, telemetría propia) | **Ausente.** | Sin dependencias en `package.json:18-43`; `connect-src` solo permite `'self'` y endpoints de Google (`netlify.toml:36`), así que un envío a otro host lo bloquearía el navegador aunque existiera el código. |
| SDK publicitario o píxeles | **Ausente.** | `package.json:18-28`; `script-src 'self' https://accounts.google.com` (`netlify.toml:36`); `index.html` no tiene scripts de terceros (`index.html:1-18`). |
| Fuentes de terceros (Google Fonts, CDN) | **Ausente.** | Las 8 caras `@font-face` apuntan a `/fonts/…` (`src/styles/index.css:12-73`) y los archivos existen en `public/fonts/` (8 `.woff2`); `font-src 'self' data:` (`netlify.toml:36`); el service worker las precarga (`public/sw.js:7-14`). |
| Cookies de la app | **Ausente.** | Ninguna aparición de `document.cookie` en `src/`. El estado se guarda en `localStorage`/`sessionStorage`, que no son cookies. Las cookies que Google fije en `accounts.google.com` son de Google y de su dominio: `No verificado` en detalle. |
| Almacenamiento de datos clínicos en servidores del proveedor | **Ausente.** | Netlify publica archivos estáticos (`netlify.toml:1-3`), sin funciones ni backend; todas las escrituras pasan por las mutaciones de `useClinic`, que llaman a Dexie (`src/hooks/useClinic.ts:106-170`); el respaldo va al Drive **del médico**, no a un servidor del producto (`src/lib/googleDrive.ts:408-423`). |
| WebSocket, `sendBeacon`, `EventSource`, XHR | **Ausente.** | Única llamada de red en el bundle: `fetch` a la API de Drive (`src/lib/googleDrive.ts:309-320`). |
| Notificaciones push, geolocalización, cámara | **Ausente.** | `Permissions-Policy` las deniega explícitamente salvo el micrófono: `camera=(), geolocation=(), microphone=(self)` (`netlify.toml:35`). |

**Dos matices que la política debe respetar al hacer afirmaciones negativas:**

- La CSP permite `img-src https://*.googleusercontent.com` (`netlify.toml:36`), pero **ningún código carga imágenes de ese dominio** (no hay coincidencias en `src/`). Es una holgura de la política de seguridad, no un flujo de datos. La Fase 4 puede estrecharla; mientras esté, no se debe citar la CSP como prueba de que «solo se habla con Drive».
- «Sin servidores del proveedor» es cierto para datos clínicos y falso para la visita: Netlify ve IP y `User-Agent` en cada petición (§1 de este documento).

---

## Consecuencias para la copia publicada

Esta sección es la que consume la Fase 3. No decide la redacción; fija lo que la redacción no puede negar.

### Lo que la política **debe** divulgar

- Que los datos clínicos se guardan cifrados en el dispositivo y que el proveedor no tiene la llave (`src/crypto/vault.ts:41-47`, `130-157`; `src/db/dexie.ts:154-172`).
- Que sin la llave ni la llave de respaldo los registros son irrecuperables, porque no hay copia en servidores del proveedor (`docs/lawMark/fuentes/borrador-2026-12-terminos-y-privacidad.md` §3; `netlify.toml:1-3`).
- Que el respaldo va a la cuenta de Google Drive **del propio médico**, con el scope `drive.file`, y que la app solo ve lo que ella misma crea (`src/lib/googleDrive.ts:7-10`, `15`, `408-423`).
- Que existe un respaldo automático que sube sin preguntar cada vez, una vez conectado Drive (`src/components/ui/DriveAutoBackup.tsx:25-48`).
- Que **la llave de respaldo se guarda en texto claro** en ese Drive y que, junto con un respaldo, permite abrir todas las historias (`src/crypto/vault.ts:3-14`, `144-145`; `src/db/dexie.ts:307-321`; `src/lib/googleDrive.ts:389-402`).
- Que las solicitudes al sitio llegan a Netlify, que ve IP y `User-Agent` (`netlify.toml:1-3`).
- **El dictado ya no existe:** se retiró el 2026-12-13, así que no hay transferencia de audio que divulgar (§4).
- Que los enlaces de WhatsApp solo actúan si el médico los pulsa (§5).
- Que el vínculo paciente↔historia queda visible sin llave aunque el contenido no (`src/db/dexie.ts:38`, `201-207`).

### Lo que la política **debe dejar de afirmar**

- **«Cero solicitudes a terceros» / «no se envía nada a ningún servidor» / «ningún dato sale del dispositivo».** Sigue siendo falso por WhatsApp y por Netlify, aunque la excepción del dictado desapareció el 2026-12-13. El propio plan lo daba por bueno: `plans/legal-google-oauth.md:46-48` afirma que la política puede decir «zero third-party requests» con verdad. Esa frase ya no se sostiene y no debe heredarse a la Fase 3.
- **«Funciona sin conexión»** sin matiz. Es cierto para abrir, leer, escribir e imprimir; solo el respaldo a Drive necesita señal. El dictado, que también la necesitaba, se retiró el 2026-12-13. El borrador anterior (`docs/lawMark/fuentes/borrador-2026-12-terminos-y-privacidad.md` §1) decía «sin depender de conexión permanente a internet», que sigue siendo cierto si no se extiende al respaldo.
- **«Nada se guarda en servidores»** sin distinguir: los datos clínicos, no; el respaldo, en el Drive del médico, que es un servidor de Google. El §3 del mismo borrador ya lo dice bien y no debe «mejorarse» hacia una negación absoluta.
- **«La llave de respaldo no revela nada».** Revela una vía de entrada; con el respaldo, la abre entera (§3.1).

### Frase patrón que se usó para divulgar el dictado (registro)

Una frase, dos cláusulas: qué se envía y cuándo; a quién y con qué alternativa. Patrón:

> «Cuando pulsas el micrófono para dictar, el audio se envía desde tu equipo al servicio de voz de tu navegador para convertirlo en texto; ese audio puede salir de tu dispositivo y, cuando eso ocurre, llega a quien presta ese servicio (por ejemplo, Google si usas Chrome o Edge, o Apple si usas Safari). Si prefieres que nada salga, escribe a mano: el resto de la aplicación funciona igual.»

Tres condiciones para que esa frase sea publicable: (a) no puede afirmar un destino concreto que no se haya verificado para ese navegador —de ahí el «por ejemplo»—; (b) debe decir que ocurre **solo al pulsar**, porque es lo que hace el código (`src/components/ui/FormControls.tsx:162-167`); (c) debe pasar `FORBIDDEN_TECHNICAL_JARGON` (`src/legal/custodyNotices.ts:26-37`) y la regla 9, que prohíbe vocabulario de almacenamiento, cifrado, navegador o API en la copia para médicos. «Navegador» es el límite: si el revisor de la Fase 3 encuentra una forma más llana («la función de voz de tu teléfono o computadora»), es mejor.

### La afirmación fuerte y las dos salidas

Una frase del tipo «la aplicación no envía datos a terceros» solo es defendible si el dictado queda **fuera** de su alcance: o se divulga la excepción, o se elimina la excepción. No hay una tercera vía honesta. Las dos opciones son del dueño del producto, no de este documento:

- **(a) Divulgar la transferencia** en `privacidad.md`, con la frase patrón de arriba y una sección propia. **Costo:** la política deja de poder prometer aislamiento total; el producto se ve menos «zero-knowledge» de lo que el marketing sugiere, y el médico debe decidir si dicta o no.
- **(b) Quitar o condicionar el dictado** para que la afirmación sea verdadera: eliminar la función, o exigir procesamiento en el dispositivo (`processLocally`) y no ofrecerla donde no se garantice. **Costo:** se pierde la función que el producto vende para consultorio (y `processLocally` no está verificado como disponible en los navegadores objetivo: `No verificado`), además de tocar `src/lib/voice.tsx`, que hoy está fuera del alcance de este plan.

### Lo que este archivo no decide

No elige entre (a) y (b), no redacta la política, no cita leyes y no opina sobre validez documental. Eso es la Fase 1 (investigación) y la Fase 3 (redacción).

**Cierre del 2026-12-13.** El dueño eligió la opción (b): la función de dictado se eliminó del producto. La frase patrón y las dos salidas de arriba quedan como registro de la decisión, no como trabajo pendiente.

---

## Tabla

| Afirmación | Evidencia (archivo:línea) | Destino | ¿Sale del dispositivo? |
| :--- | :--- | :--- | :--- |
| Existen 6 tablas IndexedDB en la base `MedicaPermanenteDB` | `src/db/dexie.ts:22-27`, `33-40` | IndexedDB local | No |
| `patients` guarda el paciente cifrado con AES-GCM | `src/db/dexie.ts:154-172`; `src/crypto/vault.ts:104-107` | IndexedDB local | No |
| `consultations` guarda el contenido clínico cifrado pero deja `patientId` en claro | `src/db/dexie.ts:38`, `201-207` | IndexedDB local | No |
| `doctorSettings` cifra nombre, registro y datos del consultorio | `src/db/dexie.ts:115-132`; `src/types/index.ts:26-38` | IndexedDB local | No |
| `preferences` se guarda en claro y se lee antes de desbloquear | `src/db/dexie.ts:87-104`; `src/types/index.ts:44-50` | IndexedDB local | No |
| `vaultMeta` guarda sal y llaves envueltas, nunca la DEK en claro | `src/crypto/vault.ts:3-14`, `130-157` | IndexedDB local | No |
| La DEK desbloqueada se guarda en claro en `sessionStorage` | `src/lib/session.ts:11`, `36-47` | sessionStorage local | No |
| La sesión sobrevive a recargar y caduca a los 30 minutos | `src/lib/session.ts:1-8`, `10`, `102-131` | sessionStorage local | No |
| El token OAuth de Drive vive en `sessionStorage` sin cifrar | `src/lib/googleDrive.ts:22`, `240-264` | sessionStorage local | No |
| El estado de Drive (conectado, última copia, cupo) vive en `localStorage` | `src/lib/googleDrive.ts:21`, `111-145` | localStorage local | No |
| `mp.onboarded.v1` es un booleano permanente | `src/lib/onboarding.ts:6-21` | localStorage local | No |
| `mp.firstRun.v1` y `mp.demoNotice.v1` son booleanos de primera ejecución | `src/db/firstRun.ts:14`, `45`; `src/components/patients/PatientsPage.tsx:27`, `53` | localStorage local | No |
| `mp.recentTemplates.v1` guarda hasta 5 identificadores de plantilla | `src/lib/recentTemplates.ts:6-27` | localStorage local | No |
| El service worker cachea el cascarón, las fuentes y la marca de agua | `public/sw.js:1-15`, `23-29` | Cache Storage local | No |
| La app no tiene borrado total de los almacenes locales | `src/db/dexie.ts` (sin borrado de `vaultMeta`); `src/lib/googleDrive.ts` (sin `removeItem`) | — | No |
| La app no tiene botón para desconectar ni revocar Drive | `src/lib/googleDrive.ts` (solo escribe estado y token) | Google Drive | — |
| El respaldo cifrado incluye `vaultMeta`, es decir la llave envuelta | `src/db/dexie.ts:295-322` | Google Drive | **Sí** |
| El respaldo se sube como `.mpenc` a `medica_permanente/respaldos` | `src/lib/googleDrive.ts:17-19`, `408-423` | `www.googleapis.com` | **Sí** |
| La llave de respaldo se sube en texto claro a `medica_permanente/llave` | `src/lib/googleDrive.ts:389-402`; `src/lib/recoveryKeyFile.ts:11-22` | `www.googleapis.com` | **Sí** |
| Llave en claro + respaldo permiten descifrar todo el contenido clínico | `src/crypto/vault.ts:3-14`, `144-145`; `src/db/dexie.ts:307-321` | Google Drive | **Sí** |
| Hay subida automática de respaldos sin confirmación por cada envío | `src/components/ui/DriveAutoBackup.tsx:25-48` | Google Drive | **Sí** |
| El scope es solo `drive.file` | `src/lib/googleDrive.ts:15` | Google Identity Services | — |
| El script de Google Identity Services se carga al arrancar la app | `src/App.tsx:96-97`; `src/lib/googleDrive.ts:208-234` | `accounts.google.com` | **Sí** |
| El token se pide con popup de consentimiento y puede cancelarse | `src/lib/googleDrive.ts:280-296` | `oauth2.googleapis.com` | **Sí** |
| Solo hay un `fetch` en todo el bundle: la API de Drive | `src/lib/googleDrive.ts:309-320` | `www.googleapis.com` | **Sí** |
| El dictado usa la Web Speech API del navegador, sin dependencia | `src/lib/voice.tsx:1-12`, `39-46`; `package.json:18-28` | Servicio de voz del navegador | **Sí** |
| El dictado fija `es-VE` y no pide procesamiento local | `src/lib/voice.tsx:127-129` (sin `processLocally` en el repositorio) | Servicio de voz del navegador | **Sí** |
| El dictado se bloquea sin conexión: la app asume reconocimiento remoto | `src/lib/voice.tsx:111-114`; `src/i18n/es.json:520` | Servicio de voz del navegador | **Sí** |
| El dictado solo empieza con una pulsación del médico | `src/lib/voice.tsx:108-153`; `src/components/ui/FormControls.tsx:162-167` | Servicio de voz del navegador | **Sí** |
| La capacidad de dictar está activa por defecto en todo campo de texto | `src/components/ui/FormControls.tsx:56`, `73` | Servicio de voz del navegador | — |
| El dictado no se detiene al perder el foco del campo | `src/components/ui/FormControls.tsx:87-90` (sin `stop()` en `blur`) | Servicio de voz del navegador | **Sí** |
| La transcripción se añade al campo y sigue el camino cifrado normal | `src/lib/voice.tsx:130-139`; `src/components/ui/FormControls.tsx:74-78` | IndexedDB local | No |
| La CSP no cubre el audio del dictado, que no es `fetch` | `netlify.toml:36`; `src/lib/voice.tsx:39-46` | Servicio de voz del navegador | **Sí** |
| Por defecto el navegador decide si reconoce en remoto o en local | MDN `Using the Web Speech API` (URL citada en §4) | Servicio de voz del navegador | **Sí** |
| Todo el tráfico del sitio llega a Netlify con IP y `User-Agent` | `netlify.toml:1-3`, `18-21` | Netlify | **Sí** |
| El enlace de WhatsApp solo se abre si el médico lo pulsa | `src/print/watermarkPromptConfig.ts:110-122`; `src/components/settings/SettingsAndPlansView.tsx:211` | WhatsApp (Meta) | **Sí, al pulsar** |
| El mensaje de WhatsApp lleva datos del médico y del consultorio, no de pacientes | `src/print/watermarkPromptConfig.ts:100-121` | WhatsApp (Meta) | **Sí, al pulsar** |
| No hay analítica ni reporte de errores | `package.json:18-43`; `netlify.toml:36` | Ninguno | No |
| No hay fuentes de terceros: las 8 woff2 son locales | `src/styles/index.css:12-73`; `public/fonts/`; `netlify.toml:36` | Ninguno | No |
| No hay cookies de la app | sin `document.cookie` en `src/` | Ninguno | No |
| No hay backend ni almacenamiento clínico en servidores del proveedor | `netlify.toml:1-3`; `src/hooks/useClinic.ts:106-170` | Ninguno | No |
| La CSP permite `*.googleusercontent.com` sin código que lo use | `netlify.toml:36`; sin coincidencias en `src/` | Ninguno | No |
| La copia para médicos prohíbe el vocabulario técnico | `src/legal/custodyNotices.ts:26-37` | — | — |

**Nota del 2026-12-13.** Las filas del dictado —desde «El dictado usa la Web Speech API» hasta «Por defecto el navegador decide…»— registran el estado anterior. La función se retiró ese día y el código que citan ya no existe; ninguna de esas filas describe el producto actual.
