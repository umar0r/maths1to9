async function solve(page) {
    // Minimal solver: attempt to click the main action if enabled.
    const action = page.locator('button:visible').filter({ hasText: /Next|Continue|Check/ }).first();
    if (await action.isVisible().catch(() => false)) {
        const disabled = await action.isDisabled().catch(() => true);
        if (!disabled) { await action.click(); return true; }
    }
    return false;
}
module.exports = solve;