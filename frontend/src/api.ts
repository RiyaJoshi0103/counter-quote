export interface Point2D {
  x: number;
  y: number;
}

export type ShapeType = 'Rectangle' | 'LShape' | 'UShape';
export type EdgeType = 'Finished' | 'Wall' | 'Joined';
export type CornerType = 'Square' | 'Radius';

export interface EdgeConfig {
  id: string;
  label: string;
  lengthInches: number;
  type: EdgeType;
  hasBacksplash: boolean;
  edgeProfile?: string | null;
}

export interface CornerConfig {
  id: string;
  label: string;
  isOutside: boolean;
  type: CornerType;
}

export interface CutoutConfig {
  sinkType: 'None' | 'Undermount' | 'DropIn';
  faucetHoles: number;
  hasCooktop: boolean;
}

export interface CounterDimensions {
  length: number;
  depth: number;
  mainLength: number;
  mainDepth: number;
  returnLength: number;
  returnDepth: number;
  leftLength: number;
  leftDepth: number;
  backLength: number;
  backDepth: number;
  rightLength: number;
  rightDepth: number;
}

export interface CounterLayout {
  shape: ShapeType;
  dimensions: CounterDimensions;
  edgeProfile: string;
  edges: EdgeConfig[];
  corners: CornerConfig[];
  cutouts: CutoutConfig;
}

export interface CutoutPlacement {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface EvaluatedGeometry {
  totalSquareInches: number;
  totalSquareFeet: number;
  polygonPoints: Point2D[];
  edges: EdgeConfig[];
  corners: CornerConfig[];
  warnings: string[];
  sinkPlacement?: CutoutPlacement | null;
  cooktopPlacement?: CutoutPlacement | null;
  finishedEdgeInches: number;
  backsplashInches: number;
  radiusCornerCount: number;
}

export interface QuoteLineItem {
  category: string;
  description: string;
  quantity: number;
  unit: string;
  unitRate: number;
  amount: number;
}

export interface QuoteResult {
  geometry: EvaluatedGeometry;
  lineItems: QuoteLineItem[];
  subtotal: number;
  minimumAdjustment: number;
  total: number;
  warnings: string[];
  ratesUsed: Record<string, string>;
}

export interface Job {
  id: number;
  customerName: string;
  material: string;
  createdDate: string;
  layoutJson: string;
  quoteTotal: number;
  ratesUsedJson: string;
}

export type NewJob = Pick<Job, 'customerName' | 'material'> & { layoutJson?: string };

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    const reasons = problem?.message || (problem?.errors ? Object.values(problem.errors).flat().join(' ') : '');
    throw new Error(reasons || `Request failed (${response.status})`);
  }
  return response.json();
}

export const getJobs = () => request<Job[]>('/api/jobs');
export const getJob = (id: number) => request<Job>(`/api/jobs/${id}`);
export const createJob = (job: NewJob) => request<Job>('/api/jobs', 'POST', job);
export const updateJob = (job: Job) => request<Job>(`/api/jobs/${job.id}`, 'PUT', job);
export const previewQuote = (req: { material: string; layout?: CounterLayout; layoutJson?: string }) =>
  request<QuoteResult>('/api/jobs/preview', 'POST', req);
