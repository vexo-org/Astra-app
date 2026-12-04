import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { createZustandStorage } from '../storage/storageService';
import { releasePersistableUriPermission } from '../uriPermission';

const MAX_LOCAL_VIDEO_ASSOCIATIONS = 64;

export interface LocalVideoAssociation {
  episodeKey: string;
  continueWatchingId?: string;
  uri: string;
  name?: string;
  updatedAt: number;
}

interface LocalVideoState {
  associations: Record<string, LocalVideoAssociation>;
  setLocalVideo: (
    episodeKey: string,
    uri: string,
    name?: string,
    continueWatchingId?: string,
  ) => void;
  clearLocalVideo: (episodeKey: string) => void;
}

const useLocalVideoStore = create<LocalVideoState>()(
  persist(
    (set) => ({
      associations: {},
      setLocalVideo: (episodeKey, uri, name, continueWatchingId) => {
        if (!episodeKey) return;
        set((state) => {
          const previous = state.associations[episodeKey];
          const associations = {
            ...state.associations,
            [episodeKey]: {
              episodeKey,
              continueWatchingId,
              uri,
              name,
              updatedAt: Date.now(),
            },
          };
          if (previous?.uri && previous.uri !== uri) {
            releasePersistableUriPermission(previous.uri);
          }
          const entries = Object.entries(associations).sort(
            ([, a], [, b]) => b.updatedAt - a.updatedAt,
          );
          const evicted = entries.slice(MAX_LOCAL_VIDEO_ASSOCIATIONS);
          evicted.forEach(([, association]) => {
            releasePersistableUriPermission(association.uri);
          });
          return {
            associations: Object.fromEntries(entries.slice(0, MAX_LOCAL_VIDEO_ASSOCIATIONS)),
          };
        });
      },
      clearLocalVideo: (episodeKey) => {
        if (!episodeKey) return;
        set((state) => {
          if (!(episodeKey in state.associations)) return state;
          const next = { ...state.associations };
          releasePersistableUriPermission(next[episodeKey].uri);
          delete next[episodeKey];
          return { associations: next };
        });
      },
    }),
    {
      name: 'local-video-storage',
      storage: createJSONStorage(() => createZustandStorage()),
    },
  ),
);

export default useLocalVideoStore;