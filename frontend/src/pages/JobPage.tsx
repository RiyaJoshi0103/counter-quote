import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  type CounterLayout,
  type EdgeConfig,
  type EvaluatedGeometry,
  getJob,
  previewQuote,
  type QuoteResult,
  type ShapeType,
  updateJob,
} from '../api';
import { CounterCanvas } from '../components/CounterCanvas';
import { DimensionEditor } from '../components/DimensionEditor';
import { EdgeOptionsEditor } from '../components/EdgeOptionsEditor';
import { QuoteBreakdown } from '../components/QuoteBreakdown';
import { formatMoney, formatShapeName } from '../formatters';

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
  const [lastValidGeometry, setLastValidGeometry] = useState<EvaluatedGeometry | null>(null);

  // Initialize from saved job
  useEffect(() => {
    if (job && !hasInitialized) {
      setMaterial(job.material || 'Granite');
      if (job.layoutJson) {
        try {
          const parsed = JSON.parse(job.layoutJson);
          const rawShape = parsed.shape || parsed.Shape || 'Rectangle';
          let normalizedShape: ShapeType = 'Rectangle';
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

  // Unsaved changes browser warning
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  // Preview quote query with keepPreviousData and no retry on 400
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
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 50,
  });

  // Preserve last valid geometry so drawing does not disappear while typing
  useEffect(() => {
    if (quoteResult?.geometry) {
      setLastValidGeometry(quoteResult.geometry);
    }
  }, [quoteResult]);

  const evaluatedGeometry = quoteResult?.geometry ?? lastValidGeometry;

  // Keep computed length and label from preview; take only type and hasBacksplash from saved/edited edge
  const effectiveEdges = useMemo(() => {
    const evaluatedEdges = evaluatedGeometry?.edges ?? [];
    if (evaluatedEdges.length === 0) return layout.edges;
    const userMap = new Map(layout.edges.map((e) => [e.id, e]));
    return evaluatedEdges.map((de) => {
      const saved = userMap.get(de.id);
      if (!saved) return de;
      return {
        ...de,
        type: saved.type,
        hasBacksplash: saved.hasBacksplash,
        edgeProfile: saved.edgeProfile ?? null,
      };
    });
  }, [evaluatedGeometry, layout.edges]);

  const handleLayoutChange = (
    newLayoutOrUpdater: CounterLayout | ((prev: CounterLayout) => CounterLayout)
  ) => {
    setLayout((prev) => {
      const next =
        typeof newLayoutOrUpdater === 'function'
          ? newLayoutOrUpdater(prev)
          : newLayoutOrUpdater;
      return next;
    });
    setHasUnsavedChanges(true);
  };

  const handleMaterialChange = (newMaterial: string) => {
    setMaterial(newMaterial);
    setHasUnsavedChanges(true);
  };

  // Corner toggle on canvas click
  const handleCornerClick = (cornerId: string) => {
    handleLayoutChange((prevLayout) => {
      const defaultCorners = evaluatedGeometry?.corners ?? [];
      const userMap = new Map(prevLayout.corners.map((c) => [c.id, c]));

      const baseCorners =
        defaultCorners.length > 0
          ? defaultCorners.map((dc) => userMap.get(dc.id) ?? dc)
          : prevLayout.corners;

      const target = baseCorners.find((c) => c.id === cornerId);
      const newType: 'Square' | 'Radius' =
        target?.type === 'Radius' ? 'Square' : 'Radius';

      const updatedCorners = baseCorners.map((c) => {
        if (c.id === cornerId) {
          return { ...c, type: newType };
        }
        return c;
      });

      return {
        ...prevLayout,
        corners: updatedCorners,
      };
    });
  };

  // Edge click on canvas
  const handleEdgeClick = (edgeId: string) => {
    setSelectedEdgeId((prev) => (prev === edgeId ? null : edgeId));
  };

  // Edge update from EdgeOptionsEditor
  const handleEdgeUpdate = (edgeId: string, updates: Partial<EdgeConfig>) => {
    handleLayoutChange((prevLayout) => {
      const defaultEdges = evaluatedGeometry?.edges ?? [];
      const userMap = new Map(prevLayout.edges.map((e) => [e.id, e]));

      const baseEdges =
        defaultEdges.length > 0
          ? defaultEdges.map((de) => {
              const saved = userMap.get(de.id);
              if (!saved) return de;
              return {
                ...de,
                type: saved.type,
                hasBacksplash: saved.hasBacksplash,
                edgeProfile: saved.edgeProfile ?? null,
              };
            })
          : prevLayout.edges;

      const updatedEdges = baseEdges.map((e) => {
        if (e.id === edgeId) {
          const nextType = updates.type ?? e.type;
          return {
            ...e,
            ...updates,
            hasBacksplash: nextType === 'Wall' ? (updates.hasBacksplash ?? e.hasBacksplash) : false,
            edgeProfile:
              nextType === 'Finished'
                ? updates.edgeProfile !== undefined
                  ? updates.edgeProfile
                  : (e.edgeProfile ?? null)
                : null,
          };
        }
        return e;
      });

      return {
        ...prevLayout,
        edges: updatedEdges,
      };
    });
  };

  // Save mutation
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

  // Parse saved rates snapshot if present
  let savedRates: Record<string, string> = {};
  if (job.ratesUsedJson) {
    try {
      savedRates = JSON.parse(job.ratesUsedJson);
    } catch {
      savedRates = {};
    }
  }

  return (
    <div className="job-page-container">
      {/* Header: displays job title and meta information */}
      <div className="job-header-row">
        <div>
          <h1>{job.customerName}</h1>
          <p className="job-meta">
            Shape: <strong>{formatShapeName(layout.shape)}</strong> &bull; Material:{' '}
            <strong>{material}</strong> &bull; Saved Total:{' '}
            <strong>{formatMoney(job.quoteTotal || 0)}</strong>
          </p>
        </div>
      </div>

      {saveMutation.error && (
        <div className="errors">Save failed: {saveMutation.error.message}</div>
      )}

      {previewError && (
        <div className="validation-banner">
          ⚠️ Dimension Validation: {(previewError as Error).message} (Showing last valid layout)
        </div>
      )}

      {/* Two-Column Layout at widths > 1000px, Stacking on mobile */}
      <div className="job-two-column-layout">
        {/* Left Column: Large Drawing with Selected-Edge Options below it */}
        <div className="job-left-column">
          <div className="canvas-card">
            <div className="card-header">
              <h2>Interactive Counter Drawing</h2>
              <span className="card-badge">{formatShapeName(layout.shape)}</span>
            </div>
            <CounterCanvas
              layout={layout}
              geometry={evaluatedGeometry}
              onEdgeClick={handleEdgeClick}
              onCornerClick={handleCornerClick}
              selectedEdgeId={selectedEdgeId}
            />
          </div>

          <EdgeOptionsEditor
            selectedEdgeId={selectedEdgeId}
            onSelectEdge={setSelectedEdgeId}
            edges={effectiveEdges}
            onUpdateEdge={handleEdgeUpdate}
            jobEdgeProfile={layout.edgeProfile}
          />
        </div>

        {/* Right Column: Controls and Quote where total and Save button stay visible */}
        <div className="job-right-column">
          <div className="editor-card">
            <div className="card-header">
              <h2>Counter Specifications</h2>
            </div>
            <DimensionEditor
              layout={layout}
              material={material}
              onLayoutChange={handleLayoutChange}
              onMaterialChange={handleMaterialChange}
              onSelectEdge={setSelectedEdgeId}
            />
          </div>

          <div className="quote-column-wrapper">
            <QuoteBreakdown
              quote={quoteResult ?? null}
              isLoading={previewLoading}
              onSave={() => saveMutation.mutate()}
              isSaving={saveMutation.isPending}
              hasUnsavedChanges={hasUnsavedChanges}
              savedTotal={job.quoteTotal}
              savedRates={savedRates}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
