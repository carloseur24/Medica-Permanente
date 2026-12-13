# Corpus legal — Medica Permanente

**Dos documentos se publican y el resto son fuentes.** Lo que un médico o el revisor de Google lee está en `privacidad.md` y `terminos.md`, y solo ahí. Las demás piezas existen para que cualquiera pueda comprobar de dónde sale cada frase de esos dos documentos; no se publican y no se sirven en el sitio.

**Dónde se publican los dos documentos.** En `https://medica-permanente.sonderbox.cloud/privacidad` y `https://medica-permanente.sonderbox.cloud/terminos`, en el mismo dominio que la página principal, porque Google exige que la política viva en el dominio de la home. Llevarlos al código es la Fase 4 de `plans/legal-google-oauth.md`.

**El índice de `docs/legal/`.** `docs/legal/terminos-y-privacidad.md` ya no contiene texto legal: es un puntero a este directorio, y sigue existiendo porque `AGENTS.md` referencia esa ruta exacta.

**Por qué la auditoría está en `fuentes/`.** Para que la raíz del corpus contenga solo lo que se publica más este índice. La auditoría es una fuente interna: la citan los dos documentos y no se sirve en el sitio.

| Archivo | Qué es | Tipo | Fecha de registro |
| :--- | :--- | :--- | :--- |
| `privacidad.md` | Política de Privacidad: quién responde, qué se guarda, las tres salidas del equipo, la sección de Google, la llave, el borrado, los planes y los derechos | **Copia publicada** | 2026-12-13 |
| `terminos.md` | Términos de Uso: naturaleza y límites del servicio, custodia, pérdida de la llave, valor documental de lo impreso, beta y planes, uso aceptable, responsabilidad y foro | **Copia publicada** | 2026-12-13 |
| `fuentes/auditoria-consistencia.md` | Verificación contra el código de las 23 afirmaciones que usan los dos documentos: 14 HOLDS, 1 CONTRADICTED, 8 PARTIAL (el #12 pasó a PARTIAL con la Fase 2b). Condiciona la publicación de ambos | Investigación interna | 2026-12-13 |
| `fuentes/research-venezuela-derecho.md` | Derecho venezolano: 23 filas con cita, veredicto y cuatro brechas resueltas | Investigación interna | 2026-12-13 |
| `fuentes/research-google-internacional.md` | Requisitos de Google y línea base internacional: 16 filas, 8 de ellas `DO NOT CITE` | Investigación interna | 2026-12-13 |
| `fuentes/data-flows.md` | Inventario de cada movimiento de datos, con `archivo:línea`, y la lista de lo que no existe | Investigación interna | 2026-12-13 |
| `fuentes/borrador-2026-12-terminos-y-privacidad.md` | El borrador de 27 líneas al que sustituyen los dos documentos nuevos; se conserva porque dos fuentes citan su articulado | Investigación interna | 2026-12-13 |

**Cómo se lee el corpus.** Cada afirmación de los dos documentos publicados tiene respaldo en una fila de `fuentes/research-venezuela-derecho.md`, de `fuentes/research-google-internacional.md` o de `fuentes/data-flows.md`. Una fila marcada `DO NOT CITE` no se usó, y una marcada `PARTIAL` en la auditoría solo aparece con el matiz que la propia auditoría nombra. Si dentro de un año alguien quiere cambiar una frase, el camino es el inverso: primero la fuente, después la frase.
