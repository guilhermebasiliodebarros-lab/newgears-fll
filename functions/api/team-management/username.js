import { handleUsernameAccess } from '../../../server/management/usernameAccess.js';
export const onRequest=({request,env})=>handleUsernameAccess(request,env);
