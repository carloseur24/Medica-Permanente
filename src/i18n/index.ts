import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import es from './es.json';

export const DEFAULT_LOCALE = 'es';

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources: {
      es: { translation: es },
    },
    lng: DEFAULT_LOCALE,
    fallbackLng: DEFAULT_LOCALE,
    interpolation: {
      escapeValue: false,
    },
    returnNull: false,
  });
}

/** Translator for non-React modules (legal copy, build-time helpers). */
export const translate = i18n.t.bind(i18n);

export default i18n;
