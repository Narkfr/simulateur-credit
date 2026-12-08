# Notes techniques

Ce document explique **comment** le simulateur est construit et **pourquoi** ces choix. Le mode
d'emploi pour un utilisateur est dans [README.md](./README.md).

## 1. Stack

| Brique | Choix | Raison |
|---|---|---|
| Langage | TypeScript 5.7, `strict` | les calculs financiers supportent mal les `undefined` silencieux |
| Exécution | ES modules natifs, aucun bundler | la page charge `dist/ui.js` directement : pas d'étape magique, pas de dépendance runtime |
| Compilation | `tsc` | un seul outil, sortie lisible, types `.d.ts` pour réutiliser le moteur |
| Tests unitaires | Vitest | exécute du TypeScript sans configuration, assertions lisibles |
| Tests e2e | Playwright (Chromium) | seul outil qui vérifie ce que l'utilisateur voit vraiment |
| Lint | ESLint 9 + `typescript-eslint` (`strictTypeChecked`) | les règles vérifiées par le compilateur **et** par les types |
| CI | GitHub Actions | deux jobs : qualité, puis bout-en-bout |

Aucune dépendance n'est chargée par la page : `index.html` ne référence que `styles.css` et
`dist/ui.js`. Le dossier `node_modules` ne sert qu'au développement.

## 2. Règles TypeScript appliquées

Les règles suivent les recommandations officielles (TypeScript Handbook, *Do's and Don'ts*) et le
durcissement préconisé pour un projet neuf (tsconfig *Strict*). Chacune est activée dans
`tsconfig.json` ou `eslint.config.js`, et appliquée sans exception dans le code.

| Règle | Où | Effet concret ici |
|---|---|---|
| `strict` | tsconfig | aucune variable implicitement `any`, `null` et `undefined` distincts |
| `noUncheckedIndexedAccess` | tsconfig | `tableau[i]` est `T \| undefined` : oblige à traiter le cas dans la fusion des tranches |
| `exactOptionalPropertyTypes` | tsconfig | une propriété absente n'est pas la même chose qu'une propriété à `undefined` |
| `noImplicitReturns` | tsconfig | toute branche d'une fonction rend une valeur, explicitement |
| `noFallthroughCasesInSwitch` | tsconfig | pas de `case` qui « tombe » dans le suivant |
| `noUnusedLocals` / `noUnusedParameters` | tsconfig | pas de code mort toléré |
| `verbatimModuleSyntax` | tsconfig | `import type` obligatoire pour les types : le code émis reste fidèle |
| `noImplicitOverride`, `forceConsistentCasingInFileNames` | tsconfig | cohérence des noms et des redéfinitions |
| Pas de `any`, de `Number`/`String`/`Object` boxed | eslint + handbook | on utilise `number`, `string`, `object`, et `unknown` aux frontières |
| `strictTypeChecked` | eslint | les règles vérifiées par les types (promesses non attendues, conditions toujours vraies…) |
| `explicit-function-return-type` | eslint | toute fonction déclare son type de retour : la signature se lit sans le corps |
| `consistent-type-imports` | eslint | un import de type ne crée pas de dépendance runtime |
| `prefer-readonly` | eslint | les propriétés qui ne changent pas sont `readonly`, jusqu'aux interfaces |
| `no-non-null-assertion` | eslint | pas de `!` : on préfère `?.`, un test explicite, ou une erreur levée tôt |
| Pas de `@ts-ignore` / `@ts-expect-error` | convention | une erreur de type se corrige, elle ne se masque pas |

Trois conséquences visibles dans le code, qui valent d'être nommées :

1. **Les résultats sont des unions discriminées.** `ResultatCredit = ResultatValide | ResultatInvalide` :
   l'interface ne peut pas afficher une mensualité quand la saisie est refusée, le compilateur
   l'interdit.
2. **Les tranches se fusionnent avec un contrôle d'existence.** `noUncheckedIndexedAccess` impose
   `const taux = trancheTaux.echeances[index]; if (taux === undefined) return;` — c'est ce qui
   empêche un décalage silencieux entre deux échéanciers de longueurs différentes.
3. **Les éléments du DOM sont résolus une fois, avec erreur explicite.** `element<T>()` lève si le
   sélecteur n'existe pas : une faute de frappe dans le HTML casse au démarrage, pas au milieu
   d'un calcul.

## 3. Organisation du code

```
src/
  constantes.ts   toutes les valeurs fixes : défauts, bornes, libellés, sélecteurs, devise
  types.ts        types partagés (entrée, résultat, ligne d'échéance)
  moteur.ts       calcul pur : aucune dépendance au DOM, aucune lecture d'entrée
  format.ts       mise en forme des montants et des taux (Intl)
  ui.ts           lecture du formulaire, appel du moteur, rendu (aucun calcul)
index.html        formulaire et tableau, sémantiques (label, table, aria-live)
styles.css        feuille unique, thème clair et sombre
tests/unit        Vitest, sur moteur.ts et format.ts
tests/e2e         Playwright, sur la page réelle
```

Règle de dépendance : `ui.ts` → `moteur.ts` → `constantes.ts` + `types.ts`. Jamais l'inverse. Le
moteur ne connaît pas l'existence du navigateur, ce qui permet de le tester en Node et de le
porter ailleurs (il existe une implémentation Go équivalente dans Capi, avec exactement les mêmes
valeurs de référence).

### Les constantes

Aucun nombre n'apparaît en dur hors de `constantes.ts` : capital par défaut, bornes de saisie,
`MOIS_PAR_AN`, `POURCENTAGE_TOTAL`, précision de la dichotomie du TEG, sélecteurs DOM, libellés.
Une constante porte son unité dans son nom (`dureeMois`, `tauxAssurance`) ou sa nature
(`EPSILON_TEG`). Les libellés sont groupés dans `LIBELLES` pour qu'une reformulation ne touche
qu'un fichier.

## 4. Le calcul, en trois formules

1. **Mensualité d'une tranche** : `m = C·i / (1 − (1+i)^−n)` avec `i` le taux mensuel et `n` le
   nombre de mois d'amortissement (durée − différé). À taux nul, `m = C / n`.
2. **Amortissement** : chaque mois, `intérêts = reste · i`, `capital remboursé = m − intérêts`,
   `reste −= capital remboursé`. Le dernier versement absorbe les écarts d'arrondi.
3. **Différé** : *partiel* → on verse les intérêts, le capital ne bouge pas ; *total* → on ne
   verse rien, les intérêts s'ajoutent au capital, et la mensualité est recalculée sur ce capital
   grossi au premier mois d'amortissement.

Le **TEG** est le taux mensuel qui annule la valeur actuelle nette des flux (mensualités +
assurance, frais déduits du capital), trouvé par dichotomie sur 100 itérations puis annualisé par
`(1+t)^12 − 1`. C'est une estimation, pas un TEG réglementaire.

Les valeurs de référence des tests ont été calculées **hors du code** (tableur) et recoupées avec
l'implémentation Go de Capi : 375,38 € sans différé, 444,79 € avec différé partiel, 456,49 € avec
différé total, 365,53 € et 434,95 € avec 35 % à taux zéro.

## 5. Tests

Deux niveaux, avec des responsabilités distinctes.

- **Unitaire (Vitest)** : primitives (arrondi, taux mensuel, mensualité), échéancier d'une tranche
  (capital soldé, différé partiel, différé total), calcul complet sur les cinq cas de référence,
  grille annuelle, assurance sur capital restant, frais, TEG, et les six refus de saisie. Le
  seuil de couverture est fixé à 85 % des lignes du moteur.
- **Bout-en-bout (Playwright)** : la page réelle, servie par un serveur statique. Le prêt par
  défaut, le taux zéro avec différé, la bascule mensuel/annuel, le message d'erreur, le taux nul
  total, et un contrôle de rendu sur mobile (390 px).

Les tests e2e ne testent pas la mise en page pixel par pixel : ils vérifient les **valeurs
affichées**, qui sont la seule chose que l'utilisateur lit.

## 6. Commandes

```bash
npm install          # une fois
npm run typecheck    # tsc --noEmit
npm run lint         # ESLint strict
npm test             # Vitest
npm run build        # tsc -> dist/
npm run test:e2e     # build + Playwright (Chromium à installer une fois)
npm run serve        # sert la racine sur http://127.0.0.1:4173
```

En CI, deux jobs indépendants : `qualite` (types, lint, unitaires) et `bout-en-bout` (build +
Playwright, rapport conservé en cas d'échec).

## 7. Limites connues

- Les frais de garantie et de courtage ne sont pas modélisés séparément : ils se saisissent dans
  « frais de dossier ».
- Un différé total capitalise les intérêts **chaque mois** ; certaines banques les facturent en
  une fois à la fin du différé, ce qui change légèrement le total.
- L'assurance est calculée sur le capital initial par défaut, sur le capital restant si la case
  est cochée — les deux pratiques existent, aucune n'est un standard.
- Pas de taux variable, pas de prêts à paliers, pas de fiscalité.
