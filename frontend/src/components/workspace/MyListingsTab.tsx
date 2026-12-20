'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useDictionary, useLocalizedHref, useLocale } from '@/i18n';
import { apiClient } from '@/lib/api-client';
import { formatVndPrice, formatArea } from '@/lib/formatters';
import { localizeApiError } from '@/lib/i18n-errors';
import { BoostTier, ListingStatus, MyListingItem } from '@/types';
import { CreateListingModal } from './CreateListingModal';
import { GrantMlsModal } from './GrantMlsModal';

interface MyListingsTabProps {
  userRole?: string;
  locale?: string;
}

export function MyListingsTab({ userRole, locale: propLocale }: MyListingsTabProps) {
  const dict = useDictionary();
  const contextLocale = useLocale();
  const locale = propLocale || contextLocale;
  const localizeHref = useLocalizedHref();

  const [listings, setListings] = useState<MyListingItem[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [errorState, setErrorState] = useState<{
    err: unknown;
    fallbackKey: 'loadListingsFailed' | 'submitListingFailed';
  } | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const errorMessage = errorState
    ? localizeApiError(errorState.err, dict, dict.Errors[errorState.fallbackKey])
    : null;

  // Modal controls
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingListing, setEditingListing] = useState<MyListingItem | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [shareTargetListingId, setShareTargetListingId] = useState<string | undefined>();
  const [submittingListingId, setSubmittingListingId] = useState<string | null>(null);
  const [mutatingListingId, setMutatingListingId] = useState<string | null>(null);
  const [boostingListing, setBoostingListing] = useState<MyListingItem | null>(null);
  const [isBoosting, setIsBoosting] = useState(false);

  const handleSelectBoostTier = async (tier: BoostTier) => {
    if (!boostingListing) return;
    setIsBoosting(true);
    setActionNotice(null);
    setErrorState(null);
    try {
      const res = await apiClient.boostListing(boostingListing.id, tier);
      setListings((prev) =>
        prev.map((l) =>
          l.id === boostingListing.id
            ? {
                ...l,
                boostTier: res.boostTier,
                boostPriority: res.boostPriority,
                boostExpiresAt: res.boostExpiresAt,
              }
            : l,
        ),
      );
      setActionNotice(
        locale === 'en'
          ? `Boost package updated to ${tier}.`
          : `Đã kích hoạt gói đẩy tin ${tier === 'DIAMOND' ? 'Kim Cương (VIP)' : tier === 'SILVER' ? 'Bạc (Nổi bật)' : 'Thường (Miễn phí)'} thành công!`,
      );
      setBoostingListing(null);
    } catch (err: unknown) {
      setErrorState({ err, fallbackKey: 'submitListingFailed' });
    } finally {
      setIsBoosting(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        const res = await apiClient.getMyListings({
          status: selectedStatus && selectedStatus !== 'ALL' ? selectedStatus : undefined,
          limit: 50,
        });
        if (!ignore) {
          setListings(res.data || []);
          setIsLoading(false);
        }
      } catch (err: unknown) {
        if (!ignore) {
          setErrorState({ err, fallbackKey: 'loadListingsFailed' });
          setIsLoading(false);
        }
      }
    };
    void load();
    return () => {
      ignore = true;
    };
  }, [selectedStatus]);

  const handleSubmitForApproval = async (id: string) => {
    setSubmittingListingId(id);
    setActionNotice(null);
    setErrorState(null);
    try {
      await apiClient.submitListing(id);
      setActionNotice(dict.Workspace.myListings.submittedSuccess);
      // Optimistically update status to PENDING
      setListings((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, status: 'PENDING' as ListingStatus } : item,
        ),
      );
    } catch (err: unknown) {
      setErrorState({ err, fallbackKey: 'submitListingFailed' });
    } finally {
      setSubmittingListingId(null);
    }
  };

  const handleDeleteListing = async (item: MyListingItem) => {
    const confirmMsg =
      locale === 'en'
        ? `Delete "${item.title}" permanently?`
        : `Bạn có chắc chắn muốn xóa vĩnh viễn tin "${item.title}"?`;
    if (typeof window !== 'undefined' && !window.confirm(confirmMsg)) {
      return;
    }
    setMutatingListingId(item.id);
    setActionNotice(null);
    setErrorState(null);
    try {
      await apiClient.deleteListing(item.id);
      setActionNotice(
        locale === 'en' ? 'Listing deleted successfully.' : 'Đã xóa tin đăng thành công.',
      );
      setListings((prev) => prev.filter((l) => l.id !== item.id));
    } catch (err: unknown) {
      setErrorState({ err, fallbackKey: 'submitListingFailed' });
    } finally {
      setMutatingListingId(null);
    }
  };

  const handleArchiveListing = async (item: MyListingItem) => {
    const confirmMsg =
      locale === 'en'
        ? `Archive "${item.title}"? It will be hidden from public search and active MLS shares.`
        : `Bạn có chắc chắn muốn ẩn tin "${item.title}"? Tin sẽ ngừng hiển thị công khai và tắt các chia sẻ MLS đang hoạt động.`;
    if (typeof window !== 'undefined' && !window.confirm(confirmMsg)) {
      return;
    }
    setMutatingListingId(item.id);
    setActionNotice(null);
    setErrorState(null);
    try {
      await apiClient.archiveListing(item.id);
      setActionNotice(
        locale === 'en' ? 'Listing archived successfully.' : 'Đã ẩn tin đăng thành công.',
      );
      setListings((prev) =>
        prev.map((l) => (l.id === item.id ? { ...l, status: 'ARCHIVED' as ListingStatus } : l)),
      );
    } catch (err: unknown) {
      setErrorState({ err, fallbackKey: 'submitListingFailed' });
    } finally {
      setMutatingListingId(null);
    }
  };

  const getStatusBadge = (status: ListingStatus) => {
    switch (status) {
      case 'APPROVED':
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"
            data-testid="listing-status-badge"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            {dict.Workspace.myListings.statusApproved}
          </span>
        );
      case 'PENDING':
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200"
            data-testid="listing-status-badge"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
            {dict.Workspace.myListings.statusPending}
          </span>
        );
      case 'REJECTED':
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200"
            data-testid="listing-status-badge"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
            {dict.Workspace.myListings.statusRejected}
          </span>
        );
      case 'ARCHIVED':
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-neutral-100 text-neutral-600 border border-neutral-300"
            data-testid="listing-status-badge"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-neutral-500"></span>
            {locale === 'en' ? 'Archived' : 'Đã ẩn'}
          </span>
        );
      case 'DRAFT':
      default:
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200"
            data-testid="listing-status-badge"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
            {dict.Workspace.myListings.statusDraft}
          </span>
        );
    }
  };

  const approvedListings = listings.filter((l) => l.status === 'APPROVED');

  return (
    <div className="space-y-6" data-testid="my-listings-tab-container">
      {/* Tab Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-[#142B4A]">
            {dict.Workspace.myListings.heading}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {dict.Workspace.myListings.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCreateModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] text-white text-sm font-semibold transition-all shadow-sm active:scale-[0.99]"
          data-testid="create-listing-btn"
        >
          <span className="material-symbols-outlined text-lg">add_circle</span>
          <span>{dict.Workspace.myListings.createButton}</span>
        </button>
      </div>

      {/* Action Success / Error Notifications */}
      {actionNotice && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-[#0F766E] text-xs flex items-center justify-between gap-2"
          data-testid="listing-action-success"
        >
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-base">check_circle</span>
            <span>{actionNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-teal-700 hover:text-teal-900"
          >
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-2"
          data-testid="listing-action-error"
        >
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-base">error</span>
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorState(null)}
            className="text-rose-700 hover:text-rose-900"
          >
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      )}

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'ALL', label: dict.Workspace.myListings.statusAll },
          { key: 'DRAFT', label: dict.Workspace.myListings.statusDraft },
          { key: 'PENDING', label: dict.Workspace.myListings.statusPending },
          { key: 'APPROVED', label: dict.Workspace.myListings.statusApproved },
          { key: 'REJECTED', label: dict.Workspace.myListings.statusRejected },
          { key: 'ARCHIVED', label: locale === 'en' ? 'Archived' : 'Đã ẩn' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setSelectedStatus(tab.key)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              selectedStatus === tab.key
                ? 'bg-[#142B4A] text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
            data-testid={`status-filter-${tab.key.toLowerCase()}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Area */}
      {isLoading ? (
        <div className="p-12 text-center text-slate-400">
          <span className="material-symbols-outlined text-3xl animate-spin mb-2">
            progress_activity
          </span>
          <p className="text-xs">{dict.Errors.loadingListings}</p>
        </div>
      ) : listings.length === 0 ? (
        <div
          className="p-12 rounded-2xl border border-dashed border-slate-200 text-center bg-slate-50/50"
          data-testid="empty-listings-state"
        >
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <span className="material-symbols-outlined text-2xl">post_add</span>
          </div>
          <h3 className="text-sm font-bold text-[#142B4A]">
            {dict.Workspace.myListings.emptyTitle}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
            {dict.Workspace.myListings.emptyDescription}
          </p>
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#0D655E] transition-all"
          >
            <span className="material-symbols-outlined text-base">add</span>
            <span>{dict.Workspace.myListings.createButton}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4" data-testid="my-listings-list">
          {listings.map((item) => {
            const hasRejection =
              item.status === 'REJECTED' &&
              item.moderationLogs &&
              item.moderationLogs.length > 0 &&
              item.moderationLogs[0].reason;

            const canSubmit = item.status === 'DRAFT' || item.status === 'REJECTED';
            const isSubmitting = submittingListingId === item.id;

            return (
              <div
                key={item.id}
                className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-2xs hover:border-slate-300 transition-all space-y-3"
                data-testid={`my-listing-card-${item.id}`}
              >
                {/* Top Row: Thumbnail, Title, Badges & Price */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 flex-1 min-w-0">
                    {item.images && item.images.length > 0 && (
                      <div className="relative w-20 h-16 sm:w-24 sm:h-20 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.images[0].url}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                        {item.images.length > 1 && (
                          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-semibold">
                            +{item.images.length - 1}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {getStatusBadge(item.status)}
                      <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                        {item.transactionType === 'FOR_SALE' ? 'Mua bán' : 'Cho thuê'}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="text-[11px] text-slate-500">
                        {item.propertyType}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[#142B4A] hover:text-[#0F766E] transition-colors leading-snug">
                      {item.title}
                    </h3>

                    <p className="text-xs text-slate-500 flex items-center gap-1">
                      <span className="material-symbols-outlined text-sm text-slate-400">
                        location_on
                      </span>
                      <span>
                        {[item.ward, item.district, item.province]
                          .filter(Boolean)
                          .join(', ')}
                      </span>
                    </p>
                    </div>
                  </div>

                  {/* Price & Area Summary */}
                  <div className="text-left sm:text-right shrink-0">
                    <div className="text-base font-bold text-[#0F766E]">
                      {formatVndPrice(item.priceVnd, { locale: locale === 'en' ? 'en' : 'vi' })}
                      {item.rentalPeriod ? ` / ${item.rentalPeriod.toLowerCase()}` : ''}
                    </div>
                    <div className="text-xs text-slate-500 font-medium">
                      {formatArea(item.areaSqm, locale === 'en' ? 'en' : 'vi')}
                    </div>
                  </div>
                </div>

                {/* Rejection Alert Notice if applicable */}
                {hasRejection && (
                  <div
                    className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1"
                    data-testid="moderation-rejection-alert"
                  >
                    <div className="font-semibold flex items-center gap-1.5 text-rose-900">
                      <span className="material-symbols-outlined text-sm">warning</span>
                      <span>{dict.Workspace.myListings.rejectionReasonTitle}</span>
                    </div>
                    <p className="leading-relaxed pl-5">
                      {item.moderationLogs![0].reason}
                    </p>
                  </div>
                )}

                {/* Bottom Row: Actions & Timestamps */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-slate-400">
                    {dict.Workspace.myListings.updatedAt}{' '}
                    {new Date(item.updatedAt).toLocaleDateString(
                      locale === 'vi' ? 'vi-VN' : 'en-US',
                    )}
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* View Public Listing if Approved */}
                    {item.status === 'APPROVED' && (
                      <Link
                        href={localizeHref(`/bat-dong-san/${item.id}`)}
                        target="_blank"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 font-medium hover:bg-slate-50 hover:text-[#0F766E] transition-colors"
                        data-testid="view-public-listing-link"
                      >
                        <span className="material-symbols-outlined text-sm">visibility</span>
                        <span>{dict.Workspace.myListings.viewPublic}</span>
                      </Link>
                    )}

                    {/* Share MLS Button for Approved Listings (AGENT only) */}
                    {item.status === 'APPROVED' && userRole === 'AGENT' && (
                      <button
                        type="button"
                        onClick={() => {
                          setShareTargetListingId(item.id);
                          setIsShareModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-teal-200 bg-teal-50/50 text-[#0F766E] font-medium hover:bg-teal-50 transition-colors"
                        data-testid={`share-mls-btn-${item.id}`}
                      >
                        <span className="material-symbols-outlined text-sm">share</span>
                        <span>{dict.Workspace.myListings.shareMls}</span>
                      </button>
                    )}

                    {/* VIP Boost Button for Approved Listings */}
                    {item.status === 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() => setBoostingListing(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 font-semibold hover:bg-amber-100 transition-colors"
                        data-testid={`boost-listing-btn-${item.id}`}
                      >
                        <span className="material-symbols-outlined text-sm">workspace_premium</span>
                        <span>
                          {item.boostTier === 'DIAMOND'
                            ? 'VIP'
                            : item.boostTier === 'SILVER'
                              ? locale === 'en'
                                ? 'Featured'
                                : 'Nổi bật'
                              : locale === 'en'
                                ? 'Boost VIP'
                                : 'Đẩy tin VIP'}
                        </span>
                      </button>
                    )}

                    {/* Archive Button for Approved Listings */}
                    {item.status === 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() => handleArchiveListing(item)}
                        disabled={mutatingListingId === item.id}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50/60 text-amber-800 font-medium hover:bg-amber-100 transition-colors disabled:opacity-50"
                        data-testid={`archive-listing-btn-${item.id}`}
                      >
                        <span className="material-symbols-outlined text-sm">visibility_off</span>
                        <span>{locale === 'en' ? 'Archive' : 'Ẩn tin'}</span>
                      </button>
                    )}

                    {/* Delete Button for DRAFT or REJECTED Listings */}
                    {canSubmit && (
                      <button
                        type="button"
                        onClick={() => handleDeleteListing(item)}
                        disabled={mutatingListingId === item.id}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 font-medium hover:bg-rose-50 transition-colors disabled:opacity-50"
                        data-testid={`delete-listing-btn-${item.id}`}
                      >
                        <span className="material-symbols-outlined text-sm">delete</span>
                        <span>{locale === 'en' ? 'Delete' : 'Xóa'}</span>
                      </button>
                    )}

                    {/* Edit Button for DRAFT or REJECTED Listings */}
                    {canSubmit && (
                      <button
                        type="button"
                        onClick={() => setEditingListing(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 font-medium hover:bg-slate-50 hover:text-[#0F766E] transition-colors"
                        data-testid={`edit-listing-btn-${item.id}`}
                      >
                        <span className="material-symbols-outlined text-sm">edit</span>
                        <span>{dict.Workspace.myListings.edit}</span>
                      </button>
                    )}

                    {/* Submit for Approval Action */}
                    {canSubmit && (
                      <button
                        type="button"
                        onClick={() => handleSubmitForApproval(item.id)}
                        disabled={isSubmitting}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F766E] text-white font-semibold hover:bg-[#0D655E] transition-all shadow-2xs disabled:opacity-50"
                        data-testid={`submit-listing-btn-${item.id}`}
                      >
                        {isSubmitting ? (
                          <span className="material-symbols-outlined text-sm animate-spin">
                            progress_activity
                          </span>
                        ) : (
                          <span className="material-symbols-outlined text-sm">send</span>
                        )}
                        <span>
                          {isSubmitting
                            ? dict.Workspace.myListings.submitting
                            : dict.Workspace.myListings.submitForApproval}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Listing Modal */}
      <CreateListingModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={(created) => {
          setListings((prev) => [created, ...prev]);
          setActionNotice(dict.Workspace.myListings.createdSuccess);
        }}
      />

      {/* Edit Listing Modal */}
      {editingListing && (
        <CreateListingModal
          key={editingListing.id}
          isOpen={true}
          initialListing={editingListing}
          onClose={() => setEditingListing(null)}
          onSuccess={(updated) => {
            setListings((prev) =>
              prev.map((l) => (l.id === updated.id ? { ...l, ...updated } : l)),
            );
            setActionNotice(dict.Workspace.myListings.updatedSuccess);
          }}
        />
      )}

      {/* Grant MLS Share Modal (AGENT only) */}
      {userRole === 'AGENT' && isShareModalOpen && (
        <GrantMlsModal
          isOpen={isShareModalOpen}
          onClose={() => {
            setIsShareModalOpen(false);
            setShareTargetListingId(undefined);
          }}
          approvedListings={approvedListings}
          preselectedListingId={shareTargetListingId}
          onSuccess={() => {
            setActionNotice('Đã cấp quyền chia sẻ MLS thành công!');
          }}
        />
      )}

      {/* Simulated VIP Boost Packages Modal */}
      {boostingListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div
            role="dialog"
            aria-modal="true"
            data-testid="boost-packages-modal"
            className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-5"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#142B4A]">
                  {locale === 'en' ? 'Upgrade Listing Boost Package' : 'Chọn gói đẩy tin hiển thị'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 truncate max-w-md">
                  {boostingListing.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBoostingListing(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                {
                  tier: 'FREE' as BoostTier,
                  name: locale === 'en' ? 'Free Tier' : 'Gói Thường',
                  price: locale === 'en' ? '0 VND' : '0đ',
                  duration: locale === 'en' ? 'Permanent' : 'Vĩnh viễn',
                  desc: locale === 'en' ? 'Standard display order (priority 0).' : 'Hiển thị theo thứ tự chuẩn (mức ưu tiên 0).',
                  cls: 'border-slate-200 bg-slate-50/40',
                  btnCls: 'bg-slate-700 hover:bg-slate-800 text-white',
                },
                {
                  tier: 'SILVER' as BoostTier,
                  name: locale === 'en' ? 'Silver Boost' : 'Gói Bạc',
                  price: locale === 'en' ? '199,000 VND' : '199.000đ',
                  duration: locale === 'en' ? '7 days' : '7 ngày',
                  desc: locale === 'en' ? 'Featured badge, top group priority.' : 'Huy hiệu Nổi bật, ưu tiên nhóm Top 10.',
                  cls: 'border-indigo-200 bg-indigo-50/40',
                  btnCls: 'bg-indigo-600 hover:bg-indigo-700 text-white',
                },
                {
                  tier: 'DIAMOND' as BoostTier,
                  name: locale === 'en' ? 'Diamond VIP' : 'Gói Kim Cương',
                  price: locale === 'en' ? '499,000 VND' : '499.000đ',
                  duration: locale === 'en' ? '15 days' : '15 ngày',
                  desc: locale === 'en' ? 'VIP badge, highest On-Top placement.' : 'Huy hiệu VIP, ưu tiên On-Top hàng đầu.',
                  cls: 'border-amber-300 bg-amber-50/60',
                  btnCls: 'bg-amber-500 hover:bg-amber-600 text-white',
                },
              ].map((pkg) => {
                const isActive = (boostingListing.boostTier ?? 'FREE') === pkg.tier;
                return (
                  <div
                    key={pkg.tier}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${pkg.cls}`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-[#142B4A]">{pkg.name}</span>
                        {isActive && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                            {locale === 'en' ? 'Active' : 'Đang dùng'}
                          </span>
                        )}
                      </div>
                      <div className="text-lg font-extrabold text-[#0F766E]">{pkg.price}</div>
                      <div className="text-[11px] font-semibold text-slate-500">{pkg.duration}</div>
                      <p className="text-xs text-slate-600 leading-relaxed pt-1">{pkg.desc}</p>
                    </div>
                    <button
                      type="button"
                      disabled={isBoosting || isActive}
                      onClick={() => void handleSelectBoostTier(pkg.tier)}
                      data-testid={`select-boost-${pkg.tier.toLowerCase()}`}
                      className={`w-full py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 ${pkg.btnCls}`}
                    >
                      {isActive
                        ? locale === 'en'
                          ? 'Current plan'
                          : 'Đang kích hoạt'
                        : locale === 'en'
                          ? 'Activate (demo)'
                          : 'Kích hoạt (mô phỏng)'}
                    </button>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400">
              {locale === 'en'
                ? 'Note: Simulated package activation for demo purposes — no real payment is charged.'
                : 'Lưu ý: Chức năng nâng cấp gói mô phỏng phục vụ đồ án, không thu phí ngân hàng thật.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default MyListingsTab;

