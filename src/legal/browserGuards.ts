/**
 * Detects iOS / iPadOS browsers running outside standalone Home Screen mode,
 * where Safari may evict local site data after 7 days of inactivity.
 */
export function isIosNonStandaloneBrowser(
  userAgent?: string,
  isStandalone?: boolean,
  maxTouchPoints = 0
): boolean {
  if (isStandalone) return false;
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const isIosDevice =
    /iPad|iPhone|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1);
  return isIosDevice;
}

export const IOS_INSTALL_WARNING_COPY = {
  title: 'Agrega Medica Permanente a tu pantalla de inicio en iPhone/iPad',
  body: 'Si solo abres esta página desde el navegador, tu iPhone puede limpiar las historias guardadas tras 7 días sin usarla. Toca el botón Compartir y elige "Agregar a pantalla de inicio" para mantener tu consultorio protegido.',
  dismiss: 'Entendido',
} as const;
