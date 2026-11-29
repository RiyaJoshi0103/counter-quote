import React, { useState } from 'react';
import type { QuoteResult } from '../api';

interface QuoteBreakdownProps {
  quote: QuoteResult | null;
  isLoading: boolean;
  onSave: () => void;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
}

export const QuoteBreakdown: React.FC<QuoteBreakdownProps> = ({
  quote,
  isLoading,
  onSave,
  isSaving,
  hasUnsavedChanges,
}) => {
  const [showRates, setShowRates] = useState(false);

  return (
    <div className="quote-breakdown-card">
      <div className="quote-header">
        <h2>Itemized Quote Breakdown</h2>
        <div className="save-container">
          <button
            type="button"
            className={`button save-button ${hasUnsavedChanges ? 'unsaved' : ''}`}
            onClick={onSave}
            disabled={isSaving || !quote}
          >
            {isSaving ? 'Saving…' : hasUnsavedChanges ? 'Save Changes' : '✓ Saved'}
          </button>
        </div>
      </div>

      {quote?.warnings && quote.warnings.length > 0 && (
        <div className="slab-warning-banner">
          <div className="warning-icon">⚠️</div>
          <div className="warning-content">
            <strong>Slab Size Notice:</strong>
            {quote.warnings.map((w, idx) => (
              <p key={idx} className="warning-text">
                {w}
              </p>
            ))}
          </div>
        </div>
      )}

      {isLoading ? (
        <p className="muted loading-text">Calculating live quote…</p>
      ) : quote ? (
        <>
          <table className="quote-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Qty</th>
                <th>Sample Rate</th>
                <th className="amount-col">Amount</th>
              </tr>
            </thead>
            <tbody>
              {quote.lineItems.map((item, idx) => (
                <tr key={idx}>
                  <td>
                    <div className="item-name">{item.description}</div>
                    <span className="item-category">{item.category}</span>
                  </td>
                  <td>
                    {item.quantity} {item.unit}
                  </td>
                  <td>${item.unitRate.toFixed(2)}</td>
                  <td className="amount-col">${item.amount.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="quote-summary">
            <div className="summary-row">
              <span>Subtotal:</span>
              <span>${quote.subtotal.toFixed(2)}</span>
            </div>
            {quote.minimumAdjustment > 0 && (
              <div className="summary-row adjustment">
                <span>Sample Minimum Adjustment:</span>
                <span>+${quote.minimumAdjustment.toFixed(2)}</span>
              </div>
            )}
            <div className="summary-row total-row">
              <span>Total Price:</span>
              <span className="total-amount">${quote.total.toFixed(2)}</span>
            </div>
          </div>

          <div className="rates-disclosure">
            <button
              type="button"
              className="text-link"
              onClick={() => setShowRates(!showRates)}
            >
              {showRates ? '▲ Hide Sample Rates Used' : '▼ View Sample Rates Used'}
            </button>
            {showRates && (
              <div className="rates-used-panel">
                <p className="rates-note">
                  <em>Note: All pricing values are SAMPLE rates and are not presented as industry standards.</em>
                </p>
                <div className="rates-grid">
                  {Object.entries(quote.ratesUsed).map(([key, val]) => (
                    <div key={key} className="rate-entry">
                      <span className="rate-key">{key}:</span>
                      <span className="rate-val">{val}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
        <p className="muted">Enter dimensions to calculate price.</p>
      )}
    </div>
  );
};
