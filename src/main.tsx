import { createRoot } from 'react-dom/client';
import App from './App';
import { instalarBase } from './systems/base';
import './styles/index.css';

instalarBase();

createRoot(document.getElementById('root')!).render(<App />);
