import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createJob, type ShapeType } from '../api';

const MATERIALS = ['Granite', 'Quartz', 'Marble'];
const SHAPES: { type: ShapeType; label: string; icon: string; desc: string }[] = [
  { type: 'Rectangle', label: 'Straight / Island (Rectangle)', icon: '▭', desc: 'Standard single piece island or straight wall run' },
  { type: 'LShape', label: 'Corner Kitchen (L-Shape)', icon: '⌞', desc: 'Main wall run with connected return leg' },
  { type: 'UShape', label: 'Surround / Peninsula (U-Shape)', icon: '⊔', desc: 'Three-sided layout (left, back, right runs)' },
];

export function NewJobPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [customerName, setCustomerName] = useState('');
  const [material, setMaterial] = useState(MATERIALS[0]);
  const [shape, setShape] = useState<ShapeType>('Rectangle');

  const save = useMutation({
    mutationFn: createJob,
    onSuccess: (job) => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      navigate(`/jobs/${job.id}`);
    },
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    const initialLayout = {
      shape,
      dimensions: {
        length: 72,
        depth: 25.5,
        mainLength: 108,
        mainDepth: 25.5,
        returnLength: 72,
        returnDepth: 25.5,
        leftLength: 96,
        leftDepth: 25,
        backLength: 120,
        backDepth: 25,
        rightLength: 84,
        rightDepth: 36,
      },
      edgeProfile: 'Eased',
      edges: [],
      corners: [],
      cutouts: {
        sinkType: 'None',
        faucetHoles: 1,
        hasCooktop: false,
      },
    };

    save.mutate({
      customerName,
      material,
      layoutJson: JSON.stringify(initialLayout),
    });
  };

  return (
    <div className="new-job-container">
      <h1>New Countertop Job</h1>
      <p className="muted">Enter customer details and pick an initial shape to begin quoting.</p>

      {save.error && <p className="errors">{save.error.message}</p>}

      <form className="card form-card" onSubmit={handleSubmit}>
        <label>
          Customer Name
          <input
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="e.g. Miller Residence or Job #402"
            required
            autoFocus
          />
        </label>

        <label>
          Slab Material
          <select value={material} onChange={(e) => setMaterial(e.target.value)}>
            {MATERIALS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>

        <div className="shape-selection-group">
          <label className="field-label">Initial Counter Shape</label>
          <div className="shape-cards-grid">
            {SHAPES.map((s) => (
              <div
                key={s.type}
                role="button"
                tabIndex={0}
                className={`shape-card ${shape === s.type ? 'active' : ''}`}
                onClick={() => setShape(s.type)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setShape(s.type);
                  }
                }}
              >
                <div className="shape-card-icon">{s.icon}</div>
                <div className="shape-card-title">{s.label}</div>
                <div className="shape-card-desc">{s.desc}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="form-actions">
          <button type="submit" className="button" disabled={save.isPending}>
            {save.isPending ? 'Creating…' : 'Create & Open Drawing'}
          </button>
        </div>
      </form>
    </div>
  );
}
