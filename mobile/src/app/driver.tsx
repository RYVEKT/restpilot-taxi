import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icons';
import { VehicleCard } from '@/components/VehicleCard';
import { ConditionSection } from '@/components/driver/ConditionSection';
import { HistorySection } from '@/components/driver/HistorySection';
import { RecommendationSection } from '@/components/driver/RecommendationSection';
import { RestRecordSection } from '@/components/driver/RestRecordSection';
import { TripInputsSection } from '@/components/driver/TripInputsSection';
import {
  Card,
  DemoBanner,
  Eyebrow,
  ModeBadge,
  Screen,
  SectionTitle,
  StepProgress,
  TopNavBar,
} from '@/components/ui';
import { useDriverSession } from '@/hooks/useDriverSession';
import { useApiMode } from '@/lib/client';
import { colors, fontSize, maxWidth, space } from '@/lib/theme';
import type { DriverId } from '@/lib/types';

const DRIVER_NAMES: Record<DriverId, string> = {
  'demo-01': 'ドライバー 01',
  'demo-02': 'ドライバー 02',
};

export default function DriverScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const identity: DriverId = id === 'demo-02' ? 'demo-02' : 'demo-01';
  return <DriverSession key={identity} identity={identity} />;
}

function DriverSession({ identity }: { identity: DriverId }) {
  const router = useRouter();
  const mode = useApiMode();
  const session = useDriverSession(identity);
  const historySectionIndex = session.savedPlan ? '05' : '04';

  return (
    <Screen width={maxWidth.driver}>
      <TopNavBar
        backLabel="ホーム"
        onBack={() => router.replace('/')}
        right={
          <>
            <DemoBanner />
            <ModeBadge mode={mode} />
          </>
        }
      />

      <View style={styles.pageHead}>
        <Eyebrow>DRIVER</Eyebrow>
        <Text style={styles.pageTitle}>{DRIVER_NAMES[identity]}</Text>
        <Text style={styles.pageSubtitle}>きょうの休憩を、無理なく計画する。</Text>
      </View>

      <StepProgress steps={session.steps} />

      <VehicleCard vehicle={session.vehicle} error={session.vehicleError} />

      <ConditionSection
        sleepMode={session.sleepMode}
        onSleepModeChange={session.setSleepMode}
        sleepBig={session.sleepBig}
        manualHours={session.manualHours}
        manualMinutes={session.manualMinutes}
        onManualHoursChange={session.setManualHours}
        onManualMinutesChange={session.setManualMinutes}
        condition={session.condition}
        onSelectCondition={session.selectCondition}
      />

      {session.condition === null ? (
        <>
          <SectionTitle index="02" title="運行条件" />
          <Card tone="muted" style={styles.lockedCard}>
            <View style={styles.lockedRow}>
              <Icon name="info" size={18} color={colors.faint} strokeWidth={2.2} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.lockedTitle}>体調チェック後に進めます</Text>
                <Text style={styles.lockedText}>
                  「問題ない」を選ぶと、運行条件の入力と休憩の提案ができます。
                </Text>
              </View>
            </View>
          </Card>
        </>
      ) : null}

      {session.condition === 'ok' ? (
        <>
          <TripInputsSection
            departure={session.departure}
            onSelectDeparture={session.selectDeparture}
            restTarget={session.restTarget}
            onSelectRestTarget={session.selectRestTarget}
            advance={session.advance}
            onSelectAdvance={session.selectAdvance}
            deadline={session.deadline}
            onSelectDeadline={session.selectDeadline}
            parkingB={session.parkingB}
            onSelectParkingB={session.selectParkingB}
            scenarioDelay={session.scenarioDelay}
            delayMode={session.delayMode}
            onSelectScenarioDelay={session.selectScenarioDelay}
            eta={session.eta}
            etaLoading={session.etaLoading}
            etaError={session.etaError}
            onFetchEta={() => void session.handleFetchEta()}
          />

          <RecommendationSection
            reco={session.reco}
            recoError={session.recoError}
            recoLoading={session.recoLoading}
            savingPlan={session.savingPlan}
            savedPlan={session.savedPlan}
            onRecommend={() => void session.handleRecommend()}
            onSavePlan={() => void session.handleSavePlan()}
            onResetPlan={session.resetPlan}
          />
        </>
      ) : null}

      {session.savedPlan ? (
        <RestRecordSection
          savedPlan={session.savedPlan}
          detectedRest={session.detectedRest}
          vehicleMatchesPlan={session.vehicleMatchesPlan}
          parkedConfirmed={session.parkedConfirmed}
          onToggleParkedConfirmed={session.toggleParkedConfirmed}
          actualStart={session.actualStart}
          onUpdateActualStart={session.updateActualStart}
          actualEnd={session.actualEnd}
          onUpdateActualEnd={session.updateActualEnd}
          feedback={session.feedback}
          onSelectFeedback={session.selectFeedback}
          restRecordedVia={session.restRecordedVia}
          restError={session.restError}
          restSaving={session.restSaving}
          onApplyVehicleEvidence={session.applyVehicleEvidence}
          onRecordRest={() => void session.handleRecordRest()}
        />
      ) : null}

      <HistorySection
        sectionIndex={historySectionIndex}
        history={session.history}
        historyError={session.historyError}
        onRefresh={() => void session.loadHistory()}
        onStartRecording={session.startRecordingFromHistory}
      />

      <Text style={styles.footnote}>
        眠気があるときは、予定にかかわらず安全を確保して速やかに休憩してください。
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pageHead: { marginBottom: space.lg },
  pageTitle: {
    fontSize: fontSize.hero,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -0.7,
    marginTop: 6,
  },
  pageSubtitle: { fontSize: fontSize.body, color: colors.sub, marginTop: 5, lineHeight: 24 },
  lockedCard: { paddingVertical: 18 },
  lockedRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  lockedTitle: { fontSize: fontSize.body, fontWeight: '700', color: colors.ink },
  lockedText: { fontSize: fontSize.small, color: colors.sub, lineHeight: 21 },
  footnote: {
    fontSize: fontSize.caption,
    color: colors.faint,
    lineHeight: 20,
    marginTop: space.xxl,
  },
});
