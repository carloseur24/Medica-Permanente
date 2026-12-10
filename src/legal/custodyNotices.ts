/**
 * Plain-language custody notices designed for healthcare professionals.
 * Strictly zero technical jargon (no IndexedDB, cache, blob, or browser storage terms).
 */
export const CUSTODY_COPY = {
  title: 'Tus historias viven únicamente bajo llave en este dispositivo',
  body: 'Ni siquiera Medica Permanente puede ver, leer ni recuperar tus historias clínicas. Si borras los datos de tu navegador, restableces este equipo de fábrica o lo pierdes sin haber guardado una copia de seguridad, esa información no podrá recuperarse.',
  recommendation:
    'Guarda una copia de seguridad periódicamente o activa el respaldo automático en tu propio Google Drive para trabajar tranquilo.',
  manualCta: 'Guardar copia de seguridad',
  premiumAutoBackupCta: 'Activa el respaldo automático en tu Google Drive',
} as const;

export const FORBIDDEN_TECHNICAL_JARGON = [
  'indexeddb',
  'dexie',
  'localstorage',
  'caché',
  'cache',
  'blob',
  'ciphertext',
  'aes-256',
  'webauthn',
  'pbkdf2',
];
