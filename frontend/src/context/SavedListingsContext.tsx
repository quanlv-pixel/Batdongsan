'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useAuth } from '@/context/AuthContext';
import { apiClient } from '@/lib/api-client';

interface SavedListingsContextValue {
  savedIds: Set<string>;
  savedCount: number;
  isLoading: boolean;
  isAuthenticated: boolean;
  isSaved: (listingId: string) => boolean;
  isPending: (listingId: string) => boolean;
  toggleSave: (listingId: string) => Promise<boolean>;
}

const DEFAULT_CONTEXT_VALUE: SavedListingsContextValue = {
  savedIds: new Set<string>(),
  savedCount: 0,
  isLoading: false,
  isAuthenticated: false,
  isSaved: () => false,
  isPending: () => false,
  toggleSave: async () => false,
};

const SavedListingsContext =
  createContext<SavedListingsContextValue>(DEFAULT_CONTEXT_VALUE);

export function SavedListingsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isAuthenticated } = useAuth();
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set());
  const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set());
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);

  const canSaveListings =
    isAuthenticated &&
    Boolean(user) &&
    (user?.role === 'BUYER' || user?.role === 'AGENT');

  const activeUserId = canSaveListings ? (user?.id ?? null) : null;

  useEffect(() => {
    if (!activeUserId) {
      return;
    }

    let isMounted = true;

    apiClient
      .getSavedListingIds()
      .then((res) => {
        if (isMounted) {
          setSavedIds(new Set(Array.isArray(res?.listingIds) ? res.listingIds : []));
          setLoadedUserId(activeUserId);
        }
      })
      .catch(() => {
        if (isMounted) {
          setSavedIds(new Set());
          setLoadedUserId(activeUserId);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [activeUserId]);

  const effectiveSavedIds = useMemo(
    () => (activeUserId && loadedUserId === activeUserId ? savedIds : new Set<string>()),
    [activeUserId, loadedUserId, savedIds],
  );

  const effectiveLoading = Boolean(activeUserId && loadedUserId !== activeUserId);

  const isSaved = useCallback(
    (listingId: string) => effectiveSavedIds.has(listingId),
    [effectiveSavedIds],
  );

  const isPending = useCallback(
    (listingId: string) => pendingIds.has(listingId),
    [pendingIds],
  );

  const toggleSave = useCallback(
    async (listingId: string): Promise<boolean> => {
      if (!canSaveListings || pendingIds.has(listingId)) {
        return effectiveSavedIds.has(listingId);
      }

      const wasSaved = effectiveSavedIds.has(listingId);
      const nextSaved = !wasSaved;

      setPendingIds((prev) => {
        const next = new Set(prev);
        next.add(listingId);
        return next;
      });

      setLoadedUserId(activeUserId);
      setSavedIds((prev) => {
        const next = new Set(loadedUserId === activeUserId ? prev : []);
        if (nextSaved) {
          next.add(listingId);
        } else {
          next.delete(listingId);
        }
        return next;
      });

      try {
        if (nextSaved) {
          await apiClient.saveListing(listingId);
        } else {
          await apiClient.unsaveListing(listingId);
        }
        return nextSaved;
      } catch (error) {
        setSavedIds((prev) => {
          const rollback = new Set(loadedUserId === activeUserId ? prev : []);
          if (wasSaved) {
            rollback.add(listingId);
          } else {
            rollback.delete(listingId);
          }
          return rollback;
        });
        throw error;
      } finally {
        setPendingIds((prev) => {
          const next = new Set(prev);
          next.delete(listingId);
          return next;
        });
      }
    },
    [canSaveListings, activeUserId, loadedUserId, pendingIds, effectiveSavedIds],
  );

  const value = useMemo<SavedListingsContextValue>(
    () => ({
      savedIds: effectiveSavedIds,
      savedCount: effectiveSavedIds.size,
      isLoading: effectiveLoading,
      isAuthenticated: canSaveListings,
      isSaved,
      isPending,
      toggleSave,
    }),
    [effectiveSavedIds, effectiveLoading, canSaveListings, isSaved, isPending, toggleSave],
  );

  return (
    <SavedListingsContext.Provider value={value}>
      {children}
    </SavedListingsContext.Provider>
  );
}

export function useSavedListings(): SavedListingsContextValue {
  return useContext(SavedListingsContext);
}
