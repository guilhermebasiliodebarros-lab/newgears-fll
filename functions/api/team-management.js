import { handleManagementRequest } from '../../server/management/api.js';

export const onRequest = ({ request, env }) => handleManagementRequest(request, env);
