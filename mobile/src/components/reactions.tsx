import { useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';

import { REPORT_REASONS, type ModerationTarget, type ReportReason } from '@shared/moderation';
import { Button, Choices, Notice, T } from '@/components/ui';
import type { Reaction } from '@/lib/data';
import { block, report } from '@/lib/moderation';
import { useColors } from '@/lib/theme';

const VERB: Record<string, string> = {
  cheer: 'cheered',
  nudge: 'nudged',
  reward: 'sent a reward',
  note: 'left a note',
};

function timeAgo(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
}

export function confirm(title: string, message: string, action: string, onYes: () => void) {
  // Alert is a no-op in the browser preview.
  if (Platform.OS === 'web') {
    if (globalThis.confirm(`${title}\n\n${message}`)) onYes();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: action, style: 'destructive', onPress: onYes },
  ]);
}

/** Report something, or block the person behind it. */
export function Moderation({
  target,
  name,
  subject,
  onChange,
  onBlocked = onChange,
}: {
  target: ModerationTarget;
  name: string;
  subject: string;
  /** Reload what's on screen. */
  onChange: () => void;
  onBlocked?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>('harassment');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  async function sendReport() {
    setBusy(true);
    const error = await report(target, reason);
    setBusy(false);
    setMessage({ text: error ?? 'Thanks. We review reports within 24 hours.', ok: !error });
  }

  function askToBlock() {
    confirm(
      `Block ${name}?`,
      'Neither of you will see the other’s challenges or reactions. If they were your buddy, your invite link changes too.',
      'Block',
      async () => {
        setBusy(true);
        const error = await block(target);
        setBusy(false);
        if (error) setMessage({ text: error, ok: false });
        else onBlocked();
      },
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`Report or block ${name}`}
        hitSlop={8}
        onPress={() => {
          // Closing after a report hides what was reported.
          if (open && message?.ok) onChange();
          setOpen(!open);
          setMessage(null);
        }}
        style={{ alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' }}
      >
        <T variant="small" color="mutedForeground">{open ? 'Close' : 'Report or block'}</T>
      </Pressable>
      {open && (
        <View style={{ gap: 14 }}>
          {message ? (
            <Notice tone={message.ok ? 'success' : 'error'}>{message.text}</Notice>
          ) : (
            <>
              <Choices
                label={`What’s wrong with this ${subject}?`}
                options={REPORT_REASONS}
                value={reason}
                onChange={setReason}
              />
              <Button title="Send report" onPress={sendReport} busy={busy} variant="outline" />
            </>
          )}
          <Button title={`Block ${name}`} onPress={askToBlock} disabled={busy} variant="destructive" />
        </View>
      )}
    </View>
  );
}

export function Reactions({
  reactions,
  token,
  canModerate,
  onChange,
}: {
  reactions: Reaction[];
  token?: string;
  canModerate: boolean;
  onChange: () => void;
}) {
  const c = useColors();
  return (
    <View>
      {reactions.slice(0, 20).map((r, i) => {
        const who = r.from_name ?? 'Someone';
        return (
          <View
            key={r.id ?? i}
            style={{ gap: 4, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: c.border }}
          >
            <T>
              <T variant="strong">{who}</T> <T color="cheerInk">{VERB[r.type] ?? VERB.note}</T>
              <T variant="small" color="mutedForeground"> · {timeAgo(r.created_at)}</T>
            </T>
            {r.message ? <T color="mutedForeground">{r.message}</T> : null}
            {canModerate && !r.is_mine && r.id ? (
              <Moderation
                target={{ reactionId: r.id, token }}
                name={who}
                subject={r.type === 'note' ? 'note' : 'reaction'}
                onChange={onChange}
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
