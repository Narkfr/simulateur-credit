import { describe, expect, it } from 'vitest';

import { formaterMontant, formaterTaux } from '../../src/format.js';

describe('formatage', () => {
  it('écrit un montant en euros à la française', () => {
    // Intl utilise une espace insécable fine : on la normalise avant de comparer.
    const rendu = formaterMontant(27_877.23).replace(/\u202f|\u00a0/g, ' ');
    expect(rendu).toBe('27 877,23 €');
  });

  it('garde deux décimales sur un montant rond', () => {
    expect(formaterMontant(540).replace(/\u202f|\u00a0/g, ' ')).toBe('540,00 €');
  });

  it('ajoute le signe pour cent au taux', () => {
    expect(formaterTaux(2.6)).toBe('2,60 %');
  });
});
