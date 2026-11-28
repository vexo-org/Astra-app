import { useEffect } from 'react';
import { TVFocusGuide, TVFocusable } from '../../components/tv';

export function useTVRemote(enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;
    return undefined;
  }, [enabled]);

  return {
    TVFocusable,
    TVFocusGuide,
    registerScreenFocus: () => {},
  };
}