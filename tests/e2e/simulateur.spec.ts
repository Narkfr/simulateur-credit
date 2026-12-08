import { expect, test } from '@playwright/test';

/** Normalise les espaces insécables produits par Intl avant comparaison. */
function texteNormalise(valeur: string): string {
  return valeur.replace(/\u202f|\u00a0/g, ' ').trim();
}

test.describe('simulateur de crédit', () => {
  test('affiche le prêt par défaut dès l’ouverture', async ({ page }) => {
    await page.goto('/');
    // Le grand chiffre est la mensualité assurance comprise : 375,38 + 7,50.
    await expect(page.locator('#resume-mensualite')).toHaveText(/382,88/);
    await expect(page.locator('#resume-detail')).toContainText('375,38');
    await expect(page.locator('#corps-tableau tr')).toHaveCount(72);

    const totaux = page.locator('#totaux');
    await expect(totaux).toContainText('2 027,70');
    await expect(totaux).toContainText('540,00');
    await expect(totaux).toContainText('TEG estimé');
  });

  test('applique une part à taux zéro et un différé partiel', async ({ page }) => {
    await page.goto('/');
    await page.fill('#part-zero', '35');
    await page.fill('#differe', '12');
    await page.selectOption('#type-differe', 'partiel');
    await page.click('button[type=submit]');

    await expect(page.locator('#resume-mensualite')).toHaveText(/442,45/);
    await expect(page.locator('#totaux')).toContainText('1 519,20');
    await expect(page.locator('#note')).toContainText('à taux zéro');

    // Premier mois : intérêts seuls sur la tranche à 2,6 %, soit 35,21 € + 7,50 €.
    const premiereLigne = page.locator('#corps-tableau tr').first();
    await expect(premiereLigne).toContainText(/42,71/);
    await expect(page.locator('#corps-tableau tr')).toHaveCount(72);
  });

  test('regroupe le tableau par année', async ({ page }) => {
    await page.goto('/');
    await page.selectOption('#grille', 'an');
    await expect(page.locator('#corps-tableau tr')).toHaveCount(6);
    await expect(page.locator('#corps-tableau tr').first()).toContainText(/an 1/);
  });

  test('refuse un différé plus long que la durée', async ({ page }) => {
    await page.goto('/');
    await page.fill('#differe', '90');
    await page.selectOption('#type-differe', 'partiel');
    await page.click('button[type=submit]');

    await expect(page.locator('#zone-erreur')).toBeVisible();
    await expect(page.locator('#zone-erreur')).toContainText('plus court');
    await expect(page.locator('#resume-mensualite')).toHaveText('—');
  });

  test('accepte un taux à zéro sur la totalité du capital', async ({ page }) => {
    await page.goto('/');
    await page.fill('#part-zero', '100');
    await page.fill('#assurance', '0');
    await page.click('button[type=submit]');

    await expect(page.locator('#resume-mensualite')).toHaveText(/347,22/);
    const interets = page.locator('#totaux');
    await expect(interets).toContainText('0,00');
  });

  test('garde les montants lisibles sur mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const resume = page.locator('#resume-mensualite');
    const boite = await resume.boundingBox();
    expect(boite).not.toBeNull();
    expect((boite?.width ?? 0) > 0).toBe(true);
    expect(texteNormalise(await resume.innerText())).toMatch(/382,88/);
  });
});
