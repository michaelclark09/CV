import { test, expect } from '@playwright/test';

test.describe('basic checks', () => {
  // Given I am on the CV home page
  test.beforeEach(async ({ page }) => {
    await page.goto('');
  });

  test('title and heading are correct', async ({ page }) => {
    // Then the page title includes my name
    await expect(page).toHaveTitle(/Michael Clark/);
    // And the main heading shows my name
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Michael Clark', {
      useInnerText: true,
      ignoreCase: true,
    });
  });

  test('nav links jump to their sections', async ({ page }) => {
    for (const name of ['Profile', 'Experience', 'Skills', 'Background', 'Contact']) {
      // Given the nav has a link for this section
      const link = page.getByRole('navigation').getByRole('link', { name, exact: true });
      const href = await link.getAttribute('href');
      // And it points to a place on this page
      expect(href, `${name} link should be an in-page anchor`).toMatch(/^#/);

      // When I click the link
      await link.click();
      // Then the address bar ends with the section's anchor
      await expect(page).toHaveURL(new RegExp(`${href}$`));
      // And the section is scrolled into view
      await expect(page.locator(href!)).toBeInViewport();
    }
  });

  test('contact links are correct', async ({ page }) => {
    // Then there is a visible link to email me
    await expect(
      page.locator('a[href^="mailto:michaelclarkwork@live.co.uk"]').first(),
    ).toBeVisible();
    // And there is exactly one link to my LinkedIn profile
    await expect(page.locator('a[href*="linkedin.com/in/michaelclark09"]')).toHaveCount(1);
  });
});
