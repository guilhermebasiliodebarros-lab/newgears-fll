import { createRoot } from 'react-dom/client';
import '../../src/index.css';
import '../../src/components/WorkspaceDesign.css';
import ManagementDemo from '../../src/views/season-management/ManagementDemo';

createRoot(document.getElementById('root')).render(<ManagementDemo />);
