/** Types partagés entre le moteur, l'interface et les tests. */

/** Trois façons de différer le remboursement du capital. */
export type TypeDiffere = 'aucun' | 'partiel' | 'total';

/** Granularité du tableau d'amortissement affiché. */
export type Grille = 'mois' | 'an';

/** Ce que l'utilisateur saisit — ou ce que l'API reçoit. */
export interface EntreeCredit {
  readonly capital: number;
  readonly taux: number;
  readonly partAuxTauxZero: number;
  readonly duree: number;
  readonly tauxAssurance: number;
  readonly assuranceSurReste: boolean;
  readonly differe: number;
  readonly typeDiffere: TypeDiffere;
  readonly frais: number;
}

/** Une ligne du tableau d'amortissement, tous montants en euros. */
export interface LigneEcheance {
  readonly periode: string;
  readonly mensualite: number;
  readonly interets: number;
  readonly capitalRembourse: number;
  readonly assurance: number;
  readonly resteDu: number;
}

/** Résultat valide : tout est calculé, rien n'est nullable. */
export interface ResultatValide {
  readonly ok: true;
  readonly mensualite: number;
  readonly mensualiteAssurance: number;
  readonly mensualiteTotale: number;
  readonly interetsTotaux: number;
  readonly assuranceTotale: number;
  readonly coutTotal: number;
  readonly montantDu: number;
  readonly teg: string;
  readonly lignes: readonly LigneEcheance[];
  readonly capitalAuxTauxZero: number;
  readonly capitalAuTaux: number;
  readonly note: string;
}

/** Résultat invalide : une seule raison, en clair. */
export interface ResultatInvalide {
  readonly ok: false;
  readonly erreur: string;
}

export type ResultatCredit = ResultatValide | ResultatInvalide;

/** Une échéance d'une tranche, avant fusion des tranches. */
export interface EcheanceTranche {
  readonly interets: number;
  readonly capitalRembourse: number;
  readonly versement: number;
  readonly resteDu: number;
}
