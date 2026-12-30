import { screen } from '@testing-library/angular';
import { afterEach, describe, expect, it } from 'vitest';
import { contentState, FakeDoc } from './content-state';
import { renderDocs } from './harness';

const page = (source: string, extra: Partial<FakeDoc> = {}): FakeDoc => ({ source, body: `Body of ${source}`, attributes: { title: `Title of ${source}` }, ...extra });

afterEach(() => void delete contentState.analog3);

describe.each([['Analog 2', false], ['Analog 3', true]])('COMP-160 file names and slugs outside ASCII (%s)', (_name, analog3) => {
  const decomposed = 'guías/año'.normalize('NFD');
  const docs = [
    page('instalación'),
    page('guías/configuración/índice'),
    page('встановлення'),
    page(decomposed),
    page('quick', { attributes: { title: 'Quick', slug: 'guía-rápida' } }),
    page('guías/moved', { attributes: { title: 'Moved', slug: 'трохи' } }),
    page('guías/nested', { attributes: { title: 'Nested', slug: 'empezar/aquí' } }),
    page('100%/plain', { attributes: { title: 'Percent', slug: 'percent' } }),
  ];

  it.each([
    ['instalación', 'Body of instalación'],
    ['guías/configuración/índice', 'Body of guías/configuración/índice'],
    ['встановлення', 'Body of встановлення'],
    ['guías/año', `Body of ${decomposed}`],
    [decomposed, `Body of ${decomposed}`],
    ['guía-rápida', 'Body of quick'],
    ['трохи', 'Body of guías/moved'],
    ['empezar/aquí', 'Body of guías/nested'],
    ['percent', 'Body of 100%/plain'],
  ])('renders /docs/%s', async (slug, body) => {
    contentState.analog3 = analog3;
    await renderDocs({ docs, url: `/docs/${encodeURI(slug)}` });
    expect(screen.getByText(body)).toBeTruthy();
    expect(screen.queryByText(/page not found/i)).toBeNull();
  });
});

describe('COMP-160 navigation and links', () => {
  it('marks the current page and resolves links in either spelling of an accent', async () => {
    const body = `<a href="./${encodeURI('año'.normalize('NFD'))}.md">decomposed</a> <a href="./año.md">composed</a>`;
    await renderDocs({ docs: [page('instalación', { body }), page('año'.normalize('NFD'))], url: `/docs/${encodeURI('instalación')}` });
    for (const name of ['decomposed', 'composed']) expect(decodeURI(screen.getByRole('link', { name }).getAttribute('href')!)).toBe('/docs/año');
    expect(document.querySelector('.doq-nav-link.is-active')?.textContent).toContain('Title of instalación');
  });

  it('opens the archived version of a page', async () => {
    const versioning = { current: { id: 'latest' }, archives: [{ id: '1.0', contentDirectory: 'docs-v1' }] };
    await renderDocs({ docs: [page('instalación'), page('instalación', { directory: 'docs-v1', body: 'Old body' })], url: `/docs/v/1.0/${encodeURI('instalación')}`, config: { versioning } });
    expect(screen.getByText('Old body')).toBeTruthy();
  });
});
