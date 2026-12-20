import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AppLocaleProvider } from '@/i18n';
import { getDictionary } from '@/i18n/dictionaries';
import { SavedListingsProvider } from '@/context/SavedListingsContext';
import { SaveListingButton } from '@/components/common/SaveListingButton';
import { SavedListingsPageClient } from '@/app/[locale]/tin-da-luu/SavedListingsPageClient';
import * as AuthContextModule from '@/context/AuthContext';
import { apiClient } from '@/lib/api-client';
import { PublicListingSummary, User } from '@/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

const sampleListing: PublicListingSummary = {
  id: 'lst_saved_01',
  title: 'Căn hộ Riverview 2PN',
  description: 'Thoáng mát, đầy đủ nội thất.',
  propertyType: 'APARTMENT',
  transactionType: 'FOR_SALE',
  priceVnd: '4200000000',
  rentalPeriod: null,
  areaSqm: 75,
  province: 'TP. Hồ Chí Minh',
  district: 'Quận 2',
  ward: 'Phường Thảo Điền',
  status: 'APPROVED',
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
  images: [],
};

const buyerUser: User = {
  id: 'usr_buyer_1',
  email: 'buyer@test.com',
  fullName: 'Nguyen Buyer',
  role: 'BUYER',
};

describe('Saved Listings Feature Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('SaveListingButton links to login when unauthenticated', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    render(
      <AppLocaleProvider locale="vi" messages={getDictionary('vi')} prefixEnabled={true}>
        <SavedListingsProvider>
          <SaveListingButton listingId="lst_saved_01" variant="pill" />
        </SavedListingsProvider>
      </AppLocaleProvider>,
    );

    const link = screen.getByTestId('save-listing-btn-lst_saved_01');
    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toContain('/vi/login?returnUrl=');
  });

  it('SavedListingsProvider optimistically toggles save and rolls back on API failure', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: buyerUser,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    vi.spyOn(apiClient, 'getSavedListingIds').mockResolvedValueOnce({
      listingIds: [],
    });
    const saveSpy = vi
      .spyOn(apiClient, 'saveListing')
      .mockResolvedValueOnce({ saved: true, listingId: 'lst_saved_01' })
      .mockRejectedValueOnce(new Error('Network fail'));
    vi.spyOn(apiClient, 'unsaveListing').mockResolvedValueOnce({
      saved: false,
      listingId: 'lst_saved_01',
    });

    render(
      <AppLocaleProvider locale="vi" messages={getDictionary('vi')} prefixEnabled={true}>
        <SavedListingsProvider>
          <SaveListingButton listingId="lst_saved_01" variant="pill" />
        </SavedListingsProvider>
      </AppLocaleProvider>,
    );

    await waitFor(() => {
      expect(apiClient.getSavedListingIds).toHaveBeenCalledTimes(1);
    });

    const btn = screen.getByTestId('save-listing-btn-lst_saved_01');
    expect(btn.getAttribute('aria-pressed')).toBe('false');

    // Save succeeds
    fireEvent.click(btn);
    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalledTimes(1);
      expect(btn.getAttribute('aria-pressed')).toBe('true');
    });

    // Unsave succeeds
    fireEvent.click(btn);
    await waitFor(() => {
      expect(btn.getAttribute('aria-pressed')).toBe('false');
    });

    // Second save fails -> rolls back to false and shows error alert
    fireEvent.click(btn);
    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalledTimes(2);
      expect(btn.getAttribute('aria-pressed')).toBe('false');
      expect(screen.getByRole('alert')).toBeDefined();
    });
  });

  it('SavedListingsPageClient renders unauthenticated CTA for guests', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    render(
      <AppLocaleProvider locale="vi" messages={getDictionary('vi')} prefixEnabled={true}>
        <SavedListingsProvider>
          <SavedListingsPageClient />
        </SavedListingsProvider>
      </AppLocaleProvider>,
    );

    expect(screen.getByTestId('saved-listings-unauthenticated')).toBeDefined();
    expect(screen.getByText('Đăng nhập để xem tin đã lưu')).toBeDefined();
  });

  it('SavedListingsPageClient renders saved listings and removes card when unsaved', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: buyerUser,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    vi.spyOn(apiClient, 'getSavedListingIds').mockResolvedValueOnce({
      listingIds: ['lst_saved_01'],
    });
    vi.spyOn(apiClient, 'getSavedListings').mockResolvedValueOnce({
      data: [
        {
          id: 'saved_row_1',
          savedAt: '2026-11-05T00:00:00.000Z',
          listing: sampleListing,
        },
      ],
      meta: { total: 1, page: 1, limit: 12, totalPages: 1 },
    });
    vi.spyOn(apiClient, 'unsaveListing').mockResolvedValueOnce({
      saved: false,
      listingId: 'lst_saved_01',
    });

    render(
      <AppLocaleProvider locale="vi" messages={getDictionary('vi')} prefixEnabled={true}>
        <SavedListingsProvider>
          <SavedListingsPageClient />
        </SavedListingsProvider>
      </AppLocaleProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('saved-listings-grid')).toBeDefined();
    });
    expect(screen.getByText('Căn hộ Riverview 2PN')).toBeDefined();

    // Click heart button inside card to unsave
    const heartBtn = screen.getByTestId('save-listing-btn-lst_saved_01');
    fireEvent.click(heartBtn);

    await waitFor(() => {
      expect(screen.getByTestId('saved-listings-empty')).toBeDefined();
    });
  });

  it('SaveListingButton is hidden for OWNER and ADMIN roles', () => {
    for (const role of ['OWNER', 'ADMIN'] as const) {
      vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
        user: {
          id: `usr_${role.toLowerCase()}`,
          email: `${role.toLowerCase()}@test.com`,
          fullName: `User ${role}`,
          role,
        },
        isAuthenticated: true,
        isLoading: false,
        login: vi.fn(),
        register: vi.fn(),
        logout: vi.fn(),
        refreshUser: vi.fn(),
      });

      const { unmount } = render(
        <AppLocaleProvider locale="vi" messages={getDictionary('vi')} prefixEnabled={true}>
          <SavedListingsProvider>
            <SaveListingButton listingId="lst_saved_01" />
          </SavedListingsProvider>
        </AppLocaleProvider>,
      );

      expect(screen.queryByTestId('save-listing-btn-lst_saved_01')).toBeNull();
      unmount();
    }
  });
});
