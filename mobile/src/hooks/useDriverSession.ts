import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { StepItem } from '@/components/ui';
import {
  fetchEta,
  getHistory,
  getMyVehicle,
  recommend,
  recordRest,
  savePlan,
} from '@/lib/client';
import { errorMessage } from '@/lib/errors';
import { formatDuration } from '@/lib/format';
import { localTodayServiceDate } from '@/lib/planner';
import type {
  DriverId,
  EtaInfo,
  HistoryResponse,
  ParkingFeedback,
  ParkingStatus,
  PlanRequest,
  Recommendation,
  RecordedVia,
  SavedPlan,
  VehicleInfo,
} from '@/lib/types';

export const MOCK_SLEEP = {
  source: 'b.ring G2（モック）',
  totalMinutes: 6 * 60 + 40,
  bedtime: '23:10',
  wakeTime: '05:50',
} as const;

export type ConditionChoice = 'ok' | 'concern' | null;

export function useDriverSession(identity: DriverId) {
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const [history, setHistory] = useState<HistoryResponse | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [vehicle, setVehicle] = useState<VehicleInfo | null>(null);
  const [vehicleError, setVehicleError] = useState<string | null>(null);

  // 01 condition
  const [sleepMode, setSleepMode] = useState<'auto' | 'manual'>('auto');
  const [manualHours, setManualHours] = useState('');
  const [manualMinutes, setManualMinutes] = useState('');
  const [condition, setCondition] = useState<ConditionChoice>(null);

  // 02 trip inputs
  const [departure, setDeparture] = useState('08:00');
  const [restTarget, setRestTarget] = useState(60);
  const [advance, setAdvance] = useState(0);
  const [parkingB, setParkingB] = useState<ParkingStatus>('available');
  const [scenarioDelay, setScenarioDelay] = useState(0);
  const [delayMode, setDelayMode] = useState<'scenario' | 'live'>('scenario');
  const [eta, setEta] = useState<EtaInfo | null>(null);
  const [etaLoading, setEtaLoading] = useState(false);
  const [etaError, setEtaError] = useState<string | null>(null);
  const [deadline, setDeadline] = useState<string | null>(null);

  // 03 recommendation + saved plan
  const [reco, setReco] = useState<Recommendation | null>(null);
  const [recoError, setRecoError] = useState<string | null>(null);
  const [recoLoading, setRecoLoading] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [savedPlan, setSavedPlan] = useState<SavedPlan | null>(null);

  // 04 rest record
  const [parkedConfirmed, setParkedConfirmed] = useState(false);
  const [actualStart, setActualStart] = useState('');
  const [actualEnd, setActualEnd] = useState('');
  const [feedback, setFeedback] = useState<ParkingFeedback>('available');
  const [restRecordedVia, setRestRecordedVia] = useState<RecordedVia>('manual');
  const [restError, setRestError] = useState<string | null>(null);
  const [restSaving, setRestSaving] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const data = await getHistory(identity);
      if (!mountedRef.current) return;
      setHistory(data);
      setHistoryError(null);
    } catch (err) {
      if (!mountedRef.current) return;
      setHistoryError(errorMessage(err));
    }
  }, [identity]);

  const loadVehicle = useCallback(async () => {
    try {
      const data = await getMyVehicle(identity);
      if (!mountedRef.current) return;
      setVehicle(data);
      setVehicleError(null);
    } catch (err) {
      if (!mountedRef.current) return;
      setVehicleError(errorMessage(err));
    }
  }, [identity]);

  useEffect(() => {
    let active = true;
    void (async () => {
      await Promise.all([
        getHistory(identity).then(
          (data) => {
            if (active) {
              setHistory(data);
              setHistoryError(null);
            }
          },
          (err) => {
            if (active) setHistoryError(errorMessage(err));
          },
        ),
        getMyVehicle(identity).then(
          (data) => {
            if (active) {
              setVehicle(data);
              setVehicleError(null);
            }
          },
          (err) => {
            if (active) setVehicleError(errorMessage(err));
          },
        ),
      ]);
    })();
    return () => {
      active = false;
    };
  }, [identity]);

  const effectiveDelay = delayMode === 'live' && eta ? eta.delay_minutes : scenarioDelay;

  const resetPlan = useCallback(() => {
    setReco(null);
    setRecoError(null);
    setSavedPlan(null);
    setRestError(null);
    setParkedConfirmed(false);
    setActualStart('');
    setActualEnd('');
    setRestRecordedVia('manual');
  }, []);

  const buildRequest = useCallback(
    (): PlanRequest => ({
      service_date: localTodayServiceDate(),
      departure_time: departure,
      rest_target_minutes: restTarget,
      advance_minutes: advance,
      traffic_delay_minutes: effectiveDelay,
      parking: { A: 'available', B: parkingB, C: 'available' },
      arrival_deadline: deadline,
    }),
    [advance, deadline, departure, effectiveDelay, parkingB, restTarget],
  );

  const handleFetchEta = useCallback(async () => {
    setEtaError(null);
    setEtaLoading(true);
    try {
      const result = await fetchEta(scenarioDelay);
      if (!mountedRef.current) return;
      setEta(result);
      setDelayMode('live');
      resetPlan();
    } catch (err) {
      if (mountedRef.current) setEtaError(errorMessage(err));
    } finally {
      if (mountedRef.current) setEtaLoading(false);
    }
  }, [resetPlan, scenarioDelay]);

  const handleRecommend = useCallback(async () => {
    resetPlan();
    setRecoLoading(true);
    try {
      const rec = await recommend(identity, buildRequest());
      if (mountedRef.current) setReco(rec);
    } catch (err) {
      if (mountedRef.current) setRecoError(errorMessage(err));
    } finally {
      if (mountedRef.current) setRecoLoading(false);
    }
  }, [buildRequest, identity, resetPlan]);

  const handleSavePlan = useCallback(async () => {
    if (!reco || reco.outcome !== 'ok') return;
    setSavingPlan(true);
    setRecoError(null);
    try {
      const plan = await savePlan(identity, buildRequest());
      if (!mountedRef.current) return;
      setSavedPlan(plan);
      setActualStart(plan.rest_start_time);
      setActualEnd(plan.rest_end_time);
      setParkedConfirmed(false);
      setFeedback('available');
      setRestRecordedVia('manual');
      setRestError(null);
      void loadHistory();
    } catch (err) {
      if (mountedRef.current) setRecoError(errorMessage(err));
    } finally {
      if (mountedRef.current) setSavingPlan(false);
    }
  }, [buildRequest, identity, loadHistory, reco]);

  const handleRecordRest = useCallback(async () => {
    if (!savedPlan) return;
    setRestSaving(true);
    setRestError(null);
    try {
      const updated = await recordRest(identity, {
        plan_id: savedPlan.id,
        parked_confirmed: parkedConfirmed,
        actual_start_time: actualStart.trim(),
        actual_end_time: actualEnd.trim(),
        parking_feedback: feedback,
        recorded_via: restRecordedVia,
      });
      if (!mountedRef.current) return;
      setSavedPlan(updated);
      void loadHistory();
    } catch (err) {
      if (mountedRef.current) setRestError(errorMessage(err));
    } finally {
      if (mountedRef.current) setRestSaving(false);
    }
  }, [
    actualEnd,
    actualStart,
    feedback,
    identity,
    loadHistory,
    parkedConfirmed,
    restRecordedVia,
    savedPlan,
  ]);

  const startRecordingFromHistory = useCallback((plan: SavedPlan) => {
    setSavedPlan(plan);
    setActualStart(plan.rest_start_time);
    setActualEnd(plan.rest_end_time);
    setParkedConfirmed(false);
    setFeedback('available');
    setRestRecordedVia('manual');
    setRestError(null);
  }, []);

  const applyVehicleEvidence = useCallback(() => {
    if (!savedPlan || !vehicle) return;
    const detected = vehicle.telemetry.rest_detected;
    if (!detected || detected.stop_id !== savedPlan.selected_stop) return;
    setParkedConfirmed(true);
    setActualStart(detected.start_time);
    setActualEnd(detected.end_time);
    setFeedback(detected.parking_feedback);
    setRestRecordedVia('vehicle_sensor');
    setRestError(null);
  }, [savedPlan, vehicle]);

  const sleepBig = useMemo(() => {
    if (sleepMode === 'auto') return formatDuration(MOCK_SLEEP.totalMinutes);
    if (manualHours.trim() === '' && manualMinutes.trim() === '') return '未入力';
    const hours = Number(manualHours) || 0;
    const minutes = Number(manualMinutes) || 0;
    const total = Math.max(0, Math.min(23, hours)) * 60 + Math.max(0, Math.min(59, minutes));
    return formatDuration(total);
  }, [manualHours, manualMinutes, sleepMode]);

  const detectedRest = savedPlan ? (vehicle?.telemetry.rest_detected ?? null) : null;
  const vehicleMatchesPlan =
    savedPlan !== null && detectedRest !== null && detectedRest.stop_id === savedPlan.selected_stop;

  const steps: StepItem[] = useMemo(
    () => [
      {
        id: 'condition',
        label: '体調確認',
        status: condition === 'ok' ? 'done' : condition === 'concern' ? 'blocked' : 'active',
      },
      {
        id: 'trip',
        label: '運行条件',
        status:
          condition !== 'ok' ? 'upcoming' : reco !== null || savedPlan !== null ? 'done' : 'active',
      },
      {
        id: 'reco',
        label: '休憩提案',
        status:
          condition !== 'ok'
            ? 'upcoming'
            : savedPlan !== null
              ? 'done'
              : reco !== null
                ? 'active'
                : 'upcoming',
      },
      {
        id: 'record',
        label: '実績記録',
        status: savedPlan?.rest_record ? 'done' : savedPlan ? 'active' : 'upcoming',
      },
    ],
    [condition, reco, savedPlan],
  );

  return {
    history,
    historyError,
    vehicle,
    vehicleError,
    loadHistory,
    loadVehicle,
    sleepMode,
    setSleepMode,
    manualHours,
    setManualHours,
    manualMinutes,
    setManualMinutes,
    sleepBig,
    condition,
    selectCondition: (next: 'ok' | 'concern') => {
      setCondition(next);
      resetPlan();
    },
    departure,
    selectDeparture: (next: string) => {
      setDeparture(next);
      resetPlan();
    },
    restTarget,
    selectRestTarget: (next: number) => {
      setRestTarget(next);
      resetPlan();
    },
    advance,
    selectAdvance: (next: number) => {
      setAdvance(next);
      resetPlan();
    },
    parkingB,
    selectParkingB: (next: ParkingStatus) => {
      setParkingB(next);
      resetPlan();
    },
    scenarioDelay,
    delayMode,
    selectScenarioDelay: (next: number) => {
      setScenarioDelay(next);
      setDelayMode('scenario');
      resetPlan();
    },
    deadline,
    selectDeadline: (next: string | null) => {
      setDeadline(next);
      resetPlan();
    },
    eta,
    etaLoading,
    etaError,
    handleFetchEta,
    reco,
    recoError,
    recoLoading,
    savingPlan,
    savedPlan,
    resetPlan,
    handleRecommend,
    handleSavePlan,
    parkedConfirmed,
    toggleParkedConfirmed: () =>
      setParkedConfirmed((prev) => {
        const next = !prev;
        if (!next) setRestRecordedVia('manual');
        return next;
      }),
    actualStart,
    updateActualStart: (value: string) => {
      setActualStart(value);
      setRestRecordedVia('manual');
    },
    actualEnd,
    updateActualEnd: (value: string) => {
      setActualEnd(value);
      setRestRecordedVia('manual');
    },
    feedback,
    selectFeedback: (next: ParkingFeedback) => {
      setFeedback(next);
      setRestRecordedVia('manual');
    },
    restRecordedVia,
    restError,
    restSaving,
    handleRecordRest,
    startRecordingFromHistory,
    applyVehicleEvidence,
    detectedRest,
    vehicleMatchesPlan,
    steps,
  };
}
