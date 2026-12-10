import { appendFileSync } from 'node:fs';
import { ActionInputs } from './ActionInputs.ts';
import { GitRepository } from './GitRepository.ts';
import { Mirror } from './Mirror.ts';

const inputs = new ActionInputs(process.env);

new Mirror(inputs).run();

// Set by the runner; absent in a local run.
if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `commit=${new GitRepository(inputs.source).headSha()}\n`);
}
