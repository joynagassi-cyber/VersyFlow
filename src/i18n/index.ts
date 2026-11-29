/**
 * i18n Barrel Export
 */

export { I18nService } from '../services/i18n-service';
export { SUPPORTED_LANGUAGES, DEFAULT_LANGUAGE, FALLBACK_LANGUAGE, isRTL } from './config';
export type { Language } from './config';

// Core locale exports; runtime resources are initialized by i18next-init.
export { fr } from './locales/fr';
export { en } from './locales/en';
