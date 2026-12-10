import { describe, expect, it } from 'vitest';
import { ActionInputs } from './ActionInputs.ts';

const env = {
    INPUT_SOURCE: 'source',
    INPUT_DESTINATION: 'mirror/app',
    INPUT_PATHS: 'README.md\n  docs/*.md  \n\n',
    INPUT_REPOSITORY: 'octo/app',
    INPUT_SERVER_URL: 'https://github.com',
    GITHUB_WORKFLOW: 'sync-mirror'
};

describe('ActionInputs', () => {
    it('reads one pathspec per line and the repository name', () => {
        const inputs = new ActionInputs(env);

        expect(inputs.paths).toEqual(['README.md', 'docs/*.md']);
        expect(inputs.name).toBe('app');
    });

    it.each([
        ['the input', 'https://input.example.com', 'https://runner.example.com', 'https://input.example.com'],
        ['the runner\'s server', '', 'https://runner.example.com', 'https://runner.example.com'],
        ['github.com', undefined, undefined, 'https://github.com']
    ])('takes the server URL from %s', (_name, input, runner, expected) => {
        const inputs = new ActionInputs({ ...env, INPUT_SERVER_URL: input, GITHUB_SERVER_URL: runner });

        expect(inputs.serverUrl).toBe(expected);
    });

    it.each(Object.keys(env).filter(key => key !== 'INPUT_SERVER_URL'))('fails without %s', (key) => {
        expect(() => new ActionInputs({ ...env, [key]: ' ' })).toThrow(`${key} is required`);
        expect(() => new ActionInputs({ ...env, [key]: undefined })).toThrow(`${key} is required`);
    });
});
