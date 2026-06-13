import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';

// HashRouter keeps the SPA fully static — deep links work on GitHub Pages
// without any server-side rewrite rules.

import 'bootstrap/dist/css/bootstrap-grid.min.css'; // grid/layout utilities only
import 'animate.css'; // entry animations only
import './styles/main.scss';

import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <HashRouter>
    <App />
  </HashRouter>
);
