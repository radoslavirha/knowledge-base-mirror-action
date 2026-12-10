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

    /** The checked-out branch; `HEAD`, which web URLs accept too, when none is. */
    public branch(): string {
        return this.git('rev-parse', '--abbrev-ref', 'HEAD').trim();
    }

    /** Tracked files matching the pathspecs, all of them for none, relative to the repository root. */
    public trackedFiles(pathspecs: string[]): string[] {
        return this.git('ls-files', '-z', '--', ...pathspecs).split('\0').filter(file => file !== '');
    }

    /** Shas of the non-merge commits that touched the pathspecs, newest first. */
    public commitsTouching(pathspecs: string[]): string[] {
        return this.words(this.git('log', '--no-merges', '--format=%H', '--', ...pathspecs));
    }

    /** Committer date, subject and body of a commit, with LF line ends. */
    public message(sha: string): { date: string; subject: string; body: string } {
        const output = this.git('show', '-s', '--format=%cs%x1f%s%x1f%b', sha).replace(/\r\n?/g, '\n');
        const [date, subject, ...body] = output.split('\x1f');

        return { date, subject, body: body.join('\x1f') };
    }

    /** Files of the pathspecs the commit changed. A name with whitespace comes out in parts, as git prints it. */
    public changedFiles(sha: string, pathspecs: string[]): string[] {
        return this.words(this.git('show', '--name-only', '--format=', sha, '--', ...pathspecs));
    }

    private words(output: string): string[] {
        return output.split(/\s+/).filter(word => word !== '');
    }

    private git(...args: string[]): string {
        return execFileSync('git', ['-C', this.directory, ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    }
}
