# Entrega para Google Cloud: los tres valores del consentimiento

**Para qué sirve esta hoja.** Se pega, se comprueba y se envía. Tres valores, cinco precondiciones, una comprobación en el navegador y una revisión después de enviar. Al final, lo que sigue abierto y conviene saber antes de publicar.

**Fecha:** 13 de diciembre de 2026 · **Fase 5** de `plans/legal-google-oauth.md`.

## Los tres valores, listos para pegar

| Campo, tal como lo escribe Google | Valor exacto | Por qué cumple |
| :--- | :--- | :--- |
| **Página principal de la aplicación** | `https://medica-permanente.sonderbox.cloud` | Es el origen donde ya vive la aplicación. La home describe el producto —qué registra, para quién, qué no hace— y no es una pantalla de acceso, que es la condición que Google nombra como «your homepage can not be only a login page». El dominio es propio (`sonderbox.cloud`), no un alojamiento de terceros. En producción hoy. |
| **Vínculo a la Política de Privacidad** | `https://medica-permanente.sonderbox.cloud/privacidad` | Mismo dominio que la home, que es el requisito que más se rompe al elegir Notion o GitHub Pages («should be hosted within the domain that hosts your homepage»). Es el mismo documento que enlaza el pie de la home y el que se enlaza aquí: un solo texto, dos puertas. **Estado: `confirmar tras desplegar`.** |
| **Vínculo a las Condiciones del Servicio** | `https://medica-permanente.sonderbox.cloud/terminos` | Mismo dominio y misma pareja de documentos. Google muestra el campo en la pantalla aunque figure como opcional; si se deja vacío, el revisor ve una app con condiciones declaradas y sin enlace. **Estado: `confirmar tras desplegar`.** |

**Sobre la barra final.** El origen va **sin** barra final: con barra y sin barra el navegador pide la misma raíz `/`, así que para la página da igual, y sin barra ninguna ruta concatenada a mano queda con `//`. Las dos rutas de documento también van sin barra final, y ahí sí importa: es la forma canónica que usa el código (`src/legal/legalDocuments.ts:49-50`). La aplicación normaliza la barra final (`src/App.tsx:94`), de modo que `/privacidad/` también abre el documento; el valor del formulario es el canónico, sin barra.

**Sobre `confirmar tras desplegar`.** Los tres valores son definitivos y no cambian. Lo que falta en los dos documentos es que **producción** los sirva en esa ruta: el texto existe y compila, pero el sitio aún no se ha desplegado con las páginas. La sección *Cómo comprobar cada URL antes de enviar* es lo que cierra ese estado, y se corre contra el dominio real, no contra `vite preview`.

## Antes de pegar

### 1. El dominio está verificado en Search Console

Abre `https://search.google.com/search-console` y mira el selector de propiedad, arriba a la izquierda. Debe aparecer `sonderbox.cloud` como propiedad de **Dominio** (cubre todos los subdominios), o `https://medica-permanente.sonderbox.cloud` como propiedad de **prefijo de URL**.

Si no aparece: agrega la propiedad de Dominio `sonderbox.cloud` y verifícala con un registro TXT en el DNS, que exige acceso al panel donde se administra la zona. **Sin esa verificación, la verificación de marca no avanza**: Google exige la propiedad verificada de cada dominio autorizado, y es el bloqueo más fácil de pasar por alto porque no se descubre hasta el final del trámite.

En la misma pantalla, el campo **Dominios autorizados** no se pega desde aquí, pero es donde se cobra esa verificación: debe decir `sonderbox.cloud`.

### 2. La home no es solo una pantalla de acceso

Cumplido. `src/components/onboarding/LandingView.tsx` es la landing de primer arranque: presenta el producto, sus secciones y el beneficio de la beta. No hay formulario de acceso en ella. La pantalla de bloqueo existe, pero llega después de crear el consultorio, así que un revisor con el navegador vacío nunca la ve primero.

### 3. La home enlaza la política

Cumplido. El pie de la landing tiene un `nav` con los dos enlaces (`src/components/onboarding/LandingView.tsx:119-139`), ambos con `target="_blank"` y `rel="noopener noreferrer"`, y sus etiquetas vienen de i18n. El mismo par de enlaces está en la pantalla de bloqueo (`src/components/auth/VaultLockScreen.tsx:161-169`), para quien ya tiene consultorio.

### 4. Los dos documentos abren sin cuenta, sin llave y por HTTPS

Cumplido. Las rutas públicas se resuelven **antes** de toda compuerta (`src/App.tsx:63-94`), el arranque no calienta Google en una página legal (`:128`) y el render devuelve `LegalPage` sin bóveda (`:274`). No hay autenticación, ni onboarding, ni datos que el visitante deba tener. HTTPS lo termina Netlify.

### 5. Política y home comparten dominio

Cumplido, y es el punto que un atajo habría roto. Los dos documentos se sirven desde `medica-permanente.sonderbox.cloud`, no desde un blog, un Notion ni GitHub Pages: la política vive donde vive la home, que es la frase textual de Google en `fuentes/research-google-internacional.md`.

## Cómo comprobar cada URL antes de enviar

1. Abre una **ventana privada nueva** y escribe la ruta completa en la barra de direcciones. No llegues por un enlace ni reutilices una pestaña donde ya cargaste el sitio. Si dudas, borra los datos del sitio antes: DevTools → Application → Storage → Clear site data.
2. Carga `https://medica-permanente.sonderbox.cloud/privacidad`.
3. Confirma que se ve el **documento entero**, no la landing, no la pantalla de bloqueo y no un indicador de carga: el título «Política de Privacidad», las secciones 1 a 10 y el anexo técnico. En `/terminos`, «Términos de Uso», las secciones 1 a 12 y su anexo.
4. Confirma el **título de la pestaña**: `Política de Privacidad · Medica Permanente` y `Términos de Uso · Medica Permanente` (`src/components/legal/LegalPage.tsx:25`). Si la pestaña dice «Medica Permanente — Historias clínicas que no dependen de la señal», estás viendo el armazón de la app y no el documento (`index.html:32`).
5. Pon el ancho en **360 px** (DevTools → barra de dispositivos → 360×640). No debe haber scroll horizontal: `document.documentElement.scrollWidth === document.documentElement.clientWidth`.
6. Pulsa los **dos enlaces salientes** de la sección 5: `https://developers.google.com/terms/api-services-user-data-policy` y `https://myaccount.google.com/permissions`. Abren en pestaña nueva y resuelven (`src/components/legal/MarkdownDocument.tsx:65-66`).
7. Repite los pasos 2 a 4 con `/privacidad/` y `/terminos/`, con barra final. También deben abrir el documento (`src/App.tsx:94`). No son los valores del formulario; son la prueba de que la normalización no dejó un hueco.

## Después de enviar

En la vista previa de la pantalla de consentimiento, antes de publicarla:

- **Nombre de la app:** «Medica Permanente», igual que la home, el encabezado de los dos documentos y el nombre que el médico ve en `myaccount.google.com/permissions`. Si difiere, el revisor lee dos productos.
- **Permisos:** uno solo, `https://www.googleapis.com/auth/drive.file`. Si aparece un segundo, detente: ni la política ni los términos lo divulgan, y el uso dejaría de estar limitado a lo publicado.
- **Vínculo a la Política de Privacidad:** presente y apuntando a `/privacidad`, no a la home.
- **Vínculo a las Condiciones del Servicio:** presente y apuntando a `/terminos`.
- **Correo de asistencia:** la pantalla lo muestra públicamente. Debe ser **carloseur24@sonderbox.cloud**, la misma dirección que publica la política (§1), y debe **recibir correo de verdad**. Con eso el campo de Google y el canal del producto dicen lo mismo.
- **Dominios autorizados:** `sonderbox.cloud`, sin subdominio y sin `https://`.

## La comprobación humana que mi herramienta no pudo hacer

La política afirma el compromiso de uso limitado **con palabras propias, no con una cita**, porque el párrafo de Google nunca se recuperó completo: cinco rutas devolvieron la página truncada antes de esa sección y quedó marcado `DO NOT CITE` en `fuentes/research-google-internacional.md`. Antes de publicar, una persona —no un buscador— debe abrir `https://developers.google.com/terms/api-services-user-data-policy` en un navegador, leer la sección de Limited Use y compararla con la frase de §5: «El uso que hacemos de esos datos se limita a lo que esta página declara y se ajusta a los requisitos de uso limitado de Google». Si no es consistente, se corrige §5. Lo que no se hace es pegar una cita de memoria: una cita inventada en el documento que Google revisa es peor que una frase propia.

## Si Google rechaza una URL

El fallo realista es uno: las páginas se dibujan en el navegador, así que un verificador que no ejecuta JavaScript ve solo el armazón de la app. La revisión de Google es interactiva, así que lo esperable es que ninguna URL sea rechazada; pero si una vuelve rechazada por inaccesible, la salida es **pre-renderizar** en el build: generar `dist/privacidad/index.html` y `dist/terminos/index.html` a partir del mismo markdown que ya se importa con `?raw`, sin duplicar el texto.

Funciona sin tocar la configuración porque `netlify.toml` tiene una sola reescritura para todo (`/* → /index.html`, estado 200) y **no** lleva `force = true`. En Netlify, sin `force`, la regla solo actúa cuando no existe un archivo real en esa ruta; un `index.html` en `dist/privacidad/` gana. No se implementa antes de que exista un rechazo: es contingencia, no trabajo pendiente.

## Lo que queda abierto antes de publicar

Cada punto se verificó contra el código el 2026-12-13. **Actualización de la Fase 6, ese mismo día:** los puntos 1, 3 y 4 quedaron resueltos; el 2 sigue abierto. El 3 se cerró después por eliminación de la función (ver su entrada). Los puntos 5 y 6 son higiene del repositorio, no del producto. El texto original de cada punto se conserva como registro.

- **La pestaña de planes contradice a los dos documentos.** `src/i18n/es.json:423-435` sigue anunciando `$15` «/ mes» y `$45` «pago único» detrás de un botón «Activar Pro», y la pestaña está viva (`src/components/settings/SettingsAndPlansView.tsx:57`, `:536-595`), mientras la política y los términos dicen «no hay nada que pagar». Consecuencia: un médico —o el revisor— ve un precio en un producto cuyas páginas legales dicen que no hay licencia que comprar.
  **Resuelto el 2026-12-13 (Fase 6).** La pestaña muestra los precios con «Precio previsto · todavía no cobrable», un aviso de que ningún plan está en venta y botones que piden información («Avisarme cuando esté disponible», «Preguntar por el beneficio fundador»). La portada distingue la descarga manual gratuita del respaldo automático previsto como utilidad de pago. Los planes siguen escritos, en futuro, como exigen los dos documentos.
- **La aplicación contacta a Google en cada apertura.** `preloadDriveAuth()` se llama en el arranque (`src/App.tsx:129`), así que §4 tiene que divulgar «una petición que sale sin que hagas nada … en cada apertura». Consecuencia: todo médico que nunca conecte Drive igual aparece ante Google al abrir. Hacerlo perezoso ya no es un cambio de una línea: `loadGis()` es privada y el comentario de `src/lib/googleDrive.ts:203-207` explica que cargar el script dentro del clic rompe el gesto del usuario que abre el consentimiento; quitarlo pide otro flujo, no un `import` diferido.
- **El dictado se eliminó del producto.** La función usaba la Web Speech API y el audio salía del equipo hacia el servicio de voz del navegador; el dueño decidió retirarla en lugar de defenderla. **Retirado el 2026-12-13:** `src/lib/voice.tsx`, el proveedor que lo montaba y el micrófono de los campos ya no existen, y `privacidad.md` §4 ya no describe esa transferencia. Queda cerrado, por eliminación, el defecto que esta entrada registraba: la captura ya no puede durar más de lo que el médico cree porque no hay captura.
- **El anexo de los términos omite el bloqueo por inactividad.** `terminos.md:104` dice que la llave se borra «al bloquear o al cerrar la pestaña»; la política incluye los treinta minutos (`privacidad.md:83` y `:143`). Consecuencia: dos documentos describen distinto el mismo hecho, y el más corto es el incorrecto.
  **Resuelto el 2026-12-13 (Fase 6).** `terminos.md:104` ya incluye «a los treinta minutos sin actividad».
- **No hay nada confirmado.** Todo el conjunto —`docs/lawMark/`, `src/components/legal/`, las rutas de `App.tsx`, `netlify.toml`— sigue sin commit, y la rama es `main`. Consecuencia: un `git clean` o un checkout mal hecho se lleva el trabajo, y la norma del repositorio prohíbe confirmar en `main`, así que hay que crear rama antes de commitear.
- **Quedan tres servidores de vista previa escuchando** en los puertos 4173, 4174 y 4175, de las comprobaciones de la fase anterior. Consecuencia: el próximo `npm run preview` choca con ellos; hay que cerrarlos.

Los tres valores se pueden pegar ya. La contradicción de precios que impedía publicar quedó resuelta el 2026-12-13; el punto abierto del producto es el contacto con Google en cada apertura, que la política ya divulga.
