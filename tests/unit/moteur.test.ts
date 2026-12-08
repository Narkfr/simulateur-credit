import { describe, expect, it } from 'vitest';

import { arrondir, calculerCredit, echeancierTranche, mensualiteConstante, tauxMensuel } from '../../src/moteur.js';
import type { EntreeCredit, ResultatValide } from '../../src/types.js';

/** Fabrique une entrée complète à partir de quelques champs. */
function entree(partiel: Partial<EntreeCredit> = {}): EntreeCredit {
  return {
    capital: 25_000,
    taux: 2.6,
    partAuxTauxZero: 0,
    duree: 72,
    tauxAssurance: 0.36,
    assuranceSurReste: false,
    differe: 0,
    typeDiffere: 'aucun',
    frais: 0,
    ...partiel,
  };
}

function valide(resultat: ReturnType<typeof calculerCredit>): ResultatValide {
  if (!resultat.ok) {
    throw new Error(`résultat invalide : ${resultat.erreur}`);
  }
  return resultat;
}

describe('primitives', () => {
  it('arrondit au centime', () => {
    expect(arrondir(442.445)).toBe(442.45);
    expect(arrondir(0.1 + 0.2)).toBe(0.3);
  });

  it('convertit un taux annuel en taux mensuel', () => {
    expect(tauxMensuel(2.6)).toBeCloseTo(0.002166667, 9);
  });

  it('calcule une mensualité constante', () => {
    // 25 000 € sur 72 mois à 2,6 % : valeur de référence vérifiée hors code.
    expect(mensualiteConstante(25_000, tauxMensuel(2.6), 72)).toBeCloseTo(375.38, 2);
  });

  it('gère un taux nul comme une simple division', () => {
    expect(mensualiteConstante(12_000, 0, 48)).toBeCloseTo(250, 6);
  });
});

describe('échéancier d’une tranche', () => {
  it('solde le capital au dernier versement', () => {
    const { echeances } = echeancierTranche(16_250, 2.6, 72, 0, 'aucun');
    const derniere = echeances.at(-1);
    expect(derniere).toBeDefined();
    expect(derniere?.resteDu ?? 1).toBeCloseTo(0, 6);
  });

  it('ne verse que les intérêts pendant un différé partiel', () => {
    const { echeances } = echeancierTranche(25_000, 2.6, 72, 12, 'partiel');
    const premiers = echeances.slice(0, 12);
    expect(premiers.every((e) => e.capitalRembourse === 0)).toBe(true);
    expect(premiers[0]?.versement ?? 0).toBeCloseTo(54.17, 2);
  });

  it('capitalise les intérêts pendant un différé total', () => {
    const { echeances } = echeancierTranche(25_000, 2.6, 72, 12, 'total');
    const douzieme = echeances[11];
    expect(douzieme?.resteDu ?? 0).toBeGreaterThan(25_000);
    expect(echeances.slice(0, 12).every((e) => e.versement === 0)).toBe(true);
  });
});

describe('calcul complet — valeurs de référence', () => {
  // Les attendus viennent d’un calcul indépendant (tableur), pas du moteur.
  const cas: readonly {
    nom: string;
    saisie: Partial<EntreeCredit>;
    mensualite: number;
    interets: number;
  }[] = [
    { nom: 'sans différé', saisie: {}, mensualite: 375.38, interets: 2027.7 },
    {
      nom: 'différé partiel de 12 mois',
      saisie: { differe: 12, typeDiffere: 'partiel' },
      mensualite: 444.79,
      interets: 2337.23,
    },
    {
      nom: 'différé total de 12 mois',
      saisie: { differe: 12, typeDiffere: 'total' },
      mensualite: 456.49,
      interets: 2389.43,
    },
    {
      nom: '35 % à taux zéro',
      saisie: { partAuxTauxZero: 35 },
      mensualite: 365.53,
      interets: 1318,
    },
    {
      nom: '35 % à taux zéro avec différé partiel',
      saisie: { partAuxTauxZero: 35, differe: 12, typeDiffere: 'partiel' },
      mensualite: 434.95,
      interets: 1519.2,
    },
  ];

  cas.forEach(({ nom, saisie, mensualite, interets }) => {
    it(nom, () => {
      const resultat = valide(calculerCredit(entree(saisie), 'mois'));
      expect(resultat.mensualite).toBeCloseTo(mensualite, 2);
      expect(resultat.interetsTotaux).toBeCloseTo(interets, 2);
    });
  });

  it('ne fait payer aucun intérêt quand tout le capital est à taux zéro', () => {
    const resultat = valide(calculerCredit(entree({ partAuxTauxZero: 100, tauxAssurance: 0 }), 'mois'));
    expect(resultat.interetsTotaux).toBe(0);
    expect(resultat.mensualite).toBeCloseTo(25_000 / 72, 2);
  });

  it('calcule l’assurance sur le capital initial par défaut', () => {
    const resultat = valide(calculerCredit(entree(), 'mois'));
    expect(resultat.mensualiteAssurance).toBeCloseTo(7.5, 2);
    expect(resultat.assuranceTotale).toBeCloseTo(540, 2);
  });

  it('fait baisser l’assurance quand elle est calculée sur le capital restant', () => {
    const initial = valide(calculerCredit(entree(), 'mois'));
    const surReste = valide(calculerCredit(entree({ assuranceSurReste: true }), 'mois'));
    expect(surReste.assuranceTotale).toBeLessThan(initial.assuranceTotale);
  });

  it('ajoute les frais de dossier au coût total', () => {
    const sansFrais = valide(calculerCredit(entree(), 'mois'));
    const avecFrais = valide(calculerCredit(entree({ frais: 500 }), 'mois'));
    expect(avecFrais.coutTotal - sansFrais.coutTotal).toBeCloseTo(500, 2);
  });

  it('donne un TEG supérieur au taux nominal quand il y a une assurance', () => {
    const resultat = valide(calculerCredit(entree(), 'mois'));
    const teg = Number.parseFloat(resultat.teg.replace(',', '.'));
    expect(teg).toBeGreaterThan(2.6);
    expect(teg).toBeLessThan(6);
  });
});

describe('grille annuelle', () => {
  it('regroupe douze mois par ligne sans changer les totaux', () => {
    const mensuel = valide(calculerCredit(entree(), 'mois'));
    const annuel = valide(calculerCredit(entree(), 'an'));
    expect(annuel.lignes).toHaveLength(6);
    const interetsAnnuels = annuel.lignes.reduce((somme, ligne) => somme + ligne.interets, 0);
    expect(interetsAnnuels).toBeCloseTo(mensuel.interetsTotaux, 1);
  });
});

describe('validation des saisies', () => {
  const invalides: readonly (readonly [string, Partial<EntreeCredit>])[] = [
    ['capital nul', { capital: 0 }],
    ['capital négatif', { capital: -1 }],
    ['part à taux zéro au-delà de 100 %', { partAuxTauxZero: 120 }],
    ['durée nulle', { duree: 0 }],
    ['différé plus long que la durée', { differe: 72, typeDiffere: 'partiel' }],
    ['taux hors bornes', { taux: 99 }],
  ];

  invalides.forEach(([nom, saisie]) => {
    it(`refuse ${nom}`, () => {
      const resultat = calculerCredit(entree(saisie), 'mois');
      expect(resultat.ok).toBe(false);
    });
  });

  it('ignore le nombre de mois quand le différé est « aucun »', () => {
    const resultat = valide(calculerCredit(entree({ differe: 12, typeDiffere: 'aucun' }), 'mois'));
    expect(resultat.lignes).toHaveLength(72);
    expect(resultat.mensualite).toBeCloseTo(375.38, 2);
  });
});
