/** Mise en forme des nombres pour l'affichage — pure, testable. */

import { DECIMALES_MONTANT, DECIMALES_TAUX, DEVISE, LOCALE } from './constantes.js';

const formateurMontant = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: DEVISE,
  minimumFractionDigits: DECIMALES_MONTANT,
  maximumFractionDigits: DECIMALES_MONTANT,
});

const formateurTaux = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: DECIMALES_TAUX,
  maximumFractionDigits: DECIMALES_TAUX,
});

/** Formate un montant en euros : 442.45 -> « 442,45 € ». */
export function formaterMontant(montant: number): string {
  return formateurMontant.format(montant);
}

/** Formate un pourcentage déjà exprimé en points : 2.6 -> « 2,60 % ». */
export function formaterTaux(taux: number): string {
  return `${formateurTaux.format(taux)} %`;
}
