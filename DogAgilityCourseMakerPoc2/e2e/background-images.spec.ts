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
});
