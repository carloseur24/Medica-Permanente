# Roadmap de lanzamiento

**13 de diciembre de 2026.** Este archivo es la única lista de lo que separa este build de un médico usándolo: lo probado, lo que bloquea el despliegue y lo que falta decidir antes de cobrar.

Marcas: `HECHO` · `BLOQUEADO` · `DECISIÓN` · `INVESTIGAR` · `DESPUÉS`.

## Estado verificado

Lo que sigue se puede comprobar con un archivo y una línea. Lo escrito pero no verificado va en las secciones siguientes.

- `HECHO` — **Los dos documentos existen.** [`privacidad.md`](lawMark/privacidad.md) tiene 10 secciones y anexo; [`terminos.md`](lawMark/terminos.md) tiene 12 y anexo. Ambos fechados 2026-12-13.
- `HECHO` — **El índice del corpus está completo.** [`docs/lawMark/README.md`](lawMark/README.md) tabula los siete archivos con tipo y fecha, y distingue lo publicado de las fuentes internas. `docs/legal/terminos-y-privacidad.md` es un puntero de 9 líneas que mantiene válida la ruta de `AGENTS.md`.
- `HECHO` — **Las dos rutas públicas ganan a la bóveda.** `src/App.tsx:64-67`, `:101-105` y `:294-296` devuelven `LegalPage` antes de `metaLoaded`, `vaultMeta` y `dek`; el arranque no calienta Google en una página legal (`:136`) y la consulta de preferencias se desactiva ahí (`:110`). Verificado en origen frío: documento entero, 0 `localStorage`, 0 `sessionStorage`, 0 filas de bóveda y 0 bases IndexedDB (Fase 4 y Fase 7 de [`plans/legal-google-oauth.md`](../plans/legal-google-oauth.md)).
- `HECHO` — **La aceptación está por encima de la bóveda y tiene versión.** `LEGAL_VERSION = '2026-12-13'` y `mp.legal.v1` en `src/lib/legalAcceptance.ts:15-17`; la puerta se evalúa antes de `vaultMeta` (`src/App.tsx:312-316`), así que también la ve un médico con consultorio creado. Si el navegador no puede guardar, vuelve a pedir la aceptación.
- `HECHO` — **Hay dos canales publicados y una regla que los limita.** `privacidad.md:11-13` y `terminos.md:24`, `:96` publican WhatsApp +58 412-4675911 y `carloseur24@sonderbox.cloud`, en los dos contesta una persona, y la política pide no enviar datos de pacientes por ninguno: el mensaje pasa por los proveedores de esos servicios y no va protegido con la llave. La obligación que creaba el buzón queda cerrada en el texto.
- `HECHO` — **El dictado ya no existe.** No hay `src/lib/voice.tsx` ni referencias a voz en `src/`; `privacidad.md` §4 describe tres destinos de red de la aplicación —Google, WhatsApp y Netlify— y ninguno es un servicio de voz.
- `HECHO` — **La copia de precios no vende.** `src/i18n/es.json:421-422` dicen «previsto» y «todavía no cobrable»; los botones piden información (`:429`, `:436`); cero «Activar Pro» o «Reservar licencia» en `src/`.
- `HECHO` — **Los cuatro bloqueantes del audit están cerrados en el texto publicado.** #19 en la Fase 6; #1 y #13 porque `privacidad.md` §6 y §7 dicen lo que el código hace; #5 porque §4 divulga WhatsApp y Netlify y el dictado se retiró. La auditoría conserva el veredicto emitido y no anota el cierre de #1 y #13: la prueba es el documento, no el audit.
- `HECHO` — **El conteo del audit, tal como se emitió.** 23 afirmaciones: 14 `HOLDS`, 8 `PARTIAL`, 1 `CONTRADICTED`; el #12 pasó a `PARTIAL` el mismo día (14 / 9 / 0). El retiro del dictado dejó sin objeto la #8 —un `HOLDS` menos—, así que sobre 22 vigentes el reparto es 13 / 9 / 0. Detalle en [`fuentes/auditoria-consistencia.md`](lawMark/fuentes/auditoria-consistencia.md).
- `HECHO` — **Gates y typecheck en verde.** `npm run verify` sale 0 hoy: `check:ui`, `check:i18n`, `check:tokens` y `tsc --noEmit`.

## Bloqueantes de despliegue

En este orden, con una excepción: el 3 se confirma en paralelo y el 5 es opcional.

### 1. Nada está confirmado — `BLOQUEADO`

**Estado.** Rama `main`, 133 rutas sin confirmar —este archivo incluido—: 62 en `src/`, 43 en `public/`, 14 en `docs/`. El árbol ya trae cambios de otra sesión (`docs/reference/README.md` y `medica-permanente-mvp.md` estaban modificados antes de este archivo).

**Por qué bloquea.** La norma del repositorio prohíbe confirmar en `main`. Un `git clean` o un checkout mal hecho se lleva `docs/lawMark/` y las rutas legales. Un despliegue desde un árbol sin confirmar publica lo que haya en disco. Con dos sesiones, un commit de una puede capturar el trabajo a medias de la otra.

**Hecho cuando.** Exista una rama que cumpla `<prefijo>/<tipo>-<descripción>`, los cambios estén en commits atómicos —un archivo por commit— y `npm run verify` siga en verde sobre esa rama.

### 2. Nada está desplegado — `BLOQUEADO`

**Estado.** Las dos rutas devuelven HTTP 200 en producción, pero ese 200 es el cascarón de la SPA. El bundle que producción sirve hoy (`/assets/index-Bmg6w3FO.js`, 433.685 bytes) tiene **0** apariciones de «privacidad», «Política de Privacidad» y `mp.legal.v1`, y **1** de «Activar Pro». Es un build anterior a la Fase 6: sin páginas legales, sin puerta de consentimiento y con la copia de precios vieja.

**Por qué bloquea.** Google exige las URLs vivas para el formulario. Un médico que entra hoy ve «Activar Pro», no el aviso de precio previsto. Y el 200 esconde el fallo: es el riesgo que el plan advirtió en `plans/legal-google-oauth.md:21-24`.

**Hecho cuando.** Un build desde la rama confirmada sirva las dos rutas con el documento entero y el bundle publicado contenga «Precio previsto». La comprobación es la ventana privada de [`entrega-google-oauth.md`](lawMark/entrega-google-oauth.md), sección «Cómo comprobar cada URL antes de enviar».

### 3. Dominio verificado en Search Console — `INVESTIGAR`

**Estado.** El DNS de `sonderbox.cloud` publica `google-site-verification=4Wkg5QaqYNNuNyJLd3mvSdtcKhhPFf9pTbQChhkUhC4`, que es el mecanismo que nombra la entrega (`entrega-google-oauth.md:23-25`). Lo que no está verificado es la consola: que la propiedad aparezca y que **Dominios autorizados** diga `sonderbox.cloud`.

**Por qué bloquea.** Sin la propiedad verificada, la verificación de marca no avanza. Es el bloqueo que se descubre al final del trámite.

**Hecho cuando.** Search Console muestre la propiedad de dominio y el campo de dominios autorizados con `sonderbox.cloud`. Es una comprobación de consola con la cuenta del dueño, no de código.

### 4. Formulario de OAuth — `BLOQUEADO`

**Estado.** Los tres valores están listos (`entrega-google-oauth.md:9-13`); el formulario no se puede enviar hasta que el paso 2 esté hecho y el 3 confirmado. El correo de asistencia es un cuarto valor, separado de las tres URLs: `carloseur24@sonderbox.cloud`, la misma dirección que publica la política (`entrega-google-oauth.md:63`).

**Por qué bloquea.** Un enlace a una política que no existe es peor que un formulario sin enviar: el revisor lo comprueba y el trámite vuelve.

**Hecho cuando.** Esté enviado y la vista previa del consentimiento muestre un solo permiso (`drive.file`), los dos enlaces a `/privacidad` y `/terminos`, `carloseur24@sonderbox.cloud` como correo de asistencia —y reciba de verdad— y `sonderbox.cloud` como dominio autorizado. La comprobación humana del párrafo de uso limitado (`entrega-google-oauth.md:66-68`) entra en este paso.

### 5. Play Store / TWA, si el canal está en el alcance — `DECISIÓN`

**Estado.** La guía ([`docs/twa-playstore-guide.md`](twa-playstore-guide.md)) cubre cinco cosas concretas: dominio HTTPS desplegado; Node 18+ y JDK 17; `bubblewrap init` contra `/manifest.webmanifest`; paquete `ve.medicapermanente.app` con keystore y contraseña guardadas; y `assetlinks.json` con la huella local más la de Play App Signing tras la primera subida. `netlify.toml:13-16` y `:23-27` ya sirven `/.well-known/` con el tipo JSON correcto. El archivo `public/.well-known/assetlinks.json` existe con el paquete correcto y la huella sin reemplazar: `REEMPLAZAR_CON_SHA256_DE_PLAY_APP_SIGNING_O_KEYSTORE`.

**Por qué bloquea.** Sin huella no hay pantalla completa sin barra de Chrome, y sin `.aab` firmado no hay envío. Es un canal, no un requisito del producto: se puede lanzar la web sin él.

**Hecho cuando.** Exista un `.aab` firmado, `assetlinks.json` tenga las dos huellas y devuelva JSON limpio en producción.

**Lo que la guía no cubre — `INVESTIGAR`.** No menciona la política de privacidad en la ficha, el formulario de seguridad de datos ni la clasificación de contenido; tampoco las capturas ni las pistas de prueba. De los cuatro requisitos que implica un envío —URL de la política, seguridad de datos, clasificación y firma—, la guía solo cubre la firma. Los otros tres se confirman en Play Console, no se deducen de esta guía: está incompleta para un envío. La guía además usa dominios de ejemplo (`medicapermanente.com`, `TU-DOMINIO.netlify.app`) que no son el de producción; se corrige al usarla.

## Capa comercial — no escrita

**No existe.** Hoy no hay oferta, ni precio vigente, ni contrato, ni factura, ni entrega de licencia. La beta gratuita funciona sin esta capa; cobrar, no.

- **Formación del contrato** — `DECISIÓN`. No hay oferta, aceptación ni momento de celebración para una compra. El «acepto» actual cubre privacidad y términos (`src/lib/legalAcceptance.ts:41-46`), no una venta; los términos dicen que no hay oferta (`terminos.md:64`). Decisión: ¿la venta se celebra con un documento aparte, con un paso dentro de la app, o no se vende hasta que exista?
- **Precio** — `DECISIÓN`. Los planes están escritos y sin precio vigente: la interfaz lo dice (`es.json:421-422`) y los términos también (`terminos.md:64`). Decisión: la cifra, la moneda, si incluye IVA, y la política de cambios —aviso previo, precio fundador congelado o no—.
- **Reembolsos y cancelación** — `DECISIÓN`. No hay política. Decisión: ventana de reembolso, condiciones, cómo se cancela un plan mensual en un producto sin servidor de cuentas, y qué pasa con la licencia al reembolsar.
- **Facturación y fiscalidad** — `INVESTIGAR` y `DECISIÓN`. Hoy el cobro pasa por WhatsApp, y no hay factura, ni identificación fiscal del cliente, ni tratamiento de IVA. Es una obligación tributaria venezolana, no un detalle comercial, y la norma aplicable no está verificada en este repositorio: `fuentes/research-venezuela-derecho.md` no tiene fila de consumo, IVA ni facturación. INVESTIGAR qué instrumento exige factura, qué datos del cliente, qué tasa y qué base. Decisión: facturar como persona natural con RIF o formalizar una empresa. La copia publicada dice que no hay licencia que comprar; si el cobro ya ocurrió, ambas cosas no pueden ser ciertas. O se deja de cobrar hasta cerrar esta capa, o se cierra antes del próximo pago.
- **Entrega de la licencia** — `BLOQUEADO`. Ninguna ruta escribe `licenseTier`. El único valor es el de fábrica, `'free'` (`src/db/dexie.ts:71`), y solo se lee (`src/App.tsx:491`, `SettingsAndPlansView.tsx:83`, `ConsultationWorkspace.tsx:83`, `:157`). No hay webhook, ni código, ni archivo de licencia. Decisión: cómo se entrega sin backend —archivo firmado, código, activación manual— y si la licencia es por equipo o por persona.
- **Derecho del consumidor** — `INVESTIGAR`. La protección al consumidor impone deberes de información y garantía que un «tal como está» no puede derogar en B2C. La norma y los artículos aplicables no están verificados aquí. INVESTIGAR con cita: qué deberes de información, qué garantía y qué cláusulas del §10 (`terminos.md:82-86`) no sobreviven frente a un consumidor. Decisión: qué se añade al §10 y qué información se publica antes de cobrar.
- **Clínica frente a persona natural** — `DECISIÓN`. Hoy el cliente es un médico y el custodio es él. Una clínica es una organización con responsable y encargado, varios usuarios y otro modelo de datos. Decisión: ¿se vende a personas naturales, a organizaciones, o a ambas con contratos distintos? Cambia quién responde por los datos.

| Decisión | Por qué bloquea | Qué pasa si se aplaza |
| :--- | :--- | :--- |
| Formación del contrato | Sin oferta ni aceptación no hay obligación que exigir; el «acepto» actual no cubre una venta | Nada, mientras no se cobre. El día que se cobra, el pago no tiene contraprestación escrita |
| Precio | Una venta necesita precio determinado; «previsto» no es oferta | Nada, mientras la beta sea gratis. El riesgo es que un médico lea $15 como precio vigente, ya mitigado con «todavía no cobrable» |
| Reembolsos y cancelación | Sin política, el primer desacuerdo se resuelve sin regla y en contra del dueño | Nada, sin ventas. Con ventas, cada reclamación es una negociación improvisada |
| Facturación y fiscalidad | Cobrar sin factura es una exposición tributaria ajena al software | Es la única que empeora con cada pago: no se aplaza si se sigue cobrando |
| Entrega de la licencia | Sin mecanismo, el médico paga y sigue en `free`; no hay contrato que cumplir | Nada en beta, porque está desbloqueado. Con cobro, convierte una venta en un reclamo por incumplimiento |
| Derecho del consumidor | Un «tal como está» no deroga deberes de información y garantía en B2C | Nada mientras no haya consumidor que compre. El primer reclamo prueba el §10 |
| Clínica frente a persona natural | Define quién es responsable de los datos y qué contrato se firma | Nada si se vende solo a médicos. Bloquea cualquier venta a una clínica |

## Huecos legales que aplican hoy

Ninguno bloquea la beta gratuita y ninguno necesita una decisión de negocio: son una tarde de redacción sobre los dos documentos. Van juntos en la misma edición.

**Actualización 2026-12-13.** Los ocho huecos se cerraron en la misma edición, y con ellos un noveno que faltaba: la regla del canal de contacto vivía solo en la política. El estado y el texto original de cada línea se conservan; la evidencia va al final de cada una. La numeración de `terminos.md` se desplazó porque la sección nueva entra después del §2: la custodia es ahora el §5 y el uso aceptable el §11.

- `HECHO` — **Términos sin propiedad ni licencia de uso.** No hay cláusula que diga de quién es el programa ni qué licencia recibe el médico; el §9 solo prohíbe revender (`terminos.md:70-76`). Añadir titularidad, licencia limitada, no exclusiva e intransferible, y qué pasa con las plantillas y el logo del médico. → Cerrado en `terminos.md` §3, «De quién es el programa y qué licencia recibes».
- `HECHO` — **Términos sin sección de cambios.** La privacidad la tiene (`privacidad.md:121-125`); los términos no. Copiar el mismo mecanismo, con versión y aviso. → Cerrado en `terminos.md` §14, «Cambios en estos términos»: versión con fecha y nueva aceptación, sin plazo de aviso prometido.
- `HECHO` — **Falta lo estándar.** Divisibilidad, acuerdo íntegro, cesión y notificaciones no aparecen en ninguno de los dos. Cuatro cláusulas cortas. → Cerrado en `terminos.md` §15 y `privacidad.md` §12, «Disposiciones generales», cuatro frases en cada uno.
- `HECHO` — **Nada sobre robo o pérdida del equipo.** Los términos cubren la pérdida de las llaves (§5) y descargan responsabilidad por «lo que pase con tu equipo» (`terminos.md:84`), pero no describen el escenario ni qué debe hacer el médico. La política solo menciona una pestaña abierta en un equipo desbloqueado (§6). Una frase: qué se pierde, qué no, y por qué la llave de respaldo en otro sitio es la única salida. → Cerrado en `terminos.md` §7, «Si te roban o pierdes el equipo», con la sesión abierta como riesgo real y sin borrado remoto inventado.
- `HECHO` — **La huella no está en la política, y no es solo un desbloqueo.** `src/crypto/vault.ts:255-262` envuelve la DEK con el secreto PRF del lector y guarda `wrappedDekPasskey` en `vaultMeta`; `:265-301` la desenvuelve con la huella o el rostro. Es una segunda vía para abrir la bóveda, no un atajo de sesión. La política §6 describe solo la clave escrita y la llave de respaldo. Añadir una frase, con el límite verdadero: el código no lee ni envía la huella, usa el resultado que devuelve el navegador. → Cerrado en `privacidad.md` §6, «La huella o el rostro», y en la salvedad que `terminos.md` §6 añade para que las dos piezas no se contradigan.
- `HECHO` — **No hay deber de autorización del paciente.** La política dice que el paciente ejerce sus derechos ante el médico (§9) y los términos le imponen el secreto (§4), pero ninguno exige que el médico cuente con autorización para registrar. Una frase en §4. → Cerrado en `terminos.md` §5, «La custodia es tuya y el secreto médico también» (el antiguo §4).
- `HECHO` — **Menores: la privacidad los trata, los términos no.** `privacidad.md:115` resuelve quién presenta la solicitud; `terminos.md` no menciona menores. Copiar el mismo párrafo. → Cerrado en `terminos.md` §5, junto al deber de autorización: quien representa al menor es quien autoriza.
- `HECHO` — **Nada sobre cierre del servicio.** Ninguno de los dos dice qué pasa si el producto se discontinúa: si sigue funcionando sin conexión, si hay aviso, qué pasa con la licencia. Importa más cuando haya precio. → Cerrado en `terminos.md` §13 y `privacidad.md` §11, «Si el programa deja de publicarse» / «Si el producto deja de publicarse».
- `HECHO` — **La regla del canal de contacto vivía solo en la política.** `privacidad.md:13` prohíbe enviar datos de pacientes por WhatsApp o por correo; los términos no lo decían, y el uso aceptable es donde corresponde la obligación. → Cerrado en `terminos.md` §11, «Uso aceptable».

## Promesa que no se puede cumplir todavía

`BLOQUEADO` — «gestión de equipos» y «para clínicas» se prometen como plan futuro: `terminos.md:62`, `es.json:437-439` y `:488`. Están en futuro y sin fecha, que es la forma correcta. El problema no es la redacción: es el producto.

En cuanto dos personas acceden a las mismas historias, deja de haber un custodio y pasa a haber una organización con responsable y encargado. Eso cambia el modelo de datos —llaves por usuario, roles, quién lee qué, cómo sale un médico de la clínica— y el modelo legal —contrato con la organización, no con la persona—. No es una cláusula: es un rediseño de datos y de acceso.

`DECISIÓN` — Recomendación: mantenerlo en futuro y sin fecha, como está; no prometer una fecha ni aceptar una clínica como cliente hasta que exista el rediseño. Si una clínica pregunta hoy, la respuesta es que el producto es de un médico por equipo.

## Limitaciones conocidas, aceptadas

- `DESPUÉS` — **Un rastreador que no ejecute JavaScript ve solo el cascarón.** Producción sirve el `index.html` de la SPA en las dos rutas; un verificador sin JS no ve el documento. La contingencia está descrita en `entrega-google-oauth.md:72-74` —pre-renderizar `dist/privacidad/index.html` y `dist/terminos/index.html` desde el mismo markdown— y no se implementa hasta que exista un rechazo. La revisión de Google es interactiva.
- `DESPUÉS` — **La marca de agua solo aparece si el médico cargó su logo.** `PrintableDocument.tsx:230-238`; audit #21. Los términos lo dicen: «la marca de agua que hayas cargado» (`terminos.md:44`). Es una condición, no un defecto.
- `DESPUÉS` — **Los enlaces legales dentro de Configuración no se verificaron con una bóveda desbloqueada real.** La Fase 4 verificó el pie de la landing y la pantalla de bloqueo; la entrada de Configuración existe, pero no hay registro de un clic con bóveda real. Verificar la próxima vez que se abra una; no bloquea.

## Orden recomendado

1. **Confirmar el árbol en una rama.** 133 rutas, 62 en `src/`. Rama que cumpla `<prefijo>/<tipo>-<descripción>`, commits atómicos por archivo, `npm run verify` en verde. Sin esto nada de abajo es reproducible y un `git clean` se lleva el trabajo. Desbloquea el paso 2.
2. **Desplegar.** Un build desde esa rama. Comprobar que el bundle servido ya contiene «Precio previsto» y las rutas legales, y no «Activar Pro». Desbloquea 3 y 4.
3. **Verificar las dos URLs contra producción.** Ventana privada nueva, 360 px, documento entero, título de pestaña correcto, barra final. Cierra el «confirmar tras desplegar» de `entrega-google-oauth.md`. Desbloquea 4.
4. **Confirmar Search Console y enviar OAuth.** Propiedad visible, `sonderbox.cloud` en dominios autorizados, los tres valores pegados, vista previa con un solo permiso y un correo que reciba.
5. **Decidir Play Store.** Si entra: keystore, `.aab`, las dos huellas en `assetlinks.json` y las declaraciones de la ficha que la guía no cubre. Si no entra, se cierra como `DESPUÉS` y no se promete.
6. **Un médico puede registrarse y usar la app.** Con 1–4 hechos, la beta es usable y gratuita. Cobrar es otro hito: la capa comercial no está en esta lista porque no bloquea el uso, bloquea el primer pago. Si se cobra antes de cerrarla, facturación y entrega de licencia pasan delante del paso 6.
