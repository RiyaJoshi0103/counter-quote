import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { getJobs, type Job } from '../api';
import { formatMoney, formatShapeName } from '../formatters';

function getShapeBadge(layoutJson: string) {
  if (!layoutJson) return 'Rectangle';
  try {
    const parsed = JSON.parse(layoutJson);
    const shape = parsed.shape || parsed.Shape || 'Rectangle';
    return formatShapeName(shape);
  } catch {
    return 'Rectangle';
  }
}

export function JobsPage() {
  const { data: jobs, error, isLoading } = useQuery({ queryKey: ['jobs'], queryFn: getJobs });

  if (error) return <p className="errors">{error.message}</p>;
  if (isLoading || !jobs) return <p className="loading-state">Loading jobs…</p>;

  return (
    <div className="jobs-container">
      <div className="jobs-header-row">
        <div>
          <h1>Countertop Quotes</h1>
          <p className="muted">All active shop jobs, drawings, and calculated quotes.</p>
        </div>
      </div>

      <div className="card table-card">
        <table className="jobs-table">
          <thead>
            <tr>
              <th className="col-id">#</th>
              <th className="col-customer">Customer</th>
              <th className="col-material">Material</th>
              <th className="col-shape">Shape</th>
              <th className="col-price">Total Quote</th>
              <th className="col-date">Created</th>
            </tr>
          </thead>
          <tbody>
            {jobs.length === 0 ? (
              <tr>
                <td colSpan={6} className="empty-message">
                  No jobs found. Click &quot;New job&quot; in the header above to create your first quote.
                </td>
              </tr>
            ) : (
              jobs.map((job: Job) => (
                <tr key={job.id} className="clickable-row">
                  <td className="col-id">
                    <Link to={`/jobs/${job.id}`} className="job-id-link">
                      #{job.id}
                    </Link>
                  </td>
                  <td className="col-customer">
                    <Link to={`/jobs/${job.id}`} className="job-name-link">
                      <strong>{job.customerName}</strong>
                    </Link>
                  </td>
                  <td className="col-material">
                    <span className="material-tag">{job.material || 'Granite'}</span>
                  </td>
                  <td className="col-shape">
                    <span className="shape-badge">{getShapeBadge(job.layoutJson)}</span>
                  </td>
                  <td className="col-price price-cell">
                    <strong>{formatMoney(job.quoteTotal || 0)}</strong>
                  </td>
                  <td className="col-date date-cell">
                    {job.createdDate
                      ? new Date(job.createdDate).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
