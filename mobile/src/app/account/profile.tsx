import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { NAME_MAX, NICKNAME_MAX } from '@shared/profile';
import { Button, Field, Loading, Notice, Screen } from '@/components/ui';
import { useUserId } from '@/lib/session';
import { supabase } from '@/lib/supabase';

type Names = { name: string; surname: string; nickname: string };

export default function ProfileScreen() {
  const userId = useUserId();
  const [names, setNames] = useState<Names | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Loaded once rather than on focus, so a refresh can't overwrite typing.
  useEffect(() => {
    supabase
      .from('users')
      .select('name, surname, nickname')
      .eq('id', userId)
      .single()
      .then(({ data }) => {
        if (data) setNames({ name: data.name ?? '', surname: data.surname ?? '', nickname: data.nickname ?? '' });
        else setError('Can’t load your details. Check your connection and come back.');
      });
  }, [userId]);

  if (!names) {
    return error ? (
      <Screen>
        <Notice tone="error">{error}</Notice>
      </Screen>
    ) : (
      <Loading />
    );
  }

  const field = (key: keyof Names, label: string, max: number, hint?: string) => (
    <Field
      label={label}
      hint={hint}
      maxLength={max}
      value={names[key]}
      onChangeText={(v) => setNames({ ...names, [key]: v })}
    />
  );

  async function save() {
    setBusy(true);
    const { error: failed } = await supabase
      .from('users')
      .update({
        name: names!.name.trim() || null,
        surname: names!.surname.trim() || null,
        nickname: names!.nickname.trim() || null,
      })
      .eq('id', userId);
    setBusy(false);
    if (!failed) router.back();
    else setError(failed.code === '23514' ? failed.message : 'Couldn’t save. Check your connection and try again.');
  }

  return (
    <Screen>
      {field('name', 'First name', NAME_MAX, 'Your buddies see this.')}
      {field('surname', 'Last name (optional)', NAME_MAX)}
      {field('nickname', 'Nickname (optional)', NICKNAME_MAX, 'What we call you.')}
      {error && <Notice tone="error">{error}</Notice>}
      <Button title="Save" onPress={save} busy={busy} />
    </Screen>
  );
}
