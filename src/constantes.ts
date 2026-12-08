/**
 * Toutes les valeurs fixes du simulateur vivent ici et nulle part ailleurs.
 *
 * Règle du projet : aucun nombre magique dans le moteur ni dans l'interface.
 * Une constante porte un nom, une unité et sa raison d'être ; si une valeur
 * vient d'une règle métier ou d'un usage bancaire, c'est écrit à côté.
 */

/** Valeurs par défaut du formulaire : un prêt immobilier courant en France. */
export const DEFAUTS = {
  capital: 25_000,
  taux: 2.6,
  partAuxTauxZero: 0,
  dureeMois: 72,
  tauxAssurance: 0.36,
  fraisDossier: 0,
  differeMois: 0,
  typeDiffere: 'aucun',
} as const;

/** Bornes de saisie : au-delà, le formulaire refuse la valeur. */
export const LIMITES = {
  capitalMin: 1,
  capitalMax: 5_000_000,
  tauxMin: 0,
  tauxMax: 30,
  dureeMinMois: 1,
  dureeMaxMois: 600,
  assuranceMin: 0,
  assuranceMax: 10,
  fraisMin: 0,
  fraisMax: 100_000,
  differeMinMois: 0,
} as const;

/** Pourcentages : 100 % d'un capital, et l'arrondi des montants en euros. */
export const POURCENTAGE_TOTAL = 100;
export const DECIMALES_MONTANT = 2;
export const DECIMALES_TAUX = 2;

/** Nombre de mois dans une année : sert au taux mensuel et à la grille annuelle. */
export const MOIS_PAR_AN = 12;

/** Précision des comparaisons de montants, en euros (un demi-centime). */
export const EPSILON_EUROS = 0.005;

/** Tolérance de la recherche du TEG (dichotomie), en taux mensuel. */
export const EPSILON_TEG = 1e-9;
export const ITERATIONS_TEG = 100;

/** Devise et locale : le simulateur est destiné à des emprunts français. */
export const DEVISE = 'EUR';
export const LOCALE = 'fr-FR';

/** Identifiants du DOM, groupés pour éviter les chaînes éparpillées. */
export const SELECTEURS = {
  formulaire: '#formulaire-credit',
  champCapital: '#capital',
  champTaux: '#taux',
  champPartZero: '#part-zero',
  champDuree: '#duree',
  champAssurance: '#assurance',
  champAssuranceReste: '#assurance-reste',
  champFrais: '#frais',
  champDiffere: '#differe',
  champTypeDiffere: '#type-differe',
  champGrille: '#grille',
  resumeMensualite: '#resume-mensualite',
  resumeDetail: '#resume-detail',
  note: '#note',
  totaux: '#totaux',
  corpsTableau: '#corps-tableau',
  zoneErreur: '#zone-erreur',
} as const;

/** Libellés affichés : un seul endroit à corriger si la formulation change. */
export const LIBELLES = {
  parMois: '/mois',
  deCapitalEtInterets: 'de capital + intérêts',
  assurance: 'd’assurance',
  enTetesTableau: ['#', 'mensualité', 'intérêts', 'capital', 'assurance', 'reste dû'],
  totaux: {
    interets: 'intérêts',
    assurance: 'assurance',
    cout: 'coût total',
    du: 'montant dû',
    teg: 'TEG estimé',
  },
} as const;
