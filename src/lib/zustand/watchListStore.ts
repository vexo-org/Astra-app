import { create } from 'zustand';
import useLocalContentStore from './localContentStore';
import { localContentId, localContentLink } from '../localContent/library';
import { watchListStorage, WatchListItem, createCollectionId } from '../storage/WatchListStorage';
import { getItemCollectionIds, type LibraryCollection } from '../storage/WatchListStorage';

export type WatchList = WatchListItem;
export type CollectionDraft = Pick<LibraryCollection, 'name' | 'icon' | 'color'>;

interface WatchListStore {
  watchList: WatchList[];
  collections: LibraryCollection[];
  removeItem: (link: string) => void;
  addItem: (item: WatchList) => void;
  setItemCollections: (item: WatchList, ids: string[]) => void;
  removeFromCollection: (links: string[], collectionId: string) => void;
  createCollection: (draft: CollectionDraft) => LibraryCollection;
  updateCollection: (id: string, draft: CollectionDraft) => void;
  deleteCollection: (id: string) => void;
}

const useWatchListStore = create<WatchListStore>()((set, get) => ({
  watchList: watchListStorage.getWatchList(),
  collections: watchListStorage.getCollections(),

  removeItem: (link) => {
    const id = localContentId(link);
    if (id) {
      useLocalContentStore.getState().hideFromLibrary(id);
      return;
    }
    const newWatchList = watchListStorage.removeFromWatchList(link);
    set({ watchList: newWatchList });
  },

  addItem: (item) => {
    const id = localContentId(item.link);
    if (id) {
      useLocalContentStore.getState().setCollections(id, item.collections || get().collections.slice(0, 1).map((c) => c.id));
      return;
    }
    const newWatchList = watchListStorage.addToWatchList(item);
    set({ watchList: newWatchList });
  },

  setItemCollections: (item, ids) => {
    const id = localContentId(item.link);
    if (id) {
      useLocalContentStore.getState().setCollections(id, ids);
      return;
    }
    set({ watchList: watchListStorage.setItemCollections(item, ids) });
  },

  removeFromCollection: (links, collectionId) => {
    const existingIds = new Set(get().collections.map((c) => c.id));
    const targets = new Set(links);
    for (const title of useLocalContentStore.getState().titles) {
      const item = { title: title.metadata?.title || title.name, poster: title.metadata?.poster || '', link: localContentLink(title.id), provider: 'local', collections: title.collections };
      if (!targets.has(item.link)) continue;
      useLocalContentStore.getState().setCollections(title.id, getItemCollectionIds(item as WatchList, existingIds).filter((id) => id !== collectionId));
    }
    let watchList = watchListStorage.getWatchList();
    for (const item of watchList) {
      if (!targets.has(item.link)) continue;
      const ids = getItemCollectionIds(item, existingIds).filter((id) => id !== collectionId);
      watchList = watchListStorage.setItemCollections(item, ids);
    }
    set({ watchList });
  },

  createCollection: (draft) => {
    const now = Date.now();
    const collection: LibraryCollection = {
      id: createCollectionId(),
      name: draft.name.trim(),
      icon: draft.icon,
      color: draft.color,
      createdAt: now,
      updatedAt: now,
    };
    set({ collections: watchListStorage.saveCollections([...watchListStorage.getCollections(), collection]) });
    return collection;
  },

  updateCollection: (id, draft) => {
    set({
      collections: watchListStorage.saveCollections(
        watchListStorage
          .getCollections()
          .map((c) =>
            c.id === id
              ? { ...c, name: draft.name.trim(), icon: draft.icon, color: draft.color, updatedAt: Date.now() }
              : c,
          ),
      ),
    });
  },

  deleteCollection: (id) => {
    set(watchListStorage.deleteCollection(id));
  },
}));

export default useWatchListStore;