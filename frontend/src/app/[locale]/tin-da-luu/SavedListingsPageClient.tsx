'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Navbar } from '@/components/common/Navbar';
import { Footer } from '@/components/common/Footer';
import { ListingCard } from '@/components/home/ListingCard';
import { useAuth } from '@/context/AuthContext';
import { useSavedListings } from '@/context/SavedListingsContext';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useDictionary, useLocalizedHref } from '@/i18n';
import { PaginationMeta, SavedListingItem } from '@/types';

export function SavedListingsPageClient() {
  const dict = useDictionary();
  const localizeHref = useLocalizedHref();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { savedIds, savedCount, isLoading: savedIdsLoading } = useSavedListings();

  const [items, setItems] = useState<SavedListingItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 12,
    totalPages: 0,
  });
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadSavedListings = useCallback(async (targetPage: number) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.getSavedListings({
        page: targetPage,
        limit: 12,
      });
      setItems(Array.isArray(res.data) ? res.data : []);
      setMeta(
        res.meta ?? {
          total: res.data?.length ?? 0,
          page: targetPage,
          limit: 12,
          totalPages: 1,
        },
      );
    } catch (err) {
      if (err instanceof ApiClientError && err.statusCode === 401) {
        setItems([]);
      } else {
        setErrorMsg(
          err instanceof Error && err.message
            ? err.message
            : dict.SavedListings.errorTitle,
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [dict.SavedListings.errorTitle]);

  useEffect(() => {
    if (authLoading || !isAuthenticated) {
      return;
    }
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        void loadSavedListings(page);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [authLoading, isAuthenticated, page, loadSavedListings]);

  // Keep visible list synchronized when user unsaves a card from this page
  const visibleItems = isAuthenticated
    ? items.filter((item) => savedIds.has(item.listing.id))
    : [];

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#F8FAFC] text-[#142B4A]">
      <Navbar />

      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 border-b border-[#E2E8F0]">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#142B4A]">
              {dict.SavedListings.title}
            </h1>
            <p className="text-sm text-[#475569] mt-1">
              {dict.SavedListings.subtitle}
            </p>
          </div>
          {isAuthenticated && !authLoading && (
            <span
              data-testid="saved-listings-count"
              className="inline-flex items-center px-3 py-1 rounded-full bg-white border border-[#CBD5E1] text-xs font-semibold text-[#142B4A] w-fit"
            >
              {dict.SavedListings.count.replace(
                '{total}',
                String(
                  meta.totalPages <= 1
                    ? visibleItems.length
                    : savedCount || visibleItems.length,
                ),
              )}
            </span>
          )}
        </div>

        {/* Loading state */}
        {(authLoading || isLoading || savedIdsLoading) && (
          <div
            data-testid="saved-listings-skeleton"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-lg border border-[#E2E8F0] overflow-hidden shadow-sm animate-pulse"
              >
                <div className="w-full h-56 bg-slate-200" />
                <div className="p-5 space-y-3">
                  <div className="h-6 bg-slate-200 rounded w-1/3" />
                  <div className="h-4 bg-slate-200 rounded w-5/6" />
                  <div className="h-4 bg-slate-200 rounded w-2/3" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Unauthenticated state */}
        {!authLoading && !isAuthenticated && (
          <div
            data-testid="saved-listings-unauthenticated"
            className="bg-white rounded-xl border border-[#E2E8F0] p-10 text-center max-w-xl mx-auto shadow-sm"
          >
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center mx-auto mb-3">
              <span className="material-symbols-outlined text-2xl">favorite</span>
            </div>
            <h2 className="text-lg font-bold text-[#142B4A] mb-1">
              {dict.SavedListings.unauthenticatedTitle}
            </h2>
            <p className="text-sm text-[#475569] mb-5">
              {dict.SavedListings.unauthenticatedDescription}
            </p>
            <Link
              href={localizeHref('/login?returnUrl=/tin-da-luu')}
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] text-white text-sm font-semibold transition-colors"
            >
              {dict.SavedListings.loginButton}
            </Link>
          </div>
        )}

        {/* Error state */}
        {!authLoading && isAuthenticated && !isLoading && !savedIdsLoading && errorMsg && (
          <div
            role="alert"
            className="bg-white rounded-xl border border-red-200 p-8 text-center max-w-xl mx-auto shadow-sm"
          >
            <p className="text-base font-bold text-[#142B4A] mb-1">
              {dict.SavedListings.errorTitle}
            </p>
            <p className="text-sm text-[#475569] mb-4">{errorMsg}</p>
            <button
              type="button"
              onClick={() => loadSavedListings(page)}
              className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#0D655E] transition-colors cursor-pointer"
            >
              {dict.SavedListings.retryButton}
            </button>
          </div>
        )}

        {/* Empty state */}
        {!authLoading &&
          isAuthenticated &&
          !isLoading &&
          !savedIdsLoading &&
          !errorMsg &&
          visibleItems.length === 0 && (
            <div
              data-testid="saved-listings-empty"
              className="bg-white rounded-xl border border-[#E2E8F0] p-10 text-center max-w-xl mx-auto shadow-sm"
            >
              <div className="w-12 h-12 rounded-full bg-slate-100 text-[#0F766E] flex items-center justify-center mx-auto mb-3">
                <span className="material-symbols-outlined text-2xl">
                  favorite_border
                </span>
              </div>
              <h2 className="text-lg font-bold text-[#142B4A] mb-1">
                {dict.SavedListings.emptyTitle}
              </h2>
              <p className="text-sm text-[#475569] mb-5">
                {dict.SavedListings.emptyDescription}
              </p>
              <Link
                href={localizeHref('/bat-dong-san')}
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] text-white text-sm font-semibold transition-colors"
              >
                {dict.SavedListings.exploreButton}
              </Link>
            </div>
          )}

        {/* Populated grid */}
        {!authLoading &&
          isAuthenticated &&
          !isLoading &&
          !savedIdsLoading &&
          !errorMsg &&
          visibleItems.length > 0 && (
            <>
              <div
                data-testid="saved-listings-grid"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
              >
                {visibleItems.map((item, idx) => (
                  <ListingCard
                    key={item.id}
                    listing={item.listing}
                    priority={idx < 3}
                  />
                ))}
              </div>

              {meta.totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-3.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-medium text-[#475569] disabled:opacity-50 cursor-pointer"
                  >
                    {dict.SearchResults.pagination.previous}
                  </button>
                  <span className="text-xs font-medium text-[#475569] px-2">
                    {dict.SearchResults.pagination.pageInfo
                      .replace('{page}', String(page))
                      .replace('{totalPages}', String(meta.totalPages))}
                  </span>
                  <button
                    type="button"
                    disabled={page >= meta.totalPages}
                    onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                    className="px-3.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-medium text-[#475569] disabled:opacity-50 cursor-pointer"
                  >
                    {dict.SearchResults.pagination.next}
                  </button>
                </div>
              )}
            </>
          )}
      </main>

      <Footer />
    </div>
  );
}
