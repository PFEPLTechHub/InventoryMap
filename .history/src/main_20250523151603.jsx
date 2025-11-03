import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Map from './Map';
import projectsData from './data/projects.json';

function App() {
  return (
    <div className="app-container">
      <Map projects={projectsData} />
    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);