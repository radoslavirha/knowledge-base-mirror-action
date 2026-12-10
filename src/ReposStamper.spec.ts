import { describe, expect, it } from 'vitest';
import { ReposStamper } from './ReposStamper.ts';

describe('ReposStamper', () => {
    const stamper = new ReposStamper('app');

    it.each([
        ['no frontmatter', '# Title\n', '---\nrepos: [app]\n---\n# Title\n'],
        ['an empty file', '', '---\nrepos: [app]\n---\n'],
        ['no frontmatter, CRLF', '# Title\r\n', '---\r\nrepos: [app]\r\n---\r\n# Title\r\n'],
        ['frontmatter', '---\ntype: "x" # c\n---\nbody\n', '---\ntype: "x" # c\nrepos: [app]\n---\nbody\n'],
        ['frontmatter, CRLF', '---\r\ntype: x\r\n---\r\nbody\r\n', '---\r\ntype: x\r\nrepos: [app]\r\n---\r\nbody\r\n'],
        ['an unclosed fence', '---\ntext\n', '---\nrepos: [app]\n---\n---\ntext\n'],
        ['repos only in the body', '---\na: 1\n---\nrepos: x\n', '---\na: 1\nrepos: [app]\n---\nrepos: x\n']
    ])('stamps %s', (_name, text, expected) => {
        expect(stamper.stamp(text)).toBe(expected);
    });

    it('keeps an existing repos key', () => {
        const text = '---\nrepos : [other]\n---\nbody\n';

        expect(stamper.stamp(text)).toBe(text);
    });
});
