'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { Navbar } from '@/components/common/Navbar';
import { Footer } from '@/components/common/Footer';
import { useAuth } from '@/context/AuthContext';
import { useLocale, useLocalizedHref } from '@/i18n';
import { apiClient } from '@/lib/api-client';
import { formatVndPrice } from '@/lib/formatters';
import { ContactRequestStatus, MyContactRequestItem } from '@/types';

export function MyRequestsPageClient() {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const locale = useLocale();
  const localizeHref = useLocalizedHref();
  const router = useRouter();
  const pathname = usePathname();

  const [items, setItems] = useState<MyContactRequestItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthLoading) return;
    if (!isAuthenticated) {
      router.replace(`/${locale}/login?returnTo=${encodeURIComponent(pathname)}`);
      return;
    }
    if (user?.role === 'ADMIN') {
      router.replace(`/${locale}/admin`);
      return;
    }
    if (user && user.role !== 'BUYER') {
      router.replace(`/${locale}/quan-ly`);
    }
  }, [isAuthLoading, isAuthenticated, user, router, pathname, locale]);

  useEffect(() => {
    if (!isAuthenticated || user?.role !== 'BUYER') return;
    let ignore = false;

    const loadRequests = async () => {
      try {
        const res = await apiClient.getMyContactRequests({
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
          limit: 50,
        });
        if (!ignore) {
          setErrorMsg(null);
          setItems(res.data || []);
        }
      } catch {
        if (!ignore) {
          setErrorMsg(
            locale === 'en'
              ? 'Unable to load your submitted requests.'
              : 'Không thể tải danh sách yêu cầu đã gửi.',
          );
        }
      } finally {
        if (!ignore) setIsLoading(false);
      }
    };

    void loadRequests();

    return () => {
      ignore = true;
    };
  }, [isAuthenticated, user?.role, statusFilter, locale]);

  const getStatusBadge = (status: ContactRequestStatus) => {
    const map: Record<ContactRequestStatus, { vi: string; en: string; cls: string }> = {
      NEW: {
        vi: 'Mới gửi',
        en: 'New',
        cls: 'bg-amber-50 text-amber-700 border-amber-200',
      },
      IN_PROGRESS: {
        vi: 'Đang xử lý',
        en: 'In Progress',
        cls: 'bg-blue-50 text-blue-700 border-blue-200',
      },
      COMPLETED: {
        vi: 'Đã hoàn thành',
        en: 'Completed',
        cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      },
      REJECTED: {
        vi: 'Đã từ chối',
        en: 'Rejected',
        cls: 'bg-rose-50 text-rose-700 border-rose-200',
      },
    };
    const cfg = map[status] || map.NEW;
    return (
      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg.cls}`}
        data-testid="my-request-status-badge"
      >
        {locale === 'en' ? cfg.en : cfg.vi}
      </span>
    );
  };

  if (isAuthLoading || !isAuthenticated || user?.role !== 'BUYER') {
    return null;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Navbar />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-[#142B4A]">
            {locale === 'en' ? 'My Contact Requests' : 'Yêu cầu liên hệ đã gửi'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {locale === 'en'
              ? 'Track the status of your property inquiries and assigned agents.'
              : 'Theo dõi trạng thái các yêu cầu tư vấn bất động sản bạn đã gửi.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          {[
            { key: 'ALL', vi: 'Tất cả', en: 'All' },
            { key: 'NEW', vi: 'Mới gửi', en: 'New' },
            { key: 'IN_PROGRESS', vi: 'Đang xử lý', en: 'In Progress' },
            { key: 'COMPLETED', vi: 'Đã hoàn thành', en: 'Completed' },
            { key: 'REJECTED', vi: 'Đã từ chối', en: 'Rejected' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                statusFilter === tab.key
                  ? 'bg-[#142B4A] text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
              data-testid={`my-requests-filter-${tab.key.toLowerCase()}`}
            >
              {locale === 'en' ? tab.en : tab.vi}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div className="p-4 mb-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {errorMsg}
          </div>
        )}

        {isLoading ? (
          <div className="p-12 text-center text-slate-400">
            <span className="material-symbols-outlined text-3xl animate-spin mb-2">
              progress_activity
            </span>
            <p className="text-sm">
              {locale === 'en' ? 'Loading requests...' : 'Đang tải danh sách yêu cầu...'}
            </p>
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 shadow-xs">
            <span className="material-symbols-outlined text-4xl text-slate-300 mb-2">
              inbox
            </span>
            <p className="text-sm font-medium text-slate-600">
              {locale === 'en'
                ? 'You have not submitted any contact requests yet.'
                : 'Bạn chưa gửi yêu cầu liên hệ nào.'}
            </p>
            <Link
              href={localizeHref('/bat-dong-san')}
              className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#0D655E]"
            >
              <span>{locale === 'en' ? 'Browse Properties' : 'Khám phá bất động sản'}</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-4" data-testid="my-requests-list">
            {items.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
                data-testid={`my-request-card-${item.id}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href={localizeHref(`/bat-dong-san/${item.listingId}`)}
                    className="text-base font-bold text-[#142B4A] hover:text-[#0F766E] transition-colors"
                  >
                    {item.listing?.title || item.listingId}
                  </Link>
                  {getStatusBadge(item.status)}
                </div>

                {item.listing && (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-[#0F766E]">
                      {formatVndPrice(item.listing.priceVnd, {
                        locale: locale === 'en' ? 'en' : 'vi',
                      })}
                    </span>
                    <span>•</span>
                    <span>
                      {[item.listing.district, item.listing.province].filter(Boolean).join(', ')}
                    </span>
                  </div>
                )}

                {item.message && (
                  <p className="text-xs text-slate-600 italic bg-slate-50 p-3 rounded-xl border border-slate-100">
                    &ldquo;{item.message}&rdquo;
                  </p>
                )}

                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div>
                    {item.assignedAgent ? (
                      <span>
                        {locale === 'en' ? 'Assigned agent: ' : 'Môi giới phụ trách: '}
                        <strong className="text-[#142B4A]">{item.assignedAgent.fullName}</strong>
                        {item.assignedAgent.phone ? ` (${item.assignedAgent.phone})` : ''}
                      </span>
                    ) : (
                      <span>
                        {locale === 'en' ? 'Awaiting agent assignment' : 'Đang chờ phân công môi giới'}
                      </span>
                    )}
                  </div>
                  <span>
                    {new Date(item.createdAt).toLocaleDateString(
                      locale === 'en' ? 'en-US' : 'vi-VN',
                    )}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
