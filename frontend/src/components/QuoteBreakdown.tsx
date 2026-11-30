import React, { useState } from 'react';
import type { QuoteResult } from '../api';
import { formatMoney } from '../formatters';

interface QuoteBreakdownProps {
  quote: QuoteResult | null;
  isLoading: boolean;
  onSave: () => void;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  savedTotal?: number;
  savedRates?: Record<string, string>;
}

function formatQuantityUnit(qty: number, unit: string): string {
  if (unit === 'corner' || unit === 'corners') return qty === 1 ? '1 corner' : `${qty} corners`;
  if (unit === 'hole' || unit === 'holes') return qty === 1 ? '1 hole' : `${qty} holes`;
  if (unit === 'cutout' || unit === 'cutouts') return qty === 1 ? '1 cutout' : `${qty} cutouts`;
  return `${qty} ${unit}`;
}

export const QuoteBreakdown: React.FC<QuoteBreakdownProps> = ({
  quote,
  isLoading,
  onSave,
  isSaving,
  hasUnsavedChanges,
  savedTotal,
  savedRates,
}) => {
  const [showRates, setShowRates] = useState(false);

  const hasPriceDiff =
    !hasUnsavedChanges &&
    savedTotal !== undefined &&
    savedTotal > 0 &&
    quote !== null &&
    Math.abs(quote.total - savedTotal) > 0.01;

  return (
    <div className="quote-breakdown-card">
      <div className="quote-header">
        <h2>Itemized Quote</h2>
        {/* Subtle pill indicating current state */}
        <span className={`quote-status-pill ${hasUnsavedChanges ? 'unsaved' : 'saved'}`}>
          {hasUnsavedChanges ? 'Unsaved edits' : 'Up to date'}
        </span>
      </div>

      {/* Saved total vs current rate difference banner */}
      {hasPriceDiff && (
        <div className="price-diff-notice">
          <strong>Notice:</strong> Saved total was <strong>{formatMoney(savedTotal)}</strong>.
          Recalculated with current rates: <strong>{formatMoney(quote?.total ?? 0)}</strong>.
        </div>
      )}

      {/* Slab Size Notice Banner */}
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

      {isLoading && !quote ? (
        <p className="muted loading-text">Calculating live quote…</p>
      ) : quote ? (
        <>
          <div className="quote-table-container">
            <table className="quote-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="qty-col">Qty</th>
                  <th>Rate</th>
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
                    <td className="qty-cell">
                      <span className="qty-nowrap">
                        {formatQuantityUnit(item.quantity, item.unit)}
                      </span>
                    </td>
                    <td className="rate-cell">{formatMoney(item.unitRate)}</td>
                    <td className="amount-cell">{formatMoney(item.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Subtotal line */}
          <div className="quote-subtotal-row">
            <span>Subtotal</span>
            <span>{formatMoney(quote.subtotal)}</span>
          </div>

          {/* Persistent Sticky Quote Footer: Total and Save button stay visible */}
          <div className="quote-footer-bar">
            <div className="quote-total-group">
              <span className="total-label">Total Price</span>
              <span className="total-value">{formatMoney(quote.total)}</span>
            </div>
            <button
              type="button"
              className={`button save-button ${hasUnsavedChanges ? 'unsaved' : 'saved'}`}
              onClick={onSave}
              disabled={isSaving || !quote}
            >
              {isSaving ? 'Saving…' : hasUnsavedChanges ? 'Save Changes' : '✓ Saved'}
            </button>
          </div>

          {/* Collapsible Rates Snapshot */}
          {savedRates && Object.keys(savedRates).length > 0 && (
            <div className="rates-snapshot-accordion">
              <button
                type="button"
                className="accordion-toggle"
                onClick={() => setShowRates(!showRates)}
              >
                {showRates ? '▲ Hide Rates Used' : '▼ View Rates Used'}
              </button>
              {showRates && (
                <div className="rates-table-wrapper">
                  <table className="rates-table">
                    <tbody>
                      {Object.entries(savedRates).map(([k, v]) => (
                        <tr key={k}>
                          <td>{k}</td>
                          <td className="rate-value">
                            {typeof v === 'number' || !isNaN(Number(v))
                              ? formatMoney(Number(v))
                              : String(v)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <p className="muted">Enter valid counter dimensions to calculate quote.</p>
      )}
    </div>
  );
};
