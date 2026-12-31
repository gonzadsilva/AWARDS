/** Letras de la palabra más larga (una palabra no se puede repartir en dos renglones). */
export function longestWord(text: string) {
  return Math.max(1, ...text.trim().split(/\s+/).map((w) => Array.from(w).length));
}

/**
 * Tamaño de letra para un nombre grande: el de diseño (`base`), pero más chico si su
 * palabra más larga no entra a lo ancho. Se mide contra el contenedor más cercano con
 * `[container-type:inline-size]` (unidad cqw). Una mayúscula de la fuente display ocupa
 * hasta ~0.93em. `min` es el piso: por debajo de eso la palabra se parte
 * ([overflow-wrap:anywhere]) en vez de salirse de la pantalla.
 * Con `lines`, además lo achica para que el nombre completo ocupe más o menos esa
 * cantidad de renglones (un nombre de muchas palabras no tapa el resto).
 * Si el navegador no entiende cqw, la regla se ignora y queda el tamaño de la clase.
 */
export function fitName(text: string, base: string, min = '1.25rem', lines?: number): { fontSize: string } {
  let em = longestWord(text) * 0.95 + 0.3;
  if (lines) em = Math.max(em, (Array.from(text.trim()).length * 0.95) / (lines * 0.85));
  return { fontSize: `max(${min}, min(${base}, ${(100 / em).toFixed(3)}cqw))` };
}
