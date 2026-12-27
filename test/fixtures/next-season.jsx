import { createRoot } from 'react-dom/client';
import '../../src/index.css';
import '../../src/components/WorkspaceDesign.css';
import ManagementDemo from '../../src/views/season-management/ManagementDemo';

const params = new URLSearchParams(location.search);
const embedded = params.has('embedded');
const panelWidth = Math.max(260, Math.min(1500, Number(params.get('panel')) || 956));
createRoot(document.getElementById('root')).render(embedded
  ? <div className="newgears-workspace" style={{ minHeight: '100vh' }}>
      <div style={{ width: '100%', maxWidth: panelWidth, margin: '0 auto', padding: '10px' }}>
        <ManagementDemo embedded />
      </div>
    </div>
  : <ManagementDemo />);
