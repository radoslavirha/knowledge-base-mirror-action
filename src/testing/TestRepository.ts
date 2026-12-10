import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

/** A throwaway git repository in a temporary folder. */
export class TestRepository {
    public readonly directory: string = mkdtempSync(join(tmpdir(), 'mirror-source-'));

    public constructor() {
        this.git('init', '--quiet');
    }

    public write(file: string, content: string | Uint8Array): void {
        const target = join(this.directory, file);

        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, content);
    }

    /** Commits everything and returns the commit's sha. */
    public commit(message = 'test'): string {
        this.git('add', '--all');
        this.git(
            '-c', 'user.name=test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false',
            'commit', '--quiet', '--message', message
        );

        return this.git('rev-parse', 'HEAD').trim();
    }

    public checkoutNewBranch(name: string): void {
        this.git('checkout', '--quiet', '-b', name);
    }

    public remove(): void {
        rmSync(this.directory, { recursive: true, force: true });
    }

    private git(...args: string[]): string {
        return execFileSync('git', ['-C', this.directory, ...args], { encoding: 'utf8' });
    }
}
