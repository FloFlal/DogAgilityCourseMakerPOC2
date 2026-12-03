import fs from 'node:fs/promises';
import { test, expect } from '@playwright/test';

/** A valid 1x1 PNG, used as an importable image file. */
const PNG_ONE_PIXEL = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
);

test.describe('Background images (US-052)', () => {
    test('imports an image from the computer, hides it again and deletes it', async ({ page }) => {
        await page.goto('/');

        // Open the background images section of the sidebar accordion.
        await page.getByRole('button', { name: 'Background images' }).click();

        // Import a local file through the hidden file input.
        await page.setInputFiles('input[type="file"][accept="image/*"]', {
            name: 'course.png',
            mimeType: 'image/png',
            buffer: PNG_ONE_PIXEL,
        });

        // The imported image shows up in the sidebar list.
        const listEntry = page.getByText('course.png', { exact: true });

        await expect(listEntry).toBeVisible();

        // Per-image visibility toggle: hide then show again.
        await page.getByRole('button', { name: 'Hide image course.png' }).click();
        await expect(page.getByRole('button', { name: 'Show image course.png' })).toBeVisible();
        await page.getByRole('button', { name: 'Show image course.png' }).click();
        await expect(page.getByRole('button', { name: 'Hide image course.png' })).toBeVisible();

        // Delete the image: the list empties.
        await page.getByRole('button', { name: 'Delete image course.png' }).click();
        await expect(listEntry).toHaveCount(0);
    });

    test('locks an image so it stops being draggable, then unlocks it (US-053)', async ({ page }) => {
        await page.goto('/');

        await page.getByRole('button', { name: 'Background images' }).click();
        await page.setInputFiles('input[type="file"][accept="image/*"]', {
            name: 'course.png',
            mimeType: 'image/png',
            buffer: PNG_ONE_PIXEL,
        });

        const listEntry = page.getByText('course.png', { exact: true });

        await expect(listEntry).toBeVisible();

        // A fresh image is unlocked: the exported file carries locked: false.
        const exportCourse = async (): Promise<{ backgroundImages: Array<{ locked: boolean }> }> => {
            await page.getByRole('button', { name: 'Import/Export' }).click();
            const [download] = await Promise.all([
                page.waitForEvent('download'),
                page.getByRole('button', { name: 'Export', exact: true }).click(),
            ]);
            const course = JSON.parse(await fs.readFile(await download.path(), 'utf-8')) as {
                backgroundImages: Array<{ locked: boolean }>;
            };

            await page.getByRole('button', { name: 'Background images' }).click();

            return course;
        };

        expect((await exportCourse()).backgroundImages[0]?.locked).toBe(false);

        // Lock the image: the lock state is persisted in the course file.
        await page.getByRole('button', { name: 'Lock image course.png' }).click();
        await expect(page.getByRole('button', { name: 'Unlock image course.png' })).toBeVisible();
        expect((await exportCourse()).backgroundImages[0]?.locked).toBe(true);

        // Unlock: the image becomes editable again.
        await page.getByRole('button', { name: 'Unlock image course.png' }).click();
        await expect(page.getByRole('button', { name: 'Lock image course.png' })).toBeVisible();
        expect((await exportCourse()).backgroundImages[0]?.locked).toBe(false);
    });
});
