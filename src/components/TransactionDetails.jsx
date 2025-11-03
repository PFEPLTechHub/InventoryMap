import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import './TransactionDetails.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || '';

const TransactionDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [transaction, setTransaction] = useState(null);
  const [projectTransactions, setProjectTransactions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const apiBaseUrl = API_BASE_URL.replace(/\/$/, '');

  useEffect(() => {
    let cancelled = false;

    const fetchTransaction = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`${apiBaseUrl}/api/transactions/${id}`);
        if (!response.ok) {
          throw new Error('Failed to load transaction');
        }

        const data = await response.json();

        if (cancelled) {
          return;
        }

        setTransaction(data.transaction || null);
        const relatedTransactions = data.projectTransactions || [];
        setProjectTransactions(relatedTransactions);

        const index = relatedTransactions.findIndex((t) => t.id === data.transaction?.id);
        setCurrentIndex(index !== -1 ? index : 0);
      } catch (fetchError) {
        if (cancelled) {
          return;
        }

        console.error('Error loading transaction:', fetchError);
        setError(fetchError.message || 'Unable to load transaction');
        setTransaction(null);
        setProjectTransactions([]);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchTransaction();

    return () => {
      cancelled = true;
    };
  }, [id, apiBaseUrl]);

  const handlePrevious = () => {
    if (currentIndex > 0) {
      const newIndex = currentIndex - 1;
      setCurrentIndex(newIndex);
      const target = projectTransactions[newIndex];
      if (target) {
        navigate(`/transaction/${target.id}`);
      }
    }
  };

  const handleNext = () => {
    if (currentIndex < projectTransactions.length - 1) {
      const newIndex = currentIndex + 1;
      setCurrentIndex(newIndex);
      const target = projectTransactions[newIndex];
      if (target) {
        navigate(`/transaction/${target.id}`);
      }
    }
  };

  const handleFormSelect = (transactionId) => {
    const selectedIndex = projectTransactions.findIndex((t) => t.id === transactionId);
    if (selectedIndex !== -1) {
      setCurrentIndex(selectedIndex);
      const target = projectTransactions[selectedIndex];
      if (target) {
        navigate(`/transaction/${target.id}`);
      }
    }
  };

  const stages = ['Sender', 'Sender Manager', 'Receiver', 'Receiver Manager', 'Completed'];

  const currentStageIndex = useMemo(() => {
    const status = transaction?.status ? transaction.status.toLowerCase() : '';
    const mapping = {
      sender: 0,
      sender_manager: 1,
      receiver: 2,
      receiver_manager: 3,
      completed: 4,
      approved: 4,
      disapproved: 3,
      rejected: 3,
    };
    return mapping[status] ?? 0;
  }, [transaction?.status]);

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

  const transactionItems = useMemo(() => {
    const items = transaction?.items;
    return Array.isArray(items) ? items : [];
  }, [transaction?.items]);

  if (loading) {
    return (
      <div className="transaction-details-page">
        <div className="transaction-loading">Loading transaction…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="transaction-details-page">
        <div className="transaction-error">{error}</div>
      </div>
    );
  }

  if (!transaction) {
    return (
      <div className="transaction-details-page">
        <div className="transaction-error">Transaction not found</div>
      </div>
    );
  }

  return (
    <div className="transaction-details-page">
      <div className="inventory-page">
        <div className="inventory-main">
          <header className="inventory-header">
            <button className="back-button" onClick={() => navigate('/')}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M19 12H5M5 12L12 19M5 12L12 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            <div className="title-with-icon">
              <h1 className="inventory-title">Transaction Details</h1>
            </div>
            <div className="transaction-navigation">
              <select 
                className="form-select"
                value={transaction.id || ''}
                onChange={(event) => handleFormSelect(event.target.value)}
                disabled={projectTransactions.length === 0}
              >
                {projectTransactions.map((t) => (
                  <option key={t.id} value={t.id || ''}>
                    Form {t.formNo || t.id}
                  </option>
                ))}
              </select>
              <button 
                className="nav-button" 
                onClick={handlePrevious}
                disabled={currentIndex === 0}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M15 18L9 12L15 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
              <span className="page-indicator">
                {projectTransactions.length > 0 ? currentIndex + 1 : 0} / {projectTransactions.length}
              </span>
              <button 
                className="nav-button" 
                onClick={handleNext}
                disabled={currentIndex === projectTransactions.length - 1}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M9 6L15 12L9 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
            </div>
          </header>

          <main className="inventory-content">
            {/* Component 1: Basic Details (Book View) */}
            <section className="basic-details">
              <div className="book-view">
                <div className="summary-table">
                  <div className="summary-row">
                    <span>Form No.</span>
                    <span>{transaction.formNo}</span>
                  </div>
                  <div className="summary-row">
                    <span>E-way Bill No.</span>
                    <span>{transaction.ewayBill}</span>
                  </div>
                  <div className="summary-row">
                    <span>Initiation Date</span>
                    <span>{formatDate(transaction.date)}</span>
                  </div>
                  <div className="summary-row">
                    <span>Completion Date</span>
                    <span>
                      {transaction.statusCode === 1
                        ? formatDate(transaction.completedDate || transaction.date)
                        : transaction.statusCode === 2
                          ? 'Rejected'
                          : 'Not Completed'}
                    </span>
                  </div>
                  <div className="summary-row">
                    <span>Sender Manager</span>
                    <span>{transaction.senderName || transaction.sender || 'N/A'}</span>
                  </div>
                </div>
                <div className="vertical-line"></div>
                <div className="summary-table">
                  <div className="summary-row">
                    <span>Source</span>
                    <span>{transaction.sourceName || transaction.source || 'N/A'}</span>
                  </div>
                  <div className="summary-row">
                    <span>Destination</span>
                    <span>{transaction.destinationName || transaction.destination || 'N/A'}</span>
                  </div>
                  <div className="summary-row">
                    <span>Sender</span>
                    <span>{transaction.senderName || transaction.sender || 'N/A'}</span>
                  </div>
                  <div className="summary-row">
                    <span>Receiver</span>
                    <span>{transaction.receiverName || transaction.receiver || 'N/A'}</span>
                  </div>
                  <div className="summary-row">
                    <span>Receiver Manager</span>
                    <span>{transaction.receiverName || transaction.receiver || 'N/A'}</span>
                  </div>
                  <div className="summary-row">
                    <span>Status</span>
                    <span>{transaction.status || 'Unknown'}</span>
                  </div>
                </div>
              </div>
            </section>

            {/* Component 2: Progress Bar */}
            <section className="progress-section">
              <div className="progress-bar">
                {stages.map((stage, index) => (
                  <div key={stage} className="progress-stage">
                    <div className="stage-wrapper">
                      <div
                        className={`stage-circle ${
                          index <= currentStageIndex ? "completed" : ""
                        }`}
                      >
                      </div>
                      <span className="stage-label">{stage}</span>
                    </div>
                    {index < stages.length - 1 && (
                      <div
                        className={`progress-line ${
                          index < currentStageIndex ? "completed" : ""
                        }`}
                      ></div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Component 3: Item List Table */}
            <section className="items-table-section">
              <div className="items-table">
                <div className="table-header">
                  <div className="table-cell">No.</div>
                  <div className="table-cell">Category</div>
                  <div className="table-cell">Name</div>
                  <div className="table-cell">Make</div>
                  <div className="table-cell">Model</div>
                  <div className="table-cell">Condition</div>
                  <div className="table-cell">Remarks</div>
                </div>
                {transactionItems.map((item, index) => (
                  <div key={item.id || `${item.name}-${index}`} className="table-row">
                    <div className="table-cell">{index + 1}</div>
                    <div className="table-cell">{item.category || 'N/A'}</div>
                    <div className="table-cell">{item.name || 'N/A'}</div>
                    <div className="table-cell">{item.make || 'N/A'}</div>
                    <div className="table-cell">{item.model || 'N/A'}</div>
                    <div className="table-cell">
                      <span className={`condition-badge ${
                        item.conditionCode === 0
                          ? 'good'
                          : item.conditionCode === 1
                            ? 'attention'
                            : item.conditionCode === 2
                              ? 'damaged'
                              : 'unknown'
                      }`}>
                        {item.condition || 'N/A'}
                      </span>
                    </div>
                    <div className="table-cell">{item.remarks || 'N/A'}</div>
                  </div>
                ))}
              </div>
            </section>
          </main>
        </div>
      </div>
    </div>
  );
};

export default TransactionDetails; 