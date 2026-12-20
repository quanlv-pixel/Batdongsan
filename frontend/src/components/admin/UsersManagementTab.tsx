'use client';

import React, { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { AdminUserItem, ContractStatus, EmploymentType, Role } from '@/types';

interface UsersManagementTabProps {
  locale: string;
  currentAdminId: string;
}

export function UsersManagementTab({ locale, currentAdminId }: UsersManagementTabProps) {
  const t = useTranslations('AdminPortal.users');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [refreshKey, setRefreshKey] = useState<number>(0);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // Change Role Modal
  const [roleUser, setRoleUser] = useState<AdminUserItem | null>(null);
  const [newRole, setNewRole] = useState<Role>('BUYER');
  const [isSubmittingRole, setIsSubmittingRole] = useState<boolean>(false);
  const [roleError, setRoleError] = useState<string | null>(null);

  // Agent Contract Modal
  const [contractUser, setContractUser] = useState<AdminUserItem | null>(null);
  const [contractCode, setContractCode] = useState<string>('');
  const [employmentType, setEmploymentType] = useState<EmploymentType>('FULL_TIME');
  const [baseSalaryVnd, setBaseSalaryVnd] = useState<string>('12000000');
  const [commissionRate, setCommissionRate] = useState<string>('2.5');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [contractStatus, setContractStatus] = useState<ContractStatus>('ACTIVE');
  const [isSubmittingContract, setIsSubmittingContract] = useState<boolean>(false);
  const [contractError, setContractError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    const loadUsers = async () => {
      try {
        const res = await apiClient.getAdminUsers({
          role: roleFilter === 'ALL' ? undefined : roleFilter,
          isActive: statusFilter === 'ALL' ? undefined : statusFilter === 'ACTIVE',
          search: searchTerm.trim() || undefined,
          limit: 50,
        });
        if (!ignore) {
          setUsers(res.data);
          setIsLoading(false);
        }
      } catch (err) {
        if (!ignore) {
          if (err instanceof ApiClientError) {
            setErrorMessage(err.message);
          } else {
            setErrorMessage(locale === 'vi' ? 'Không thể tải danh sách người dùng.' : 'Failed to load users list.');
          }
          setIsLoading(false);
        }
      }
    };

    loadUsers();
    return () => {
      ignore = true;
    };
  }, [roleFilter, statusFilter, searchTerm, refreshKey, locale]);

  // Silent background sync with shared database (focus, tab visible, and 15s polling)
  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === 'visible') {
        setRefreshKey((k) => k + 1);
      }
    };
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);
    const intervalId = window.setInterval(sync, 15_000);
    return () => {
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', sync);
      window.clearInterval(intervalId);
    };
  }, []);

  const openRoleModal = (u: AdminUserItem) => {
    setRoleUser(u);
    setNewRole(u.role);
    setRoleError(null);
  };

  const handleConfirmRole = async () => {
    if (!roleUser) return;
    setIsSubmittingRole(true);
    setRoleError(null);
    try {
      await apiClient.updateUserRole(roleUser.id, { role: newRole });
      setRoleUser(null);
      setFeedbackMessage(t('roleUpdateSuccess'));
      setRefreshKey((k) => k + 1);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setRoleError(err.message);
      } else {
        setRoleError(locale === 'vi' ? 'Lỗi khi cập nhật vai trò.' : 'Error updating role.');
      }
    } finally {
      setIsSubmittingRole(false);
    }
  };

  const openContractModal = (u: AdminUserItem) => {
    const existing = u.agentContract;
    const today = new Date().toISOString().slice(0, 10);
    setContractUser(u);
    setContractCode(
      existing?.contractCode ||
        `HD-${new Date().getFullYear()}-${u.id.slice(-4).toUpperCase()}`,
    );
    setEmploymentType(existing?.employmentType || 'FULL_TIME');
    setBaseSalaryVnd(existing?.baseSalaryVnd || '12000000');
    setCommissionRate(
      existing?.commissionRate !== undefined ? String(existing.commissionRate) : '2.5',
    );
    setStartDate(existing?.startDate ? existing.startDate.slice(0, 10) : today);
    setEndDate(existing?.endDate ? existing.endDate.slice(0, 10) : '');
    setContractStatus(existing?.status || 'ACTIVE');
    setContractError(null);
  };

  const handleConfirmContract = async () => {
    if (!contractUser) return;
    if (!contractCode.trim()) {
      setContractError(
        locale === 'vi' ? 'Vui lòng nhập mã hợp đồng.' : 'Contract code is required.',
      );
      return;
    }
    const parsedSalary = Number(baseSalaryVnd);
    if (!Number.isFinite(parsedSalary) || parsedSalary < 0) {
      setContractError(
        locale === 'vi' ? 'Lương cơ bản phải là số không âm.' : 'Base salary must be a non-negative number.',
      );
      return;
    }
    const parsedCommission = Number(commissionRate);
    if (!Number.isFinite(parsedCommission) || parsedCommission < 0 || parsedCommission > 100) {
      setContractError(
        locale === 'vi' ? 'Tỷ lệ hoa hồng phải từ 0 đến 100%.' : 'Commission rate must be between 0 and 100%.',
      );
      return;
    }
    if (!startDate) {
      setContractError(
        locale === 'vi' ? 'Vui lòng chọn ngày bắt đầu.' : 'Start date is required.',
      );
      return;
    }

    setIsSubmittingContract(true);
    setContractError(null);
    try {
      await apiClient.upsertAgentContract(contractUser.id, {
        contractCode: contractCode.trim(),
        employmentType,
        baseSalaryVnd: String(Math.round(parsedSalary)),
        commissionRate: parsedCommission,
        startDate: new Date(startDate).toISOString(),
        endDate: endDate ? new Date(endDate).toISOString() : null,
        status: contractStatus,
      });
      setContractUser(null);
      setFeedbackMessage(
        locale === 'vi'
          ? 'Đã cập nhật hợp đồng môi giới thành công.'
          : 'Agent contract updated successfully.',
      );
      setRefreshKey((k) => k + 1);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setContractError(err.message);
      } else {
        setContractError(
          locale === 'vi'
            ? 'Lỗi khi cập nhật hợp đồng môi giới.'
            : 'Error updating agent contract.',
        );
      }
    } finally {
      setIsSubmittingContract(false);
    }
  };

  const handleToggleStatus = async (u: AdminUserItem) => {
    if (u.id === currentAdminId) {
      alert(t('selfActionForbidden'));
      return;
    }

    try {
      setFeedbackMessage(null);
      await apiClient.updateUserStatus(u.id, { isActive: !u.isActive });
      setFeedbackMessage(t('statusUpdateSuccess'));
      setRefreshKey((k) => k + 1);
    } catch (err) {
      if (err instanceof ApiClientError) {
        alert(err.message);
      } else {
        alert(locale === 'vi' ? 'Lỗi khi thay đổi trạng thái tài khoản.' : 'Error toggling user status.');
      }
    }
  };

  const getRoleBadge = (role: Role) => {
    switch (role) {
      case 'ADMIN':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-200">
            {role}
          </span>
        );
      case 'AGENT':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
            {role}
          </span>
        );
      case 'OWNER':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            {role}
          </span>
        );
      case 'BUYER':
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-neutral-100 text-neutral-800 border border-neutral-200">
            {role}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6" data-testid="users-management-tab">
      {/* Search and Filters */}
      <div className="bg-white p-4 rounded-xl border border-neutral-200 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <input
              type="text"
              data-testid="user-search-input"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full pl-9 pr-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400 text-base">
              search
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              data-testid="role-filter-select"
              value={roleFilter}
              onChange={(e) => {
                setIsLoading(true);
                setRoleFilter(e.target.value);
              }}
              className="text-xs p-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
            >
              <option value="ALL">{t('filterAllRoles')}</option>
              <option value="BUYER">BUYER</option>
              <option value="OWNER">OWNER</option>
              <option value="AGENT">AGENT</option>
              <option value="ADMIN">ADMIN</option>
            </select>

            <select
              data-testid="status-filter-select"
              value={statusFilter}
              onChange={(e) => {
                setIsLoading(true);
                setStatusFilter(e.target.value);
              }}
              className="text-xs p-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
            >
              <option value="ALL">{t('filterAllStatus')}</option>
              <option value="ACTIVE">{t('active')}</option>
              <option value="INACTIVE">{t('inactive')}</option>
            </select>
          </div>
        </div>
      </div>

      {feedbackMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs flex items-center justify-between">
          <span>{feedbackMessage}</span>
          <button
            onClick={() => setFeedbackMessage(null)}
            className="text-emerald-600 hover:text-emerald-800 text-xs font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          {errorMessage}
        </div>
      )}

      {/* Users Table */}
      {isLoading ? (
        <div className="p-12 text-center text-neutral-500">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-primary-500 border-t-transparent mb-3" />
          <p className="text-sm">{locale === 'vi' ? 'Đang tải người dùng...' : 'Loading users...'}</p>
        </div>
      ) : users.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-xl border border-neutral-200 shadow-sm text-neutral-500">
          <span className="material-symbols-outlined text-4xl text-neutral-300 mb-2">person_off</span>
          <p className="text-sm font-medium">{t('emptyState')}</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-neutral-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-neutral-600 font-semibold">
                  <th className="p-3.5">{t('fullName')} / {t('email')}</th>
                  <th className="p-3.5">{t('phone')}</th>
                  <th className="p-3.5">{t('registrationIntent')}</th>
                  <th className="p-3.5">{t('assignedRole')}</th>
                  <th className="p-3.5">{t('status')}</th>
                  <th className="p-3.5">{t('createdAt')}</th>
                  <th className="p-3.5 text-right">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {users.map((u) => {
                  const isSelf = u.id === currentAdminId;
                  const hasDiscrepancy = Boolean(u.registrationIntent && u.registrationIntent !== u.role);

                  return (
                    <tr key={u.id} className="hover:bg-neutral-50/60 transition-colors">
                      <td className="p-3.5">
                        <div className="font-semibold text-neutral-900 flex items-center gap-1.5">
                          <span>{u.fullName}</span>
                          {isSelf && (
                            <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200">
                              (Bạn)
                            </span>
                          )}
                        </div>
                        <div className="text-neutral-500 text-[11px]">{u.email}</div>
                      </td>

                      <td className="p-3.5 whitespace-nowrap text-neutral-600">
                        {u.phone || '—'}
                      </td>

                      <td className="p-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-neutral-100 text-neutral-700">
                          {u.registrationIntent}
                        </span>
                      </td>

                      <td className="p-3.5">
                        <div className="flex flex-col gap-1 items-start">
                          <div>{getRoleBadge(u.role)}</div>
                          {u.role === 'AGENT' && (
                            u.agentContract?.status === 'ACTIVE' ? (
                              <span
                                data-testid={`agent-contract-badge-${u.id}`}
                                className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"
                              >
                                {locale === 'vi' ? 'HĐ Hiệu lực' : 'Active'} · {u.agentContract.contractCode} ({u.agentContract.commissionRate}%)
                              </span>
                            ) : u.agentContract?.status === 'EXPIRED' ? (
                              <span
                                data-testid={`agent-contract-badge-${u.id}`}
                                className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200"
                              >
                                {locale === 'vi' ? 'HĐ Hết hạn' : 'Expired'} · {u.agentContract.contractCode}
                              </span>
                            ) : (
                              <span
                                data-testid={`agent-contract-badge-${u.id}`}
                                className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-neutral-100 text-neutral-600 border border-neutral-200"
                              >
                                {locale === 'vi' ? 'Chưa có HĐ' : 'No Contract'}
                              </span>
                            )
                          )}
                          {hasDiscrepancy && (
                            <span
                              data-testid={`intent-discrepancy-${u.id}`}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300"
                              title={`${t('discrepancyNotice')}: Intent (${u.registrationIntent}) ≠ Role (${u.role})`}
                            >
                              <span className="material-symbols-outlined text-xs">warning</span>
                              <span>{t('discrepancyNotice')}</span>
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="p-3.5 whitespace-nowrap">
                        {u.isActive ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                            {t('active')}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-red-800">
                            {t('inactive')}
                          </span>
                        )}
                      </td>

                      <td className="p-3.5 whitespace-nowrap text-neutral-500">
                        {new Date(u.createdAt).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-US')}
                      </td>

                      <td className="p-3.5 text-right whitespace-nowrap space-x-1.5">
                        {u.role === 'AGENT' && (
                          <button
                            type="button"
                            data-testid={`agent-contract-btn-${u.id}`}
                            onClick={() => openContractModal(u)}
                            className="px-2.5 py-1 text-xs font-semibold rounded bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition-colors"
                          >
                            {locale === 'vi' ? 'Hợp đồng' : 'Contract'}
                          </button>
                        )}

                        <button
                          type="button"
                          data-testid={`change-role-btn-${u.id}`}
                          onClick={() => openRoleModal(u)}
                          disabled={isSelf}
                          title={isSelf ? t('selfActionForbidden') : t('changeRole')}
                          className="px-2.5 py-1 text-xs font-semibold rounded border border-neutral-300 text-neutral-700 hover:bg-neutral-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          {t('changeRole')}
                        </button>

                        <button
                          type="button"
                          data-testid={`toggle-status-btn-${u.id}`}
                          onClick={() => handleToggleStatus(u)}
                          disabled={isSelf}
                          title={isSelf ? t('selfActionForbidden') : (u.isActive ? t('deactivate') : t('activate'))}
                          className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                            u.isActive
                              ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                          }`}
                        >
                          {u.isActive ? t('deactivate') : t('activate')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Role Change Modal */}
      {roleUser && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-neutral-900">{t('roleModalTitle')}</h3>
            <p className="text-xs text-neutral-600">
              Người dùng: <strong className="text-neutral-800">{roleUser.fullName}</strong> ({roleUser.email})
            </p>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-neutral-700">{t('roleModalPrompt')}</label>
              <select
                data-testid="role-select"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as Role)}
                className="w-full text-xs p-2.5 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
              >
                <option value="BUYER">BUYER (Người mua)</option>
                <option value="OWNER">OWNER (Chủ sở hữu)</option>
                <option value="AGENT">AGENT (Môi giới)</option>
                <option value="ADMIN">ADMIN (Quản trị viên)</option>
              </select>
            </div>

            {roleError && (
              <p className="text-xs text-red-600">{roleError}</p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRoleUser(null)}
                disabled={isSubmittingRole}
                className="px-4 py-2 text-xs font-medium text-neutral-600 hover:bg-neutral-100 rounded-lg transition-colors"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                data-testid="confirm-role-btn"
                onClick={handleConfirmRole}
                disabled={isSubmittingRole}
                className="px-4 py-2 text-xs font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors disabled:opacity-50"
              >
                {isSubmittingRole ? '...' : t('save')}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Agent Contract Modal */}
      {contractUser && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          data-testid="agent-contract-modal"
        >
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-neutral-900">
              {locale === 'vi' ? 'Quản lý hợp đồng môi giới' : 'Manage Agent Contract'}
            </h3>
            <p className="text-xs text-neutral-600">
              {locale === 'vi' ? 'Môi giới:' : 'Agent:'}{' '}
              <strong className="text-neutral-800">{contractUser.fullName}</strong> ({contractUser.email})
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-semibold text-neutral-700">
                  {locale === 'vi' ? 'Mã hợp đồng' : 'Contract Code'}
                </label>
                <input
                  type="text"
                  data-testid="contract-code-input"
                  value={contractCode}
                  onChange={(e) => setContractCode(e.target.value)}
                  className="w-full text-xs p-2.5 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700">
                  {locale === 'vi' ? 'Loại hợp đồng' : 'Employment Type'}
                </label>
                <select
                  data-testid="contract-employment-select"
                  value={employmentType}
                  onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
                  className="w-full text-xs p-2.5 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  <option value="FULL_TIME">{locale === 'vi' ? 'Toàn thời gian' : 'Full-time'}</option>
                  <option value="PARTNER">{locale === 'vi' ? 'Cộng tác viên' : 'Partner'}</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700">
                  {locale === 'vi' ? 'Trạng thái' : 'Status'}
                </label>
                <select
                  data-testid="contract-status-select"
                  value={contractStatus}
                  onChange={(e) => setContractStatus(e.target.value as ContractStatus)}
                  className="w-full text-xs p-2.5 border border-neutral-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  <option value="ACTIVE">{locale === 'vi' ? 'Hiệu lực' : 'Active'}</option>
                  <option value="EXPIRED">{locale === 'vi' ? 'Hết hạn' : 'Expired'}</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700">
                  {locale === 'vi' ? 'Lương cơ bản (VNĐ)' : 'Base Salary (VND)'}
                </label>
                <input
                  type="number"
                  min={0}
                  data-testid="contract-salary-input"
                  value={baseSalaryVnd}
                  onChange={(e) => setBaseSalaryVnd(e.target.value)}
                  className="w-full text-xs p-2.5 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700">
                  {locale === 'vi' ? 'Hoa hồng (%)' : 'Commission (%)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.1}
                  data-testid="contract-commission-input"
                  value={commissionRate}
                  onChange={(e) => setCommissionRate(e.target.value)}
                  className="w-full text-xs p-2.5 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700">
                  {locale === 'vi' ? 'Ngày bắt đầu' : 'Start Date'}
                </label>
                <input
                  type="date"
                  data-testid="contract-start-input"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full text-xs p-2.5 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700">
                  {locale === 'vi' ? 'Ngày kết thúc (tùy chọn)' : 'End Date (optional)'}
                </label>
                <input
                  type="date"
                  data-testid="contract-end-input"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full text-xs p-2.5 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
            </div>

            {contractError && (
              <p className="text-xs text-red-600">{contractError}</p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setContractUser(null)}
                disabled={isSubmittingContract}
                className="px-4 py-2 text-xs font-medium text-neutral-600 hover:bg-neutral-100 rounded-lg transition-colors"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                data-testid="confirm-contract-btn"
                onClick={handleConfirmContract}
                disabled={isSubmittingContract}
                className="px-4 py-2 text-xs font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors disabled:opacity-50"
              >
                {isSubmittingContract ? '...' : t('save')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default UsersManagementTab;
