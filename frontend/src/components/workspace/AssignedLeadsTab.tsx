'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useDictionary, useLocalizedHref, useLocale } from '@/i18n';
import { apiClient } from '@/lib/api-client';
import { formatVndPrice } from '@/lib/formatters';
import { localizeApiError } from '@/lib/i18n-errors';
import {
  AssignedLeadItem,
  ContactRequestStatus,
  FinancialReadiness,
  LeadRating,
  UrgencyLevel,
} from '@/types';

interface AssignedLeadsTabProps {
  locale?: string;
}

export function AssignedLeadsTab({ locale: propLocale }: AssignedLeadsTabProps = {}) {
  const dict = useDictionary();
  const contextLocale = useLocale();
  const locale = propLocale || contextLocale;
  const localizeHref = useLocalizedHref();

  const [leads, setLeads] = useState<AssignedLeadItem[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [leadRatingFilter, setLeadRatingFilter] = useState<'ALL' | LeadRating>('ALL');
  const [sortBy, setSortBy] = useState<'score' | 'newest'>('score');
  const [isLoading, setIsLoading] = useState(true);
  const [errorState, setErrorState] = useState<{
    err: unknown;
    fallbackKey: 'loadLeadsFailed' | 'updateLeadStatusFailed';
  } | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const errorMessage = errorState
    ? localizeApiError(errorState.err, dict, dict.Errors[errorState.fallbackKey])
    : null;

  // Reject dialog state
  const [rejectingLeadId, setRejectingLeadId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [leadNotes, setLeadNotes] = useState<Record<string, string>>({});
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        const res = await apiClient.getAssignedContactRequests({
          status: selectedStatus && selectedStatus !== 'ALL' ? selectedStatus : undefined,
          leadRating: leadRatingFilter === 'ALL' ? undefined : leadRatingFilter,
          sortBy,
          limit: 50,
        });
        if (!ignore) {
          setLeads(res.data || []);
          setIsLoading(false);
        }
      } catch (err: unknown) {
        if (!ignore) {
          setErrorState({ err, fallbackKey: 'loadLeadsFailed' });
          setIsLoading(false);
        }
      }
    };
    void load();
    return () => {
      ignore = true;
    };
  }, [selectedStatus, leadRatingFilter, sortBy]);

  const handleUpdateStatus = async (
    id: string,
    status: ContactRequestStatus,
    note?: string,
  ) => {
    setIsProcessing(true);
    setErrorState(null);
    setSuccessNotice(null);
    try {
      await apiClient.updateContactRequestStatus(id, status, note);
      setSuccessNotice(dict.Workspace.leads.statusUpdated);
      // Optimistically update status
      setLeads((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status } : item)),
      );
      setRejectingLeadId(null);
      setRejectReason('');
    } catch (err: unknown) {
      setErrorState({ err, fallbackKey: 'updateLeadStatusFailed' });
    } finally {
      setIsProcessing(false);
    }
  };

  const getLeadRatingBadge = (rating?: LeadRating, score?: number) => {
    if (!rating && score === undefined) return null;
    const resolvedRating: LeadRating = rating ?? 'C';
    const styles: Record<LeadRating, string> = {
      S: 'bg-rose-50 text-rose-800 border-rose-300',
      A: 'bg-amber-50 text-amber-800 border-amber-300',
      B: 'bg-sky-50 text-sky-800 border-sky-300',
      C: 'bg-slate-100 text-slate-700 border-slate-300',
    };
    const tierLabel = locale === 'en' ? 'Tier' : 'Hạng';
    return (
      <span
        data-testid={`lead-rating-badge-${resolvedRating}`}
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${styles[resolvedRating]}`}
      >
        {tierLabel} {resolvedRating}
        {score !== undefined ? ` · ${score}/100` : ''}
      </span>
    );
  };

  const getFinancialLabel = (value?: FinancialReadiness | null) => {
    if (!value) return null;
    const map: Record<FinancialReadiness, string> = {
      CASH_READY: locale === 'en' ? 'Cash ready' : 'Tiền mặt sẵn có',
      PRE_APPROVED_LOAN: locale === 'en' ? 'Pre-approved loan' : 'Đã duyệt vay',
      EXPLORING_LOAN: locale === 'en' ? 'Exploring loan' : 'Tìm hiểu vay',
      UNKNOWN: locale === 'en' ? 'Unknown' : 'Chưa xác định',
    };
    return map[value] ?? null;
  };

  const getUrgencyLabel = (value?: UrgencyLevel | null) => {
    if (!value) return null;
    const map: Record<UrgencyLevel, string> = {
      WITHIN_30_DAYS: locale === 'en' ? 'Within 30 days' : 'Trong 30 ngày',
      ONE_TO_THREE_MONTHS: locale === 'en' ? '1–3 months' : '1–3 tháng',
      THREE_TO_SIX_MONTHS: locale === 'en' ? '3–6 months' : '3–6 tháng',
      BROWSING: locale === 'en' ? 'Browsing' : 'Tham khảo',
    };
    return map[value] ?? null;
  };

  const getStatusBadge = (status: ContactRequestStatus) => {
    switch (status) {
      case 'NEW':
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200"
            data-testid="lead-status-badge"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
            {dict.Workspace.leads.statusNew}
          </span>
        );
      case 'COMPLETED':
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"
            data-testid="lead-status-badge"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            {dict.Workspace.leads.filterCompleted}
          </span>
        );
      case 'REJECTED':
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200"
            data-testid="lead-status-badge"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
            {dict.Workspace.leads.filterRejected}
          </span>
        );
      case 'IN_PROGRESS':
      default:
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200"
            data-testid="lead-status-badge"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span>
            {dict.Workspace.leads.filterInProgress}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6" data-testid="assigned-leads-tab-container">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-[#142B4A]">
            {dict.Workspace.leads.heading}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {dict.Workspace.leads.subtitle}
          </p>
        </div>
      </div>

      {/* Notifications */}
      {successNotice && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-[#0F766E] text-xs flex items-center justify-between gap-2"
          data-testid="lead-action-success"
        >
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-base">check_circle</span>
            <span>{successNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessNotice(null)}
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
          data-testid="lead-action-error"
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

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: 'ALL', label: dict.Workspace.leads.filterAll },
            { key: 'IN_PROGRESS', label: dict.Workspace.leads.filterInProgress },
            { key: 'COMPLETED', label: dict.Workspace.leads.filterCompleted },
            { key: 'REJECTED', label: dict.Workspace.leads.filterRejected },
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
              data-testid={`lead-filter-${tab.key.toLowerCase()}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            data-testid="lead-rating-filter"
            value={leadRatingFilter}
            onChange={(e) => setLeadRatingFilter(e.target.value as 'ALL' | LeadRating)}
            className="text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30"
          >
            <option value="ALL">{locale === 'en' ? 'All tiers' : 'Tất cả hạng'}</option>
            <option value="S">{locale === 'en' ? 'Tier S (≥85)' : 'Hạng S (≥85)'}</option>
            <option value="A">{locale === 'en' ? 'Tier A (65–84)' : 'Hạng A (65–84)'}</option>
            <option value="B">{locale === 'en' ? 'Tier B (40–64)' : 'Hạng B (40–64)'}</option>
            <option value="C">{locale === 'en' ? 'Tier C (<40)' : 'Hạng C (<40)'}</option>
          </select>

          <select
            data-testid="lead-sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'score' | 'newest')}
            className="text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30"
          >
            <option value="score">{locale === 'en' ? 'Highest score' : 'Điểm cao nhất'}</option>
            <option value="newest">{locale === 'en' ? 'Newest' : 'Mới nhất'}</option>
          </select>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="p-12 text-center text-slate-400">
          <span className="material-symbols-outlined text-3xl animate-spin mb-2">
            progress_activity
          </span>
          <p className="text-xs">{dict.Errors.loadingLeads}</p>
        </div>
      ) : leads.length === 0 ? (
        <div
          className="p-12 rounded-2xl border border-dashed border-slate-200 text-center bg-slate-50/50"
          data-testid="empty-leads-state"
        >
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <span className="material-symbols-outlined text-2xl">support_agent</span>
          </div>
          <h3 className="text-sm font-bold text-[#142B4A]">
            {dict.Workspace.leads.emptyTitle}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
            {dict.Workspace.leads.emptyDescription}
          </p>
        </div>
      ) : (
        <div className="space-y-4" data-testid="assigned-leads-list">
          {leads.map((item) => {
            const isTerminal =
              item.status === 'COMPLETED' || item.status === 'REJECTED';
            const isRejecting = rejectingLeadId === item.id;

            return (
              <div
                key={item.id}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs hover:border-slate-300 transition-all space-y-4"
                data-testid={`assigned-lead-card-${item.id}`}
              >
                {/* Header: Status, ID & Date */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {getStatusBadge(item.status)}
                    {getLeadRatingBadge(item.leadRating, item.leadScore)}
                    <span className="text-xs font-mono text-slate-400">
                      #{item.id}
                    </span>
                  </div>
                  <span className="text-xs text-slate-400">
                    {new Date(item.createdAt).toLocaleDateString(
                      locale === 'vi' ? 'vi-VN' : 'en-US',
                      {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      },
                    )}
                  </span>
                </div>

                {/* Client Info & Consent Verification */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Left: Buyer Contact Details */}
                  <div className="space-y-2 p-3.5 rounded-xl bg-slate-50/70 border border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#142B4A]">
                        {item.buyer.fullName}
                      </span>
                      {item.contactConsent ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <span className="material-symbols-outlined text-xs">verified</span>
                          {dict.Workspace.leads.consentGranted}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                          <span className="material-symbols-outlined text-xs">privacy_tip</span>
                          {dict.Workspace.leads.consentDenied}
                        </span>
                      )}
                    </div>

                    {item.contactConsent ? (
                      <div className="space-y-1 text-xs text-slate-600">
                        {item.buyer.phone && (
                          <div className="flex items-center gap-2" data-testid="lead-phone">
                            <span className="material-symbols-outlined text-sm text-[#0F766E]">
                              call
                            </span>
                            <a
                              href={`tel:${item.buyer.phone}`}
                              className="font-medium text-[#0F766E] hover:underline"
                            >
                              {item.buyer.phone}
                            </a>
                          </div>
                        )}
                        {item.buyer.email && (
                          <div className="flex items-center gap-2" data-testid="lead-email">
                            <span className="material-symbols-outlined text-sm text-[#0F766E]">
                              mail
                            </span>
                            <a
                              href={`mailto:${item.buyer.email}`}
                              className="hover:underline"
                            >
                              {item.buyer.email}
                            </a>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 italic">
                        {dict.Workspace.leads.consentDenied}
                      </p>
                    )}

                    {(item.financialReadiness || item.urgencyLevel) && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {item.financialReadiness && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {getFinancialLabel(item.financialReadiness)}
                          </span>
                        )}
                        {item.urgencyLevel && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                            {getUrgencyLabel(item.urgencyLevel)}
                          </span>
                        )}
                      </div>
                    )}

                    {item.message && (
                      <div className="pt-2 border-t border-slate-200/60 text-xs">
                        <span className="font-semibold text-slate-700 block mb-0.5">
                          {dict.Workspace.leads.message}
                        </span>
                        <p className="text-slate-600 italic bg-white p-2.5 rounded-lg border border-slate-100 leading-relaxed">
                          &ldquo;{item.message}&rdquo;
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Right: Associated Listing */}
                  {item.listing && (
                    <div className="space-y-2 p-3.5 rounded-xl bg-slate-50/70 border border-slate-100 flex flex-col justify-between">
                      <div>
                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                          {dict.Workspace.leads.interestedListing}
                        </span>
                        <Link
                          href={localizeHref(`/bat-dong-san/${item.listing.id}`)}
                          target="_blank"
                          className="text-xs font-bold text-[#142B4A] hover:text-[#0F766E] transition-colors line-clamp-2"
                        >
                          {item.listing.title}
                        </Link>
                        <div className="flex items-center gap-2 mt-2 text-xs font-semibold text-[#0F766E]">
                          <span>{formatVndPrice(item.listing.priceVnd, { locale: locale === 'en' ? 'en' : 'vi' })}</span>
                          <span className="text-slate-300">•</span>
                          <span className="text-slate-500 font-normal">
                            {[item.listing.district, item.listing.province]
                              .filter(Boolean)
                              .join(', ')}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-200/60 text-right">
                        <Link
                          href={localizeHref(`/bat-dong-san/${item.listing.id}`)}
                          target="_blank"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline"
                        >
                          <span>{dict.Errors.viewListing}</span>
                          <span className="material-symbols-outlined text-xs">
                            arrow_outward
                          </span>
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                {/* Actions Bar for IN_PROGRESS Leads */}
                {!isTerminal && (
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2.5">
                    {isRejecting ? (
                      <div className="w-full flex flex-col sm:flex-row items-center gap-2 bg-rose-50/60 p-3 rounded-xl border border-rose-100">
                        <input
                          type="text"
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder={dict.Workspace.leads.rejectPlaceholder}
                          className="w-full sm:flex-1 px-3 py-1.5 rounded-lg border border-rose-200 text-xs text-slate-800 bg-white focus:outline-none focus:border-rose-400"
                          data-testid="reject-reason-input"
                        />
                        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingLeadId(null);
                              setRejectReason('');
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50"
                          >
                            {dict.Workspace.leads.cancel}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateStatus(item.id, 'REJECTED', rejectReason)
                            }
                            disabled={isProcessing}
                            className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 shadow-2xs disabled:opacity-50"
                            data-testid={`confirm-reject-lead-btn-${item.id}`}
                          >
                            {dict.Workspace.leads.confirm}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <input
                          type="text"
                          value={leadNotes[item.id] ?? ''}
                          onChange={(e) =>
                            setLeadNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          placeholder={
                            locale === 'en'
                              ? 'Optional follow-up note...'
                              : 'Ghi chú chăm sóc khách (tùy chọn)...'
                          }
                          className="w-full sm:flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:border-[#0F766E]"
                          data-testid={`lead-note-input-${item.id}`}
                        />
                        {item.status === 'NEW' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateStatus(
                                item.id,
                                'IN_PROGRESS',
                                leadNotes[item.id]?.trim() || undefined,
                              )
                            }
                            disabled={isProcessing}
                            className="px-3.5 py-1.5 rounded-lg border border-teal-200 bg-teal-50/70 text-[#0F766E] text-xs font-semibold hover:bg-teal-100 transition-colors disabled:opacity-50 flex items-center gap-1.5"
                            data-testid={`start-lead-btn-${item.id}`}
                          >
                            <span className="material-symbols-outlined text-sm">
                              play_arrow
                            </span>
                            <span>{dict.Workspace.leads.actionStartProcessing}</span>
                          </button>
                        )}
                        {item.status === 'IN_PROGRESS' && (
                          <>
                            <button
                              type="button"
                              onClick={() => setRejectingLeadId(item.id)}
                              className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-rose-600 text-xs font-semibold hover:bg-rose-50 hover:border-rose-200 transition-colors"
                              data-testid={`reject-lead-btn-${item.id}`}
                            >
                              {dict.Workspace.leads.actionReject}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateStatus(
                                  item.id,
                                  'COMPLETED',
                                  leadNotes[item.id]?.trim() || undefined,
                                )
                              }
                              disabled={isProcessing}
                              className="px-4 py-1.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#0D655E] transition-all shadow-2xs disabled:opacity-50 flex items-center gap-1.5"
                              data-testid={`complete-lead-btn-${item.id}`}
                            >
                              <span className="material-symbols-outlined text-sm">
                                check_circle
                              </span>
                              <span>{dict.Workspace.leads.actionComplete}</span>
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default AssignedLeadsTab;

