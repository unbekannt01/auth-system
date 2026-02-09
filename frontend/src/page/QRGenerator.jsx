import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { qrAPI } from '../service/api';
import '../style/qr.css';

export const QRGenerator = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    data: '',
    label: '',
  });
  const [generatedQR, setGeneratedQR] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.data) {
      setError('Please enter data to encode in the QR code');
      return;
    }

    try {
      setLoading(true);
      const response = await qrAPI.generate({
        data: formData.data,
        label: formData.label || 'QR Code',
      });

      setGeneratedQR(response.data.data);
      setFormData({ data: '', label: '' });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate QR code');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (generatedQR) {
      const link = document.createElement('a');
      link.href = generatedQR.qrCode;
      link.download = `${generatedQR.label || 'qr-code'}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleBackToDashboard = () => {
    navigate('/dashboard');
  };

  return (
    <div className="qr-generator-container">
      <div className="qr-generator-card">
        <h1>QR Code Generator</h1>
        <p className="qr-subtitle">Create and manage encrypted QR codes</p>

        {error && <div className="error-message">{error}</div>}

        <form onSubmit={handleGenerate} className="qr-form">
          <div className="form-group">
            <label htmlFor="data">Data to Encode *</label>
            <textarea
              id="data"
              name="data"
              value={formData.data}
              onChange={handleChange}
              placeholder="Enter text, URL, or any data to encode in QR code"
              rows="4"
              required
            />
            <p className="help-text">This data will be encrypted and stored securely</p>
          </div>

          <div className="form-group">
            <label htmlFor="label">Label (Optional)</label>
            <input
              type="text"
              id="label"
              name="label"
              value={formData.label}
              onChange={handleChange}
              placeholder="E.g., My WiFi, Contact Info, etc."
            />
          </div>

          <button type="submit" className="generate-btn" disabled={loading}>
            {loading ? 'Generating...' : 'Generate QR Code'}
          </button>
        </form>

        {generatedQR && (
          <div className="generated-qr">
            <h2>QR Code Generated!</h2>
            <div className="qr-display">
              <img src={generatedQR.qrCode || "/placeholder.svg"} alt="Generated QR Code" className="qr-code-image" />
              <div className="qr-details">
                <p>
                  <strong>Label:</strong> {generatedQR.label}
                </p>
                <p>
                  <strong>Created:</strong> {new Date(generatedQR.createdAt).toLocaleString()}
                </p>
              </div>
            </div>
            <button onClick={handleDownload} className="download-btn">
              Download QR Code
            </button>
          </div>
        )}

        <button onClick={handleBackToDashboard} className="back-btn">
          Back to Dashboard
        </button>
      </div>
    </div>
  );
};

export default QRGenerator;
