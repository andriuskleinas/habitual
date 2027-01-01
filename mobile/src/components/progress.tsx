import { StyleSheet, View } from 'react-native';

import {
  describeAllowance,
  formatCount,
  periodNoun,
  periodStates,
  recentWindow,
  schedulePeriods,
  todayISO,
  type ChallengeEval,
} from '@shared/challenges';
import { T } from '@/components/ui';
import { rulesOf, type Challenge } from '@/lib/data';
import { useColors } from '@/lib/theme';

/** One square per period: kept, missed, open now, or still to come. */
export function Chain({ challenge, recent }: { challenge: Challenge; recent?: number }) {
  const c = useColors();
  const today = todayISO();
  const periods = schedulePeriods({ ...rulesOf(challenge), today });
  const all = periodStates(periods, challenge.check_ins.map((ci) => ci.date), today);
  const states = recent ? recentWindow(periods, all, today, recent) : all;
  const kept = all.filter((s) => s === 'kept').length;
  const missed = all.filter((s) => s === 'missed').length;
  const size = recent ? 16 : 20;

  return (
    <View accessible accessibilityLabel={`${kept} kept, ${missed} missed`} style={styles.chain}>
      {states.map((s, i) => (
        <View
          key={i}
          style={{
            width: size,
            height: size,
            borderRadius: 5,
            borderWidth: s === 'now' ? 2 : 0,
            borderColor: c.foreground,
            backgroundColor:
              s === 'kept' ? c.success : s === 'missed' ? c.miss : s === 'now' ? 'transparent' : c.muted,
          }}
        />
      ))}
    </View>
  );
}

function Figure({ label, value, unit, kept }: { label: string; value: string; unit: string; kept?: boolean }) {
  return (
    <View style={{ flex: 1, gap: 2 }} accessible accessibilityLabel={`${label}: ${value} ${unit}`}>
      <T variant="small" color="mutedForeground">{label}</T>
      <T variant="number" color={kept ? 'successInk' : 'foreground'} adjustsFontSizeToFit numberOfLines={1}>
        {value}
      </T>
      <T variant="small" color="mutedForeground">{unit}</T>
    </View>
  );
}

export function Scoreboard({ challenge, ev }: { challenge: Challenge; ev: ChallengeEval }) {
  const c = useColors();
  const noun = periodNoun(challenge.cadence);
  const unit = (n: number) => (n === 1 ? noun.one : noun.many);
  return (
    <View style={{ gap: 20 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Figure label="Streak" value={String(ev.streak)} unit={unit(ev.streak)} kept />
        <Figure label="Best" value={String(ev.bestStreak)} unit={unit(ev.bestStreak)} />
        <Figure
          label={ev.mode === 'total' ? 'Total' : 'Done'}
          value={formatCount(ev.mode === 'total' ? ev.totalLogged : ev.donePeriods)}
          unit={`of ${formatCount(ev.mode === 'total' ? (ev.totalTarget ?? 0) : (ev.totalPeriods ?? 0), ev.mode === 'total' ? challenge.target_unit : null)}`}
        />
      </View>
      {ev.percent !== null && (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Challenge completion"
          accessibilityValue={{ min: 0, max: 100, now: ev.percent }}
          style={{ height: 6, borderRadius: 3, backgroundColor: c.muted, overflow: 'hidden' }}
        >
          <View style={{ width: `${ev.percent}%`, height: 6, backgroundColor: c.success }} />
        </View>
      )}
      <Chain challenge={challenge} />
      {(ev.skipsAllowed !== null || ev.maxMissesInRow !== null) && (
        <T variant="small" color="mutedForeground">
          {ev.skipsLeft !== null ? `${ev.skipsLeft} ${ev.skipsLeft === 1 ? 'skip' : 'skips'} left. ` : ''}
          {describeAllowance({
            skipsAllowed: ev.skipsAllowed,
            maxMissesInRow: ev.maxMissesInRow,
            cadence: challenge.cadence,
          })}
        </T>
      )}
    </View>
  );
}

/** The promise, set as a quote, as on the website. */
export function Stake({ text }: { text: string | null }) {
  const c = useColors();
  if (!text) return null;
  return (
    <View style={[styles.stake, { borderColor: c.border }]}>
      <T variant="small" color="cheerInk">On the line</T>
      <T variant="serif">{text}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  chain: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  stake: { borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: 16, gap: 4 },
});
