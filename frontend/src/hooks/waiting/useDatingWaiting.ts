import React from 'react';
import { useRouter } from 'expo-router';

export type DatingStartContext = {
  params: any;
};

function mapMeetingThemeLabel(code?: string | null): string | undefined {
  switch ((code || '').toLowerCase()) {
    case 'cafe':
      return '카페';
    case 'restaurant':
      return '레스토랑';
    case 'park':
      return '공원';
    case 'bar':
    case 'pub':
      return '술집';
    default:
      return undefined;
  }
}

/**
 * Encapsulates GAME_STARTED handling for dating rooms.
 */
export function useDatingWaiting() {
  const router = useRouter();

  const onGameStarted = React.useCallback(async (ctx: DatingStartContext) => {
    const { params } = ctx;
    const themeParam = (params as any).meetingTheme as string | undefined;
    const theme = mapMeetingThemeLabel(themeParam) || themeParam || '카페';
    try { router.push({ pathname: '/(stack)/meeting-room', params: { theme } } as any); } catch {}
  }, [router]);

  return { onGameStarted };
}
