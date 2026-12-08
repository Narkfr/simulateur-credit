/**
 * Interface : lecture du formulaire, appel du moteur, rendu du résultat.
 *
 * Aucun calcul ici — seulement de la traduction DOM <-> types. Toute valeur
 * lue dans un champ est validée (nombre fini) avant d'entrer dans le moteur.
 */

import { DEFAUTS, LIBELLES, SELECTEURS } from './constantes.js';
import { formaterMontant } from './format.js';
import { calculerCredit } from './moteur.js';
import type { EntreeCredit, Grille, LigneEcheance, ResultatCredit, TypeDiffere } from './types.js';

/**
 * Récupère un élément et vérifie son type réel, ou lève : mieux vaut échouer au
 * démarrage qu'au milieu d'un calcul. `typeof` protège aussi contre un id posé
 * sur la mauvaise balise.
 */
function exiger<T extends Element>(selecteur: string, type: new () => T): T {
  const trouve = document.querySelector(selecteur);
  if (!(trouve instanceof type)) {
    throw new Error(`élément introuvable ou du mauvais type : ${selecteur}`);
  }
  return trouve;
}

function nombreDepuis(valeur: string, defaut: number): number {
  const propre = valeur.replace(/\s/g, '').replace(',', '.');
  const nombre = Number.parseFloat(propre);
  return Number.isFinite(nombre) ? nombre : defaut;
}

interface Saisie {
  readonly entree: EntreeCredit;
  readonly grille: Grille;
}

function lireEntree(formulaire: HTMLFormElement): Saisie {
  const donnees = new FormData(formulaire);
  const texte = (nom: string): string => {
    const valeur = donnees.get(nom);
    return typeof valeur === 'string' ? valeur : '';
  };
  const typeBrut = texte('type-differe');
  const type: TypeDiffere = typeBrut === 'partiel' || typeBrut === 'total' ? typeBrut : 'aucun';
  const grilleBrute = texte('grille');
  const grille: Grille = grilleBrute === 'an' ? 'an' : 'mois';

  const entree: EntreeCredit = {
    capital: nombreDepuis(texte('capital'), DEFAUTS.capital),
    taux: nombreDepuis(texte('taux'), DEFAUTS.taux),
    partAuxTauxZero: nombreDepuis(texte('part-zero'), DEFAUTS.partAuxTauxZero),
    duree: Math.round(nombreDepuis(texte('duree'), DEFAUTS.dureeMois)),
    tauxAssurance: nombreDepuis(texte('assurance'), DEFAUTS.tauxAssurance),
    assuranceSurReste: donnees.get('assurance-reste') !== null,
    differe: Math.round(nombreDepuis(texte('differe'), DEFAUTS.differeMois)),
    typeDiffere: type,
    frais: nombreDepuis(texte('frais'), DEFAUTS.fraisDossier),
  };
  return { entree, grille };
}

function construireLigne(ligne: LigneEcheance): HTMLTableRowElement {
  const tr = document.createElement('tr');
  const cellules: readonly string[] = [
    ligne.periode,
    formaterMontant(ligne.mensualite),
    formaterMontant(ligne.interets),
    formaterMontant(ligne.capitalRembourse),
    formaterMontant(ligne.assurance),
    formaterMontant(ligne.resteDu),
  ];
  cellules.forEach((valeur, index) => {
    const td = document.createElement('td');
    td.textContent = valeur;
    if (index === 0) {
      td.className = 'periode';
    }
    tr.append(td);
  });
  return tr;
}

function afficherTotaux(resultat: Extract<ResultatCredit, { ok: true }>): void {
  const conteneur = exiger(SELECTEURS.totaux, HTMLDListElement);
  conteneur.replaceChildren();
  const entrees: readonly (readonly [string, string])[] = [
    [LIBELLES.totaux.interets, formaterMontant(resultat.interetsTotaux)],
    [LIBELLES.totaux.assurance, formaterMontant(resultat.assuranceTotale)],
    [LIBELLES.totaux.cout, formaterMontant(resultat.coutTotal)],
    [LIBELLES.totaux.du, formaterMontant(resultat.montantDu)],
    [LIBELLES.totaux.teg, resultat.teg],
  ];
  entrees.forEach(([libelle, valeur]) => {
    const bloc = document.createElement('div');
    const terme = document.createElement('dt');
    terme.textContent = libelle;
    const definition = document.createElement('dd');
    definition.textContent = valeur;
    bloc.append(terme, definition);
    conteneur.append(bloc);
  });
}

function afficher(resultat: ResultatCredit): void {
  const zoneErreur = exiger(SELECTEURS.zoneErreur, HTMLParagraphElement);
  const resume = exiger(SELECTEURS.resumeMensualite, HTMLParagraphElement);
  const detail = exiger(SELECTEURS.resumeDetail, HTMLDivElement);
  const note = exiger(SELECTEURS.note, HTMLParagraphElement);
  const corps = exiger(SELECTEURS.corpsTableau, HTMLTableSectionElement);

  if (!resultat.ok) {
    zoneErreur.textContent = resultat.erreur;
    zoneErreur.hidden = false;
    resume.textContent = '—';
    detail.replaceChildren();
    note.textContent = '';
    corps.replaceChildren();
    return;
  }

  zoneErreur.hidden = true;
  resume.textContent = formaterMontant(resultat.mensualiteTotale);
  detail.replaceChildren();
  const capitalEtInterets = document.createElement('span');
  capitalEtInterets.textContent = `${formaterMontant(resultat.mensualite)} ${LIBELLES.deCapitalEtInterets}`;
  const assurance = document.createElement('span');
  assurance.textContent = `${formaterMontant(resultat.mensualiteAssurance)} ${LIBELLES.assurance}`;
  detail.append(capitalEtInterets, assurance);
  note.textContent = resultat.note;

  afficherTotaux(resultat);
  corps.replaceChildren(...resultat.lignes.map(construireLigne));
}

export function demarrer(): void {
  const formulaire = exiger(SELECTEURS.formulaire, HTMLFormElement);
  const selecteurGrille = exiger(SELECTEURS.champGrille, HTMLSelectElement);

  const recalculer = (): void => {
    const saisie = lireEntree(formulaire);
    afficher(calculerCredit(saisie.entree, saisie.grille));
  };

  formulaire.addEventListener('submit', (evenement) => {
    evenement.preventDefault();
    recalculer();
  });
  selecteurGrille.addEventListener('change', recalculer);
  recalculer();
}

demarrer();
