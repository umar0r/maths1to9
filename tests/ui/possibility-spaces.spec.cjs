const { test, expect } = require('@playwright/test');
const solve = require('./solvers/possibility-spaces.cjs');
const { MAIN_ACTION } = require('./helpers.cjs');
const main = page => page.locator(`${MAIN_ACTION}:visible`).first();
const score = page => page.evaluate(() => window.Maths1to9Lesson.getScore().points);

async function reachPractice(page) {
    for (let step = 0; step < 90; step++) {
        if (new URL(page.url()).hash === '#question-bank-question-1') return;
        if (await solve(page)) continue;
        await expect(main(page)).toBeEnabled();
        await main(page).click();
    }
    throw new Error('Did not reach Practice');
}

for (const width of [1280, 375]) {
    test(`possibility-spaces: completed pair and ring screens can be reset, reloaded and solved at ${width}px without changing points`, async ({ page }) => {
        test.setTimeout(180_000);
        await page.setViewportSize({ width, height: 900 });
        await page.goto('content/possibility-spaces/', { waitUntil: 'networkidle' });
        // The first tap must be enough to enable Reset.
        for (let i = 0; i < 5; i++) await main(page).click();
        await expect(page).toHaveURL(/#try-it-1$/);
        await page.getByRole('button', { name: 'A', exact: true }).click();
        const reset = page.getByRole('button', { name: 'Reset card', exact: true });
        await expect(reset).toBeEnabled();
        await reset.click();
        await expect(page.getByRole('button', { name: 'A', exact: true })).toHaveAttribute('aria-pressed', 'false');
        await reachPractice(page);
        const points = await score(page);
        const back = page.getByRole('button', { name: 'Previous screen', exact: true });
        await back.click();
        await expect(page).toHaveURL(/#try-it-4$/);
        await page.getByRole('button', { name: 'Reset card', exact: true }).click();
        await expect(page.locator('.spaces-grid__tap:visible').first()).toBeEnabled();
        await expect(page.locator('.spaces-grid__tap:visible[aria-pressed=true]')).toHaveCount(0);
        await page.locator('.spaces-grid__tap:visible').first().click();
        await expect(reset).toBeEnabled();
        await reset.click();
        await expect(page.locator('.spaces-grid__tap:visible[aria-pressed=true]')).toHaveCount(0);
        await page.reload({ waitUntil: 'networkidle' });
        await expect(page.locator('.spaces-grid__tap:visible').first()).toBeEnabled();
        expect(await solve(page)).toBe(true);
        await main(page).click();
        await expect(main(page)).toHaveText('Continue');
        expect(await score(page)).toBe(points);
        for (let i = 0; i < 3; i++) await back.click();
        await expect(page).toHaveURL(/#try-it-1$/);
        await page.getByRole('button', { name: 'Reset card', exact: true }).click();
        await expect(page.locator('.spaces-letters:visible button').first()).toBeEnabled();
        await expect(page.locator('.spaces-list:visible')).not.toContainText('AB');
        await page.reload({ waitUntil: 'networkidle' });
        await expect(page.locator('.spaces-letters:visible button').first()).toBeEnabled();
        expect(await solve(page)).toBe(true);
        await expect(page.locator('.spaces-list:visible .spaces-list__results span')).toHaveText(
            ['AB', 'AC', 'AD', 'AE', 'BC', 'BD', 'BE', 'CD', 'CE', 'DE']);
        await expect(main(page)).toBeEnabled();
        await expect(page.locator('.spaces-letters:visible button').first()).toBeDisabled();
        expect(await score(page)).toBe(points);
    });
}
