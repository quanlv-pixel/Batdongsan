'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { ListingCard } from '@/components/home/ListingCard';
import { SearchPagination } from '@/components/search/SearchPagination';
import { AppLocale } from '@/i18n/routing';
import { PublicListingSummary, PublicListingsQuery } from '@/types';

const GUEST_VISIBLE_LIMIT = 8;

interface SearchResultsListClientProps {
  listings: PublicListingSummary[];
  page: number;
  total: number;
  totalPages: number;
  currentQuery: PublicListingsQuery;
  locale: AppLocale;
}

export function SearchResultsListClient({
  listings,
  page,
  total,
  totalPages,
  currentQuery,
  locale,
}: SearchResultsListClientProps) {
  const { isAuthenticated } = useAuth();
  const isEn = locale === 'en';

  const shouldGate =
    !isAuthenticated && (page > 1 || listings.length > GUEST_VISIBLE_LIMIT || total > GUEST_VISIBLE_LIMIT);

  const visibleListings = shouldGate
    ? page === 1
      ? listings.slice(0, GUEST_VISIBLE_LIMIT)
      : []
    : listings;
  const teaserListings = shouldGate
    ? page === 1
      ? listings.slice(GUEST_VISIBLE_LIMIT, GUEST_VISIBLE_LIMIT + 2)
      : listings.slice(0, 2)
    : [];

  const returnTo = encodeURIComponent(`/${locale}/bat-dong-san`);

  return (
    <>
      {visibleListings.length > 0 && (
        <div data-testid="search-results-list" className="space-y-4">
          {visibleListings.map((item, idx) => (
            <ListingCard
              key={item.id}
              listing={item}
              variant="horizontal"
              priority={idx === 0}
            />
          ))}
        </div>
      )}

      {shouldGate ? (
        <div className="relative mt-6" data-testid="guest-search-gate">
          {teaserListings.length > 0 && (
            <div
              aria-hidden="true"
              className="space-y-4 blur-[3px] pointer-events-none select-none opacity-55"
            >
              {teaserListings.map((item) => (
                <ListingCard key={item.id} listing={item} variant="horizontal" />
              ))}
            </div>
          )}

          <div
            className={`${
              teaserListings.length > 0
                ? 'absolute inset-0 flex items-center justify-center p-4'
                : 'py-8'
            }`}
          >
            <div className="max-w-lg w-full bg-white/95 backdrop-blur-md border border-teal-200 rounded-2xl p-6 text-center shadow-lg space-y-3">
              <div className="w-11 h-11 rounded-full bg-teal-50 text-[#0F766E] flex items-center justify-center mx-auto">
                <span className="material-symbols-outlined text-2xl">lock_open</span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[#142B4A]">
                {isEn
                  ? `Sign in free to view all ${total}+ properties`
                  : `Đăng nhập miễn phí để xem toàn bộ ${total}+ bất động sản`}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {isEn
                  ? 'Guests can browse the first 8 featured results. Create a free account to unlock full search, pagination, and save favorites.'
                  : 'Khách vãng lai được xem trước 8 bất động sản nổi bật. Đăng nhập hoặc tạo tài khoản miễn phí để mở khóa toàn bộ danh sách, phân trang và lưu tin yêu thích.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <Link
                  href={`/${locale}/login?returnTo=${returnTo}`}
                  className="px-5 py-2.5 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs sm:text-sm font-semibold transition-colors shadow-sm"
                >
                  {isEn ? 'Sign in now' : 'Đăng nhập ngay'}
                </Link>
                <Link
                  href={`/${locale}/register?returnTo=${returnTo}`}
                  className="px-5 py-2.5 rounded-lg border border-slate-300 bg-white hover:border-[#0F766E] hover:text-[#0F766E] text-[#142B4A] text-xs sm:text-sm font-semibold transition-colors"
                >
                  {isEn ? 'Create free account' : 'Đăng ký miễn phí'}
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <SearchPagination page={page} totalPages={totalPages} currentQuery={currentQuery} />
      )}
    </>
  );
}
