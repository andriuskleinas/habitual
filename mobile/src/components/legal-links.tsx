import { Linking } from 'react-native';

import { T } from '@/components/ui';
import { SITE_URL } from '@/lib/supabase';

export const openSite = (path: string) => Linking.openURL(`${SITE_URL}${path}`).catch(() => {});

/** Shown wherever an account can be created. */
export function LegalLinks({ lead }: { lead: string }) {
  return (
    <T variant="small" color="mutedForeground" style={{ textAlign: 'center' }}>
      {lead}{' '}
      <T variant="small" color="primary" accessibilityRole="link" onPress={() => openSite('/terms')}>
        terms
      </T>{' '}
      and{' '}
      <T variant="small" color="primary" accessibilityRole="link" onPress={() => openSite('/privacy')}>
        privacy policy
      </T>
      .
    </T>
  );
}
