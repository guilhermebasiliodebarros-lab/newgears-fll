import { handleGmailGateway } from '../../../server/management/gmailGateway.js';
export const onRequest=({request,env})=>handleGmailGateway(request,env);
