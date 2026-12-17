'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useDictionary } from '@/i18n';
import { apiClient } from '@/lib/api-client';
import { localizeApiError } from '@/lib/i18n-errors';
import {
  ListingMlsShareHistoryItem,
  MlsAgentOption,
  MlsSharePermission,
  MyListingItem,
  ReceivedMlsShareItem,
} from '@/types';

interface GrantMlsModalProps {
  isOpen: boolean;
  onClose: () => void;
  approvedListings?: MyListingItem[];
  preselectedListingId?: string;
  onSuccess?: (newShare?: ReceivedMlsShareItem) => void;
  locale?: string;
}

export function GrantMlsModal({
  isOpen,
  onClose,
  approvedListings,
  preselectedListingId,
  onSuccess,
}: GrantMlsModalProps) {
  const dict = useDictionary();

  const [fetchedListings, setFetchedListings] = useState<MyListingItem[]>([]);
  const [isLoadingListings, setIsLoadingListings] = useState(false);

  const [agents, setAgents] = useState<MlsAgentOption[]>([]);
  const [isLoadingAgents, setIsLoadingAgents] = useState(false);
  const [useManualRecipient, setUseManualRecipient] = useState(false);

  const [selectedListingId, setSelectedListingId] = useState('');
  const [recipientId, setRecipientId] = useState('');
  const [permission, setPermission] = useState<MlsSharePermission>('VIEW');
  const [expiresAt, setExpiresAt] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [activeShares, setActiveShares] = useState<ListingMlsShareHistoryItem[]>([]);
  const [isLoadingShares, setIsLoadingShares] = useState(false);
  const [revokingShareId, setRevokingShareId] = useState<string | null>(null);

  const hasPassedListings = approvedListings !== undefined;
  const availableListings = useMemo(
    () => (hasPassedListings ? approvedListings : fetchedListings),
    [hasPassedListings, approvedListings, fetchedListings],
  );

  // Derive active listingId so preselectedListingId / newly loaded listings always sync cleanly
  const effectiveListingId = useMemo(() => {
    if (selectedListingId && availableListings.some((l) => l.id === selectedListingId)) {
      return selectedListingId;
    }
    if (preselectedListingId && availableListings.some((l) => l.id === preselectedListingId)) {
      return preselectedListingId;
    }
    return availableListings[0]?.id || '';
  }, [selectedListingId, preselectedListingId, availableListings]);

  // Fetch eligible active agents (and approved listings when not passed by parent) whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    let ignore = false;

    const loadModalData = async () => {
      setErrorMessage(null);
      setIsLoadingAgents(true);

      const agentsPromise = apiClient
        .getEligibleMlsAgents()
        .then((list) => {
          if (!ignore) {
            const safeList = Array.isArray(list) ? list : [];
            setAgents(safeList);
            setRecipientId((prev) => {
              if (prev) return prev;
              return safeList[0]?.id || '';
            });
          }
        })
        .catch(() => {
          if (!ignore) {
            setAgents([]);
          }
        })
        .finally(() => {
          if (!ignore) setIsLoadingAgents(false);
        });

      const listingsPromise = !hasPassedListings
        ? (() => {
            setIsLoadingListings(true);
            return apiClient
              .getMyListings({ status: 'APPROVED', limit: 50 })
              .then((res) => {
                if (!ignore) {
                  setFetchedListings(res.data || []);
                }
              })
              .catch(() => {
                if (!ignore) {
                  setFetchedListings([]);
                }
              })
              .finally(() => {
                if (!ignore) setIsLoadingListings(false);
              });
          })()
        : Promise.resolve();

      await Promise.all([agentsPromise, listingsPromise]);
    };

    void loadModalData();

    return () => {
      ignore = true;
    };
  }, [isOpen, hasPassedListings]);

  // Fetch active outbound MLS shares for the currently selected listing
  useEffect(() => {
    if (!isOpen || !effectiveListingId) {
      return;
    }
    let ignore = false;
    const loadShares = async () => {
      setIsLoadingShares(true);
      try {
        const res = await apiClient.getListingMlsShares(effectiveListingId, {
          isActive: true,
          limit: 20,
        });
        if (!ignore) {
          setActiveShares(Array.isArray(res?.data) ? res.data : []);
        }
      } catch {
        if (!ignore) {
          setActiveShares([]);
        }
      } finally {
        if (!ignore) setIsLoadingShares(false);
      }
    };

    void loadShares();

    return () => {
      ignore = true;
    };
  }, [isOpen, effectiveListingId]);

  const handleRevokeShare = async (shareId: string) => {
    setRevokingShareId(shareId);
    setErrorMessage(null);
    try {
      await apiClient.revokeMlsShare(shareId);
      setActiveShares((prev) => prev.filter((s) => s.id !== shareId));
    } catch (err: unknown) {
      setErrorMessage(localizeApiError(err, dict, dict.Errors.loadMlsFailed));
    } finally {
      setRevokingShareId(null);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleClose = () => {
    setSelectedListingId('');
    setRecipientId('');
    setExpiresAt('');
    setErrorMessage(null);
    setUseManualRecipient(false);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!effectiveListingId) {
      setErrorMessage(dict.Workspace.mls.noApprovedListings);
      return;
    }

    if (!recipientId.trim()) {
      setErrorMessage(dict.Workspace.mls.recipientSelectPlaceholder);
      return;
    }

    setIsLoading(true);
    try {
      const share = await apiClient.grantMlsShare({
        listingId: effectiveListingId,
        recipientId: recipientId.trim(),
        permission,
        expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:59.000Z`).toISOString() : undefined,
      });
      onSuccess?.(share);
      handleClose();
    } catch (err: unknown) {
      setErrorMessage(localizeApiError(err, dict, dict.Errors.loadMlsFailed));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="grant-mls-modal-title"
      data-testid="grant-mls-modal"
    >
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden my-8">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div>
            <h2
              id="grant-mls-modal-title"
              className="text-lg font-bold text-[#142B4A]"
            >
              {dict.Workspace.mls.shareModalTitle}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {dict.Workspace.mls.shareModalSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
            aria-label="Đóng"
            data-testid="grant-mls-close-btn"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMessage && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2"
              data-testid="grant-mls-error"
            >
              <span className="material-symbols-outlined text-base shrink-0 mt-0.5">
                error
              </span>
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Select Listing */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {dict.Workspace.mls.selectListing} <span className="text-rose-500">*</span>
            </label>
            {isLoadingListings ? (
              <div className="px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-500">
                {dict.Workspace.mls.loadingListings}
              </div>
            ) : availableListings.length === 0 ? (
              <div
                className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs"
                data-testid="grant-mls-no-listings"
              >
                {dict.Workspace.mls.noApprovedListings}
              </div>
            ) : (
              <select
                value={effectiveListingId}
                onChange={(e) => setSelectedListingId(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm text-[#142B4A] focus:outline-none focus:border-[#0F766E] bg-white"
                data-testid="grant-mls-listing-select"
              >
                {availableListings.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title} ({l.propertyType})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Recipient Agent Selector (Live DB Agents + Manual ID fallback) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700">
                {dict.Workspace.mls.recipientAgentId} <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setUseManualRecipient((prev) => {
                    const next = !prev;
                    if (!next && agents.length > 0) {
                      setRecipientId(agents[0].id);
                    }
                    return next;
                  });
                }}
                className="text-[11px] font-medium text-[#0F766E] hover:underline"
                data-testid="grant-mls-toggle-manual-agent"
              >
                {useManualRecipient
                  ? dict.Workspace.mls.manualRecipientHide
                  : dict.Workspace.mls.manualRecipientToggle}
              </button>
            </div>

            {!useManualRecipient ? (
              isLoadingAgents ? (
                <div className="px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-500">
                  {dict.Workspace.mls.loadingAgents}
                </div>
              ) : agents.length === 0 ? (
                <div
                  className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs"
                  data-testid="grant-mls-no-agents"
                >
                  {dict.Workspace.mls.noEligibleAgents}
                </div>
              ) : (
                <select
                  value={recipientId}
                  onChange={(e) => setRecipientId(e.target.value)}
                  required
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm text-[#142B4A] focus:outline-none focus:border-[#0F766E] bg-white"
                  data-testid="grant-mls-agent-select"
                >
                  <option value="">{dict.Workspace.mls.recipientSelectPlaceholder}</option>
                  {agents.map((agent) => (
                    <option key={agent.id} value={agent.id}>
                      {agent.fullName} — {agent.email}
                    </option>
                  ))}
                </select>
              )
            ) : (
              <input
                type="text"
                required
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                placeholder={dict.Workspace.mls.recipientPlaceholder}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm text-[#142B4A] focus:outline-none focus:border-[#0F766E]"
                data-testid="grant-mls-recipient-input"
              />
            )}
          </div>

          {/* Permission Radio Options */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {dict.Workspace.mls.permission}
            </label>
            <div className="space-y-2">
              <label
                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                  permission === 'VIEW'
                    ? 'border-[#0F766E] bg-teal-50/40'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="mls-permission"
                  value="VIEW"
                  checked={permission === 'VIEW'}
                  onChange={() => setPermission('VIEW')}
                  className="mt-0.5 text-[#0F766E] focus:ring-[#0F766E]"
                  data-testid="grant-mls-permission-view"
                />
                <div>
                  <span className="text-xs font-bold text-[#142B4A] block">
                    {dict.Workspace.mls.permView}
                  </span>
                  <span className="text-xs text-slate-500 leading-normal block mt-0.5">
                    {dict.Workspace.mls.permissionViewDesc}
                  </span>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                  permission === 'MANAGE'
                    ? 'border-[#0F766E] bg-teal-50/40'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="mls-permission"
                  value="MANAGE"
                  checked={permission === 'MANAGE'}
                  onChange={() => setPermission('MANAGE')}
                  className="mt-0.5 text-[#0F766E] focus:ring-[#0F766E]"
                  data-testid="grant-mls-permission-manage"
                />
                <div>
                  <span className="text-xs font-bold text-[#142B4A] block">
                    {dict.Workspace.mls.permManage}
                  </span>
                  <span className="text-xs text-slate-500 leading-normal block mt-0.5">
                    {dict.Workspace.mls.permissionManageDesc}
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* Expiry Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {dict.Workspace.mls.expiresAt} {dict.Workspace.mls.optionalLabel}
            </label>
            <input
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm text-[#142B4A] focus:outline-none focus:border-[#0F766E] bg-white"
            />
          </div>

          {/* Active Outbound Shares for Selected Listing */}
          {effectiveListingId && (
            <div className="pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-700">
                  Môi giới đang được chia sẻ ({activeShares.length})
                </span>
                {isLoadingShares && (
                  <span className="text-[11px] text-slate-400">Đang tải...</span>
                )}
              </div>
              {activeShares.length > 0 ? (
                <ul className="space-y-2 max-h-36 overflow-y-auto pr-1" data-testid="outbound-mls-shares-list">
                  {activeShares.map((share) => (
                    <li
                      key={share.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#142B4A] truncate">
                          {share.receivedBy.fullName}{' '}
                          <span className="font-normal text-slate-500">
                            ({share.permission})
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {share.receivedBy.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRevokeShare(share.id)}
                        disabled={revokingShareId === share.id}
                        className="px-2.5 py-1 rounded-md border border-rose-200 bg-white text-rose-600 font-semibold hover:bg-rose-50 transition-colors shrink-0 disabled:opacity-50"
                        data-testid={`revoke-outbound-share-btn-${share.id}`}
                      >
                        {revokingShareId === share.id ? '...' : 'Thu hồi'}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                !isLoadingShares && (
                  <p className="text-[11px] text-slate-400 italic">
                    Chưa chia sẻ tin này cho môi giới nào.
                  </p>
                )
              )}
            </div>
          )}

          {/* Actions */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleClose}
              disabled={isLoading}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 text-sm font-medium hover:bg-slate-50 transition-colors"
            >
              {dict.Workspace.createModal.cancel}
            </button>
            <button
              type="submit"
              disabled={
                isLoading ||
                isLoadingListings ||
                availableListings.length === 0 ||
                !recipientId.trim()
              }
              className="px-5 py-2 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D655E] transition-all shadow-sm flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              data-testid="grant-mls-submit-btn"
            >
              {isLoading && (
                <span className="material-symbols-outlined text-base animate-spin">
                  progress_activity
                </span>
              )}
              <span>
                {isLoading
                  ? dict.Workspace.mls.sharing
                  : dict.Workspace.mls.shareSubmit}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default GrantMlsModal;
