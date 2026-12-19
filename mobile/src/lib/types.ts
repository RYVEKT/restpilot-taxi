export type DriverId = 'demo-01' | 'demo-02';
export type Identity = DriverId | 'dispatcher';
export type ParkingStatus = 'available' | 'uncertain' | 'full';
export type ParkingFeedback = 'available' | 'full' | 'unknown';
export type RecordedVia = 'manual' | 'vehicle_sensor';
export type StopId = 'A' | 'B' | 'C';
export type ComplianceStatus = 'compliant' | 'exception_required' | 'violation';

export interface StopInfo {
  id: StopId;
  name: string;
  minutes_from_start: number;
}

export interface RouteInfo {
  from: string;
  to: string;
  total_free_flow_minutes: number;
  stops: StopInfo[];
}

export interface EtaInfo {
  provider: string;
  is_mock: boolean;
  free_flow_minutes: number;
  traffic_minutes: number;
  delay_minutes: number;
  captured_at: string;
  note: string;
}

export type ParkingMap = Record<StopId, ParkingStatus>;

export interface PlanRequest {
  /** 運行日 (YYYY-MM-DD). Omitted -> server/device local today. */
  service_date?: string;
  departure_time: string;
  rest_target_minutes: number;
  advance_minutes: number;
  traffic_delay_minutes: number;
  parking: ParkingMap;
  arrival_deadline: string | null;
}

export interface Alternative {
  stop_id: StopId;
  stop_name: string;
  status: 'selected' | 'feasible' | 'infeasible';
  reason: string;
}

export interface Compliance {
  rule: string;
  max_continuous_driving_minutes: number;
  exception_max_continuous_driving_minutes: number;
  continuous_driving_minutes: number;
  rest_minutes: number;
  rest_meets_minimum: boolean;
  status: ComplianceStatus;
  note: string;
}

export interface Recommendation {
  outcome: 'ok' | 'replan';
  service_date: string;
  selected_stop: StopId | null;
  stop_name: string | null;
  stop_minutes_from_start: number | null;
  rest_minutes: number;
  departure_time: string;
  departure_at: string;
  rest_start_time: string | null;
  rest_end_time: string | null;
  rest_start_at: string | null;
  rest_end_at: string | null;
  estimated_arrival_time: string;
  estimated_arrival_at: string;
  arrival_deadline_at: string | null;
  delay_minutes: number;
  delivery_conflict: boolean;
  compliance: Compliance | null;
  reasons: string[];
  alternatives: Alternative[];
  message: string;
}

export interface VehicleSummary {
  id: string;
  plate_number: string;
  chassis_number: string;
  vehicle_type: string;
  length_m: number;
  height_m: number;
  max_payload_kg: number;
  has_reefer: boolean;
  telematics_source: string;
}

export interface RestDetection {
  stop_id: StopId;
  stop_name: string;
  start_time: string;
  end_time: string;
  parking_feedback: ParkingFeedback;
}

export interface VehicleTelemetry {
  captured_at: string;
  location_label: string;
  stop_id: StopId | null;
  speed_kmh: number;
  ignition_on: boolean;
  parking_brake: boolean;
  parked_since: string | null;
  odometer_km: number;
  reefer_on: boolean;
  parking_observation: ParkingFeedback | null;
  rest_detected: RestDetection | null;
}

export interface VehicleInfo extends VehicleSummary {
  telemetry: VehicleTelemetry;
}

export interface RestRecord {
  id: number;
  plan_id: number;
  service_date: string;
  actual_start_time: string;
  actual_end_time: string;
  actual_start_at: string;
  actual_end_at: string;
  rest_minutes: number;
  parking_feedback: ParkingFeedback;
  recorded_via: RecordedVia;
  created_at: string;
}

export interface RecordRestRequest {
  plan_id: number;
  parked_confirmed: boolean;
  /** Start date of the rest. Omit to infer from the plan. */
  service_date?: string;
  actual_start_time: string;
  actual_end_time: string;
  parking_feedback: ParkingFeedback;
  recorded_via?: RecordedVia;
}

export interface SavedPlan {
  id: number;
  driver_id: string;
  service_date: string;
  departure_time: string;
  departure_at: string;
  selected_stop: string;
  stop_name: string;
  stop_minutes_from_start: number;
  rest_minutes: number;
  rest_start_time: string;
  rest_end_time: string;
  rest_start_at: string;
  rest_end_at: string;
  estimated_arrival_time: string;
  estimated_arrival_at: string;
  arrival_deadline_at: string | null;
  delay_minutes: number;
  delivery_conflict: boolean;
  compliance: Compliance | null;
  reasons: string[];
  created_at: string;
  vehicle: VehicleSummary | null;
  rest_record: RestRecord | null;
}

export interface HistoryResponse {
  driver: { id: string; name: string; company_name: string };
  plans: SavedPlan[];
}

export interface FleetDriver {
  id: string;
  name: string;
  vehicle: VehicleInfo | null;
  plan_count: number;
  rest_count: number;
  latest_plan: {
    id: number;
    service_date: string;
    selected_stop: string;
    stop_name: string;
    departure_time: string;
    departure_at: string;
    rest_start_time: string;
    rest_end_time: string;
    rest_start_at: string;
    rest_end_at: string;
    estimated_arrival_time: string;
    estimated_arrival_at: string;
    created_at: string;
    has_rest: boolean;
  } | null;
  latest_rest: {
    service_date: string;
    actual_start_time: string;
    actual_end_time: string;
    actual_start_at: string;
    actual_end_at: string;
    rest_minutes: number;
    parking_feedback: string;
    recorded_via: string;
    created_at: string;
  } | null;
}

export interface FleetOverview {
  company: { id: string; name: string };
  totals: { drivers: number; plans: number; rests: number };
  drivers: FleetDriver[];
}

export interface SleepSummary {
  source: string;
  is_mock: boolean;
  total_minutes: number | null;
  bedtime: string | null;
  wake_time: string | null;
}
