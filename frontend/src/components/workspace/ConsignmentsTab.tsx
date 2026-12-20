'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { formatVndPrice } from '@/lib/formatters';
import {
  AdminAgentOption,
  ConsignmentRequestItem,
  ConsignmentStatus,
  PropertyType,
  TransactionType,
} from '@/types';
import { CreateListingModal } from './CreateListingModal';

interface ConsignmentsTabProps {
  mode: 'OWNER' | 'AGENT' | 'ADMIN';
  locale: string;
}

const PROPERTY_TYPE_OPTIONS: PropertyType[] = [
  'APARTMENT',
  'HOUSE',
  'VILLA',
  'LAND',
  'COMMERCIAL',
  'OTHER',
];

export function ConsignmentsTab({ mode, locale }: ConsignmentsTabProps) {
  const isEn = locale === 'en';
  const [items, setItems] = useState<ConsignmentRequestItem[]>([]);
  const [agents, setAgents] = useState<AdminAgentOption[]>([]);
  const [selectedAgents, setSelectedAgents] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // OWNER create form state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [title, setTitle] = useState('');
  const [propertyType, setPropertyType] = useState<PropertyType>('APARTMENT');
  const [transactionType, setTransactionType] = useState<TransactionType>('FOR_SALE');
  const [expectedPriceVnd, setExpectedPriceVnd] = useState('');
  const [areaSqm, setAreaSqm] = useState('');
  const [province, setProvince] = useState('TP. Hồ Chí Minh');
  const [district, setDistrict] = useState('Quận 1');
  const [ward, setWard] = useState('');
  const [notes, setNotes] = useState('');

  // AGENT prefill draft modal state
  const [draftConsignment, setDraftConsignment] =
    useState<ConsignmentRequestItem | null>(null);

  const loadData = useCallback(async () => {
    setErrorMessage(null);
    try {
      const listPromise =
        mode === 'OWNER'
          ? apiClient.getMyConsignments()
          : mode === 'AGENT'
            ? apiClient.getAssignedConsignments()
            : apiClient.getAdminConsignments();

      const [listData, agentData] = await Promise.all([
        listPromise,
        mode === 'ADMIN' ? apiClient.getAdminAgents() : Promise.resolve([]),
      ]);

      setItems(listData || []);
      if (mode === 'ADMIN') {
        setAgents(agentData || []);
        setSelectedAgents((prev) => {
          const next = { ...prev };
          for (const item of listData || []) {
            if (!next[item.id]) {
              next[item.id] = item.assignedAgentId || agentData?.[0]?.id || '';
            }
          }
          return next;
        });
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          isEn
            ? 'Failed to load consignment requests.'
            : 'Không thể tải danh sách yêu cầu ký gửi.',
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [mode, isEn]);

  useEffect(() => {
    let ignore = false;
    const fetchInitial = async () => {
      try {
        const listPromise =
          mode === 'OWNER'
            ? apiClient.getMyConsignments()
            : mode === 'AGENT'
              ? apiClient.getAssignedConsignments()
              : apiClient.getAdminConsignments();

        const [listData, agentData] = await Promise.all([
          listPromise,
          mode === 'ADMIN' ? apiClient.getAdminAgents() : Promise.resolve([]),
        ]);

        if (ignore) return;
        setItems(listData || []);
        if (mode === 'ADMIN') {
          setAgents(agentData || []);
          setSelectedAgents((prev) => {
            const next = { ...prev };
            for (const item of listData || []) {
              if (!next[item.id]) {
                next[item.id] = item.assignedAgentId || agentData?.[0]?.id || '';
              }
            }
            return next;
          });
        }
      } catch (err) {
        if (ignore) return;
        if (err instanceof ApiClientError) {
          setErrorMessage(err.message);
        } else {
          setErrorMessage(
            isEn
              ? 'Failed to load consignment requests.'
              : 'Không thể tải danh sách yêu cầu ký gửi.',
          );
        }
      } finally {
        if (!ignore) setIsLoading(false);
      }
    };
    void fetchInitial();
    return () => {
      ignore = true;
    };
  }, [mode, isEn]);

  const handleCreateConsignment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setFeedbackMessage(null);

    const trimmedTitle = title.trim();
    const parsedPrice = Number(expectedPriceVnd);
    const parsedArea = Number(areaSqm);

    if (trimmedTitle.length < 5) {
      setErrorMessage(
        isEn
          ? 'Title must be at least 5 characters.'
          : 'Tiêu đề ký gửi cần tối thiểu 5 ký tự.',
      );
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setErrorMessage(
        isEn
          ? 'Expected price must be greater than 0.'
          : 'Giá kỳ vọng phải lớn hơn 0.',
      );
      return;
    }
    if (!Number.isFinite(parsedArea) || parsedArea <= 0) {
      setErrorMessage(
        isEn ? 'Area must be greater than 0.' : 'Diện tích phải lớn hơn 0.',
      );
      return;
    }
    if (!province.trim() || !district.trim()) {
      setErrorMessage(
        isEn
          ? 'Province and district are required.'
          : 'Vui lòng nhập đầy đủ Tỉnh/Thành phố và Quận/Huyện.',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await apiClient.createConsignment({
        title: trimmedTitle,
        propertyType,
        transactionType,
        expectedPriceVnd: String(Math.round(parsedPrice)),
        areaSqm: parsedArea,
        province: province.trim(),
        district: district.trim(),
        ward: ward.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setTitle('');
      setExpectedPriceVnd('');
      setAreaSqm('');
      setWard('');
      setNotes('');
      setShowCreateForm(false);
      setFeedbackMessage(
        isEn
          ? 'Consignment request submitted and auto-assigned to an agent.'
          : 'Đã gửi yêu cầu ký gửi bán hộ và tự động phân công môi giới.',
      );
      setIsLoading(true);
      await loadData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          isEn
            ? 'Failed to submit consignment request.'
            : 'Không thể gửi yêu cầu ký gửi.',
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateStatus = async (id: string, status: ConsignmentStatus) => {
    setActionId(id);
    setErrorMessage(null);
    setFeedbackMessage(null);
    try {
      await apiClient.updateConsignmentStatus(id, status);
      setFeedbackMessage(
        isEn
          ? 'Consignment status updated.'
          : 'Đã cập nhật trạng thái ký gửi.',
      );
      await loadData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          isEn
            ? 'Failed to update consignment status.'
            : 'Lỗi khi cập nhật trạng thái ký gửi.',
        );
      }
    } finally {
      setActionId(null);
    }
  };

  const handleAssignAgent = async (id: string) => {
    const agentId = selectedAgents[id];
    if (!agentId) {
      setErrorMessage(
        isEn ? 'Please select an agent.' : 'Vui lòng chọn môi giới phụ trách.',
      );
      return;
    }
    setActionId(id);
    setErrorMessage(null);
    setFeedbackMessage(null);
    try {
      await apiClient.assignConsignment(id, agentId);
      setFeedbackMessage(
        isEn
          ? 'Assigned agent to consignment request.'
          : 'Đã phân công môi giới cho yêu cầu ký gửi.',
      );
      await loadData();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          isEn
            ? 'Failed to assign agent.'
            : 'Lỗi khi phân công môi giới.',
        );
      }
    } finally {
      setActionId(null);
    }
  };

  const getStatusBadge = (status: ConsignmentStatus) => {
    const styles: Record<ConsignmentStatus, string> = {
      NEW: 'bg-blue-50 text-blue-700 border-blue-200',
      ASSIGNED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      IN_PROGRESS: 'bg-amber-50 text-amber-800 border-amber-200',
      COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      CANCELLED: 'bg-neutral-100 text-neutral-600 border-neutral-200',
    };
    const labels: Record<ConsignmentStatus, string> = isEn
      ? {
          NEW: 'New',
          ASSIGNED: 'Assigned',
          IN_PROGRESS: 'In Progress',
          COMPLETED: 'Completed',
          CANCELLED: 'Cancelled',
        }
      : {
          NEW: 'Mới tạo',
          ASSIGNED: 'Đã phân công',
          IN_PROGRESS: 'Đang xử lý',
          COMPLETED: 'Hoàn tất',
          CANCELLED: 'Đã hủy',
        };
    return (
      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${styles[status]}`}
      >
        {labels[status]}
      </span>
    );
  };

  const getPropertyTypeLabel = (type: PropertyType) => {
    const map: Record<PropertyType, string> = isEn
      ? {
          APARTMENT: 'Apartment',
          HOUSE: 'House',
          VILLA: 'Villa',
          LAND: 'Land',
          COMMERCIAL: 'Commercial',
          OTHER: 'Other',
        }
      : {
          APARTMENT: 'Căn hộ',
          HOUSE: 'Nhà phố',
          VILLA: 'Biệt thự',
          LAND: 'Đất nền',
          COMMERCIAL: 'Thương mại',
          OTHER: 'Khác',
        };
    return map[type] ?? type;
  };

  return (
    <div className="space-y-6" data-testid={`consignments-tab-${mode.toLowerCase()}`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-200">
        <div>
          <h2 className="text-xl font-bold text-neutral-900">
            {mode === 'OWNER'
              ? isEn
                ? 'Property Consignment Requests'
                : 'Ký gửi bán hộ bất động sản'
              : mode === 'AGENT'
                ? isEn
                  ? 'Assigned Consignments'
                  : 'Yêu cầu ký gửi được giao'
                : isEn
                  ? 'Consignment Management'
                  : 'Quản lý yêu cầu ký gửi'}
          </h2>
          <p className="text-xs text-neutral-500 mt-1">
            {mode === 'OWNER'
              ? isEn
                ? 'Delegate your property listing and sale to a contracted internal agent.'
                : 'Ủy thác môi giới nội bộ có hợp đồng hỗ trợ đăng tin, tư vấn và giao dịch hộ.'
              : mode === 'AGENT'
                ? isEn
                  ? 'Process owner consignments and create prefilled listing drafts.'
                  : 'Tiếp nhận ký gửi từ chủ nhà, cập nhật tiến độ và tạo tin nháp hộ.'
                : isEn
                  ? 'Monitor all owner consignments and assign or reassign active agents.'
                  : 'Theo dõi toàn bộ yêu cầu ký gửi và điều phối môi giới phụ trách.'}
          </p>
        </div>

        {mode === 'OWNER' && (
          <button
            type="button"
            data-testid="toggle-consignment-form-btn"
            onClick={() => setShowCreateForm((prev) => !prev)}
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg text-xs font-semibold bg-primary-600 text-white hover:bg-primary-700 transition-colors"
          >
            {showCreateForm
              ? isEn
                ? 'Close form'
                : 'Đóng biểu mẫu'
              : isEn
                ? '+ New Consignment'
                : '+ Gửi ký gửi mới'}
          </button>
        )}
      </div>

      {/* Feedback & Errors */}
      {feedbackMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs flex items-center justify-between">
          <span>{feedbackMessage}</span>
          <button
            type="button"
            onClick={() => setFeedbackMessage(null)}
            className="text-emerald-600 hover:text-emerald-800 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-xs">
          {errorMessage}
        </div>
      )}

      {/* OWNER Create Form */}
      {mode === 'OWNER' && showCreateForm && (
        <form
          onSubmit={handleCreateConsignment}
          data-testid="consignment-create-form"
          className="bg-neutral-50 border border-neutral-200 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-sm font-bold text-neutral-900">
            {isEn ? 'Submit Consignment Details' : 'Thông tin bất động sản ký gửi'}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-neutral-700">
                {isEn ? 'Title *' : 'Tiêu đề ký gửi *'}
              </label>
              <input
                type="text"
                data-testid="consignment-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  isEn
                    ? 'e.g. 2BR Apartment at Vinhomes Central Park'
                    : 'VD: Ký gửi căn hộ 2PN Vinhomes Central Park'
                }
                className="w-full text-xs p-2.5 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-neutral-700">
                {isEn ? 'Transaction Type' : 'Hình thức giao dịch'}
              </label>
              <select
                value={transactionType}
                onChange={(e) => setTransactionType(e.target.value as TransactionType)}
                className="w-full text-xs p-2.5 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="FOR_SALE">{isEn ? 'For Sale' : 'Bán'}</option>
                <option value="FOR_RENT">{isEn ? 'For Rent' : 'Cho thuê'}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-neutral-700">
                {isEn ? 'Property Type' : 'Loại bất động sản'}
              </label>
              <select
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value as PropertyType)}
                className="w-full text-xs p-2.5 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                {PROPERTY_TYPE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {getPropertyTypeLabel(opt)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-neutral-700">
                {isEn ? 'Expected Price (VND) *' : 'Giá kỳ vọng (VNĐ) *'}
              </label>
              <input
                type="number"
                min={1}
                data-testid="consignment-price-input"
                value={expectedPriceVnd}
                onChange={(e) => setExpectedPriceVnd(e.target.value)}
                placeholder="6500000000"
                className="w-full text-xs p-2.5 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-neutral-700">
                {isEn ? 'Area (m²) *' : 'Diện tích (m²) *'}
              </label>
              <input
                type="number"
                min={1}
                step={0.1}
                data-testid="consignment-area-input"
                value={areaSqm}
                onChange={(e) => setAreaSqm(e.target.value)}
                placeholder="82"
                className="w-full text-xs p-2.5 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-neutral-700">
                {isEn ? 'Province / City *' : 'Tỉnh / Thành phố *'}
              </label>
              <input
                type="text"
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="w-full text-xs p-2.5 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-neutral-700">
                {isEn ? 'District *' : 'Quận / Huyện *'}
              </label>
              <input
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full text-xs p-2.5 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div className="md:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-neutral-700">
                {isEn ? 'Ward (optional)' : 'Phường / Xã (tùy chọn)'}
              </label>
              <input
                type="text"
                value={ward}
                onChange={(e) => setWard(e.target.value)}
                className="w-full text-xs p-2.5 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>

            <div className="md:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-neutral-700">
                {isEn ? 'Notes (optional)' : 'Ghi chú cho môi giới (tùy chọn)'}
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  isEn
                    ? 'Legal status, furniture, viewing hours...'
                    : 'Tình trạng pháp lý, nội thất, khung giờ xem nhà...'
                }
                className="w-full text-xs p-2.5 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-4 py-2 text-xs font-medium text-neutral-600 hover:bg-neutral-200 rounded-lg transition-colors"
            >
              {isEn ? 'Cancel' : 'Hủy'}
            </button>
            <button
              type="submit"
              data-testid="submit-consignment-btn"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors disabled:opacity-50"
            >
              {isSubmitting
                ? isEn
                  ? 'Submitting...'
                  : 'Đang gửi...'
                : isEn
                  ? 'Submit Consignment'
                  : 'Gửi yêu cầu ký gửi'}
            </button>
          </div>
        </form>
      )}

      {/* List */}
      {isLoading ? (
        <div className="p-12 text-center text-neutral-500">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-primary-500 border-t-transparent mb-3" />
          <p className="text-xs">
            {isEn ? 'Loading consignments...' : 'Đang tải danh sách ký gửi...'}
          </p>
        </div>
      ) : items.length === 0 ? (
        <div className="p-12 rounded-xl border border-dashed border-neutral-200 text-center bg-neutral-50">
          <span className="material-symbols-outlined text-4xl text-neutral-300 mb-2">
            handshake
          </span>
          <p className="text-sm font-medium text-neutral-600">
            {isEn
              ? 'No consignment requests yet.'
              : 'Chưa có yêu cầu ký gửi nào.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const isTerminal =
              item.status === 'COMPLETED' || item.status === 'CANCELLED';
            const isBusy = actionId === item.id;

            return (
              <div
                key={item.id}
                data-testid={`consignment-card-${item.id}`}
                className="bg-white rounded-xl border border-neutral-200 p-5 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-neutral-900">
                        {item.title}
                      </h3>
                      {getStatusBadge(item.status)}
                    </div>
                    <p className="text-xs text-neutral-500">
                      {getPropertyTypeLabel(item.propertyType)} ·{' '}
                      {item.transactionType === 'FOR_SALE'
                        ? isEn
                          ? 'For Sale'
                          : 'Bán'
                        : isEn
                          ? 'For Rent'
                          : 'Cho thuê'}{' '}
                      ·{' '}
                      <strong className="text-primary-700">
                        {formatVndPrice(item.expectedPriceVnd, {
                          locale: isEn ? 'en' : 'vi',
                        })}
                      </strong>{' '}
                      · {item.areaSqm} m²
                    </p>
                    <p className="text-xs text-neutral-500">
                      {[item.ward, item.district, item.province]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  </div>

                  <span className="text-[11px] text-neutral-400">
                    {new Date(item.createdAt).toLocaleDateString(
                      isEn ? 'en-US' : 'vi-VN',
                    )}
                  </span>
                </div>

                {item.notes && (
                  <p className="text-xs text-neutral-600 bg-neutral-50 p-2.5 rounded-lg border border-neutral-200">
                    {item.notes}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-neutral-100 text-xs">
                  <div className="space-y-0.5 text-neutral-600">
                    {mode !== 'OWNER' && item.owner && (
                      <div>
                        <span className="font-semibold text-neutral-800">
                          {isEn ? 'Owner:' : 'Chủ nhà:'}
                        </span>{' '}
                        {item.owner.fullName} ({item.owner.email}
                        {item.owner.phone ? ` · ${item.owner.phone}` : ''})
                      </div>
                    )}
                    {mode !== 'AGENT' && (
                      <div>
                        <span className="font-semibold text-neutral-800">
                          {isEn ? 'Assigned Agent:' : 'Môi giới phụ trách:'}
                        </span>{' '}
                        {item.assignedAgent ? (
                          <span>
                            {item.assignedAgent.fullName} ({item.assignedAgent.email}
                            {item.assignedAgent.phone
                              ? ` · ${item.assignedAgent.phone}`
                              : ''}
                            )
                          </span>
                        ) : (
                          <span className="text-amber-700">
                            {isEn ? 'Unassigned' : 'Chưa phân công'}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Role-specific Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    {mode === 'OWNER' && !isTerminal && (
                      <button
                        type="button"
                        data-testid={`cancel-consignment-${item.id}`}
                        disabled={isBusy}
                        onClick={() => handleUpdateStatus(item.id, 'CANCELLED')}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 disabled:opacity-50"
                      >
                        {isEn ? 'Cancel' : 'Hủy ký gửi'}
                      </button>
                    )}

                    {mode === 'AGENT' && !isTerminal && (
                      <>
                        {(item.status === 'NEW' || item.status === 'ASSIGNED') && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleUpdateStatus(item.id, 'IN_PROGRESS')}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 disabled:opacity-50"
                          >
                            {isEn ? 'Start Processing' : 'Bắt đầu xử lý'}
                          </button>
                        )}
                        {item.status === 'IN_PROGRESS' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleUpdateStatus(item.id, 'COMPLETED')}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-50"
                          >
                            {isEn ? 'Mark Completed' : 'Hoàn tất'}
                          </button>
                        )}
                        <button
                          type="button"
                          data-testid={`create-draft-consignment-${item.id}`}
                          onClick={() => setDraftConsignment(item)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-primary-600 text-white hover:bg-primary-700"
                        >
                          {isEn ? 'Create Draft Listing' : 'Tạo tin nháp hộ'}
                        </button>
                      </>
                    )}

                    {mode === 'ADMIN' && !isTerminal && agents.length > 0 && (
                      <div className="flex items-center gap-2">
                        <select
                          data-testid={`consignment-agent-select-${item.id}`}
                          value={selectedAgents[item.id] || ''}
                          onChange={(e) =>
                            setSelectedAgents((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          className="text-xs px-2.5 py-1.5 border border-neutral-300 rounded-lg bg-white text-neutral-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        >
                          {agents.map((ag) => (
                            <option key={ag.id} value={ag.id}>
                              {ag.fullName}
                              {ag.agentContract?.status === 'ACTIVE' ? ' (HĐ ✓)' : ''}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          data-testid={`assign-consignment-btn-${item.id}`}
                          disabled={isBusy}
                          onClick={() => handleAssignAgent(item.id)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-purple-600 text-white hover:bg-purple-700 disabled:opacity-50"
                        >
                          {isEn ? 'Assign' : 'Phân công'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* AGENT Prefilled CreateListingModal */}
      {mode === 'AGENT' && draftConsignment && (
        <CreateListingModal
          key={draftConsignment.id}
          isOpen={true}
          onClose={() => setDraftConsignment(null)}
          prefillDraft={{
            title: draftConsignment.title,
            propertyType: draftConsignment.propertyType,
            transactionType: draftConsignment.transactionType,
            priceVnd: draftConsignment.expectedPriceVnd,
            areaSqm: draftConsignment.areaSqm,
            province: draftConsignment.province,
            district: draftConsignment.district,
            ward: draftConsignment.ward || undefined,
            description:
              draftConsignment.notes ||
              (isEn
                ? `Consigned property: ${draftConsignment.title}`
                : `Tin đăng từ yêu cầu ký gửi: ${draftConsignment.title}`),
          }}
          onSuccess={() => {
            setDraftConsignment(null);
            setFeedbackMessage(
              isEn
                ? 'Draft listing created from consignment request.'
                : 'Đã tạo tin nháp thành công từ yêu cầu ký gửi.',
            );
          }}
        />
      )}
    </div>
  );
}

export default ConsignmentsTab;
