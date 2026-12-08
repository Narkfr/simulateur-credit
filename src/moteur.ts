/**
 * Le moteur de calcul — aucune dépendance au DOM, aucune lecture d'entrée
 * utilisateur : il reçoit des nombres et rend un résultat typé.
 *
 * Modèle retenu, conforme à un prêt amortissable français :
 *   - le capital est scindé en deux tranches (taux zéro / taux nominal) ;
 *   - les intérêts sont recalculés chaque mois sur le capital restant dû ;
 *   - le différé est appliqué aux deux tranches : « partiel » ne fait payer
 *     que les intérêts, « total » ne fait rien payer et capitalise ces intérêts.
 */

import {
  DECIMALES_MONTANT,
  ITERATIONS_TEG,
  LIMITES,
  MOIS_PAR_AN,
  POURCENTAGE_TOTAL,
} from './constantes.js';
import { formaterMontant, formaterTaux } from './format.js';
import type {
  EcheanceTranche,
  EntreeCredit,
  Grille,
  LigneEcheance,
  ResultatCredit,
  ResultatValide,
  TypeDiffere,
} from './types.js';

/** Arrondi au centime, avec la correction d'epsilon des flottants. */
export function arrondir(montant: number): number {
  const facteur = 10 ** DECIMALES_MONTANT;
  return Math.round((montant + Number.EPSILON) * facteur) / facteur;
}

/** Mensualité constante d'un capital sur `mois` mois au taux mensuel donné. */
export function mensualiteConstante(capital: number, tauxMensuel: number, mois: number): number {
  if (mois <= 0) {
    return 0;
  }
  if (tauxMensuel === 0) {
    return capital / mois;
  }
  return (capital * tauxMensuel) / (1 - (1 + tauxMensuel) ** -mois);
}

/** Taux mensuel d'un taux annuel exprimé en pourcentage. */
export function tauxMensuel(tauxAnnuel: number): number {
  return tauxAnnuel / 100 / MOIS_PAR_AN;
}

/**
 * Échéancier d'une tranche : intérêts, capital remboursé, versement et reste dû,
 * mois par mois. Le dernier versement absorbe les écarts d'arrondi.
 */
export function echeancierTranche(
  capital: number,
  tauxAnnuel: number,
  duree: number,
  differe: number,
  type: TypeDiffere,
): { mensualite: number; echeances: readonly EcheanceTranche[] } {
  const taux = tauxMensuel(tauxAnnuel);
  const moisAmortissement = duree - differe;
  let mensualite = mensualiteConstante(capital, taux, moisAmortissement);
  let reste = capital;
  const echeances: EcheanceTranche[] = [];

  for (let mois = 1; mois <= duree; mois += 1) {
    const enDiffere = differe > 0 && mois <= differe && type !== 'aucun';
    let interets = 0;
    let capitalRembourse = 0;
    let versement = 0;

    if (enDiffere) {
      interets = reste * taux;
      if (type === 'partiel') {
        versement = interets;
      } else {
        reste += interets; // capitalisation : les intérêts s'ajoutent au capital
      }
    } else {
      interets = reste * taux;
      if (type === 'total' && differe > 0 && mois === differe + 1) {
        mensualite = mensualiteConstante(reste, taux, moisAmortissement);
      }
      versement = mensualite;
      capitalRembourse = versement - interets;
      if (capitalRembourse > reste) {
        capitalRembourse = reste;
        versement = capitalRembourse + interets;
      }
      reste -= capitalRembourse;
    }

    echeances.push({ interets, capitalRembourse, versement, resteDu: reste });
  }

  return { mensualite, echeances };
}

/** Un type « aucun » neutralise le nombre de mois de différé saisi. */
export function normaliser(entree: EntreeCredit): EntreeCredit {
  if (entree.typeDiffere !== 'aucun' && entree.differe > 0) {
    return entree;
  }
  return { ...entree, differe: 0 };
}

/** Vérifie les bornes ; rend le premier message d'erreur, ou null si tout va bien. */
export function valider(entree: EntreeCredit): string | null {
  if (!Number.isFinite(entree.capital) || entree.capital < LIMITES.capitalMin) {
    return 'le capital doit être un montant positif';
  }
  if (entree.capital > LIMITES.capitalMax) {
    return 'le capital dépasse le plafond du simulateur';
  }
  if (!Number.isFinite(entree.taux) || entree.taux < LIMITES.tauxMin || entree.taux > LIMITES.tauxMax) {
    return `le taux doit être compris entre ${String(LIMITES.tauxMin)} et ${String(LIMITES.tauxMax)} %`;
  }
  if (Number.isNaN(entree.partAuxTauxZero) || entree.partAuxTauxZero < 0 || entree.partAuxTauxZero > POURCENTAGE_TOTAL) {
    return 'la part à taux zéro doit être comprise entre 0 et 100 %';
  }
  if (
    !Number.isInteger(entree.duree) ||
    entree.duree < LIMITES.dureeMinMois ||
    entree.duree > LIMITES.dureeMaxMois
  ) {
    return `la durée doit être comprise entre ${String(LIMITES.dureeMinMois)} et ${String(LIMITES.dureeMaxMois)} mois`;
  }
  if (
    Number.isNaN(entree.tauxAssurance) ||
    entree.tauxAssurance < LIMITES.assuranceMin ||
    entree.tauxAssurance > LIMITES.assuranceMax
  ) {
    return `le taux d'assurance doit être compris entre ${String(LIMITES.assuranceMin)} et ${String(LIMITES.assuranceMax)} %`;
  }
  if (Number.isNaN(entree.frais) || entree.frais < LIMITES.fraisMin || entree.frais > LIMITES.fraisMax) {
    return 'les frais de dossier doivent être un montant positif raisonnable';
  }
  if (!Number.isInteger(entree.differe) || entree.differe < LIMITES.differeMinMois) {
    return 'le différé doit être un nombre de mois positif';
  }
  if (entree.differe >= entree.duree) {
    return 'le différé doit être plus court que la durée totale';
  }
  return null;
}

/** Taux effectif global estimé : taux mensuel qui annule la valeur actuelle des flux. */
export function tauxEffectifGlobal(flux: readonly number[], net: number): string {
  if (flux.length === 0 || net <= 0) {
    return '—';
  }
  const valeurActuelle = (tauxMois: number): number => {
    let somme = 0;
    flux.forEach((montant, index) => {
      somme += montant / (1 + tauxMois) ** (index + 1);
    });
    return somme - net;
  };

  let bas = 0;
  let haut = 1;
  for (let iteration = 0; iteration < ITERATIONS_TEG; iteration += 1) {
    const milieu = (bas + haut) / 2;
    if (valeurActuelle(milieu) > 0) {
      bas = milieu;
    } else {
      haut = milieu;
    }
  }
  const tauxAnnuel = ((1 + (bas + haut) / 2) ** MOIS_PAR_AN - 1) * 100;
  return formaterTaux(tauxAnnuel);
}

/** Note lisible qui résume la structure du prêt. */
function construireNote(
  entree: EntreeCredit,
  capitalAuxTauxZero: number,
  mensualiteTotale: number,
  interetsDiffere: number,
): string {
  const parties: string[] = [];
  if (capitalAuxTauxZero > 0) {
    parties.push(
      `dont ${formaterMontant(capitalAuxTauxZero)} à taux zéro (${String(entree.partAuxTauxZero)} %)`,
    );
  }
  const moisAmortissement = entree.duree - entree.differe;
  if (entree.differe === 0) {
    parties.push('amortissement constant, sans différé');
  } else if (entree.typeDiffere === 'partiel') {
    parties.push(
      `${String(entree.differe)} mois à ${formaterMontant(interetsDiffere)} (intérêts seuls), puis ${formaterMontant(mensualiteTotale)} pendant ${String(moisAmortissement)} mois`,
    );
  } else {
    parties.push(
      `${String(entree.differe)} mois sans versement, intérêts capitalisés ; la mensualité de ${formaterMontant(mensualiteTotale)} ne couvre que ${String(moisAmortissement)} mois`,
    );
  }
  return parties.join(' ; ');
}

/**
 * Calcule le prêt complet et rend soit un résultat, soit une erreur de saisie.
 * `grille` ne change que le regroupement des lignes, jamais les totaux.
 */
export function calculerCredit(entree: EntreeCredit, grille: Grille): ResultatCredit {
  const erreur = valider(entree);
  if (erreur !== null) {
    return { ok: false, erreur };
  }
  const e = normaliser(entree);

  const capitalAuxTauxZero = arrondir((e.capital * e.partAuxTauxZero) / POURCENTAGE_TOTAL);
  const capitalAuTaux = arrondir(e.capital - capitalAuxTauxZero);

  const trancheZero = echeancierTranche(capitalAuxTauxZero, 0, e.duree, e.differe, e.typeDiffere);
  const trancheTaux = echeancierTranche(capitalAuTaux, e.taux, e.duree, e.differe, e.typeDiffere);

  const lignes: LigneEcheance[] = [];
  const flux: number[] = [];
  let interetsTotaux = 0;
  let assuranceTotale = 0;
  let resteMoyen = e.capital;
  const assuranceMensuelle = (e.capital * e.tauxAssurance) / 100 / MOIS_PAR_AN;

  trancheZero.echeances.forEach((zero, index) => {
    const taux = trancheTaux.echeances[index];
    if (taux === undefined) {
      return;
    }
    const interets = zero.interets + taux.interets;
    const capitalRembourse = zero.capitalRembourse + taux.capitalRembourse;
    const versement = zero.versement + taux.versement;
    resteMoyen = zero.resteDu + taux.resteDu;

    const assurance = e.assuranceSurReste
      ? ((resteMoyen + capitalRembourse) * e.tauxAssurance) / 100 / MOIS_PAR_AN
      : assuranceMensuelle;

    interetsTotaux += interets;
    assuranceTotale += assurance;
    flux.push(versement + assurance);

    lignes.push({
      periode: String(index + 1),
      mensualite: arrondir(versement + assurance),
      interets: arrondir(interets),
      capitalRembourse: arrondir(capitalRembourse),
      assurance: arrondir(assurance),
      resteDu: arrondir(resteMoyen),
    });
  });

  const lignesAffichees = grille === 'an' ? regrouperParAnnee(lignes) : lignes;

  const mensualite = arrondir(trancheZero.mensualite + trancheTaux.mensualite);
  const mensualiteAssurance = arrondir(assuranceMensuelle);
  const mensualiteTotale = arrondir(mensualite + mensualiteAssurance);
  const interetsDiffere = arrondir(capitalAuTaux) * tauxMensuel(e.taux);
  const coutTotal = arrondir(interetsTotaux + assuranceTotale + e.frais);

  const resultat: ResultatValide = {
    ok: true,
    mensualite,
    mensualiteAssurance,
    mensualiteTotale,
    interetsTotaux: arrondir(interetsTotaux),
    assuranceTotale: arrondir(assuranceTotale),
    coutTotal,
    montantDu: arrondir(e.capital + coutTotal),
    teg: tauxEffectifGlobal(flux, e.capital - e.frais),
    lignes: lignesAffichees,
    capitalAuxTauxZero,
    capitalAuTaux,
    note: construireNote(e, capitalAuxTauxZero, mensualiteTotale, interetsDiffere),
  };
  return resultat;
}

/** Additionne les échéances par paquet de douze mois pour la vue annuelle. */
export function regrouperParAnnee(lignes: readonly LigneEcheance[]): readonly LigneEcheance[] {
  const annees: LigneEcheance[] = [];
  lignes.forEach((ligne, index) => {
    const anneeCourante = annees[annees.length - 1];
    if (index % MOIS_PAR_AN === 0 || anneeCourante === undefined) {
      annees.push({
        periode: `an ${String(annees.length + 1)}`,
        mensualite: ligne.mensualite,
        interets: ligne.interets,
        capitalRembourse: ligne.capitalRembourse,
        assurance: ligne.assurance,
        resteDu: ligne.resteDu,
      });
      return;
    }
    annees[annees.length - 1] = {
      periode: anneeCourante.periode,
      mensualite: arrondir(anneeCourante.mensualite + ligne.mensualite),
      interets: arrondir(anneeCourante.interets + ligne.interets),
      capitalRembourse: arrondir(anneeCourante.capitalRembourse + ligne.capitalRembourse),
      assurance: arrondir(anneeCourante.assurance + ligne.assurance),
      resteDu: ligne.resteDu,
    };
  });
  return annees;
}
