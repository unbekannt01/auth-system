import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { qrAPI, auditAPI } from '../service/api.js';
import '../style/dashboard.css';

export const Dashboard = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [qrCodes, setQrCodes] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [qrResponse, auditResponse] = await Promise.all([
        qrAPI.getList(),
        auditAPI.getLogs(),
      ]);

      setQrCodes(qrResponse.data.data);
      setAuditLogs(auditResponse.data.data);
    } catch (err) {
      setError('Failed to fetch data');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleNavigateToQR = () => {
    navigate('/qr-generator');
  };

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  return (
    <div className="dashboard-container">
      <nav className="dashboard-nav">
        <h2>Welcome, {user?.username}</h2>
        <button onClick={handleLogout} className="logout-btn">
          Logout
        </button>
      </nav>

      <div className="dashboard-content">
        {error && <div className="error-message">{error}</div>}

        <section className="dashboard-section">
          <h3>Your QR Codes ({qrCodes.length})</h3>
          {qrCodes.length === 0 ? (
            <p className="empty-state">No QR codes yet. Create one to get started!</p>
          ) : (
            <div className="qr-list">
              {qrCodes.map((qr) => (
                <div key={qr._id} className="qr-item">
                  <img src={qr.qrCode || "/placeholder.svg"} alt={qr.label} className="qr-image" />
                  <div className="qr-info">
                    <h4>{qr.label}</h4>
                    <p className="qr-date">
                      Created: {new Date(qr.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
          <button onClick={handleNavigateToQR} className="primary-btn">
            Generate New QR Code
          </button>
        </section>

        <section className="dashboard-section">
          <h3>Recent Activity</h3>
          {auditLogs.length === 0 ? (
            <p className="empty-state">No activities yet</p>
          ) : (
            <div className="audit-list">
              {auditLogs.slice(0, 10).map((log, index) => (
                <div key={index} className="audit-item">
                  <div className="audit-action">{log.action}</div>
                  <div className="audit-resource">{log.resource}</div>
                  <div className="audit-time">
                    {new Date(log.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default Dashboard;
