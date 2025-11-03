import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Map from './Map';
import projectsData from './data/projects.json';

function App() {
  return (
      <Map projects={projectsData} />
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);