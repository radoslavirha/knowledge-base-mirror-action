/** The `---` block at the top of a markdown file. */
export class Frontmatter {
    private static readonly FENCE = /^---[ \t]*\r?$/;

    /** Index of the line that closes the frontmatter of a file split on `\n`; `-1` when the file has none. */
    public static closingLine(lines: string[]): number {
        return Frontmatter.FENCE.test(lines[0])
            ? lines.findIndex((line, index) => index > 0 && Frontmatter.FENCE.test(line))
            : -1;
    }
}
