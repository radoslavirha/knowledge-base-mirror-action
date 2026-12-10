import { execFileSync } from 'node:child_process';

/** Read access to a git checkout. */
export class GitRepository {
    private readonly directory: string;

    public constructor(directory: string) {
        this.directory = directory;
    }

    public headSha(): string {
        return this.git('rev-parse', 'HEAD').trim();
    }

    /** Tracked files matching the pathspecs, relative to the repository root. */
    public trackedFiles(pathspecs: string[]): string[] {
        return this.git('ls-files', '-z', '--', ...pathspecs).split('\0').filter(file => file !== '');
    }

    private git(...args: string[]): string {
        return execFileSync('git', ['-C', this.directory, ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    }
}
