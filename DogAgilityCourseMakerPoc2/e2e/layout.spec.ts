import { expect, test } from '@playwright/test';

test.describe('App layout (US-047)', () => {
  test('root container fills the full viewport width with no horizontal overflow', async ({ page }) => {
    await page.goto('/');

    const geometry = await page.evaluate(() => {
      const root = document.getElementById('root');
      if (!root) throw new Error('#root element not found');
      const rect = root.getBoundingClientRect();
      return {
        left: rect.left,
        width: rect.width,
        innerWidth: window.innerWidth,
        bodyScrollWidth: document.body.scrollWidth,
      };
    });

    expect(geometry.left).toBe(0);
    expect(geometry.width).toBe(geometry.innerWidth);
    expect(geometry.bodyScrollWidth).toBeLessThanOrEqual(geometry.innerWidth);
  });
});
