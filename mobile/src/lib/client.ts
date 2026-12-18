import Constants from 'expo-constants';
import { useSyncExternalStore } from 'react';
import { ApiError } from './errors';
import {
  localEta,
  localFleet,
  localHistory,
  localRecordRest,
  localSavePlan,
  localVehicle,
} from './offline';
import { recommendPlan } from './planner';
import type {
  DriverId,
  EtaInfo,
  FleetOverview,
  HistoryResponse,
  PlanRequest,
  Recommendation,
  RecordRestRequest,
  SavedPlan,
  VehicleInfo,
} from './types';

export type ApiMode = 'unknown' | 'api' | 'offline';

function resolveApiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:8000`;
    }
  }
  return 'http://127.0.0.1:8000';
}

export const API_URL = resolveApiUrl();

// Static Cloudflare Pages demo: an https-hosted build with no configured API URL
// runs fully in local/offline mode and never attempts to reach 127.0.0.1 from visitors' browsers.
function isHttpsHost(): boolean {
  const loc = (globalThis as { location?: { protocol?: string } }).location;
  return loc?.protocol === 'https:';
}

export const OFFLINE_ONLY = !process.env.EXPO_PUBLIC_API_URL && isHttpsHost();

let currentMode: ApiMode = OFFLINE_ONLY ? 'offline' : 'unknown';
const listeners = new Set<() => void>();

export function getApiMode(): ApiMode {
  return currentMode;
}

function setMode(next: ApiMode): void {
  if (currentMode === next) return;
  currentMode = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useApiMode(): ApiMode {
  return useSyncExternalStore(subscribe, getApiMode, getApiMode);
}

function extractErrorDetail(data: unknown, status: number): string {
  const fallback = `エラーが発生しました（HTTP ${status}）`;
  if (!data || typeof data !== 'object' || !('detail' in data)) return fallback;
  const { detail } = data as { detail?: unknown };
  if (typeof detail === 'string' && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0];
    if (first && typeof first === 'object' && 'msg' in first && typeof first.msg === 'string') {
      return first.msg.replace(/^Value error,\s*/i, '');
    }
    return '入力内容を確認してください。';
  }
  return fallback;
}

async function rawRequest<T>(
  method: 'GET' | 'POST',
  path: string,
  options: { identity?: string; body?: unknown; timeoutMs?: number } = {},
): Promise<T> {
  if (OFFLINE_ONLY) {
    throw new TypeError('Static demo runs without an API backend');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 4000);
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.identity ? { 'X-Demo-Identity': options.identity } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    let parsed: unknown = null;
    try {
      parsed = await response.json();
    } catch {
      // fall through to generic HTTP error message
    }
    throw new ApiError(response.status, extractErrorDetail(parsed, response.status));
  }
  return (await response.json()) as T;
}

/** Returns null (and marks offline) only for network/transport failures. HTTP errors are re-thrown. */
async function tryNetwork<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    const result = await fn();
    setMode('api');
    return result;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    setMode('offline');
    return null;
  }
}

export async function checkHealth(): Promise<ApiMode> {
  try {
    await rawRequest('GET', '/health', { timeoutMs: 2500 });
    setMode('api');
  } catch {
    setMode('offline');
  }
  return currentMode;
}

export async function fetchEta(scenarioDelay: number): Promise<EtaInfo> {
  const eta = await tryNetwork(() =>
    rawRequest<EtaInfo>(
      'GET',
      `/api/traffic/eta?scenario_delay=${encodeURIComponent(String(scenarioDelay))}`,
    ),
  );
  return eta ?? localEta(scenarioDelay);
}

export async function recommend(identity: DriverId, req: PlanRequest): Promise<Recommendation> {
  const rec = await tryNetwork(() =>
    rawRequest<Recommendation>('POST', '/api/planner/recommend', { identity, body: req }),
  );
  return rec ?? recommendPlan(req);
}

export async function savePlan(identity: DriverId, req: PlanRequest): Promise<SavedPlan> {
  const plan = await tryNetwork(() =>
    rawRequest<SavedPlan>('POST', '/api/plans', { identity, body: req }),
  );
  return plan ?? localSavePlan(identity, req);
}

export async function recordRest(identity: DriverId, body: RecordRestRequest): Promise<SavedPlan> {
  const plan = await tryNetwork(() =>
    rawRequest<SavedPlan>('POST', '/api/rests', { identity, body }),
  );
  return plan ?? localRecordRest(identity, body);
}

export async function getHistory(identity: DriverId): Promise<HistoryResponse> {
  const history = await tryNetwork(() =>
    rawRequest<HistoryResponse>('GET', '/api/me/history', { identity }),
  );
  return history ?? localHistory(identity);
}

export async function getMyVehicle(identity: DriverId): Promise<VehicleInfo> {
  const vehicle = await tryNetwork(() =>
    rawRequest<VehicleInfo>('GET', '/api/me/vehicle', { identity }),
  );
  return vehicle ?? localVehicle(identity);
}

export async function getFleet(): Promise<FleetOverview> {
  const fleet = await tryNetwork(() =>
    rawRequest<FleetOverview>('GET', '/api/fleet/overview', { identity: 'dispatcher' }),
  );
  return fleet ?? localFleet();
}
