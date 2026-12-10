import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ActionInputs } from './ActionInputs.ts';
import { Mirror } from './Mirror.ts';
import { TestRepository } from './testing/TestRepository.ts';

describe('Mirror', () => {
    let repository: TestRepository;
    let workspace: string;
    let destination: string;
    let log: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        repository = new TestRepository();
        workspace = mkdtempSync(join(tmpdir(), 'mirror-destination-'));
        destination = join(workspace, 'mirror', 'app');
        log = vi.spyOn(console, 'log');
    });

    afterEach(() => {
        vi.restoreAllMocks();
        repository.remove();
        rmSync(workspace, { recursive: true, force: true });
    });

    const run = (paths: string, ref?: string): void => new Mirror(new ActionInputs({
        INPUT_REF: ref,
        INPUT_SOURCE: repository.directory,
        INPUT_DESTINATION: destination,
        INPUT_PATHS: paths,
        INPUT_REPOSITORY: 'octo/app',
        INPUT_SERVER_URL: 'https://github.example.com',
        GITHUB_WORKFLOW: 'sync-mirror'
    })).run();

    const read = (file: string): string => readFileSync(join(destination, file), 'utf8');

    it('copies the tracked files of the paths into a wiped destination', () => {
        repository.write('README.md', '# App\n');
        repository.write('docs/Read me.MD', '---\nrepos: [other]\n---\n');
        repository.write('docs/data.json', '{}\n');
        repository.write('src/index.md', 'not mirrored\n');
        repository.commit();
        repository.write('docs/untracked.md', 'untracked\n');
        mkdirSync(destination, { recursive: true });
        writeFileSync(join(destination, 'stale.md'), 'stale\n');

        run('README.md\ndocs');

        expect(read('README.md')).toBe('---\nrepos: [app]\n---\n# App\n');
        expect(read('docs/Read me.MD')).toBe('---\nrepos: [other]\n---\n');
        expect(read('docs/data.json')).toBe('{}\n');
        expect(existsSync(join(destination, 'stale.md'))).toBe(false);
        expect(existsSync(join(destination, 'src'))).toBe(false);
        expect(existsSync(join(destination, 'docs/untracked.md'))).toBe(false);
        expect(log).toHaveBeenCalledWith('  warning: docs/Read me.MD already sets repos; kept as written');
        expect(log).toHaveBeenCalledWith('  repos: 2 stamped, 1 kept');
    });

    it('skips symlinks, wherever they point', () => {
        writeFileSync(join(workspace, 'secret.md'), 'secret\n');
        repository.write('src/internal.md', 'internal\n');
        repository.write('docs/README.md', '[out](outside.md) [in](inside.md)\n');
        symlinkSync(join(workspace, 'secret.md'), join(repository.directory, 'docs/outside.md'));
        symlinkSync('../src/internal.md', join(repository.directory, 'docs/inside.md'));
        repository.commit();
        repository.checkoutNewBranch('trunk');

        run('docs');

        expect(existsSync(join(destination, 'docs/outside.md'))).toBe(false);
        expect(existsSync(join(destination, 'docs/inside.md'))).toBe(false);
        expect(read('docs/README.md')).toContain('[in](https://github.example.com/octo/app/blob/trunk/docs/inside.md)');
        expect(read('_history.md')).toContain('`docs/outside.md`');
        expect(log).toHaveBeenCalledWith(expect.stringMatching(/: 1 files$/));
    });

    it.each([
        ['the checked-out branch', undefined, 'trunk'],
        ['the ref input', 'v2', 'v2']
    ])('rewrites links to what is not mirrored against %s', (_name, ref, expected) => {
        repository.write('README.md', '[code](src/index.ts)\n');
        repository.write('src/index.ts', '\n');
        repository.commit();
        repository.checkoutNewBranch('trunk');

        run('README.md', ref);

        expect(read('README.md')).toContain(`[code](https://github.example.com/octo/app/blob/${expected}/src/index.ts)`);
    });

    it('writes .source from the checked-out commit', () => {
        repository.write('README.md', '# App\n');
        const sha = repository.commit();

        run('README.md');

        expect(read('.source')).toBe(`repo: app\ncommit: ${sha}\nurl: https://github.example.com/octo/app/tree/${sha}\n`);
    });

    it('fails on a markdown file that is not UTF-8', () => {
        repository.write('README.md', new Uint8Array([0xFF, 0x0A]));
        repository.commit();

        expect(() => run('README.md')).toThrow(TypeError);
    });
});
