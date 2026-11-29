import fs from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { CANVAS_LABEL, placeObstacle } from './utils';

const IMPORT_EXPORT_SECTION = 'Import/Export';

/**
 * Arms the number placement tool and places one course number with a
 * canvas click at the given position (US-043).
 */
async function placeNumber(page: Page, x: number, y: number): Promise<void> {
  const tool = page.getByRole('button', { name: 'Course numbers', exact: true });

  if ((await tool.getAttribute('aria-pressed')) !== 'true') {
    await tool.click();
    await expect(tool).toHaveAttribute('aria-pressed', 'true');
  }
  await page.getByRole('group', { name: CANVAS_LABEL }).click({ position: { x, y } });
}

/** Exports the course and returns the parsed .dacm.json payload. */
async function exportCourse(page: Page): Promise<{ obstacles: Array<Record<string, unknown>>; waypoints: Array<Record<string, unknown>> }> {
  await page.getByRole('button', { name: IMPORT_EXPORT_SECTION }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export', exact: true }).click(),
  ]);

  return JSON.parse(await fs.readFile(await download.path(), 'utf-8'));
}

test.describe('Course numbers and trajectories (US-043)', () => {
  test('places numbered waypoints attached to the nearest obstacle and exports them', async ({
    page,
  }) => {
    await page.goto('/');

    await placeObstacle(page, 'Jump', 300, 200, 1);
    await placeObstacle(page, 'Jump', 500, 300, 2);

    await placeNumber(page, 320, 220);
    await placeNumber(page, 480, 320);

    // The estimated course length (obstacles + Bezier trajectories) is
    // reported in the status bar, in whole meters (US-044).
    await expect(page.getByTestId('status-length')).toHaveText(/Course length: \d+ m/);

    const course = await exportCourse(page);

    expect(course.waypoints).toHaveLength(2);
    // Each number is attached to the obstacle whose anchor node is nearest.
    expect(course.waypoints[0].obstacleId).toBe(course.obstacles[0].id);
    expect(course.waypoints[0].node).toBe('exit');
    expect(course.waypoints[1].obstacleId).toBe(course.obstacles[1].id);
    expect(course.waypoints[1].node).toBe('entry');
  });

  test('delete-all-numbers button clears every course number', async ({ page }) => {
    await page.goto('/');

    await placeObstacle(page, 'Jump', 300, 200, 1);

    // Without any number the button is disabled.
    const deleteAll = page.getByRole('button', {
      name: 'Delete all course numbers',
    });

    await expect(deleteAll).toBeDisabled();

    await placeNumber(page, 320, 220);
    await expect(deleteAll).toBeEnabled();

    await deleteAll.click();

    const course = await exportCourse(page);

    expect(course.waypoints).toEqual([]);
  });
});
