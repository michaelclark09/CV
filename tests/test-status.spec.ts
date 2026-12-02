import { test, expect, type Page } from '@playwright/test';

const moreButton = (page: Page) => page.getByRole('button', { name: 'More' });
const statusLink = (page: Page) => page.getByRole('link', { name: /Test status/ });

test.describe('More menu', () => {
  // Given I am on the CV home page
  test.beforeEach(async ({ page }) => {
    await page.goto('');
  });

  test('opens on click and links to the test status page', async ({ page }) => {
    // Given the More menu is closed
    await expect(moreButton(page)).toHaveAttribute('aria-expanded', 'false');

    // When I click the More button
    await moreButton(page).click();
    // Then the menu opens
    await expect(moreButton(page)).toHaveAttribute('aria-expanded', 'true');

    // When I click the Test status link
    await statusLink(page).click();
    // Then I am taken to the test status page
    await expect(page).toHaveURL(/test-status\.html$/);
    // And its heading says "Test status"
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Test\s*status$/i);
  });

  test('stays open after a click until it is clicked again', async ({ page }) => {
    // Given I have clicked the More button to open the menu
    await moreButton(page).click();

    // When I move the mouse away
    await page.mouse.move(5, 400);
    // Then the menu stays open
    await expect(statusLink(page)).toBeVisible();

    // When I click the More button again
    await moreButton(page).click();
    // Then the menu closes
    await expect(moreButton(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(statusLink(page)).toBeHidden();
  });

  test('opens on hover and stays open while moving down to it', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Phones have no hover, so the menu opens on tap instead');

    // Given the menu is closed
    await expect(statusLink(page)).toBeHidden();
    // When I hover over the More button
    await moreButton(page).hover();
    // Then the menu opens
    await expect(statusLink(page)).toBeVisible();

    // When I glide the mouse from the button down to the link, crossing the gap between them
    const from = (await moreButton(page).boundingBox())!;
    const to = (await statusLink(page).boundingBox())!;
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 15 });
    // Then the menu stays open the whole way
    await expect(statusLink(page)).toBeVisible();
    // And the link really is below the button (so there was a gap to cross)
    expect(to.y).toBeGreaterThan(from.y + from.height);

    // When I move the mouse away from the menu
    await page.mouse.move(5, 400);
    // Then the menu closes
    await expect(statusLink(page)).toBeHidden();
  });

  test('closes with Escape and puts focus back on the button', async ({ page }) => {
    // Given the menu is open
    await moreButton(page).click();
    // When I press Escape
    await page.keyboard.press('Escape');

    // Then the menu closes
    await expect(moreButton(page)).toHaveAttribute('aria-expanded', 'false');
    // And focus returns to the More button
    await expect(moreButton(page)).toBeFocused();
    await expect(statusLink(page)).toBeHidden();
  });

  test('closes when clicking somewhere else on the page', async ({ page }) => {
    // Given the menu is open
    await moreButton(page).click();
    // When I click elsewhere on the page
    await page.getByRole('heading', { level: 1 }).click();

    // Then the menu closes
    await expect(moreButton(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(statusLink(page)).toBeHidden();
  });
});

test.describe('Test status page', () => {
  // Given I am on the test status page
  test.beforeEach(async ({ page }) => {
    await page.goto('test-status.html');
  });

  test('shows the latest results, or a message if there are none yet', async ({ page }) => {
    // Then the page title says "Test status"
    await expect(page).toHaveTitle(/Test status/);
    // And either the results summary or the "no results yet" message is showing (not both)
    await expect(
      page
        .getByTestId('status-summary')
        .or(page.getByTestId('status-empty'))
        .filter({ visible: true }),
    ).toHaveCount(1);
    // And the loading message has gone
    await expect(page.getByText('Loading the latest results')).toBeHidden();

    // And if there are results, a results table is shown
    if (await page.getByTestId('status-summary').isVisible()) {
      await expect(page.getByRole('table').first()).toBeVisible();
    }
  });

  test('nav links go back to the right section of the CV', async ({ page }) => {
    // When I click the Skills link in the nav
    await page.getByRole('navigation').getByRole('link', { name: 'Skills', exact: true }).click();

    // Then I am taken to the Skills section of the CV
    await expect(page).toHaveURL(/#skills$/);
    // And the Skills section is in view
    await expect(page.locator('#skills')).toBeInViewport();
  });
});

test.describe('Layout', () => {
  const pages = [
    { name: 'the CV', path: '' },
    { name: 'the test status page', path: 'test-status.html' },
  ];

  for (const { name, path } of pages) {
    test(`nav fits on screen without sideways scrolling on ${name}`, async ({ page }) => {
      // Given I open the page
      await page.goto(path);
      // Then the nav fits on screen and the page doesn't scroll sideways
      await expectNavToFit(page);
    });
  }

  test('nav still fits on a small 360px-wide phone', async ({ page }) => {
    // Given I am using a small phone screen, 360px wide
    await page.setViewportSize({ width: 360, height: 740 });
    // When I open the CV
    await page.goto('');
    // Then the nav fits on screen and the page doesn't scroll sideways
    await expectNavToFit(page);
  });
});

async function expectNavToFit(page: Page) {
  const sizes = await page.evaluate(() => {
    const list = document.querySelector('.site-nav__list')!;
    return {
      listScroll: list.scrollWidth,
      listVisible: list.clientWidth,
      pageScroll: document.documentElement.scrollWidth,
      pageVisible: document.documentElement.clientWidth,
    };
  });
  // Then the nav links fit without needing to scroll
  expect(sizes.listScroll, 'nav links should not need scrolling').toBeLessThanOrEqual(
    sizes.listVisible,
  );
  // And the page does not scroll sideways
  expect(sizes.pageScroll, 'page should not scroll sideways').toBeLessThanOrEqual(
    sizes.pageVisible,
  );

  // And the More button is fully on screen
  const button = (await moreButton(page).boundingBox())!;
  expect(button.x + button.width, 'More button should be fully on screen').toBeLessThanOrEqual(
    sizes.pageVisible,
  );
}
