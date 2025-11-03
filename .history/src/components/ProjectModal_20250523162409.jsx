import React, { useState } from 'react';
import projectDetails from '../data/projectDetails.json';
import './ProjectModal.css';

const ProjectModal = ({ project, isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState('inventory'); // Default to Inventory tab

  if (!isOpen) return null;

  // Find the project details from projectDetails.json
  const projectData = projectDetails.projects.find(p => p.name === project.name) || { inventory: [], transactions: [] };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>×</button>
        
        <div className="modal-header">
          <h2 className="modal-title">
            <img
              src="https://img.icons8.com/ios-filled/20/333333/map-pin.png"
              alt="Map Pin Icon"
              className="modal-title-icon"
            />
            <span>{project.name}</span>
          </h2>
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

          {/* Tab Navigation */}
          <div className="tabs">
            <button
              className={`tab-button ${activeTab === 'inventory' ? 'active' : ''}`}
              onClick={() => setActiveTab('inventory')}
            >
              Inventory
            </button>
            <button
              className={`tab-button ${activeTab === 'transactions' ? 'active' : ''}`}
              onClick={() => setActiveTab('transactions')}
            >
              Transactions
            </button>
          </div>

          {/* Tab Content */}
          <div className="tab-content">
            {activeTab === 'inventory' && (
              <div className="inventory-tab">
                <h3>Inventory</h3>
                {projectData.inventory.length > 0 ? (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Name</th>
                        <th>Make</th>
                        <th>Model</th>
                      </tr>
                    </thead>
                    <tbody>
                      {projectData.inventory.map(item => (
                        <tr key={item.id}>
                          <td>{item.id}</td>
                          <td>{item.name}</td>
                          <td>{item.make}</td>
                          <td>{item.model}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p>No inventory items available for this project.</p>
                )}
              </div>
            )}

            {activeTab === 'transactions' && (
              <div className="transactions-tab">
                <h3>Transactions</h3>
                {projectData.transactions.length > 0 ? (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Sender</th>
                        <th>Receiver</th>
                        <th>Source (Project)</th>
                        <th>Destination (Project)</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {projectData.transactions.map((transaction, index) => (
                        <tr key={index}>
                          <td>{transaction.sender}</td>
                          <td>{transaction.receiver}</td>
                          <td>{transaction.source}</td>
                          <td>{transaction.destination}</td>
                          <td>{transaction.date}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p>No transactions available for this project.</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProjectModal;