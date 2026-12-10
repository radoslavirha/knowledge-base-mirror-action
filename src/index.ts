import { ActionInputs } from './ActionInputs.ts';
import { Mirror } from './Mirror.ts';

new Mirror(new ActionInputs(process.env)).run();
