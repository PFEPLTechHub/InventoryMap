import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './ProjectModal.css';

const emptyDetails = {
  inventory: [],
  transactions: [],
  employees: [],
};

const ProjectModal = ({
  project,
  details,
  isOpen,
  onClose,
  isLoading,
  error,
}) => {
  const [activeTab, setActiveTab] = useState('inventory');
  const [selectedMonth, setSelectedMonth] = useState('all');
  const navigate = useNavigate();

  useEffect(() => {
    if (project) {
      setActiveTab('inventory');
    }
  }, [project]);

  const projectData = useMemo(() => details ?? emptyDetails, [details]);

  const employeeList = Array.isArray(projectData.employees) ? projectData.employees : [];
  const employeesCount = employeeList.length;

  // Filter transactions: completed vs in-progress
  const completedTransactions = useMemo(() => {
    return (projectData.transactions || []).filter(transaction => {
      const status = (transaction.status || '').toLowerCase();
      return status === 'completed' || status === 'approved' || transaction.statusCode === 1;
    });
  }, [projectData.transactions]);

  const inProgressTransactions = useMemo(() => {
    return (projectData.transactions || []).filter(transaction => {
      const status = (transaction.status || '').toLowerCase();
      return status !== 'completed' && status !== 'approved' && transaction.statusCode !== 1;
    });
  }, [projectData.transactions]);

  // Get available months from completed transactions
  const availableMonths = useMemo(() => {
    const months = new Set();
    completedTransactions.forEach(transaction => {
      if (transaction.date || transaction.completedDate) {
        const dateStr = transaction.completedDate || transaction.date;
        const date = new Date(dateStr);
        if (!isNaN(date.getTime())) {
          const monthYear = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
          months.add(monthYear);
        }
      }
    });
    return Array.from(months).sort().reverse(); // Most recent first
  }, [completedTransactions]);

  // Filter completed transactions by selected month
  const filteredCompletedTransactions = useMemo(() => {
    if (selectedMonth === 'all') {
      return completedTransactions;
    }
    return completedTransactions.filter(transaction => {
      const dateStr = transaction.completedDate || transaction.date;
      if (!dateStr) return false;
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return false;
      const monthYear = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      return monthYear === selectedMonth;
    });
  }, [completedTransactions, selectedMonth]);

  if (!isOpen || !project) return null;

  const latValue = project.lat !== null && project.lat !== undefined ? Number(project.lat) : null;
  const lngValue = project.lng !== null && project.lng !== undefined ? Number(project.lng) : null;
  const locationText = [project.displayCity || project.city, project.state].filter(Boolean).join(', ') || 'N/A';

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) {
      return dateString;
    }
    return date.toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatMonthLabel = (monthYear) => {
    const [year, month] = monthYear.split('-');
    const date = new Date(year, parseInt(month) - 1, 1);
    return date.toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
    });
  };

  const handleTransactionClick = (transaction) => {
    navigate(`/transaction/${transaction.id}`);
  };

  const renderTabContent = () => {
    if (activeTab === 'inventory') {
      return (
        <div className="inventory-tab">
          <h3>Inventory Items</h3>
          {projectData.inventory && projectData.inventory.length > 0 ? (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Product ID</th>
                    <th>Name</th>
                    <th>Make</th>
                    <th>Model</th>
                    <th>Condition</th>
                    <th>Current Owner</th>
                    <th>Handover Date</th>
                  </tr>
                </thead>
                <tbody>
                  {projectData.inventory.map((item) => (
                    <tr key={`${item.id}-${item.name}`}>
                      <td>{item.category || 'N/A'}</td>
                      <td>{item.id}</td>
                      <td>{item.name}</td>
                      <td>{item.make}</td>
                      <td>{item.model}</td>
                      <td>
                        <span className={`condition-badge ${
                          item.conditionCode === 0
                            ? 'good'
                            : item.conditionCode === 1
                              ? 'attention'
                              : item.conditionCode === 2
                                ? 'damaged'
                                : 'unknown'
                        }`}>
                          {item.condition || 'Unknown'}
                        </span>
                      </td>
                      <td>{item.owner || 'N/A'}</td>
                      <td>{formatDate(item.handoverDate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No inventory items available for this project.</p>
          )}
        </div>
      );
    }

    if (activeTab === 'transactions') {
      return (
        <div className="transactions-tab">
          <h3>Transaction Progress</h3>
          {inProgressTransactions && inProgressTransactions.length > 0 ? (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Form No.</th>
                    <th>E-way Bill</th>
                    <th>Source</th>
                    <th>Destination</th>
                    <th>Sender</th>
                    <th>Receiver</th>
                    <th>Date of Initiation</th>
                  </tr>
                </thead>
                <tbody>
                  {inProgressTransactions.map((transaction, index) => (
                    <tr
                      key={`${transaction.id}-${index}`}
                      onClick={() => handleTransactionClick(transaction)}
                      className="clickable-row"
                    >
                      <td>{transaction.formNo || `FORM-${index + 1}`}</td>
                      <td>{transaction.ewayBill || `EWB-${index + 1}`}</td>
                      <td>{transaction.sourceName || transaction.source || 'N/A'}</td>
                      <td>{transaction.destinationName || transaction.destination || 'N/A'}</td>
                      <td>{transaction.senderName || transaction.sender || 'N/A'}</td>
                      <td>{transaction.receiverName || transaction.receiver || 'N/A'}</td>
                      <td>{formatDate(transaction.date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No in-progress transactions for this project.</p>
          )}
        </div>
      );
    }

    if (activeTab === 'transactionHistory') {
      return (
        <div className="transactions-tab">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
            <h3 style={{ margin: 0 }}>Transaction History</h3>
            {availableMonths.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <label htmlFor="month-filter" style={{ fontSize: '14px', fontWeight: '500' }}>
                  Filter by Month:
                </label>
                <select
                  id="month-filter"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '5px',
                    border: '1px solid #ddd',
                    fontSize: '14px',
                    cursor: 'pointer',
                    backgroundColor: 'var(--inventory-card-bg)',
                    color: 'var(--inventory-text)',
                  }}
                >
                  <option value="all">All Months</option>
                  {availableMonths.map((month) => (
                    <option key={month} value={month}>
                      {formatMonthLabel(month)}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          {filteredCompletedTransactions && filteredCompletedTransactions.length > 0 ? (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Form No.</th>
                    <th>E-way Bill</th>
                    <th>Source</th>
                    <th>Destination</th>
                    <th>Sender</th>
                    <th>Receiver</th>
                    <th>Date of Initiation</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCompletedTransactions.map((transaction, index) => (
                    <tr
                      key={`${transaction.id}-${index}-history`}
                      onClick={() => handleTransactionClick(transaction)}
                      className="clickable-row"
                    >
                      <td>{transaction.formNo || `FORM-${index + 1}`}</td>
                      <td>{transaction.ewayBill || `EWB-${index + 1}`}</td>
                      <td>{transaction.sourceName || transaction.source || 'N/A'}</td>
                      <td>{transaction.destinationName || transaction.destination || 'N/A'}</td>
                      <td>{transaction.senderName || transaction.sender || 'N/A'}</td>
                      <td>{transaction.receiverName || transaction.receiver || 'N/A'}</td>
                      <td>{formatDate(transaction.date)}</td>
                      <td>
                        <span className={`status-badge ${
                          transaction.statusCode === 1
                            ? 'approved'
                            : transaction.statusCode === 2
                              ? 'rejected'
                              : 'done'
                        }`}>
                          {(transaction.status || 'Unknown').replace(/_/g, ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>
              {selectedMonth === 'all' 
                ? 'No completed transactions for this project.'
                : `No completed transactions for ${formatMonthLabel(selectedMonth)}.`
              }
            </p>
          )}
        </div>
      );
    }

    if (activeTab === 'employees') {
      return (
        <div className="employees-tab">
          <h3>Project Staff</h3>
          {employeeList.length > 0 ? (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>No.</th>
                    <th>Name</th>
                    <th>Inventory Count</th>
                  </tr>
                </thead>
                <tbody>
                  {employeeList.map((employee, index) => (
                    <tr key={`${employee.name}-${index}`}>
                      <td>{index + 1}</td>
                      <td>{employee.name}</td>
                      <td>{employee.inventoryCount || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No employee data available for this project.</p>
          )}
        </div>
      );
    }

    return null;
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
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
              <span className="value">{locationText}</span>
            </div>
            <div className="info-item">
              <span className="label">Coordinates:</span>
              <span className="value">
                {latValue !== null ? latValue.toFixed(4) : '—'}, {lngValue !== null ? lngValue.toFixed(4) : '—'}
              </span>
            </div>
            <div className="info-item">
              <span className="label">Total Inventory:</span>
              <span className="value">{projectData.inventory.length} items</span>
            </div>
            <div className="info-item">
              <span className="label">Total Employees:</span>
              <span className="value">{employeesCount} staff</span>
            </div>
            <div className="info-item">
              <span className="label">Active Transactions:</span>
              <span className="value">{inProgressTransactions.length} in-progress</span>
            </div>
          </div>

          {isLoading && <div className="modal-loading">Loading project data…</div>}
          {!isLoading && error && <div className="modal-error">{error}</div>}

          {!isLoading && !error && (
            <>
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
                  Transaction Progress
                </button>
                <button
                  className={`tab-button ${activeTab === 'transactionHistory' ? 'active' : ''}`}
                  onClick={() => setActiveTab('transactionHistory')}
                >
                  Transaction History
                </button>
                <button
                  className={`tab-button ${activeTab === 'employees' ? 'active' : ''}`}
                  onClick={() => setActiveTab('employees')}
                >
                  Employees
                </button>
              </div>

              <div className="tab-content">{renderTabContent()}</div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProjectModal;