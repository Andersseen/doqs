import { apps, expect, expectClipboard, test } from './fixtures.ts';

const command = 'pnpm add @doqs/analog @analogjs/content @analogjs/router prismjs';
const landingCommands = 'npm install @doqs/analog\nnpx --no doq init\nnpx --no doq doctor\nnpm run build';
// Pull request CI builds the site as a preview (noindex, no canonical); main and local builds are production.
const isPreview = async (request: import('@playwright/test').APIRequestContext) =>
  (await (await request.get(apps.site.url)).text()).includes('<meta name="robots" content="noindex">');
const overflow = () => document.documentElement.scrollWidth - document.documentElement.clientWidth;

// 320px is also what a 1280px window shows at 400% zoom, and 640px what it shows at 200%.
for (const width of [320, 390, 640, 768, 1280]) {
  test.describe(`E2E-250 first steps at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 } });

    for (const scheme of ['light', 'dark'] as const) {
      test(`the install command is readable, early and copyable (${scheme})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        for (const [path, selector, text, button, copied] of [
          ['/', 'app-terminal code', 'npm install @doqs/analog', /commands/, landingCommands],
          ['/docs/getting-started', 'app-copy-command code', command, /install command/, command],
        ] as const) {
          await page.goto(`${apps.site.url}${path}`);
          await page.waitForLoadState('networkidle');
          const code = page.locator(selector).first();
          await expect(code).toHaveText(text);
          // Nothing of the command is clipped or hidden behind a scrollbar.
          expect(await code.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
          expect(await page.evaluate(overflow)).toBeLessThanOrEqual(0);
          const copy = page.getByRole('button', { name: button }).first();
          await copy.focus();
          await page.keyboard.press('Enter');
          await expect(copy).toContainText('Copied');
          await expectClipboard(page, copied);
        }
        const top = (await page.locator('app-install-demo').boundingBox())!.y;
        // Getting started: the first action is within the first screen and a half.
        expect(top).toBeLessThan(1200);
      });
    }

    test('E2E-136 the landing headline is not clipped below its last line', async ({ page }) => {
      await page.goto(apps.site.url);
      const room = await page.locator('#hero-title').evaluate((title) => {
        const mark = document.createElement('span');
        mark.style.cssText = 'display:inline-block;width:0;height:0';
        title.append(mark);
        const baseline = mark.getBoundingClientRect().bottom;
        mark.remove();
        const style = getComputedStyle(title);
        const context = document.createElement('canvas').getContext('2d')!;
        context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        // The gradient text is painted only inside the box.
        return title.getBoundingClientRect().bottom - baseline - context.measureText('gp').actualBoundingBoxDescent;
      });
      expect(room).toBeGreaterThanOrEqual(0);
    });

    test('the heading list and search stay reachable by keyboard', async ({ page }) => {
      await page.goto(`${apps.site.url}/docs/guides/interactive-playgrounds`);
      await page.waitForLoadState('networkidle');
      const toc = page.getByRole('complementary', { name: 'On this page' });
      const last = toc.getByRole('link').last();
      const toggle = toc.getByRole('button', { name: 'On this page' });
      if (width <= 640) {
        // Folded: one row beside the menu button, and the document starts within the first half of the screen.
        const menu = (await page.getByRole('button', { name: 'Doqs documentation menu' }).boundingBox())!;
        const list = (await toc.boundingBox())!;
        expect(list.y).toBe(menu.y);
        expect(list.x).toBeGreaterThan(menu.x + menu.width);
        const main = (await page.getByRole('main').boundingBox())!.y;
        const title = (await page.getByRole('heading', { level: 1 }).boundingBox())!.y;
        expect(title - main).toBeLessThanOrEqual(width === 320 ? 245 : 225);
        await expect(last).toBeHidden();
        await toggle.focus();
        await page.keyboard.press('Enter');
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      } else {
        await expect(toggle).toBeHidden();
      }
      await last.focus();
      await expect(last).toBeInViewport();
      if (width <= 640) {
        await page.keyboard.press('Enter');
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect(page).toHaveURL(/#/);
      }
      await page
        .getByRole('button', { name: /Search/ })
        .first()
        .focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.keyboard.press('Escape');
    });
  });
}

test.describe('E2E-175 heading list on a phone', () => {
  test.use({ viewport: { width: 360, height: 700 } });

  test('a link stops at its section although the open list folds and the page scrolls smoothly', async ({ page }) => {
    await page.goto(`${apps.site.url}/docs/guides/writing-markdown`);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth');
    const toc = page.getByRole('complementary', { name: 'On this page' });
    await toc.getByRole('button', { name: 'On this page' }).click();
    const link = toc.getByRole('link').nth(2);
    const id = decodeURIComponent((await link.getAttribute('href'))!.split('#')[1]!);
    // The section crosses the screen while the page travels, so its position counts only when the scroll has ended.
    await page.evaluate(() => {
      const root = document.documentElement;
      window.addEventListener('scrollend', () => (root.dataset['scrollEnded'] = 'true'), { once: true });
    });
    await link.click();
    await expect(page.locator('html')).toHaveAttribute('data-scroll-ended', 'true');
    const top = await page.locator(`[id="${id}"]`).evaluate((heading) => heading.getBoundingClientRect().top);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top).toBeLessThanOrEqual(200);
  });
});

test.describe('E2E-251 narrow examples', () => {
  test.use({ viewport: { width: 390, height: 800 } });

  test('an expanded playground is sized to its content and still closes', async ({ page }) => {
    await page.goto(`${apps.site.url}/docs/guides/interactive-playgrounds`);
    await page.waitForLoadState('networkidle');
    await page
      .getByRole('button', { name: /^Expand/ })
      .first()
      .click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    expect((await dialog.boundingBox())!.height).toBeLessThan(600);
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();
  });
});

test.describe('E2E-252 unknown addresses', () => {
  test('a missing documentation page reached on the client claims no canonical and is not indexable', async ({
    page,
    request,
  }) => {
    const preview = await isPreview(request);
    await page.goto(`${apps.site.url}/docs/getting-started`);
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => {
      history.pushState({}, '', '/docs/does-not-exist');
      dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', await page.title());
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1, name: 'Getting started' })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveCount(preview ? 1 : 0);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(preview ? 0 : 1);
  });
});

test.describe('E2E-253 social metadata follows the document', () => {
  test('home to guide, guide to guide, Back, Forward and home keep one matching set of tags', async ({
    page,
    request,
  }) => {
    const preview = await isPreview(request);
    const matches = async (title: RegExp, path: string) => {
      await expect(page).toHaveTitle(title);
      const current = await page.title();
      const description = (await page.locator('meta[name="description"]').getAttribute('content'))!;
      for (const [selector, value] of [
        ['meta[property="og:title"]', current],
        ['meta[property="og:description"]', description],
        ['meta[name="twitter:title"]', current],
        ['meta[name="twitter:description"]', description],
        ...(preview ? [] : [['meta[property="og:url"]', `https://doqs.andersseen.dev${path}`] as const]),
      ] as const) {
        await expect(page.locator(selector)).toHaveCount(1);
        await expect(page.locator(selector)).toHaveAttribute('content', value);
      }
      if (preview) await expect(page.locator('link[rel="canonical"], meta[property="og:url"]')).toHaveCount(0);
      else
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
          'href',
          `https://doqs.andersseen.dev${path}`,
        );
    };
    await page.goto(apps.site.url);
    await page.waitForLoadState('networkidle');
    await matches(/^Doqs ·/, '/');
    await page.getByRole('main').getByRole('link', { name: 'Get started' }).first().click();
    await matches(/^Getting started/, '/docs/getting-started');
    await page.locator('.doq-pagination a.next').click();
    await matches(/^Installation/, '/docs/installation');
    await page.goBack();
    await matches(/^Getting started/, '/docs/getting-started');
    await page.goForward();
    await matches(/^Installation/, '/docs/installation');
    await page.getByRole('link', { name: 'Doqs, home' }).click();
    await matches(/^Doqs ·/, '/');
  });
});
