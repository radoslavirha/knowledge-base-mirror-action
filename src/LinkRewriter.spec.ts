import { describe, expect, it } from 'vitest';
import { LinkRewriter } from './LinkRewriter.ts';

describe('LinkRewriter', () => {
    const web = 'https://github.example.com/octo/app';
    const mirrored = ['README.md', 'docs/a.md', 'docs/b c.md', 'docs/guide/ReadMe.md'];
    const tracked = [...mirrored, 'src/index.ts', 'src/a (1)#?%.ts', 'docs/img/logo.png'];
    const rewriter = new LinkRewriter(mirrored, tracked, web, 'main');

    const link = (url: string): string => rewriter.rewrite('docs/a.md', `[x](${url})\n`);

    it.each([
        ['a sibling', 'b%20c.md'],
        ['a parent folder\'s file', '../README.md#top'],
        ['a path from the repository root', '/docs/a.md?plain=1']
    ])('keeps a mirrored file: %s', (_name, url) => {
        expect(link(url)).toBe(`[x](${url})\n`);
    });

    it.each([
        ['guide', 'guide/ReadMe.md'],
        ['guide/#use', 'guide/ReadMe.md#use'],
        ['./guide?plain=1#use', './guide/ReadMe.md?plain=1#use'],
        ['/docs/guide', '/docs/guide/ReadMe.md'],
        ['..', '../README.md'],
        ['/', '/README.md']
    ])('links the folder %s to its mirrored README', (url, expected) => {
        expect(link(url)).toBe(`[x](${expected})\n`);
    });

    it.each([
        ['../src/index.ts', `${web}/blob/main/src/index.ts`],
        ['/src/index.ts?plain=1#L3', `${web}/blob/main/src/index.ts?plain=1#L3`],
        ['../src', `${web}/tree/main/src`],
        ['img/', `${web}/tree/main/docs/img`],
        ['<../src/a (1)%23%3F%25.ts#a b>', `<${web}/blob/main/src/a%20%281%29%23%3F%25.ts#a%20b>`]
    ])('links %s, which is not mirrored, to the source repository', (url, expected) => {
        expect(link(url)).toBe(`[x](${expected})\n`);
    });

    it('links the repository root without a README to its tree', () => {
        const noReadme = new LinkRewriter(['docs/a.md'], ['docs/a.md'], web, 'main');

        expect(noReadme.rewrite('docs/a.md', '[x](..)')).toBe(`[x](${web}/tree/main)`);
    });

    it.each([
        ['missing in the source', 'missing.md'],
        ['out of the repository', '../../src/index.ts'],
        ['the folder above the repository', '../..'],
        ['external', 'https://example.com/src/index.ts'],
        ['protocol-relative', '//example.com/src'],
        ['a kb: link', 'kb:team/src/index.ts'],
        ['an anchor', '#top']
    ])('keeps a link that is %s', (_name, url) => {
        expect(link(url)).toBe(`[x](${url})\n`);
    });

    it('changes only the destinations of links and definitions outside the frontmatter', () => {
        const text = (target: string): string => [
            '---',
            'see: "[x](../src/index.ts)"',
            '---',
            `[../src](${target} "../src") and [again](${target})`,
            '![x](img/logo.png) <img src="img/logo.png"> `[x](../src)`',
            '[ref][r]',
            '',
            `[r]: ${target} 'title'`,
            ''
        ].join('\r\n');

        expect(rewriter.rewrite('docs/a.md', text('../src'))).toBe(text(`${web}/tree/main/src`));
    });
});
