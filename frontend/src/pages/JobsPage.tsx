import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { getJobs, type Job } from '../api';

function getShapeBadge(layoutJson: string) {
  if (!layoutJson) return 'Rectangle';
  try {
    const parsed = JSON.parse(layoutJson);
    const shape = parsed.shape || parsed.Shape || 'Rectangle';
    if (/^l/i.test(shape)) return 'L-Shape';
    if (/^u/i.test(shape)) return 'U-Shape';
    return 'Rectangle';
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
        <Link to="/jobs/new" className="button">
          + New Job
        </Link>
      </div>

      <div className="card table-card">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Customer</th>
              <th>Material</th>
              <th>Shape</th>
              <th>Total Quote</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {jobs.length === 0 ? (
              <tr>
                <td colSpan={6} className="empty-table">
                  No jobs found. Click &quot;+ New Job&quot; to create one.
                </td>
              </tr>
            ) : (
              jobs.map((job: Job) => {
                const shape = getShapeBadge(job.layoutJson);
                return (
                  <tr key={job.id}>
                    <td>{job.id}</td>
                    <td>
                      <Link to={`/jobs/${job.id}`} className="customer-link">
                        <strong>{job.customerName}</strong>
                      </Link>
                    </td>
                    <td>{job.material}</td>
                    <td>
                      <span className={`shape-tag shape-${shape.toLowerCase()}`}>{shape}</span>
                    </td>
                    <td className="price-col">
                      <strong>${job.quoteTotal ? job.quoteTotal.toFixed(2) : '0.00'}</strong>
                    </td>
                    <td className="muted">{new Date(job.createdDate).toLocaleDateString()}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
