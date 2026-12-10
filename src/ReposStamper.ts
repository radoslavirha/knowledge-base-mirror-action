import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

/**
 * Stamps `repos: [<repo>]` into the frontmatter of every `.md` file under a folder.
 *
 * Text-level on purpose: a YAML round-trip would reorder or requote the repository's own keys.
 */
export class ReposStamper {
    private static readonly FENCE = /^---[ \t]*\r?$/;
    private static readonly REPOS = /^repos[ \t]*:/;
    // Strict, so a file that is not UTF-8 fails the run instead of being rewritten with replacement characters.
    private static readonly DECODER = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

    private readonly repo: string;

    public constructor(repo: string) {
        this.repo = repo;
    }

    public stampFolder(root: string): void {
        const files = readdirSync(root, { recursive: true, withFileTypes: true })
            .filter(entry => entry.isFile() && extname(entry.name).toLowerCase() === '.md')
            .map(entry => join(entry.parentPath, entry.name))
            .sort();
        let stamped = 0;

        for (const file of files) {
            const text = ReposStamper.DECODER.decode(readFileSync(file));
            const result = this.stamp(text);

            if (result === text) {
                console.log(`  warning: ${relative(root, file)} already sets repos; kept as written`);
            } else {
                writeFileSync(file, result);
                stamped++;
            }
        }

        console.log(`  repos: ${stamped} stamped, ${files.length - stamped} kept`);
    }

    /** Returns the text unchanged when its frontmatter already has `repos`. */
    public stamp(text: string): string {
        const lines = text.split('\n');
        const newline = lines[0].endsWith('\r') ? '\r' : '';
        const entry = `repos: [${this.repo}]${newline}`;
        const close = ReposStamper.FENCE.test(lines[0])
            ? lines.findIndex((line, index) => index > 0 && ReposStamper.FENCE.test(line))
            : -1;

        if (close === -1) {
            const fence = `---${newline}`;

            return [fence, entry, fence, ...lines].join('\n');
        }

        if (lines.slice(1, close).some(line => ReposStamper.REPOS.test(line))) {
            return text;
        }

        return [...lines.slice(0, close), entry, ...lines.slice(close)].join('\n');
    }
}
