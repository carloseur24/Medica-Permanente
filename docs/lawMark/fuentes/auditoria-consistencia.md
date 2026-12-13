# Auditoría de consistencia — código frente a la copia legal

## Encargo, fecha y efecto

**Propósito.** Verificar contra el código que se publica las 23 afirmaciones que `privacidad.md` y `terminos.md` van a usar como hechos. Una frase que el código contradice no es un defecto de redacción: es una declaración falsa en un documento que leen médicos y el revisor de OAuth de Google.

**Fecha:** 2026-12-13.

**Efecto:** este archivo condiciona la publicación de `docs/lawMark/privacidad.md` y `docs/lawMark/terminos.md`. Ninguna de las dos se publica con un bloqueante abierto de la última sección.

**Método.** Lectura directa de `src/`, `public/`, `index.html`, `netlify.toml` y `vite.config.ts` sobre la rama `main`. No se ejecutó la aplicación ni se modificó código. Cuando una afirmación no se pudo cerrar con lo que hay en el repositorio, dice `PARTIAL` y nombra lo que falta. Un veredicto sin `archivo:línea` no vale y no está aquí.

**Qué NO prueba este archivo.** Que el navegador concreto del médico se comporte como el código. Eso está marcado `No verificado` en `docs/lawMark/fuentes/data-flows.md` y sigue siéndolo.

---

## Veredicto

De las 23 afirmaciones: **14 HOLDS**, **1 CONTRADICTED**, **8 PARTIAL**.

**Actualización 2026-12-13 (Fase 2b).** El #12 pasó de `CONTRADICTED` a `PARTIAL` porque el código cambió, no porque la copia se suavizara: las dos rutas de cierre llaman ahora a `queryClient.clear()`. El registro original del hallazgo se conserva dentro de su sección, debajo del veredicto nuevo.

---

## Contradicciones

Ordenadas por gravedad jurídica: primero lo que puede costarle dinero o una reseña negativa a un médico, después lo que hace falsa la promesa central del producto, al final lo que solo obliga a matizar una frase. El #12 ya no es una contradicción; se queda aquí para no perder el rastro de qué decía el código antes de la Fase 2b.

### 1. #19 — La interfaz pone precio a planes que la aplicación no puede entregar

**Veredicto: PARTIAL.**

**Evidencia.** `src/i18n/es.json:423` publica `$15` al mes, `:428` pone el botón en «Activar Pro» (presente, no futuro), y `:430-431` ofrece `$45` como «pago único» con `:435` prometiendo «Reservar licencia». Los dos botones son enlaces de WhatsApp, no un cobro: `src/components/settings/SettingsAndPlansView.tsx:587-594` y `:618-625`. Ninguna interfaz escribe `licenseTier`: solo existe el valor por defecto `'free'` en `src/db/dexie.ts:71`, y se lee en `src/App.tsx:418`, `src/components/settings/SettingsAndPlansView.tsx:79` y `src/components/editor/ConsultationWorkspace.tsx:83`. No hay ruta, formulario ni webhook que lo cambie.

**Qué se publicaría mal.** Unos términos que presenten Pro, Vitalicio, Universitario o Team como productos adquiribles hoy. Un médico puede pagar $15 o $45 por WhatsApp y no recibe ninguna licencia: el build ya le da todo por `BETA_MODE_UNLOCK_ALL` y su `licenseTier` seguirá en `'free'`. La contrapartida tampoco es gratuita: `src/i18n/es.json:47` promete que «tu copia de seguridad nunca tendrá costo», mientras `:425` vende el respaldo automático como beneficio Pro. Dos frases del mismo producto se contradicen.

**Arreglo más barato: copy.** En `terminos.md`, los cuatro planes y el beneficio fundador se escriben en futuro («previstos», «cuando termine la beta») y sin precio como oferta vigente; en la pestaña Planes se retira el precio (`es.json:423`, `:430`) o se etiqueta «precio previsto, todavía no cobrable». El arreglo de código —una ruta que asigne `licenseTier`— es caro y está fuera del alcance del plan.

### 2. #5 — «El único destino de red es Google» es falso

**Veredicto: CONTRADICTED.**

**Evidencia.** Lo que sí es cierto: en `src/` solo hay un `fetch` (`src/lib/googleDrive.ts:310`), y al arrancar la app solo se piden el propio origen y el script de Google (`src/App.tsx:97`, `src/lib/googleDrive.ts:16`, `:208-234`). Lo que falta en esa lista:

- **WhatsApp.** `src/print/watermarkPromptConfig.ts:121` construye `https://wa.me/${phone}?text=...` con datos del médico y del consultorio; se ofrece desde `src/components/settings/SettingsAndPlansView.tsx:385`, `:588`, `:619`, `:636`, `:650` y `:670` (constructor en `:211`).
- **El servicio de voz del navegador.** `src/lib/voice.tsx:39-46` usa la Web Speech API; la app ni siquiera intenta arrancar sin red (`:111-114`), lo que solo tiene sentido si el audio se procesa fuera. La CSP no lo cubre porque no es `fetch` (`netlify.toml:36`).
- **Netlify**, que ve IP y `User-Agent` en cada visita (`netlify.toml:1-3`).

**Qué se publicaría mal.** Cualquier frase del tipo «solo hablamos con Google» o «cero solicitudes a terceros». Es exactamente el punto que el propio plan dio por bueno y que la Fase 2 desmintió (`plans/legal-google-oauth.md:46-54`). Para el revisor de Google es peor que un matiz: el requisito es divulgar cómo se accede, usa, almacena y comparte datos, y una política que omite al proveedor de voz falla por omisión, no por exceso.

**Arreglo más barato: copy.** Dos frases, no una: (a) la app solo envía datos a Google, y solo a tu propio Drive, cuando tú lo autorizas; (b) al pulsar el micrófono, el audio va al servicio de voz de tu navegador. El destino exacto por navegador sigue `No verificado`: se escribe «por ejemplo Google si usas Chrome» y no se nombra un host.

### 3. #1 — La llave sí se guarda en claro: en `sessionStorage`

**Veredicto: PARTIAL.**

**Evidencia.** El cifrado se sostiene: las cuatro tablas clínicas guardan un `CryptoEnvelope` AES-GCM (`src/crypto/vault.ts:76-88`, `:104-112`) y ninguna escritura las salta (`src/db/dexie.ts:115-132`, `:154-172`, `:189-209`, `:241-256`; no hay otro `put` sobre esas tablas fuera de `src/db/dexie.ts`, y `src/hooks/useClinic.ts` solo pasa por esas funciones). La segunda mitad de la afirmación no se sostiene: `persistSession` exporta la DEK en crudo y la guarda en base64 (`src/lib/session.ts:36-47`), y el módulo lo dice con el nombre de la función. `src/crypto/vault.ts:42-46` la genera extraíble, que es lo que permite esa exportación.

**Qué se publicaría mal.** «La llave nunca se guarda» o «la llave solo existe mientras escribes tu clave». La llave en claro vive en el almacenamiento de la pestaña hasta el bloqueo, los 30 minutos o el cierre de la pestaña. Es una decisión de diseño defendible —es lo que hace que recargar no cierre la sesión—, pero no es lo que dice la frase.

**Arreglo más barato: copy.** Una cláusula: «mientras el consultorio está abierto, tu llave queda en esta pestaña para que no tengas que escribirla otra vez; al bloquear o tras 30 minutos sin actividad se borra». El arreglo de código (no persistir la DEK y pedir la clave en cada recarga) rompe la regla 6 de `AGENTS.md` y no se hace.

### 4. #12 — Datos descifrados y un token de Google sobreviven al bloqueo

**Veredicto actualizado el 2026-12-13: PARTIAL, en la dirección favorable.**

**Qué cambió.** Las dos rutas de cierre hacen `clearSession()`, `setDek(null)`, volver a la lista de pacientes **y** `queryClient.clear()`: `src/App.tsx:135` en el vencimiento por inactividad y `:144` en `lockNow`, ambas después de `setDek(null)`. `queryClient` ya no se declara sin usarse: viene de `useQueryClient()` (`:62`).

**Evidencia de la Fase 2b.** El desarrollador verificó con una sonda contra `@tanstack/query-core` 5.108.7 —no contra documentación— que, tras el bloqueo, los arreglos descifrados de `patients`, `consultations`, `doctorSettings` y `customExtensions` quedan en `undefined`; que estando bloqueada la consulta clínica no sale a buscar nada (`fetchStatus: idle`); que al desbloquear cada una se relee una vez del IndexedDB, lo que produce la rama `t('app.loading')` que ya existe; y que limpiar en vuelo no deja rechazos sin manejar. Esa sonda no la re-ejecuté: lo que verifiqué en el código es que las dos llamadas existen, en esas líneas y en ese orden.

**Lo que sigue siendo cierto, y por eso el veredicto no es `HOLDS`.** (a) El token de Drive vive en una variable de módulo (`src/lib/googleDrive.ts:238`) y en `sessionStorage` (`:255-264`), y `clearSession()` solo borra `mp.session.v1` (`src/lib/session.ts:78-84`): sobrevive al bloqueo hasta cerrar la pestaña. (b) Las preferencias se vuelven a leer en claro al bloquear (`src/db/dexie.ts:87-91`), y no son clínicas. Ninguna de las dos es contenido de una historia.

**Qué se publica ahora.** Sí: «Al bloquear, el contenido descifrado de las historias se descarta de la memoria de esta pestaña.» No: «nada sobrevive al bloqueo» ni ninguna fórmula equivalente, porque el permiso de Drive sigue vivo hasta cerrar la pestaña y un ajuste de presentación se vuelve a leer sin llave.

**Registro original del hallazgo, conservado.** `lockNow` y el vencimiento por inactividad hacían tres cosas: `clearSession()`, `setDek(null)` y volver a la lista de pacientes. No tocaban la caché de consultas, y `queryClient` se declaraba en `src/App.tsx:61` sin usarse nunca. Las claves de consulta son constantes (`src/hooks/useClinic.ts:23-30`), con `staleTime: Infinity` (`:37`, `:46`; también `src/main.tsx:30`), y los hooks siguen montados porque se ejecutan antes del retorno temprano de `App`. Resultado: el arreglo descifrado de `patients`, `consultations`, `doctorSettings` y `extensions` seguía en memoria tras el bloqueo, sin límite de tiempo mientras la pestaña viviera. Segundo superviviente: el token de Drive. La caché del service worker está limpia: solo guarda cascarón, fuentes e imágenes (`public/sw.js:1-19`).

**Qué se habría publicado mal.** «Al bloquear, la aplicación olvida la llave y los datos» o cualquier promesa de que el bloqueo borra el contenido de la memoria. También era el punto donde un revisor técnico de Google podía leer la política y comprobar lo contrario en diez minutos.

**Arreglo aplicado.** Dos líneas en `src/App.tsx` (`:135` y `:144`): `queryClient.clear()`. La frase fuerte sobre las historias ya es verdadera; el absoluto sigue prohibido por los dos supervivientes que quedan.

### 5. #13 — Borrar no borra las copias que ya están en Drive

**Veredicto: PARTIAL.**

**Evidencia.** En IndexedDB el borrado es duro, sin lápida: `deleteConsultation` llama a `database.consultations.delete` (`src/db/dexie.ts:276-281`) y `deletePatientData` borra, en una transacción, todas las historias del paciente y luego el paciente (`:284-293`). No hay `deletedAt` ni marca de borrado en `src/types/index.ts:71-132`. Pero ninguna llamada de `src/` usa el método `DELETE`, y `src/lib/googleDrive.ts:389-431` solo sube: los `.mpenc` ya escritos en `medica_permanente/respaldos` no se borran ni se rotan. El registro borrado tampoco desaparece de la caché de consultas hasta que la invalidación puede ejecutarse (`src/hooks/useClinic.ts:124-126`, `:151`), y con la sesión bloqueada la consulta está deshabilitada.

**Qué se publicaría mal.** «Al borrar un paciente, sus datos desaparecen definitivamente.» Es cierto en el dispositivo y falso en el Drive del médico, que es donde el propio producto manda la copia. Para el derecho de destrucción del art. 28 CRBV, la frase sin matiz es la más expuesta de todo el paquete.

**Arreglo más barato: copy.** Decir que el borrado elimina el registro del dispositivo y que las copias ya guardadas en Google Drive deben borrarse desde Drive; añadir la ruta. El arreglo de código —que la app borre sus propios `.mpenc` al borrar un paciente— exigiría `drive.file` con `DELETE`, está fuera de alcance y no resuelve las copias descargadas.

### 6. #18 — El interruptor de beta está fijo en `true` y el límite gratuito es inerte

**Veredicto: PARTIAL.**

**Evidencia.** `BETA_MODE_UNLOCK_ALL = true` (`src/templates/config.ts:8`) es una constante de compilación, no una variable de entorno: **todo build de producción desbloquea todo**. `MAX_FREE_EXTENSIONS = 5` existe (`:17`), pero `canAddExtension` devuelve `true` antes de mirarlo (`:29`) y `getRemainingFreeExtensions` devuelve `'beta_unlimited'` (`:39`). Lo mismo con el respaldo automático: `isAutomationAllowed` devuelve `true` para el plan gratuito (`:44-49`). El beneficio fundador sí coincide: `BETA_REWARD_MONTHS = 3` (`:11`) y `docs/lawMark/fuentes/borrador-2026-12-terminos-y-privacidad.md` §6 dice tres meses.

**Qué se publicaría mal.** Si `terminos.md` enumera los planes con sus características en presente y afirma «5 extensiones en el plan gratuito», describe un producto que hoy no existe. El borrador actual ya lo hace bien: el §6 del mismo borrador dice «fase Beta de validación con todas las utilidades desbloqueadas sin límites» y conjuga los planes en futuro. Ese párrafo es el activo que hay que conservar, no reescribir.

**Arreglo más barato: copy.** Mantener el encuadre beta y escribir `MAX_FREE_EXTENSIONS` como «límite previsto del plan gratuito cuando termine la beta». Detalle menor de código: `SettingsAndPlansView.tsx:541` escribe `months: 3` a mano en vez de usar `BETA_REWARD_MONTHS`, así que el dato puede divergir del texto legal sin que nadie lo note.

### 7. #15 — La cadencia de 3 al día se cumple; la separación de 6 h no siempre

**Veredicto: PARTIAL.**

**Evidencia.** El tope y el intervalo están declarados (`src/lib/googleDrive.ts:93-94`) y se aplican al calcular cuántas copias se deben: `getDueBackups` resta las de hoy y devuelve como máximo `remaining` (`:176-197`). Pero la recuperación de atrasos devuelve varias copias a la vez y el componente las sube en un bucle seguido (`src/components/ui/DriveAutoBackup.tsx:36-39`): al abrir la app tras un día cerrado se escriben tres archivos en segundos, no uno cada seis horas. Y la condición de plan no filtra nada: `isAutomationAllowed` (`src/templates/config.ts:44-49`) devuelve `true` para todos por `BETA_MODE_UNLOCK_ALL`.

**Qué se publicaría mal.** «Se respalda automáticamente cada 6 horas.» Lo correcto es «hasta tres veces al día, cuando la app está abierta», que es lo que hace el código. Hoy, además, no es una función de pago: la política no debe presentarla como tal.

**Arreglo más barato: copy.** Una frase: «hasta tres copias al día, repartidas en franjas de seis horas, la primera vez que abras la aplicación en cada franja». El código no necesita cambios para ser honesto.

### 8. #10 — Cerrar la pestaña también termina la sesión

**Veredicto: PARTIAL.**

**Evidencia.** El temporizador y el desbloqueo son correctos (`src/lib/session.ts:10`, `:102-131`). Pero la llave vive en `sessionStorage` (`:11`, `:36-47`), así que cerrar la pestaña la borra y abrir una nueva exige la clave. El propio archivo lo dice en su comentario (`:5-7`). Además, `restoreSession` limpia la sesión si el contenido está corrupto (`:49-67`). El texto de producto ya arrastra la imprecisión: `src/i18n/es.json:412` enumera solo el bloqueo y los 30 minutos.

**Qué se publicaría mal.** «La sesión termina solo cuando pulsas Bloquear o tras 30 minutos.» Un médico que cierra la pestaña y vuelve encontrará la pantalla de la clave y creerá que algo falló.

**Arreglo más barato: copy.** Añadir «o al cerrar la pestaña». No hay arreglo de código razonable: es el comportamiento de `sessionStorage` y es el lado seguro.

### 9. #22 — Dos abreviaturas en español fuera de i18n en la hoja impresa

**Veredicto: PARTIAL.**

**Evidencia.** `npm run check:i18n` pasa, pero el gate solo mira nodos de texto JSX y cinco atributos (`scripts/check-i18n.mjs:12-14`). La tabla de RX de `src/components/print/PrintableDocument.tsx:298` y `:306-309` escribe literalmente `'ESF'`, `'CIL'`, `'EJE'`, `'ADD'`, `'CERCA'`, `'AV LEJOS'` y `'AV CERCA'` dentro de un arreglo, donde el gate no llega. `CERCA`, `AV LEJOS` y `AV CERCA` son español visible en el documento que se imprime y se archiva.

**Qué se publicaría mal.** Nada grave por sí solo, pero contradice la regla 1 de `AGENTS.md` en el único artefacto que sale del producto hacia un expediente. Hallazgo aparte, del mismo tipo y de más peso: el consentimiento informado (`src/i18n/es.json:501`) cita «la Ley Orgánica de Salud», que no tiene fila en `docs/lawMark/fuentes/research-venezuela-derecho.md`; las otras tres citas del mismo párrafo sí están verificadas. Ese texto se imprime en cada historia.

**Arreglo más barato: copy + código menor.** Las abreviaturas clínicas son datos, no prosa: se documenta la excepción y no se toca. La cita sin fila se resuelve antes de publicar: o se añade la fila verificada, o se quita «Ley Orgánica de Salud» del consentimiento.

---

## Afirmaciones que se sostienen

Las catorce que la Fase 3 puede citar como hechos. Son el activo del documento: si alguna se cae, se cae con ella la credibilidad del resto.

1. **#2 — Nada clínico en `localStorage`.** Solo hay cinco claves y ninguna lleva contenido de paciente: `mp.drive.v1` (estado y cupo, `src/lib/googleDrive.ts:21`, `:111-145`), `mp.onboarded.v1` (`src/lib/onboarding.ts:6-21`), `mp.firstRun.v1` (`src/db/firstRun.ts:14`, `:45`), `mp.demoNotice.v1` (`src/components/patients/PatientsPage.tsx:27`, `:53`) y `mp.recentTemplates.v1`, que guarda como máximo cinco identificadores de plantilla (`src/lib/recentTemplates.ts:6-27`).
2. **#3 — La llave de respaldo no se dibuja en pantalla.** El componente que la maneja tiene dos botones y ningún nodo de texto con la llave: `src/components/ui/RecoveryKeyActions.tsx:13-16`, `:45-64`. Viaja a un archivo (`src/lib/recoveryKeyFile.ts:24-34`) o al Drive del médico (`src/lib/googleDrive.ts:389-402`), y la interfaz lo dice: `src/i18n/es.json:97`.
3. **#4 — El vínculo paciente↔historia se lee sin llave.** `patientId` y `templateId` se guardan en claro y se indexan (`src/db/dexie.ts:38`, `:201-207`), y se consultan por índice sin descifrar (`:216`). La app misma cuenta historias por paciente leyendo solo ese campo (`src/hooks/useClinic.ts:70-77`).
4. **#6 — Sin analítica, sin reporte de errores, sin telemetría.** No hay paquete que lo haga (`package.json:18-28`), ninguna coincidencia de `gtag`, `plausible`, `posthog`, `mixpanel`, `umami`, `sentry`, `bugsnag`, `rollbar`, `datadog`, `amplitude` ni `segment` en `src/`, `index.html` ni `netlify.toml`, y `connect-src` solo permite el propio origen y Google (`netlify.toml:36`).
5. **#7 — Sin fuentes ni hojas de estilo externas.** Las ocho caras apuntan a `/fonts/` (`src/styles/index.css:17-78`); `index.html:12-32` solo enlaza iconos, manifiesto y su propio módulo; `font-src 'self' data:` (`netlify.toml:36`).
6. **#8 — El dictado es del navegador y la transcripción nunca se envía.** `window.SpeechRecognition ?? window.webkitSpeechRecognition` (`src/lib/voice.tsx:39-46`), sin dependencia añadida (`package.json:18-28`); la transcripción entra al campo activo (`:126-139`) y sigue el camino cifrado. El único `fetch` en `src/` es el de Drive (`src/lib/googleDrive.ts:309-320`); el service worker solo repite peticiones al propio origen (`public/sw.js:42`, `:57`). **Límite que la copia no puede cruzar:** el audio sí sale del dispositivo.
7. **#9 — Recargar no cierra la sesión.** La DEK se rehidrata desde `sessionStorage` (`src/lib/session.ts:49-67`) y el arranque la restaura antes de pintar (`src/App.tsx:99-110`). Única excepción: dato corrupto, que limpia la sesión (`src/lib/session.ts:63-66`).
8. **#11 — La llave solo persiste en `sessionStorage` y `clearSession()` la borra.** Una sola clave, `mp.session.v1` (`src/lib/session.ts:11`, `:36-47`); `removeItem` en `:78-84`; se llama al bloquear y al vencer (`src/App.tsx:129`, `:136`).
9. **#14 — Borrar exige escribir el nombre o el número.** El botón está deshabilitado hasta que el texto coincide, con normalización de acentos y mayúsculas (`src/components/ui/ConfirmDeleteModal.tsx:35-38`, `:122-130`). Los cuatro puntos de borrado lo usan (`src/components/patients/PatientsPage.tsx:165`; `src/components/patients/PatientDetailPage.tsx:220`, `:234`; `src/components/editor/ConsultationWorkspace.tsx:470`) y no hay un solo `window.confirm` en `src/`.
10. **#16 — El respaldo es el mismo sobre cifrado que el almacenamiento local.** Las dos rutas llaman a la misma función (`src/db/dexie.ts:307-321`; `src/lib/googleDrive.ts:411-423`; descarga local en `src/components/settings/SettingsAndPlansView.tsx:109-119`), así que sube exactamente las mismas filas. **Límite:** el sobre también lleva `preferences` y la sal y llaves envueltas de `vaultMeta`, y conserva el `patientId` en claro igual que IndexedDB. Ningún contenido clínico viaja legible.
11. **#17 — El scope es exactamente `drive.file`.** Una sola constante (`src/lib/googleDrive.ts:15`) y un solo cliente de token que la usa (`:280-296`). No hay `userinfo`, ni `calendar`, ni scope de escritura amplio en todo `src/`.
12. **#20 — La hoja imprime los cuatro campos documentales.** Bloque de firmas con nombre del médico y «Firma y Sello Húmedo», línea del paciente con «Firma y C.I.» y recuadro de huella (`src/components/print/PrintableDocument.tsx:459-472`; textos en `src/i18n/es.json:336-339`), más la cédula del paciente en el encabezado (`PrintableDocument.tsx:273`). Se imprime en los dos modos del documento, porque el bloque está fuera del condicional.
13. **#21 — Marca de agua centrada en cada página y hoja blanca.** El token de hoja es `#ffffff` (`src/styles/index.css:152`) y en impresión se fuerza en `html`, `body` y `.print-sheet` (`:354-375`); la marca de agua pasa a `position: fixed` con `inset: 0`, centrada por flex (`:378-399`), que es lo que la repite en cada página. Se renderiza solo si el médico cargó su logo (`src/components/print/PrintableDocument.tsx:230-238`).
14. **#23 — La lista de jerga prohibida existe y se aplica a la copia de custodia.** Diez términos, abajo. El test los comprueba sobre `CUSTODY_COPY` y el aviso de iOS (`tests/verification.test.ts:275-278`, `:304-307`). **Límite:** no se aplica a `privacidad.md` ni a `terminos.md`; la Fase 3 debe pasarlo a mano.

---

## Tabla

| # | Afirmación | Veredicto | Evidencia | Qué cambia en la copia |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Cifrado AES-GCM antes de escribir y llave nunca en claro | PARTIAL | `src/crypto/vault.ts:76-88`, `:104-112`; `src/db/dexie.ts:154-172`, `:189-209`; `src/lib/session.ts:36-47` | El cifrado se afirma; «la llave nunca se guarda» se sustituye por «vive en esta pestaña hasta bloquear» |
| 2 | Nada clínico en `localStorage` | HOLDS | `src/lib/googleDrive.ts:21`; `src/lib/onboarding.ts:6`; `src/db/firstRun.ts:14`; `src/lib/recentTemplates.ts:6-27` | Se puede afirmar sin matices |
| 3 | La llave de respaldo no se muestra en pantalla | HOLDS | `src/components/ui/RecoveryKeyActions.tsx:13-16`, `:45-64`; `src/lib/recoveryKeyFile.ts:24-34`; `src/i18n/es.json:97` | Se afirma: solo descarga o Drive |
| 4 | El vínculo paciente↔historia se lee sin la llave | HOLDS | `src/db/dexie.ts:38`, `:201-207`, `:216`; `src/hooks/useClinic.ts:70-77` | Debe divulgarse: se ve cuántas historias y de qué plantilla, no qué dicen |
| 5 | El único destino de red es Google | CONTRADICTED | `src/print/watermarkPromptConfig.ts:121`; `src/lib/voice.tsx:39-46`, `:111-114`; `netlify.toml:1-3`, `:36`; `src/lib/googleDrive.ts:310` | Se nombran tres destinos: Google, WhatsApp al pulsar, y el servicio de voz del navegador |
| 6 | Sin analítica, telemetría ni reporte de errores | HOLDS | `package.json:18-28`; `netlify.toml:36`; `index.html:36` | Afirmación negativa segura |
| 7 | Sin fuentes ni hojas de estilo externas | HOLDS | `src/styles/index.css:17-78`; `index.html:12-32`; `netlify.toml:36` | Afirmación negativa segura |
| 8 | Dictado con la API del navegador, transcripción nunca enviada | HOLDS | `src/lib/voice.tsx:39-46`, `:126-139`; `src/lib/googleDrive.ts:309-320` | Se afirma lo del texto; el audio que sale del equipo se divulga aparte |
| 9 | Recargar no cierra la sesión | HOLDS | `src/lib/session.ts:49-67`; `src/App.tsx:99-110` | Se afirma |
| 10 | La sesión termina solo al bloquear o a los 30 minutos | PARTIAL | `src/lib/session.ts:5-7`, `:10`, `:11`, `:102-131`; `src/i18n/es.json:412` | Se añade «o al cerrar la pestaña» |
| 11 | La llave solo persiste en `sessionStorage` y `clearSession()` la borra | HOLDS | `src/lib/session.ts:11`, `:36-47`, `:78-84`; `src/App.tsx:129`, `:136` | Se afirma |
| 12 | Nada sobrevive al bloqueo en memoria ni en caché | PARTIAL (era CONTRADICTED; Fase 2b) | `src/App.tsx:135`, `:144` (`queryClient.clear()`), `:62`; `src/lib/googleDrive.ts:238`, `:255-264`; `src/lib/session.ts:78-84`; `src/db/dexie.ts:87-91` | Sí: «el contenido descifrado de las historias se descarta de la memoria de esta pestaña». No: «nada sobrevive», porque el token de Drive y las preferencias siguen hasta cerrar la pestaña |
| 13 | Borrar elimina de forma permanente | PARTIAL | `src/db/dexie.ts:276-281`, `:284-293`; `src/lib/googleDrive.ts:389-431` (sin `DELETE`) | Se dice «del dispositivo» y se remite a borrar las copias en Drive |
| 14 | Borrado con confirmación escrita y sin `window.confirm` | HOLDS | `src/components/ui/ConfirmDeleteModal.tsx:35-38`, `:122-130`; `PatientsPage.tsx:165`; `PatientDetailPage.tsx:220`, `:234`; `ConsultationWorkspace.tsx:470` | Se afirma |
| 15 | Respaldo automático máximo 3 al día, cada 6 h, solo si el plan lo permite | PARTIAL | `src/lib/googleDrive.ts:93-94`, `:176-197`; `src/components/ui/DriveAutoBackup.tsx:26`, `:36-39`; `src/templates/config.ts:8`, `:44-49` | «Hasta tres al día, la primera vez que abras la app en cada franja»; no es función de pago hoy |
| 16 | El sobre subido es el mismo cifrado, nunca en claro | HOLDS | `src/db/dexie.ts:307-321`; `src/lib/googleDrive.ts:411-423`; `SettingsAndPlansView.tsx:109-119` | Se afirma para el contenido clínico; no decir que el sobre es opaco (lleva `patientId` y preferencias) |
| 17 | El scope es exactamente `drive.file` | HOLDS | `src/lib/googleDrive.ts:15`, `:280-296` | Se afirma |
| 18 | Planes con precio, beneficio fundador de 3 meses y `MAX_FREE_EXTENSIONS` | PARTIAL | `src/templates/config.ts:8`, `:11`, `:17`, `:23-31`, `:44-49`; `docs/legal/terminos-y-privacidad.md:24-27` | Todo en futuro; el límite gratuito es «previsto», no vigente |
| 19 | La interfaz no promete nada ausente o incompleto | PARTIAL | `src/i18n/es.json:423`, `:428`, `:430`; `SettingsAndPlansView.tsx:587-594`; `src/db/dexie.ts:71` (`licenseTier` sin escritor) | No se ofrecen precios como oferta vigente; se corrige la contradicción «copia gratis» / «respaldo Pro» |
| 20 | La impresión trae firma, cédula, sello húmedo y huella | HOLDS | `src/components/print/PrintableDocument.tsx:459-472`, `:273`; `src/i18n/es.json:336-339` | Se afirma |
| 21 | Marca de agua centrada en cada página y hoja blanca | HOLDS | `src/styles/index.css:152`, `:354-375`, `:378-399`; `PrintableDocument.tsx:230-238` | Se afirma, con la condición de haber cargado el logo |
| 22 | Sin español fijo en superficies legales | PARTIAL | `src/components/print/PrintableDocument.tsx:298`, `:306-309`; `scripts/check-i18n.mjs:12-14`; `src/i18n/es.json:501` | Se documentan las abreviaturas clínicas; se resuelve la cita «Ley Orgánica de Salud» |
| 23 | `FORBIDDEN_TECHNICAL_JARGON` aplica a la copia | HOLDS | `src/legal/custodyNotices.ts:26-37`; `tests/verification.test.ts:275-278` | La Fase 3 lo pasa a mano: no cubre los documentos nuevos |

**La lista exacta de `FORBIDDEN_TECHNICAL_JARGON`** (`src/legal/custodyNotices.ts:26-37`), que la Fase 3 no puede usar: `indexeddb`, `dexie`, `localstorage`, `caché`, `cache`, `blob`, `ciphertext`, `aes-256`, `webauthn`, `pbkdf2`.

Dos avisos sobre esa lista, porque es más corta de lo que parece: no incluye `cifrado`, `encriptado`, `clave`, `servidor`, `navegador`, `API`, `token`, `base de datos` ni `almacenamiento`; y `aes-256` no coincide con «AES-GCM de 256 bits», que es como la política escribiría el algoritmo. Pasar el filtro no es prueba de que el texto sea llano.

---

## Bloqueantes de publicación

Cuatro. Los demás hallazgos caben en una frase de la política o en un matiz de los términos y no impiden publicar.

1. **Divulgar el dictado y WhatsApp (#5).** Sin esa sección, la política es falsa en el punto que el revisor de Google comprueba. Es el único bloqueante que además impide la verificación de marca.
2. **No afirmar que la llave no se guarda (#1).** La llave sigue en claro en `sessionStorage` mientras el consultorio está abierto: se escribe la vida de la pestaña. El #12 dejó de bloquear: desde la Fase 2b el bloqueo descarta las listas descifradas (`queryClient.clear()` en `src/App.tsx:135` y `:144`), así que la frase sobre las historias se puede firmar; el absoluto «nada sobrevive» sigue prohibido por el permiso de Drive y las preferencias.
3. **Decir que el borrado no alcanza las copias de Drive (#13).** El art. 28 CRBV da derecho a pedir la destrucción; prometerla sin este matiz es la frase más expuesta del paquete.
4. **Encuadrar los planes como futuros y sin precio vigente (#18, #19).** Hay precios y un botón «Activar Pro» en la interfaz, y ninguna ruta que entregue la licencia. Los términos no pueden describir una compra que la app no puede completar.

Fuera de los bloqueantes, dos tareas que no deben olvidarse antes de cerrar la Fase 3: resolver la cita «Ley Orgánica de Salud» del consentimiento impreso (#22) y pasar `FORBIDDEN_TECHNICAL_JARGON` a mano sobre los dos documentos nuevos (#23).

---

## Actualización 2026-12-13 (Fase 6 — endurecimiento)

**Nota añadida al final. Los veredictos y bloqueantes de arriba se conservan como se emitieron.** Esta sección solo registra qué cambió después y qué sigue igual.

- **#19 — el bloqueante de copy quedó cerrado.** La pestaña Planes ya no presenta los planes como oferta vigente: `$15` y `$45` van acompañados de «Precio previsto · todavía no cobrable», y los botones piden información («Avisarme cuando esté disponible», «Preguntar por el beneficio fundador») en lugar de activar o reservar. Los cuatro planes se conservan, en futuro, como exigen `privacidad.md` §8 y `terminos.md` §8. Los mensajes de WhatsApp que abren esos botones dicen «pedir información» y «todavía no cobrable».
- **La contradicción «copia gratis» / «respaldo Pro» se resolvió sin borrar el beneficio.** La portada y la pestaña Planes distinguen ahora la **descarga manual**, gratuita para siempre, del **respaldo automático a Drive**, que es la utilidad prevista de pago.
- **#18 — divergencia de código cerrada, gate intacto.** `SettingsAndPlansView.tsx` y `BetaBanner.tsx` usan `BETA_REWARD_MONTHS` en lugar de escribir `3` a mano. `BETA_MODE_UNLOCK_ALL`, `MAX_FREE_EXTENSIONS` e `isAutomationAllowed` no se tocaron: el veredicto PARTIAL sobre el límite inerte sigue vigente.
- **#19 — lo que no cambió.** Ninguna ruta escribe `licenseTier`; el único valor sigue siendo `'free'` (`src/db/dexie.ts:71`). La copia dice que no hay licencia que comprar porque no la hay, no porque la compra exista y esté desactivada.
- **Dictado — nota de fuente, no veredicto.** `fuentes/data-flows.md:239` registra que el dictado no se detenía al perder el foco. El código ya lo detiene (`src/components/ui/FormControls.tsx` y `src/lib/voice.tsx`) y `privacidad.md` §4 describe el comportamiento nuevo. Ese inventario no se reescribe en esta fase; si se cita, leerlo con esta nota.

---

## Actualización 2026-12-13 (retiro del dictado)

**Nota añadida al final. Los veredictos, hallazgos y bloqueantes de arriba se conservan como se emitieron.** Esta sección solo registra qué dejó de aplicar.

- **#5 — el componente de dictado ya no existe.** El hallazgo listaba tres destinos que faltaban en «el único destino de red es Google»: WhatsApp, el servicio de voz del navegador y Netlify. El dictado se retiró el 2026-12-13 —se eliminó `src/lib/voice.tsx`, junto con el proveedor que lo montaba y el micrófono de `FormControls`—, así que esa parte del hallazgo no describe el código actual. Los otros dos destinos siguen y `privacidad.md` §4 los divulga: WhatsApp al pulsar y Netlify en cada visita. La frase «el único destino de red es Google» sigue siendo falsa, pero ya no por el micrófono.
- **#8 — ya no aplica.** La afirmación «el dictado es del navegador y la transcripción nunca se envía» se sostenía con `HOLDS` y con el límite de que el audio sí salía del dispositivo. Sin dictado no hay afirmación que sostener: la fila y su comentario se conservan como registro y no deben citarse en la copia publicada.
- **Bloqueante 1 — la mitad del dictado quedó cerrada por eliminación, no por divulgación.** El bloqueante pedía «divulgar el dictado y WhatsApp». `privacidad.md` ya no menciona dictado en ninguna sección; la divulgación de WhatsApp sigue en pie y sigue siendo obligatoria. El bloqueante se lee ahora solo por su segunda mitad.
- **La nota de fuente de la Fase 6 sobre `data-flows.md:239` queda sin objeto.** El inventario registraba que la captura no se detenía al perder el foco; sin función no hay captura que detener, y el código que corregía ese defecto ya no existe.
