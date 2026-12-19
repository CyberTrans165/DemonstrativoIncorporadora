// Página inicial: só a abertura (sem three.js), para abrir rápido.
import { createRoot } from 'react-dom/client';
import Inicio from './Inicio';
import './styles/index.css';

createRoot(document.getElementById('root')!).render(<Inicio />);
