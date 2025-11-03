import React from 'react';
import './ProjectModal.css';

const ProjectModal = ({ project, isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>×</button>
        
        <div className="modal-header">
          <h2>{project.name}</h2>
        </div>

        <div className="modal-body">
          <div className="project-info">
            <div className="info-item">
              <span className="label">Location:</span>
              <span className="value">{project.city}, {project.state}</span>
            </div>
            <div className="info-item">
              <span className="label">Coordinates:</span>
              <span className="value">{project.lat.toFixed(4)}, {project.lng.toFixed(4)}</span>
            </div>
          </div>

          <div className="project-details">
            <h3>Project Details</h3>
            <p>This is placeholder content for project details. In the future, this section will contain specific information about the project, such as:</p>
            <ul>
              <li>Project timeline</li>
              <li>Budget information</li>
              <li>Current status</li>
              <li>Key stakeholders</li>
              <li>Progress updates</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProjectModal; 