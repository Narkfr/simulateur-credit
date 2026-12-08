# Simulateur de crédit

**En ligne : <https://narkfr.github.io/simulateur-credit/>**

Un simulateur de prêt immobilier qui tourne **entièrement dans ton navigateur**. Tu saisis le
montant, le taux, la durée, et il te dit combien tu paies par mois, combien le crédit coûte au
total et ce que ça donne mois par mois.

Rien n'est envoyé sur un serveur : pas de compte, pas de cookies, pas de traceur. Tu peux couper
internet après avoir ouvert la page, elle continue de fonctionner.

![Aperçu du simulateur](../blob/main/docs/apercu.png)

## À quoi ça sert

Quand une banque propose un prêt, il y a toujours plusieurs briques :

- le **taux** — ce que coûte l'argent emprunté ;
- l'**assurance emprunteur** — un pourcentage annuel du capital, qui s'ajoute chaque mois ;
- le **différé** — un délai pendant lequel on ne rembourse pas encore le capital ;
- la **part à taux zéro** — une partie du prêt qui ne coûte rien, souvent un prêt aidé.

Ce simulateur combine les quatre, et te montre l'effet de chacun. C'est la question qu'on se pose
avant un rendez-vous : *« si je demande 12 mois de différé, ça me coûte combien au bout du
compte ? »*

## Comment l'utiliser

1. Ouvre `index.html` dans un navigateur — ou lance `npm run serve` puis va sur
   <http://127.0.0.1:4173>.
2. Remplis les champs. Le résultat se recalcule à chaque validation.
3. Bascule « tableau » sur **annualisé** pour voir le coût année par année au lieu de mois par mois.

### Les champs, en clair

| Champ | Ce que ça veut dire |
|---|---|
| Capital emprunté | la somme que tu demandes, hors assurance |
| Taux nominal annuel | le taux hors assurance, celui que la banque annonce |
| Part à taux zéro | la part du capital qui ne paie pas d'intérêts, en % (ex. 35 %) |
| Durée totale | en mois, différé compris |
| Assurance annuelle | en % du capital par an (0,36 % est courant) |
| Frais de dossier | montant fixe, ajouté au coût |
| Différé + type | *partiel* : tu ne paies que les intérêts ; *total* : tu ne paies rien et les intérêts s'ajoutent au capital |

## Ce que le résultat te dit

- **la mensualité** : ce que tu paieras chaque mois après le différé, assurance comprise ;
- **les intérêts** : ce que le prêt coûte en plus du capital ;
- **le coût total** : intérêts + assurance + frais ;
- **le TEG estimé** : le taux réel du prêt, tous frais compris — c'est lui qu'il faut comparer
  entre deux offres, pas le taux nominal ;
- **le tableau** : pour chaque mois, la part d'intérêts, la part de capital, l'assurance et ce
  qu'il reste à rembourser.

### Un exemple

25 000 € à 2,6 % sur 72 mois, assurance à 0,36 % :

- sans différé : **375,38 €/mois**, 2 027,70 € d'intérêts ;
- avec 12 mois de différé partiel : **444,79 €/mois** ensuite, et 2 337,23 € d'intérêts — le
  différé coûte environ 310 € d'intérêts supplémentaires ;
- avec en plus 35 % du capital à taux zéro : **442,45 €/mois** tout compris (434,95 € de prêt +
  7,50 € d'assurance), et seulement 1 519,20 € d'intérêts.

## Ce qu'il ne fait pas

- Il ne remplace pas une offre de prêt : les banques ajoutent parfois des frais de garantie, de
  courtage ou d'expertise qui ne sont pas ici.
- Il ne gère pas les prêts à paliers, les taux variables, ni les prorogations.
- Le TEG est une **estimation** : il intègre les mensualités et l'assurance, pas la fiscalité.

## Développement

Le code, les tests et les choix techniques sont décrits dans [TECH.md](./TECH.md).
Pour lancer les tests : `npm install`, puis `npm test` et `npm run test:e2e`.

## Licence

MIT.
