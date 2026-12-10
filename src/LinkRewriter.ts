import { readFileSync, writeFileSync } from 'node:fs';
import { extname, join, posix } from 'node:path';
import { LinkClassifier, LinkParser } from '@radoslavirha/knowledge-base-links';
import { Frontmatter } from './Frontmatter.ts';

/**
 * Rewrites the relative links of mirrored `.md` files that would break in the mirror: a folder link
 * goes to the folder's README, a link to something not mirrored goes to the source repository's web page.
 */
export class LinkRewriter {
    // Strict, so a file that is not UTF-8 fails the run instead of being rewritten with replacement characters.
    private static readonly DECODER = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

    private readonly mirrored: Set<string>;
    private readonly tracked: Set<string>;
    private readonly folders: Set<string>;
    private readonly readmes: Map<string, string>;
    private readonly repositoryUrl: string;
    private readonly ref: string;

    /**
     * @param mirrored Files copied to the mirror, relative to the source repository root.
     * @param tracked All files of the source repository.
     * @param repositoryUrl Web page of the source repository.
     * @param ref Branch the web links point at.
     */
    public constructor(mirrored: string[], tracked: string[], repositoryUrl: string, ref: string) {
        this.mirrored = new Set(mirrored);
        this.tracked = new Set(tracked);
        this.folders = new Set(tracked.flatMap(file => this.parents(file)));
        this.readmes = new Map(mirrored
            .filter(file => posix.basename(file).toLowerCase() === 'readme.md')
            .toReversed()
            .map(file => [posix.dirname(file), posix.basename(file)]));
        this.repositoryUrl = repositoryUrl;
        this.ref = ref;
    }

    public rewriteFolder(root: string): void {
        let rewritten = 0;

        for (const file of this.mirrored) {
            if (extname(file).toLowerCase() !== '.md') {
                continue;
            }

            const path = join(root, file);
            const text = LinkRewriter.DECODER.decode(readFileSync(path));
            const result = this.rewrite(file, text);

            if (result !== text) {
                writeFileSync(path, result);
                rewritten++;
            }
        }

        console.log(`  links: ${rewritten} files rewritten`);
    }

    /** The text of a mirrored file with its link destinations rewritten; everything else is untouched. */
    public rewrite(file: string, text: string): string {
        const lines = text.split('\n');
        const close = Frontmatter.closingLine(lines);
        const offset = close === -1 ? 0 : lines.slice(0, close + 1).join('\n').length + 1;
        const body = text.slice(offset);

        // From the last link to the first, so that the offsets still to be used stay valid.
        return text.slice(0, offset) + LinkParser.links(body).reduceRight((result, { url, destination }) => {
            const replacement = destination && this.destination(file, url.trim());

            return replacement
                ? result.slice(0, destination.start) + replacement + result.slice(destination.end)
                : result;
        }, body);
    }

    /** The new destination of a link written in `file`; `null` keeps it as typed. */
    private destination(file: string, url: string): string | null {
        const link = LinkClassifier.classify(url);

        if (link?.kind !== 'path') {
            return null;
        }

        const joined = link.path.startsWith('/')
            ? posix.join('.', link.path)
            : posix.join(posix.dirname(file), link.path);
        const target = joined.replace(/\/$/, '');

        if (target === '..' || target.startsWith('../') || this.mirrored.has(target)) {
            return null;
        }

        const suffixStart = url.search(/[?#]/);
        const path = suffixStart === -1 ? url : url.slice(0, suffixStart);
        const suffix = url.slice(path.length);
        const readme = this.readmes.get(target);

        if (readme) {
            return this.encode(`${path.replace(/\/+$/, '')}/${readme}${suffix}`);
        }

        const type = this.tracked.has(target) ? 'blob' : this.folders.has(target) ? 'tree' : null;

        if (!type) {
            return null;
        }

        // The target is percent-decoded: what would end the path of a URL, or read as an escape, is encoded again.
        const location = [this.ref, ...(target === '.' ? [] : [target])].join('/').replace(/[%#?]/g, encodeURIComponent);

        return this.encode(`${this.repositoryUrl}/${type}/${location}${suffix}`);
    }

    /** Percent-encodes what would end a markdown destination: spaces and parentheses. */
    private encode(destination: string): string {
        return destination.replace(/[ ()]/g, character => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
    }

    /** The folders a file is in, the repository root (`.`) included. */
    private parents(file: string): string[] {
        const folder = posix.dirname(file);

        return folder === '.' ? ['.'] : [folder, ...this.parents(folder)];
    }
}
