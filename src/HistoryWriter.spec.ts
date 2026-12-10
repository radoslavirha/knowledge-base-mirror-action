import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ActionInputs } from './ActionInputs.ts';
import { GitRepository } from './GitRepository.ts';
import { HistoryWriter } from './HistoryWriter.ts';
import { TestRepository } from './testing/TestRepository.ts';

describe('HistoryWriter', () => {
    let repository: TestRepository;
    let destination: string;

    beforeEach(() => {
        repository = new TestRepository();
        destination = mkdtempSync(join(tmpdir(), 'mirror-history-'));
    });

    afterEach(() => {
        repository.remove();
        rmSync(destination, { recursive: true, force: true });
    });

    const write = (): string => {
        const inputs = new ActionInputs({
            INPUT_SOURCE: repository.directory,
            INPUT_DESTINATION: destination,
            INPUT_PATHS: 'docs',
            INPUT_REPOSITORY: 'octo/app',
            INPUT_SERVER_URL: 'https://github.example.com',
            GITHUB_WORKFLOW: 'sync-mirror'
        });

        new HistoryWriter(inputs, new GitRepository(repository.directory)).write();

        return readFileSync(join(destination, '_history.md'), 'utf8');
    };

    it('quotes the body without its trailers', () => {
        repository.write('docs/a.md', 'a\n');
        const sha = repository.commit([
            'docs: add a',
            '',
            'Why it was added.',
            '',
            'Second paragraph.',
            '',
            '🤖 Generated with a tool',
            '',
            'Co-Authored-By: someone <someone@example.com>',
            'Signed-off-by: someone <someone@example.com>',
            'Reviewed-by: someone <someone@example.com>'
        ].join('\n'));

        expect(write()).toContain([
            ` · \`${sha.slice(0, 7)}\` · docs: add a`,
            '',
            '> Why it was added.',
            '>',
            '> Second paragraph.',
            '',
            `Files: \`docs/a.md\` · [change](https://github.example.com/octo/app/commit/${sha})`,
            ''
        ].join('\n'));
    });

    it.each([
        [12, ''],
        [14, ' and 2 more']
    ])('names at most 12 of %i changed files', (count, more) => {
        const files = Array.from({ length: count }, (_value, index) => `docs/${String(index).padStart(2, '0')}.md`);
        files.forEach(file => repository.write(file, 'x\n'));
        repository.commit();

        const shown = files.slice(0, 12).map(file => `\`${file}\``).join(', ');

        expect(write()).toContain(`Files: ${shown}${more} · [change](`);
    });
});
