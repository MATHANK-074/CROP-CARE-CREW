export type LandAreaUnit = 'acres' | 'hectares' | 'cents';

export interface GeoPolygonBoundary {
  type: 'Polygon';
  coordinates: number[][][];
}

export interface PlotIrrigationConfig {
  method:
    | 'drip'
    | 'sprinkler'
    | 'surface'
    | 'rain_dependent'
    | 'manual'
    | 'other'
    | 'not_sure'
    | null;
  source?: string;
  notes?: string;
}

export type PhysicalPlotStatus = 'active' | 'archived';

export interface PhysicalPlotRecord {
  plotId: string;
  farmId: string;
  userId?: string;
  name: string;
  area: number;
  areaUnit: LandAreaUnit;
  canonicalAreaAcres: number;
  boundary?: GeoPolygonBoundary | null;
  soilType?: string;
  irrigationConfig?: PlotIrrigationConfig | null;
  notes?: string;
  status: PhysicalPlotStatus;
  archivedAt?: string | null;
  version: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface PlotAllocationSummary {
  farmAreaAcres: number | null;
  allocatedAcres: number;
  availableAcres: number | null;
  activePlotCount: number;
}
