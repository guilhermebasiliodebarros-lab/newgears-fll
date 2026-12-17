import { createRoot } from 'react-dom/client';
import SelectionGuide from './views/season-management/SelectionGuide';
import './index.css';
import './selectionGuide2027.css';

document.title = 'New Gears · Guia da seleção 2027';
document.body.classList.add('sg-page');
createRoot(document.getElementById('root')).render(<SelectionGuide />);
