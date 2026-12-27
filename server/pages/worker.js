import { handleNvidiaGiroRequest } from '../giro/nvidia.js';
import { handleReportsRequest } from '../reports/api.js';
import { handleDiagnosticsRequest } from '../diagnostics/api.js';
import { handleManagementRequest } from '../management/api.js';
import { handleMailTest } from '../management/mailTest.js';
import { handleUsernameAccess } from '../management/usernameAccess.js';
import { handleGmailGateway } from '../management/gmailGateway.js';

// Advanced-mode Pages entry for prebuilt uploads. Secrets are supplied at runtime.
export default {
  fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/api/giro-ai' || path.startsWith('/api/giro-ai/')) return handleNvidiaGiroRequest(request, env);
    if (path === '/api/reports' || path.startsWith('/api/reports/')) return handleReportsRequest(request, env);
    if (path === '/api/diagnostics') return handleDiagnosticsRequest(request, env);
    if (path === '/api/team-management') return handleManagementRequest(request, env);
    if (path === '/api/team-management/username') return handleUsernameAccess(request, env);
    if (path === '/api/team-management/gmail') return handleGmailGateway(request, env);
    if (path === '/api/team-management/mail-test') return handleMailTest(request, env);
    return env.ASSETS.fetch(request);
  },
};
