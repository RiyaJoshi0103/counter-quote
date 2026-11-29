import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  type CounterLayout,
  getJob,
  previewQuote,
  type QuoteResult,
  updateJob,
} from '../api';
import { CounterCanvas } from '../components/CounterCanvas';
import { DimensionEditor } from '../components/DimensionEditor';
import { QuoteBreakdown } from '../components/QuoteBreakdown';

const DEFAULT_LAYOUT: CounterLayout = {
  shape: 'Rectangle',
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

export function JobPage() {
  const id = Number(useParams().id);
  const queryClient = useQueryClient();

  const { data: job, error: jobError, isLoading: jobLoading } = useQuery({
    queryKey: ['jobs', id],
    queryFn: () => getJob(id),
  });

  const [layout, setLayout] = useState<CounterLayout>(DEFAULT_LAYOUT);
  const [material, setMaterial] = useState<string>('Granite');
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [hasInitialized, setHasInitialized] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Initialize from saved job
  useEffect(() => {
    if (job && !hasInitialized) {
      setMaterial(job.material || 'Granite');
      if (job.layoutJson) {
        try {
          const parsed = JSON.parse(job.layoutJson);
          const rawShape = parsed.shape || parsed.Shape || 'Rectangle';
          let normalizedShape: 'Rectangle' | 'LShape' | 'UShape' = 'Rectangle';
          if (typeof rawShape === 'string') {
            if (/^l/i.test(rawShape)) normalizedShape = 'LShape';
            else if (/^u/i.test(rawShape)) normalizedShape = 'UShape';
          }

          const rawDims = parsed.dimensions || parsed.Dimensions || {};
          const normalizedDimensions = {
            length: rawDims.length ?? rawDims.Length ?? DEFAULT_LAYOUT.dimensions.length,
            depth: rawDims.depth ?? rawDims.Depth ?? DEFAULT_LAYOUT.dimensions.depth,
            mainLength: rawDims.mainLength ?? rawDims.MainLength ?? DEFAULT_LAYOUT.dimensions.mainLength,
            mainDepth: rawDims.mainDepth ?? rawDims.MainDepth ?? DEFAULT_LAYOUT.dimensions.mainDepth,
            returnLength: rawDims.returnLength ?? rawDims.ReturnLength ?? DEFAULT_LAYOUT.dimensions.returnLength,
            returnDepth: rawDims.returnDepth ?? rawDims.ReturnDepth ?? DEFAULT_LAYOUT.dimensions.returnDepth,
            leftLength: rawDims.leftLength ?? rawDims.LeftLength ?? DEFAULT_LAYOUT.dimensions.leftLength,
            leftDepth: rawDims.leftDepth ?? rawDims.LeftDepth ?? DEFAULT_LAYOUT.dimensions.leftDepth,
            backLength: rawDims.backLength ?? rawDims.BackLength ?? DEFAULT_LAYOUT.dimensions.backLength,
            backDepth: rawDims.backDepth ?? rawDims.BackDepth ?? DEFAULT_LAYOUT.dimensions.backDepth,
            rightLength: rawDims.rightLength ?? rawDims.RightLength ?? DEFAULT_LAYOUT.dimensions.rightLength,
            rightDepth: rawDims.rightDepth ?? rawDims.RightDepth ?? DEFAULT_LAYOUT.dimensions.rightDepth,
          };

          const rawCutouts = parsed.cutouts || parsed.Cutouts || {};
          const normalizedCutouts = {
            sinkType: rawCutouts.sinkType ?? rawCutouts.SinkType ?? DEFAULT_LAYOUT.cutouts.sinkType,
            faucetHoles: rawCutouts.faucetHoles ?? rawCutouts.FaucetHoles ?? DEFAULT_LAYOUT.cutouts.faucetHoles,
            hasCooktop: rawCutouts.hasCooktop ?? rawCutouts.HasCooktop ?? DEFAULT_LAYOUT.cutouts.hasCooktop,
          };

          const rawEdges = parsed.edges || parsed.Edges || [];
          const rawCorners = parsed.corners || parsed.Corners || [];

          setLayout({
            shape: normalizedShape,
            dimensions: normalizedDimensions,
            edgeProfile: parsed.edgeProfile || parsed.EdgeProfile || DEFAULT_LAYOUT.edgeProfile,
            edges: rawEdges,
            corners: rawCorners,
            cutouts: normalizedCutouts,
          });
        } catch {
          setLayout(DEFAULT_LAYOUT);
        }
      }
      setHasInitialized(true);
      setHasUnsavedChanges(false);
    }
  }, [job, hasInitialized]);

  // Preview quote query
  const previewPayload = useMemo(
    () => ({ material, layout }),
    [material, layout]
  );

  const {
    data: quoteResult,
    isLoading: previewLoading,
    error: previewError,
  } = useQuery<QuoteResult>({
    queryKey: ['quote-preview', previewPayload],
    queryFn: () => previewQuote(previewPayload),
    enabled: hasInitialized,
    staleTime: 50,
  });

  const handleLayoutChange = (newLayout: CounterLayout) => {
    setLayout(newLayout);
    setHasUnsavedChanges(true);
  };

  const handleMaterialChange = (newMaterial: string) => {
    setMaterial(newMaterial);
    setHasUnsavedChanges(true);
  };

  // Corner toggle on canvas click - uses evaluated corners from preview
  const handleCornerClick = (cornerId: string) => {
    const currentCorners = evaluatedGeometry?.corners && evaluatedGeometry.corners.length > 0
      ? evaluatedGeometry.corners
      : layout.corners;

    const target = currentCorners.find((c) => c.id === cornerId);
    const newType: 'Square' | 'Radius' = target?.type === 'Radius' ? 'Square' : 'Radius';

    const updatedCorners: { id: string; label: string; isOutside: boolean; type: 'Square' | 'Radius' }[] = currentCorners.map((c) => {
      if (c.id === cornerId) {
        return { ...c, type: newType };
      }
      return { ...c, type: c.type as 'Square' | 'Radius' };
    });

    handleLayoutChange({ ...layout, corners: updatedCorners });
  };

  // Edge click on canvas: selects edge in inspector and opens its settings
  const handleEdgeClick = (edgeId: string) => {
    setSelectedEdgeId(edgeId);
  };

  // Save mutation (explicit save button, no auto-save)
  const saveMutation = useMutation({
    mutationFn: () => {
      if (!job) throw new Error('Job not loaded');
      return updateJob({
        ...job,
        material,
        layoutJson: JSON.stringify(layout),
      });
    },
    onSuccess: (updatedJob) => {
      queryClient.setQueryData(['jobs', id], updatedJob);
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      setHasUnsavedChanges(false);
    },
  });

  if (jobLoading) return <p className="loading-state">Loading job details…</p>;
  if (jobError) return <p className="errors">{jobError.message}</p>;
  if (!job) return <p className="errors">Job not found.</p>;

  const evaluatedGeometry = quoteResult?.geometry ?? null;

  return (
    <div className="job-page-container">
      <div className="job-header-row">
        <div>
          <h1>{job.customerName}</h1>
          <p className="job-meta">
            Shape: <strong>{layout.shape}</strong> &bull; Material: <strong>{material}</strong> &bull; Created:{' '}
            {new Date(job.createdDate).toLocaleDateString()}
          </p>
        </div>
        <div className="job-header-actions">
          <button
            type="button"
            className={`button save-button ${hasUnsavedChanges ? 'unsaved' : ''}`}
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending || previewLoading || !!previewError}
          >
            {saveMutation.isPending ? 'Saving…' : hasUnsavedChanges ? 'Save Changes' : '✓ Saved'}
          </button>
        </div>
      </div>

      {saveMutation.error && (
        <div className="errors">Save failed: {saveMutation.error.message}</div>
      )}

      {previewError && (
        <div className="errors">
          Geometry calculation error: {(previewError as Error).message}
        </div>
      )}

      <div className="job-workspace-grid">
        {/* Main Canvas Viewport */}
        <div className="canvas-card">
          <div className="card-header">
            <h2>Interactive Counter Drawing</h2>
            <span className="card-badge">{layout.shape}</span>
          </div>
          <CounterCanvas
            layout={layout}
            geometry={evaluatedGeometry}
            onEdgeClick={handleEdgeClick}
            onCornerClick={handleCornerClick}
            selectedEdgeId={selectedEdgeId}
          />
        </div>

        {/* Dimension & Feature Editor Controls */}
        <div className="editor-card">
          <div className="card-header">
            <h2>Counter Specifications</h2>
          </div>
          <DimensionEditor
            layout={layout}
            material={material}
            onLayoutChange={handleLayoutChange}
            onMaterialChange={handleMaterialChange}
            selectedEdgeId={selectedEdgeId}
            onSelectEdge={setSelectedEdgeId}
            evaluatedEdges={evaluatedGeometry?.edges ?? []}
          />
        </div>

        {/* Live Itemized Quote Breakdown */}
        <div className="quote-column">
          <QuoteBreakdown
            quote={quoteResult ?? null}
            isLoading={previewLoading}
            onSave={() => saveMutation.mutate()}
            isSaving={saveMutation.isPending}
            hasUnsavedChanges={hasUnsavedChanges}
          />
        </div>
      </div>
    </div>
  );
}
