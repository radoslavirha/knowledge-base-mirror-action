/** The action's inputs, read from the `INPUT_*` environment variables, and the workflow it runs in. */
export class ActionInputs {
    /** Checkout of the repository to mirror. */
    public readonly source: string;
    /** Folder the mirror is written to. Wiped on every run. */
    public readonly destination: string;
    /** Git pathspecs of the docs, one per line in the input. */
    public readonly paths: string[];
    /** The source repository as `owner/name`. */
    public readonly repository: string;
    /** `INPUT_SERVER_URL`, by default the runner's server. */
    public readonly serverUrl: string;
    /** `INPUT_REF`, the branch links to files that are not mirrored point at; `undefined` when not set. */
    public readonly ref: string | undefined;
    /** Name of the running workflow. */
    public readonly workflow: string;

    public constructor(env: Record<string, string | undefined>) {
        this.source = this.required(env, 'INPUT_SOURCE');
        this.destination = this.required(env, 'INPUT_DESTINATION');
        this.paths = this.required(env, 'INPUT_PATHS').split('\n').map(line => line.trim()).filter(line => line !== '');
        this.repository = this.required(env, 'INPUT_REPOSITORY');
        this.serverUrl = env.INPUT_SERVER_URL?.trim() || env.GITHUB_SERVER_URL || 'https://github.com';
        this.ref = env.INPUT_REF?.trim() || undefined;
        this.workflow = this.required(env, 'GITHUB_WORKFLOW');
    }

    /** The repository name without its owner. */
    public get name(): string {
        return this.repository.slice(this.repository.indexOf('/') + 1);
    }

    private required(env: Record<string, string | undefined>, key: string): string {
        const value = env[key]?.trim();

        if (!value) {
            throw new Error(`${key} is required`);
        }

        return value;
    }
}
