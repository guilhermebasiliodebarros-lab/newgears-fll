import { handleMailTest } from '../../../server/management/mailTest.js';

export const onRequest = ({ request, env }) => handleMailTest(request, env);
