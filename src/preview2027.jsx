import { createRoot } from 'react-dom/client';
import './index.css';
import './components/WorkspaceDesign.css';
import ManagementDemo from './views/season-management/ManagementDemo';

document.title = 'New Gears · Prévia da próxima temporada';
document.body.classList.add('smg-preview-page');
createRoot(document.getElementById('root')).render(<ManagementDemo />);
