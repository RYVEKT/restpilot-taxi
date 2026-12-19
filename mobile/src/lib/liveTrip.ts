import type { journeyFrame } from './driverJourney';

// Only synthetic operational data crosses the device boundary.
export type Trip = {
  status: string;
  location: string;
  minutes: number;
  eta: string;
  remainingKm: number;
  clock: string;
  progress: number;
  stop: string;
  record: string;
};
const key = 'restpilot:demo-01:v1';
let latest: Trip | null = null;

export function publishTrip(frame: ReturnType<typeof journeyFrame>, eta: string, stop: string, record: string) {
  latest = {
    status: frame.label, location: frame.location, clock: frame.clock, eta, stop, record,
    minutes: Math.floor(frame.minute >= frame.restEnd ? frame.minute - frame.restEnd :
      Math.min(frame.minute, frame.stopAt)),
    remainingKm: frame.remainingKm, progress: Math.round(frame.travel / 3),
  };
  try { globalThis.localStorage?.setItem(key, JSON.stringify({ trip: latest, at: Date.now() })); }
  catch { /* Native and private browsing use memory only. */ }
}

export function readTrip(): Trip | null {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    if (raw) {
      const record = JSON.parse(raw);
      return Date.now() - record.at < 3600000 ? record.trip : null;
    }
  } catch { /* Storage unavailable. */ }
  return latest;
}
