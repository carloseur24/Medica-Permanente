import { BETA_REWARD_MONTHS, MAX_FREE_EXTENSIONS } from '../templates/config';

export const BETA_PROGRAM_COPY = {
  badge: 'VERSIÓN BETA · TODO SIN LÍMITES',
  bannerTitle: 'Estás usando la versión Beta de validación — Todo desbloqueado sin límites',
  bannerBody: `Durante esta fase de pruebas puedes usar todas las herramientas del sistema sin restricciones. Al completar la validación, varias utilidades clave pasarán a planes de pago, y por ayudarnos a probar el producto recibirás ${BETA_REWARD_MONTHS} meses de Plan Pro gratis sin límites.`,
  bannerCta: 'Ver qué será de pago y tu beneficio Beta',
  rewardHeadline: `Beneficio garantizado para usuarios Beta: ${BETA_REWARD_MONTHS} meses de Plan Pro gratis`,
  rewardDetail:
    'Todos los profesionales que utilicen y validen Medica Permanente durante esta fase Beta recibirán 3 meses completos de acceso Pro sin límites al momento del lanzamiento comercial.',
  alwaysFreeNote:
    'Tu acceso local, las plantillas base y la exportación de tus historias en PDF o copia de seguridad siempre seguirán disponibles.',
  futurePaidUtilities: [
    'Respaldo automático cifrado en tu propio Google Drive y sincronización entre dispositivos.',
    `Extensiones personalizadas e imágenes dibujables ilimitadas (en el plan gratuito posterior el límite será de ${MAX_FREE_EXTENSIONS}).`,
    'Compilación avanzada de Informes Médicos y personalización avanzada de marca de agua.',
    'Automatizaciones de consultorio y gestión de cuentas Team (clínicas y grupos médicos).',
  ],
} as const;
