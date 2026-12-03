import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';

export const ReportLanguageContext = createContext<'en' | 'tr' | undefined>(undefined);

export function useReportTranslation() {
  const scopedLanguage = useContext(ReportLanguageContext);
  const translation = useTranslation(undefined, { lng: scopedLanguage });
  return { ...translation, language: scopedLanguage ?? translation.i18n.language };
}
