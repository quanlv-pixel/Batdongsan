'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useSavedListings } from '@/context/SavedListingsContext';
import { useDictionary, useLocalizedHref } from '@/i18n';

interface SaveListingButtonProps {
  listingId: string;
  variant?: 'icon' | 'pill';
  className?: string;
}

export function SaveListingButton({
  listingId,
  variant = 'icon',
  className = '',
}: SaveListingButtonProps) {
  const dict = useDictionary();
  const localizeHref = useLocalizedHref();
  const { user, isAuthenticated: authIsAuthenticated } = useAuth();
  const { isAuthenticated, isSaved, isPending, toggleSave } = useSavedListings();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (
    authIsAuthenticated &&
    user &&
    user.role !== 'BUYER' &&
    user.role !== 'AGENT'
  ) {
    return null;
  }

  const saved = isSaved(listingId);
  const pending = isPending(listingId);
  const label = saved
    ? dict.PropertyDetail.actions.saved
    : dict.PropertyDetail.actions.save;
  const ariaLabel = !isAuthenticated
    ? dict.PropertyDetail.actions.loginToSave
    : saved
      ? dict.PropertyDetail.actions.unsave
      : dict.PropertyDetail.actions.save;

  const loginHref = localizeHref(
    `/login?returnUrl=${encodeURIComponent(`/bat-dong-san/${listingId}`)}`,
  );

  const handleToggle = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setErrorMsg(null);
    try {
      await toggleSave(listingId);
    } catch {
      setErrorMsg(dict.PropertyDetail.actions.saveError);
    }
  };

  if (!isAuthenticated) {
    if (variant === 'pill') {
      return (
        <Link
          href={loginHref}
          data-testid={`save-listing-btn-${listingId}`}
          aria-label={ariaLabel}
          title={dict.PropertyDetail.actions.loginToSave}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-[#0F766E] hover:text-[#0F766E] text-xs font-medium transition-colors ${className}`}
        >
          <span className="material-symbols-outlined text-base">
            favorite_border
          </span>
          <span>{dict.PropertyDetail.actions.save}</span>
        </Link>
      );
    }

    return (
      <Link
        href={loginHref}
        data-testid={`save-listing-btn-${listingId}`}
        aria-label={ariaLabel}
        title={dict.PropertyDetail.actions.loginToSave}
        onClick={(e) => e.stopPropagation()}
        className={`w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#475569] hover:text-rose-600 backdrop-blur-sm shadow-sm flex items-center justify-center transition-colors ${className}`}
      >
        <span className="material-symbols-outlined text-lg leading-none">
          favorite_border
        </span>
      </Link>
    );
  }

  if (variant === 'pill') {
    return (
      <div className="inline-flex flex-col items-end">
        <button
          type="button"
          data-testid={`save-listing-btn-${listingId}`}
          onClick={handleToggle}
          disabled={pending}
          aria-pressed={saved}
          aria-label={ariaLabel}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer disabled:opacity-60 ${
            saved
              ? 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100'
              : 'border-slate-200 bg-white text-slate-700 hover:border-[#0F766E] hover:text-[#0F766E]'
          } ${className}`}
        >
          <span className="material-symbols-outlined text-base">
            {saved ? 'favorite' : 'favorite_border'}
          </span>
          <span>{pending ? dict.PropertyDetail.actions.saving : label}</span>
        </button>
        {errorMsg && (
          <span role="alert" className="text-[11px] text-red-600 mt-1">
            {errorMsg}
          </span>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      data-testid={`save-listing-btn-${listingId}`}
      onClick={handleToggle}
      disabled={pending}
      aria-pressed={saved}
      aria-label={ariaLabel}
      title={ariaLabel}
      className={`w-8 h-8 rounded-full backdrop-blur-sm shadow-sm flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60 ${
        saved
          ? 'bg-rose-50/95 text-rose-600 hover:bg-rose-100'
          : 'bg-white/90 text-[#475569] hover:bg-white hover:text-rose-600'
      } ${className}`}
    >
      <span className="material-symbols-outlined text-lg leading-none">
        {saved ? 'favorite' : 'favorite_border'}
      </span>
    </button>
  );
}
