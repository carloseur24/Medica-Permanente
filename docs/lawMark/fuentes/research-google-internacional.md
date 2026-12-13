# Investigación — Requisitos de Google y línea base internacional

**Propósito:** fijar qué exige Google a la política de privacidad y a la home de la app, y qué estándar internacional la respalda, con cita rastreable, para que la copia publicada no afirme más de lo que la fuente sostiene.
**Fecha del corte:** `2026-12-13`. **Soporta:** `docs/lawMark/privacidad.md` y `docs/lawMark/terminos.md`.

## Uso en los documentos

**Brecha 2 — Pantalla de consentimiento y requisitos de marca de Google.** Resuelta. Google publica una lista cerrada de requisitos de verificación de marca que aplican a *todas* las apps que acceden a Google APIs, no solo a las que usan scopes sensibles. El requisito más caro es de alojamiento: la política de privacidad tiene que vivir en el **mismo dominio** que la home.
**Veredicto: `VERIFIED`** (fuente primaria de Google).

**Brecha 3 — Revocación del acceso.** El mecanismo existe y está documentado: el usuario revisa y retira el acceso en la página de apps vinculadas de su Cuenta de Google. Lo que **no** se encontró es una cláusula de Google que obligue a la app a publicar instrucciones de revocación.
**Veredicto: mecanismo `VERIFIED`; obligación de publicarlo `UNVERIFIABLE`.**

**Brecha 4 — Línea base internacional.** `PARTIAL`. La CADH art. 11 se recuperó (fuente secundaria). El GDPR se verificó **solo por títulos de artículo**, no por texto. La DUDH art. 12 y el PIDCP art. 17 no se recuperaron y quedan fuera de la copia.
**Veredicto: `PARTIAL`.**

**Brecha 1 — El párrafo de divulgación de Limited Use.** No recuperado tras cinco rutas. No se reconstruye de memoria.
**Veredicto: `DO NOT CITE`.**

## Qué exige Google

Fuente: `https://support.google.com/cloud/answer/13464321?hl=en` — «Verification requirements». Requisitos convertidos en lista accionable:

**1. Home**
- [ ] Alojada en un dominio verificado que sea tuyo.
- [ ] Representa e identifica con exactitud la app o la marca.
- [ ] Describe qué hace la app.
- [ ] No es solo una pantalla de inicio de sesión.

**2. Política de privacidad**
- [ ] Alojada en el dominio que aloja la home.
- [ ] Enlazada desde la home.
- [ ] Enlazada desde el OAuth consent screen.
- [ ] Los dos enlaces apuntan al mismo documento.
- [ ] Divulga cómo la app accede, usa, almacena y comparte datos de usuario de Google.
- [ ] El uso real se limita a lo divulgado y es conforme a Limited Use.
- [ ] Las notificaciones de privacidad dentro del producto son visibles y están al día.

**3. Dominio**
- [ ] La propiedad de cada dominio autorizado está verificada en Search Console.

**4. Marca**
- [ ] Los botones y enlaces de Google siguen las guías de marca de Google.

### Las cuatro frases que fijan el estándar

```text
Your homepage can not be only a login page
```

```text
should be hosted within the domain that hosts your homepage
```

```text
how the app accesses, uses, stores and/or shares Google user data
```

```text
Your use of Google user data must be limited to the practices disclosed in your published Privacy Policy and should conform with Google's Limited use requirements
```

### Consecuencia para nuestro alojamiento

La política tiene que servirse desde **el mismo dominio que la home**: `medica-permanente.sonderbox.cloud`. No sirve un blog, una página de Notion ni GitHub Pages. Cualquiera de esos rompe el requisito de «mismo dominio» y, con él, la verificación de marca.

## Limited Use

**Veredicto: `DO NOT CITE`.** El párrafo de divulgación de Limited Use no se recuperó. No se transcribe, no se parafrasea como cita y no se reconstruye de memoria.

### Rutas intentadas (no repetir)

- Página de políticas de Google Workspace: se trunca antes de la sección de Limited Use.
- URL de la política de la Gmail API: redirige en silencio a esa misma página truncada.
- Página de Limited Use de Chrome Web Store: se descarga completa, pero es la **variante de extensiones** (single purpose) y no aplica a una app de Drive.
- `https://developers.google.com/workspace/drive/api/guides/policies`: devuelve 404.
- FAQ de verificación de OAuth: expira por tiempo de espera.

### La frase adyacente (no es el párrafo de divulgación)

Lo único citables con honestidad es el requisito de **conformidad**, que es una obligación de ajustarse a Limited Use, no el párrafo que describe qué debe divulgar la política:

```text
Your use of Google user data must be limited to the practices disclosed in your published Privacy Policy and should conform with Google's Limited use requirements
```

### ¿Hace falta con un solo scope no sensible?

**Veredicto: `No determinado`.**

La app usa un único scope, no sensible: `https://www.googleapis.com/auth/drive.file`. Dos consultas no bastaron para establecer si el párrafo de divulgación de Limited Use se exige también fuera del proceso de verificación. La versión española de «Verification requirements» (`https://support.google.com/cloud/answer/13464321?hl=es`) devolvió el contenido en inglés y solo confirma que los requisitos de marca aplican a «all apps that access Google APIs»; la política de datos de API Services (`https://developers.google.com/terms/api-services-user-data-policy`) volvió a truncarse antes de la sección de Limited Use. Eso no responde la pregunta, así que queda abierta: es una suposición razonable que no se convierte en afirmación.

## Línea base internacional

**Estas normas son estándar de referencia, no derecho aplicable en Venezuela.** Se citan como modelo de redacción y de estándar de cuidado; ningún documento publicable debe presentarlas como obligatorias en el país.

### CADH art. 11 — recuperado (fuente secundaria)

Fuente: `https://veredicta.com.ar/leyes/pacto-de-san-jose-de-costa-rica/articulo-11`, consultada el 17/11/2026. Es un agregador secundario: los sitios de la OEA devolvieron 403 y fallo de TLS, así que el texto no se contrastó contra la fuente oficial.

```text
1. Toda persona tiene derecho al respeto de su honra y al reconocimiento de su dignidad. 2. Nadie puede ser objeto de ingerencias arbitrarias o abusivas en su vida privada, en la de su familia, en su domicilio o en su correspondencia, ni de ataques ilegales a su honra o reputación. 3. Toda persona tiene derecho a la protección de la ley contra esas ingerencias o esos ataques.
```

Otras ediciones del Pacto leen «injerencias». Aquí se conserva «ingerencias» tal como aparece en la fuente consultada; no se normaliza en silencio.

### GDPR — títulos verificados, texto no

Fuente del índice de capítulos: `https://gdpr-info.eu/art-9-gdpr/`. Se verificaron **títulos**, no el cuerpo de los artículos:

- 12 — Transparent information
- 13 — Information where data collected from the subject
- 14 — Information where not obtained from the subject
- 15 — Right of access
- 16 — Rectification
- 17 — Erasure («right to be forgotten»)
- 18 — Restriction of processing
- 19 — Notification obligation
- 20 — Data portability
- 21 — Right to object
- 22 — Automated individual decision-making including profiling

Art. 9 — «Processing of special categories of personal data». El **texto operativo no se recuperó**: se cita por número de artículo y por sustancia en una línea (los datos de salud son categoría especial y su tratamiento está prohibido salvo excepciones tasadas). Nunca como cita textual del cuerpo del art. 9.

### `DO NOT CITE`

- **DUDH art. 12** — `DO NOT CITE`. No recuperado: toda fuente intentada se truncó dentro del front matter o devolvió 403. No se reconstruye el texto.
- **PIDCP art. 17** — `DO NOT CITE`. Mismo motivo: truncamiento en el front matter o 403. No se reconstruye el texto.

## Tabla de citas

| Claim | Exact quote | Source URL | Verdict | Use in copy? |
| :--- | :--- | :--- | :--- | :--- |
| La home no puede ser solo una pantalla de login | «Your homepage can not be only a login page» | `https://support.google.com/cloud/answer/13464321?hl=en` | VERIFIED | no — requisito de sitio, no de copia |
| La política debe alojarse en el dominio de la home | «should be hosted within the domain that hosts your homepage» | `https://support.google.com/cloud/answer/13464321?hl=en` | VERIFIED | sí — fija dónde se publica |
| La política debe divulgar cómo se accede, usa, almacena y comparte datos de Google | «how the app accesses, uses, stores and/or shares Google user data» | `https://support.google.com/cloud/answer/13464321?hl=en` | VERIFIED | sí — obliga al contenido |
| El uso debe limitarse a lo divulgado y ser conforme a Limited Use | «Your use of Google user data must be limited to the practices disclosed in your published Privacy Policy and should conform with Google's Limited use requirements» | `https://support.google.com/cloud/answer/13464321?hl=en` | VERIFIED | sí — es requisito de conformidad, no el párrafo de divulgación |
| La propiedad del dominio se verifica en Search Console | Sin cita textual: «verify ownership … using Google Search Console» | `https://support.google.com/cloud/answer/13464321?hl=en` | VERIFIED | no |
| Los requisitos de marca aplican a todas las apps que acceden a Google APIs | «All apps that access Google APIs must verify that they accurately represent their identity and intent» | `https://support.google.com/cloud/answer/13464321?hl=es` | VERIFIED | no |
| El usuario revisa y retira el acceso en la página de apps vinculadas de su Cuenta de Google | Sin cita textual: la página confirma la revisión y retirada del acceso en «linked apps page» | `https://support.google.com/accounts/answer/13533235?hl=en` | VERIFIED | sí — fundamenta el mecanismo de revocación |
| Google obliga a la app a publicar instrucciones de revocación | No se localizó cláusula alguna | ninguna | UNVERIFIABLE | sí — práctica estándar, obligación no confirmada |
| El literal `myaccount.google.com/permissions` es texto de la página de ayuda | No aparece como texto; solo como destino de un enlace | `https://support.google.com/accounts/answer/13533235?hl=en` | UNVERIFIABLE | no |
| El párrafo de divulgación de Limited Use | No recuperado; no se reconstruye | ninguna | DO NOT CITE | no |
| El párrafo de Limited Use es obligatorio también con un solo scope no sensible | No establecido en dos consultas | `https://support.google.com/cloud/answer/13464321?hl=es` y `https://developers.google.com/terms/api-services-user-data-policy` (ambas truncadas antes de la sección) | UNVERIFIABLE | no — no se afirma en la copia |
| CADH art. 11 protege la vida privada frente a ingerencias arbitrarias o abusivas | «Nadie puede ser objeto de ingerencias arbitrarias o abusivas en su vida privada» | `https://veredicta.com.ar/leyes/pacto-de-san-jose-de-costa-rica/articulo-11` (agregador secundario; OEA devolvió 403 y fallo de TLS) | VERIFIED | sí — como estándar de referencia |
| GDPR arts. 12–22 cubren transparencia, acceso, rectificación, supresión, portabilidad y oposición | Títulos de artículo (índice de capítulos), sin cuerpo | `https://gdpr-info.eu/art-9-gdpr/` | VERIFIED | sí — por número y sustancia, sin cita |
| GDPR art. 9 regula las categorías especiales de datos | «Processing of special categories of personal data» — solo el título | `https://gdpr-info.eu/art-9-gdpr/` | VERIFIED | sí — solo por número y una línea de sustancia |
| DUDH art. 12 | No recuperado | ninguna | DO NOT CITE | no |
| PIDCP art. 17 | No recuperado | ninguna | DO NOT CITE | no |
