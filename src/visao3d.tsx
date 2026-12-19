// Segunda página: a visão 3D do prédio, os apartamentos e o tour 360°.
import { createRoot } from 'react-dom/client';
import App from './App';
import { instalarBase } from './systems/baseThree';
import './styles/index.css';

instalarBase();

createRoot(document.getElementById('root')!).render(<App />);
