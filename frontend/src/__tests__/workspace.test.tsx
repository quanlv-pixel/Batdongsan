import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AppLocaleProvider } from '@/i18n';
import WorkspacePageClient from '@/app/[locale]/quan-ly/WorkspacePageClient';
import { WorkspaceLayout } from '@/components/workspace/WorkspaceLayout';
import { MlsTab } from '@/components/workspace/MlsTab';
import { AssignedLeadsTab } from '@/components/workspace/AssignedLeadsTab';
import { MyListingsTab } from '@/components/workspace/MyListingsTab';
import { InquiriesTab } from '@/components/workspace/InquiriesTab';
import { CreateListingModal } from '@/components/workspace/CreateListingModal';
import { GrantMlsModal } from '@/components/workspace/GrantMlsModal';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { User } from '@/types';
import {
  MyListingItem,
  AssignedLeadItem,
  ReceivedMlsShareItem,
  InquiryItem,
} from '@/types/workspace';

// Navigation mock
const mockPush = vi.fn();
const mockReplace = vi.fn();
let mockSearchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
  }),
  usePathname: () => '/vi/quan-ly',
  useSearchParams: () => mockSearchParams,
}));

// AuthContext mock
let mockAuthState = {
  user: null as User | null,
  isAuthenticated: false,
  isLoading: false,
};

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

// Mock Image component
vi.mock('next/image', () => ({
  __esModule: true,
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => {
    // eslint-disable-next-line @next/next/no-img-element
    return <img {...props} alt={props.alt || ''} />;
  },
}));

describe('PHASE 2E-3 — Owner & Agent Workspaces Component Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
    mockAuthState = {
      user: null,
      isAuthenticated: false,
      isLoading: false,
    };

    // Default API mocks
    vi.spyOn(apiClient, 'getMyListings').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
    });
    vi.spyOn(apiClient, 'getAssignedContactRequests').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
    });
    vi.spyOn(apiClient, 'getReceivedMlsShares').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
    });
    vi.spyOn(apiClient, 'getInquiriesForOwnedListings').mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
    });
  });

  describe('1. Route Protection & Role Guard (WorkspacePageClient)', () => {
    it('redirects unauthenticated visitor to login with safe returnTo', () => {
      mockAuthState = {
        user: null,
        isAuthenticated: false,
        isLoading: false,
      };

      render(
        <AppLocaleProvider locale="vi">
          <WorkspacePageClient locale="vi" />
        </AppLocaleProvider>,
      );

      expect(mockReplace).toHaveBeenCalledWith(
        expect.stringContaining('/vi/login?returnTo=%2Fvi%2Fquan-ly'),
      );
    });

    it('redirects ADMIN user to the admin portal and does not render workspace tabs', () => {
      mockAuthState = {
        user: {
          id: 'user_admin_01',
          fullName: 'Quản trị viên Hệ thống',
          email: 'admin@example.test',
          role: 'ADMIN',
        },
        isAuthenticated: true,
        isLoading: false,
      };

      render(
        <AppLocaleProvider locale="vi">
          <WorkspacePageClient locale="vi" />
        </AppLocaleProvider>,
      );

      expect(mockReplace).toHaveBeenCalledWith('/vi/admin');
      expect(screen.queryByTestId('tab-my-listings')).toBeNull();
      expect(screen.queryByTestId('buyer-access-notice')).toBeNull();
    });

    it('displays access restriction notice for BUYER role', () => {
      mockAuthState = {
        user: {
          id: 'user_buyer_01',
          fullName: 'Nguyễn Khách Mua',
          email: 'buyer@example.test',
          role: 'BUYER',
        },
        isAuthenticated: true,
        isLoading: false,
      };

      render(
        <AppLocaleProvider locale="vi">
          <WorkspacePageClient locale="vi" />
        </AppLocaleProvider>,
      );

      expect(screen.getByTestId('buyer-access-notice')).toBeDefined();
      expect(screen.getByText('Khu vực dành cho Đối tác')).toBeDefined();
      expect(screen.getByText('Quay lại trang chủ')).toBeDefined();
    });
  });

  describe('2. Role-Based Navigation & Tab Access (WorkspaceLayout)', () => {
    it('renders only OWNER-permitted tabs for OWNER role', () => {
      const ownerUser: User = {
        id: 'user_owner_01',
        fullName: 'Trần Văn Chủ Nhà',
        email: 'owner@example.test',
        role: 'OWNER',
      };

      render(
        <AppLocaleProvider locale="vi">
          <WorkspaceLayout user={ownerUser} locale="vi" />
        </AppLocaleProvider>,
      );

      // OWNER should see "Tin đăng của tôi" and "Yêu cầu tư vấn nhận được"
      expect(screen.getByTestId('tab-my-listings')).toBeDefined();
      expect(screen.getByTestId('tab-inquiries')).toBeDefined();

      // OWNER must NOT see "Khách hàng của tôi" or "Kho tin MLS"
      expect(screen.queryByTestId('tab-leads')).toBeNull();
      expect(screen.queryByTestId('tab-mls')).toBeNull();
    });

    it('renders all 4 operational tabs for AGENT role', () => {
      const agentUser: User = {
        id: 'user_agent_a',
        fullName: 'Lê Môi Giới A',
        email: 'agent_a@example.test',
        role: 'AGENT',
      };

      render(
        <AppLocaleProvider locale="vi">
          <WorkspaceLayout user={agentUser} locale="vi" />
        </AppLocaleProvider>,
      );

      expect(screen.getByTestId('tab-my-listings')).toBeDefined();
      expect(screen.getByTestId('tab-leads')).toBeDefined();
      expect(screen.getByTestId('tab-mls')).toBeDefined();
      expect(screen.getByTestId('tab-inquiries')).toBeDefined();
    });

    it('switches tab and updates URL shallowly when clicking a tab', () => {
      const agentUser: User = {
        id: 'user_agent_a',
        fullName: 'Lê Môi Giới A',
        email: 'agent_a@example.test',
        role: 'AGENT',
      };

      render(
        <AppLocaleProvider locale="vi">
          <WorkspaceLayout user={agentUser} locale="vi" />
        </AppLocaleProvider>,
      );

      const mlsTabButton = screen.getByTestId('tab-mls');
      fireEvent.click(mlsTabButton);

      expect(mockReplace).toHaveBeenCalledWith('/vi/quan-ly?tab=mls', { scroll: false });
    });
  });

  describe('3. MLS Collaboration & Permission Allowlists (MlsTab)', () => {
    const mockMlsShares: ReceivedMlsShareItem[] = [
      {
        id: 'share_view_01',
        permission: 'VIEW',
        expiresAt: null,
        createdAt: '2026-11-05T10:00:00.000Z',
        listing: {
          id: 'listing_01',
          title: 'Biệt thự Thảo Điền Quận 2',
          description: 'Khu biệt thự ven sông cao cấp',
          propertyType: 'VILLA',
          transactionType: 'FOR_SALE',
          priceVnd: '45000000000',
          rentalPeriod: null,
          areaSqm: 450,
          province: 'TP. Hồ Chí Minh',
          district: 'Quận 2',
          ward: 'Phường Thảo Điền',
          // streetAddress is omitted for VIEW
          status: 'APPROVED',
          createdAt: '2026-11-01T10:00:00.000Z',
          updatedAt: '2026-11-01T10:00:00.000Z',
          images: [{ id: 'img_01', url: 'https://images.unsplash.com/test.jpg', order: 1 }],
          owner: {
            id: 'owner_01',
            fullName: 'Chủ Biệt Thự',
          },
        },
      },
      {
        id: 'share_manage_02',
        permission: 'MANAGE',
        expiresAt: '2026-12-31T23:59:59.000Z',
        createdAt: '2026-11-06T10:00:00.000Z',
        listing: {
          id: 'listing_02',
          title: 'Nhà phố Đống Đa Hà Nội',
          description: 'Mặt tiền kinh doanh sầm uất',
          propertyType: 'HOUSE',
          transactionType: 'FOR_SALE',
          priceVnd: '12000000000',
          rentalPeriod: null,
          areaSqm: 80,
          province: 'Hà Nội',
          district: 'Quận Đống Đa',
          ward: 'Phường Ô Chợ Dừa',
          streetAddress: 'Số 88 Phố Hoàng Cầu',
          latitude: 21.018,
          longitude: 105.823,
          status: 'APPROVED',
          createdAt: '2026-11-02T10:00:00.000Z',
          updatedAt: '2026-11-02T10:00:00.000Z',
          images: [],
          owner: {
            id: 'owner_02',
            fullName: 'Chủ Nhà Phố',
          },
        },
      },
    ];

    it('enforces VIEW vs MANAGE permission allowlists on displayed items', async () => {
      vi.spyOn(apiClient, 'getReceivedMlsShares').mockResolvedValueOnce({
        data: mockMlsShares,
        meta: { total: 2, page: 1, limit: 10, totalPages: 1 },
      });

      render(
        <AppLocaleProvider locale="vi">
          <MlsTab locale="vi" />
        </AppLocaleProvider>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('mls-share-share_view_01')).toBeDefined();
        expect(screen.getByTestId('mls-share-share_manage_02')).toBeDefined();
      });

      // Check VIEW share: badge says Quyền Xem (VIEW) and exact street address is hidden
      const viewBadge = screen.getByTestId('mls-badge-share_view_01');
      expect(viewBadge.textContent).toContain('Quyền Xem (VIEW)');
      expect(screen.getByText(/Địa chỉ chính xác được bảo mật theo quyền Xem/)).toBeDefined();

      // Check MANAGE share: badge says Đồng quản lý (MANAGE) and exact address is visible
      const manageBadge = screen.getByTestId('mls-badge-share_manage_02');
      expect(manageBadge.textContent).toContain('Đồng quản lý (MANAGE)');
      expect(screen.getByText(/Số 88 Phố Hoàng Cầu/)).toBeDefined();
      expect(screen.getByText(/Bạn có quyền xem địa chỉ thực tế phục vụ dẫn khách/)).toBeDefined();
    });
  });

  describe('4. Lead Handling & Consent Privacy (AssignedLeadsTab)', () => {
    const mockAssignedLeads: AssignedLeadItem[] = [
      {
        id: 'lead_with_consent',
        listingId: 'listing_01',
        buyerId: 'buyer_01',
        message: 'Tôi muốn hẹn đi xem nhà vào sáng Chủ Nhật.',
        contactConsent: true,
        status: 'IN_PROGRESS',
        createdAt: '2026-11-06T08:00:00.000Z',
        updatedAt: '2026-11-06T08:30:00.000Z',
        buyer: {
          id: 'buyer_01',
          fullName: 'Nguyễn Văn Mua',
          phone: '0901234567',
          email: 'buyer@example.test',
        },
        listing: {
          id: 'listing_01',
          title: 'Căn hộ Masteri Centre Point',
          description: 'Mô tả chi tiết',
          propertyType: 'APARTMENT',
          transactionType: 'FOR_SALE',
          priceVnd: '3500000000',
          rentalPeriod: null,
          areaSqm: 72,
          province: 'TP. Hồ Chí Minh',
          district: 'TP. Thủ Đức',
          ward: 'Phường Long Bình',
          status: 'APPROVED',
          createdAt: '2026-11-01T00:00:00.000Z',
          updatedAt: '2026-11-01T00:00:00.000Z',
          images: [],
        },
      },
      {
        id: 'lead_without_consent',
        listingId: 'listing_02',
        buyerId: 'buyer_02',
        message: 'Cần tư vấn thêm về pháp lý sổ hồng.',
        contactConsent: false,
        status: 'NEW',
        createdAt: '2026-11-07T08:00:00.000Z',
        updatedAt: '2026-11-07T08:00:00.000Z',
        buyer: {
          id: 'buyer_02',
          fullName: 'Phạm Thị Khách',
        },
        listing: {
          id: 'listing_02',
          title: 'Nhà riêng Ba Đình',
          description: 'Mô tả chi tiết',
          propertyType: 'HOUSE',
          transactionType: 'FOR_SALE',
          priceVnd: '6000000000',
          rentalPeriod: null,
          areaSqm: 55,
          province: 'Hà Nội',
          district: 'Quận Ba Đình',
          ward: 'Phường Kim Mã',
          status: 'APPROVED',
          createdAt: '2026-11-01T00:00:00.000Z',
          updatedAt: '2026-11-01T00:00:00.000Z',
          images: [],
        },
      },
    ];

    it('protects buyer contact info according to contactConsent', async () => {
      vi.spyOn(apiClient, 'getAssignedContactRequests').mockResolvedValueOnce({
        data: mockAssignedLeads,
        meta: { total: 2, page: 1, limit: 10, totalPages: 1 },
      });

      render(
        <AppLocaleProvider locale="vi">
          <AssignedLeadsTab />
        </AppLocaleProvider>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('assigned-lead-card-lead_with_consent')).toBeDefined();
        expect(screen.getByTestId('assigned-lead-card-lead_without_consent')).toBeDefined();
      });

      // Lead with consent: displays phone and email
      expect(screen.getByText('0901234567')).toBeDefined();
      expect(screen.getByText('buyer@example.test')).toBeDefined();

      // Lead without consent: displays privacy notice
      expect(screen.getAllByText('Khách hàng không chia sẻ thông tin liên hệ ngoài').length).toBeGreaterThan(0);
    });

    it('successfully transitions lead status to COMPLETED', async () => {
      vi.spyOn(apiClient, 'getAssignedContactRequests').mockResolvedValueOnce({
        data: mockAssignedLeads,
        meta: { total: 2, page: 1, limit: 10, totalPages: 1 },
      });
      const updateStatusSpy = vi.spyOn(apiClient, 'updateContactRequestStatus').mockResolvedValueOnce({
        id: 'lead_with_consent',
        listingId: 'listing_01',
        buyerId: 'buyer_01',
        assignedAgentId: 'user_agent_a',
        message: null,
        contactConsent: true,
        status: 'COMPLETED',
        createdAt: '2026-11-06T08:00:00.000Z',
      });

      render(
        <AppLocaleProvider locale="vi">
          <AssignedLeadsTab />
        </AppLocaleProvider>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('complete-lead-btn-lead_with_consent')).toBeDefined();
      });

      const completeButton = screen.getByTestId('complete-lead-btn-lead_with_consent');
      fireEvent.click(completeButton);

      await waitFor(() => {
        expect(updateStatusSpy).toHaveBeenCalledWith(
          'lead_with_consent',
          'COMPLETED',
          undefined,
        );
      });
    });

    it('displays start-processing button for NEW leads and transitions to IN_PROGRESS', async () => {
      const newLead: AssignedLeadItem = {
        ...mockAssignedLeads[0],
        id: 'lead_new_01',
        status: 'NEW',
      };
      vi.spyOn(apiClient, 'getAssignedContactRequests').mockResolvedValueOnce({
        data: [newLead],
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      });
      const updateStatusSpy = vi.spyOn(apiClient, 'updateContactRequestStatus').mockResolvedValueOnce({
        id: 'lead_new_01',
        listingId: 'listing_01',
        buyerId: 'buyer_01',
        assignedAgentId: 'user_agent_a',
        message: null,
        contactConsent: true,
        status: 'IN_PROGRESS',
        createdAt: '2026-11-06T08:00:00.000Z',
      });

      render(
        <AppLocaleProvider locale="vi">
          <AssignedLeadsTab />
        </AppLocaleProvider>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('start-lead-btn-lead_new_01')).toBeDefined();
      });

      expect(screen.getByText('Mới tạo / Chờ xử lý')).toBeDefined();
      expect(screen.queryByTestId('complete-lead-btn-lead_new_01')).toBeNull();
      expect(screen.queryByTestId('reject-lead-btn-lead_new_01')).toBeNull();

      fireEvent.click(screen.getByTestId('start-lead-btn-lead_new_01'));

      await waitFor(() => {
        expect(updateStatusSpy).toHaveBeenCalledWith(
          'lead_new_01',
          'IN_PROGRESS',
          undefined,
        );
        expect(screen.getByTestId('complete-lead-btn-lead_new_01')).toBeDefined();
        expect(screen.getByTestId('reject-lead-btn-lead_new_01')).toBeDefined();
      });
    });
  });

  describe('5. Owner Listings & Resubmission (MyListingsTab)', () => {
    const mockListings: MyListingItem[] = [
      {
        id: 'listing_rejected_01',
        title: 'Căn hộ chung cư cao cấp D’Capitale Trần Duy Hưng',
        description: 'Căn hộ tầng trung view hồ điều hòa Nhân Chính',
        propertyType: 'APARTMENT',
        transactionType: 'FOR_SALE',
        priceVnd: '4500000000',
        rentalPeriod: null,
        areaSqm: 75,
        province: 'Hà Nội',
        district: 'Cầu Giấy',
        ward: 'Phường Trung Hòa',
        streetAddress: '119 Trần Duy Hưng',
        latitude: null,
        longitude: null,
        status: 'REJECTED',
        createdAt: '2026-11-01T10:00:00.000Z',
        updatedAt: '2026-11-02T10:00:00.000Z',
        images: [],
        moderationLogs: [
          {
            id: 'mod_01',
            fromStatus: 'PENDING',
            toStatus: 'REJECTED',
            reason: 'Hình ảnh đính kèm chưa đạt tiêu chuẩn rõ nét, vui lòng bổ sung ảnh thực tế.',
            createdAt: '2026-11-02T10:00:00.000Z',
          },
        ],
      },
    ];

    it('renders rejection reason alert and allows resubmission', async () => {
      vi.spyOn(apiClient, 'getMyListings').mockResolvedValueOnce({
        data: mockListings,
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      });
      const submitSpy = vi.spyOn(apiClient, 'submitListing').mockResolvedValueOnce({
        id: 'listing_rejected_01',
        status: 'PENDING',
        message: 'Tin đăng đã được gửi duyệt thành công.',
      });

      render(
        <AppLocaleProvider locale="vi">
          <MyListingsTab />
        </AppLocaleProvider>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('my-listing-card-listing_rejected_01')).toBeDefined();
      });

      // Rejection alert with reason
      expect(
        screen.getByText(/Hình ảnh đính kèm chưa đạt tiêu chuẩn rõ nét, vui lòng bổ sung ảnh thực tế./),
      ).toBeDefined();

      // Submit button
      const submitButton = screen.getByTestId('submit-listing-btn-listing_rejected_01');
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(submitSpy).toHaveBeenCalledWith('listing_rejected_01');
      });
    });

    it('opens pre-populated Edit Listing modal for REJECTED listing and saves via PATCH', async () => {
      vi.spyOn(apiClient, 'getMyListings').mockResolvedValueOnce({
        data: [
          {
            ...mockListings[0],
            images: [{ id: 'img_1', url: '/api/uploads/existing-1.jpg', order: 0 }],
          },
        ],
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      });
      const updateSpy = vi.spyOn(apiClient, 'updateListing').mockResolvedValueOnce({
        ...mockListings[0],
        title: 'Căn hộ chung cư cao cấp đã cập nhật',
        images: [{ id: 'img_1', url: '/api/uploads/existing-1.jpg', order: 0 }],
      });

      render(
        <AppLocaleProvider locale="vi">
          <MyListingsTab />
        </AppLocaleProvider>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('edit-listing-btn-listing_rejected_01')).toBeDefined();
      });

      fireEvent.click(screen.getByTestId('edit-listing-btn-listing_rejected_01'));

      await waitFor(() => {
        expect(screen.getByTestId('create-listing-modal')).toBeDefined();
      });

      const titleInput = screen.getByTestId('create-listing-title-input') as HTMLInputElement;
      expect(titleInput.value).toBe('Căn hộ chung cư cao cấp D’Capitale Trần Duy Hưng');

      fireEvent.change(titleInput, {
        target: { value: 'Căn hộ chung cư cao cấp đã cập nhật' },
      });
      fireEvent.click(screen.getByTestId('create-listing-submit-btn'));

      await waitFor(() => {
        expect(updateSpy).toHaveBeenCalledWith(
          'listing_rejected_01',
          expect.objectContaining({
            title: 'Căn hộ chung cư cao cấp đã cập nhật',
            images: ['/api/uploads/existing-1.jpg'],
          }),
        );
      });
    });
  });

  describe('6. Owner Inquiries (InquiriesTab)', () => {
    const mockInquiries: InquiryItem[] = [
      {
        id: 'inq_01',
        listingId: 'listing_01',
        status: 'NEW',
        createdAt: '2026-11-08T09:00:00.000Z',
        updatedAt: '2026-11-08T09:00:00.000Z',
        listing: {
          id: 'listing_01',
          title: 'Nhà phố Đống Đa',
          description: 'Mô tả chi tiết',
          propertyType: 'HOUSE',
          transactionType: 'FOR_SALE',
          priceVnd: '12000000000',
          rentalPeriod: null,
          areaSqm: 80,
          province: 'Hà Nội',
          district: 'Quận Đống Đa',
          ward: 'Phường Ô Chợ Dừa',
          status: 'APPROVED',
          createdAt: '2026-11-01T00:00:00.000Z',
          updatedAt: '2026-11-01T00:00:00.000Z',
          images: [],
        },
      },
    ];

    it('renders received inquiries for owner listings', async () => {
      vi.spyOn(apiClient, 'getInquiriesForOwnedListings').mockResolvedValueOnce({
        data: mockInquiries,
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      });

      render(
        <AppLocaleProvider locale="vi">
          <InquiriesTab locale="vi" />
        </AppLocaleProvider>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('inquiry-item-inq_01')).toBeDefined();
      });

      expect(screen.getByText('Nhà phố Đống Đa')).toBeDefined();
      expect(screen.getByText('Mới tạo / Chờ xử lý')).toBeDefined();
    });
  });

  describe('7. CreateListingModal Multi-Photo Device Upload', () => {
    it('uploads photos from device picker, supports cover selection & removal, and submits uploaded URLs', async () => {
      const uploadSpy = vi.spyOn(apiClient, 'uploadListingImages').mockResolvedValueOnce({
        files: [
          { url: '/api/uploads/pic-1.jpg', name: 'pic-1.jpg', size: 1200, mimeType: 'image/jpeg' },
          { url: '/api/uploads/pic-2.jpg', name: 'pic-2.jpg', size: 1500, mimeType: 'image/jpeg' },
        ],
      });
      const createSpy = vi.spyOn(apiClient, 'createListing').mockResolvedValueOnce({
        id: 'lst_uploaded_01',
        title: 'Nhà phố Quận 1 có ảnh thật',
        description: 'Mô tả chi tiết bất động sản đầy đủ tiện ích xung quanh',
        propertyType: 'APARTMENT',
        transactionType: 'FOR_SALE',
        priceVnd: '5000000000',
        rentalPeriod: null,
        areaSqm: 85,
        province: 'TP. Hồ Chí Minh',
        district: 'Quận 1',
        ward: 'Phường Bến Nghé',
        streetAddress: null,
        latitude: null,
        longitude: null,
        status: 'DRAFT',
        createdAt: '2026-11-30T10:00:00.000Z',
        updatedAt: '2026-11-30T10:00:00.000Z',
        images: [
          { id: 'img_1', url: '/api/uploads/pic-2.jpg', order: 0 },
          { id: 'img_2', url: '/api/uploads/pic-1.jpg', order: 1 },
        ],
      });

      const onClose = vi.fn();
      const onSuccess = vi.fn();

      render(
        <AppLocaleProvider locale="vi">
          <CreateListingModal isOpen={true} onClose={onClose} onSuccess={onSuccess} />
        </AppLocaleProvider>,
      );

      // Upload 2 photos via file input (Desktop Documents / Mobile Gallery)
      const fileInput = screen.getByTestId('listing-image-file-input') as HTMLInputElement;
      const file1 = new File(['dummy1'], 'pic-1.jpg', { type: 'image/jpeg' });
      const file2 = new File(['dummy2'], 'pic-2.jpg', { type: 'image/jpeg' });

      fireEvent.change(fileInput, { target: { files: [file1, file2] } });

      await waitFor(() => {
        expect(uploadSpy).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId('listing-images-counter').textContent).toBe('2 / 12');
      });

      // Promote 2nd photo to be the cover photo
      fireEvent.click(screen.getByTestId('set-cover-btn-1'));

      // Fill required listing fields and submit
      fireEvent.change(screen.getByTestId('create-listing-title-input'), {
        target: { value: 'Nhà phố Quận 1 có ảnh thật' },
      });
      fireEvent.change(screen.getByTestId('create-listing-price-input'), {
        target: { value: '5000000000' },
      });
      fireEvent.change(screen.getByTestId('create-listing-area-input'), {
        target: { value: '85' },
      });
      fireEvent.change(screen.getByTestId('create-listing-description-input'), {
        target: { value: 'Mô tả chi tiết bất động sản đầy đủ tiện ích xung quanh' },
      });

      fireEvent.click(screen.getByTestId('create-listing-submit-btn'));

      await waitFor(() => {
        expect(createSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Nhà phố Quận 1 có ảnh thật',
            images: ['/api/uploads/pic-2.jpg', '/api/uploads/pic-1.jpg'],
          }),
        );
        expect(onSuccess).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('8. Localized Access Denied Errors (VI & EN)', () => {
    it('renders Vietnamese translated Access Denied banner in AssignedLeadsTab, MlsTab, and InquiriesTab when locale is vi', async () => {
      vi.spyOn(apiClient, 'getAssignedContactRequests').mockRejectedValueOnce(
        new ApiClientError(403, 'Access denied: required role (AGENT), but current user has role (ADMIN)'),
      );
      vi.spyOn(apiClient, 'getReceivedMlsShares').mockRejectedValueOnce(
        new ApiClientError(403, 'Access denied: required role (AGENT), but current user has role (ADMIN)'),
      );
      vi.spyOn(apiClient, 'getInquiriesForOwnedListings').mockRejectedValueOnce(
        new ApiClientError(403, 'Access denied: required role (OWNER, AGENT), but current user has role (ADMIN)'),
      );

      render(
        <AppLocaleProvider locale="vi">
          <div>
            <AssignedLeadsTab locale="vi" />
            <MlsTab locale="vi" />
            <InquiriesTab locale="vi" />
          </div>
        </AppLocaleProvider>,
      );

      await waitFor(() => {
        expect(
          screen.getAllByText(
            'Truy cập bị từ chối: Chức năng này yêu cầu vai trò Môi giới, nhưng tài khoản hiện tại của bạn đang có vai trò Quản trị viên.',
          ),
        ).toHaveLength(2);
        expect(
          screen.getByText(
            'Truy cập bị từ chối: Chức năng này yêu cầu vai trò Chủ nhà, Môi giới, nhưng tài khoản hiện tại của bạn đang có vai trò Quản trị viên.',
          ),
        ).toBeDefined();
      });
    });

    it('renders English translated Access Denied banner in Workspace tabs when locale is en', async () => {
      vi.spyOn(apiClient, 'getAssignedContactRequests').mockRejectedValueOnce(
        new ApiClientError(403, 'Access denied: required role (AGENT), but current user has role (ADMIN)'),
      );
      vi.spyOn(apiClient, 'getInquiriesForOwnedListings').mockRejectedValueOnce(
        new ApiClientError(403, 'Access denied: required role (OWNER, AGENT), but current user has role (ADMIN)'),
      );

      render(
        <AppLocaleProvider locale="en">
          <div>
            <AssignedLeadsTab locale="en" />
            <InquiriesTab locale="en" />
          </div>
        </AppLocaleProvider>,
      );

      await waitFor(() => {
        expect(
          screen.getByText(
            'Access denied: This feature requires the Agent role, but your current account has the Administrator role.',
          ),
        ).toBeDefined();
        expect(
          screen.getByText(
            'Access denied: This feature requires the Property Owner, Agent role, but your current account has the Administrator role.',
          ),
        ).toBeDefined();
      });
    });
  });

  describe('9. GrantMlsModal Dynamic Approved Listings & Live Agent Selector', () => {
    it('loads approved listings and active registered agents automatically and grants MLS share', async () => {
      vi.spyOn(apiClient, 'getMyListings').mockResolvedValueOnce({
        data: [
          {
            id: 'lst_approved_99',
            title: 'Căn hộ Landmark 81 đã duyệt',
            description: 'Mô tả đầy đủ căn hộ cao cấp',
            propertyType: 'APARTMENT',
            transactionType: 'FOR_SALE',
            priceVnd: '8000000000',
            rentalPeriod: null,
            areaSqm: 90,
            province: 'TP. Hồ Chí Minh',
            district: 'Bình Thạnh',
            ward: 'Phường 22',
            streetAddress: null,
            latitude: null,
            longitude: null,
            status: 'APPROVED',
            createdAt: '2026-11-30T00:00:00.000Z',
            updatedAt: '2026-11-30T00:00:00.000Z',
            images: [],
          },
        ],
        meta: { total: 1, page: 1, limit: 50, totalPages: 1 },
      });
      vi.spyOn(apiClient, 'getEligibleMlsAgents').mockResolvedValueOnce([
        { id: 'usr_my_agent', fullName: 'Môi Giới Tự Đăng Ký', email: 'myagent@gmail.com' },
      ]);
      const grantSpy = vi.spyOn(apiClient, 'grantMlsShare').mockResolvedValueOnce({
        id: 'share_new_01',
        permission: 'MANAGE',
        expiresAt: null,
        createdAt: '2026-12-01T00:00:00.000Z',
        listing: {} as ReceivedMlsShareItem['listing'],
      });

      const onClose = vi.fn();
      const onSuccess = vi.fn();

      render(
        <AppLocaleProvider locale="vi">
          <GrantMlsModal isOpen={true} onClose={onClose} onSuccess={onSuccess} />
        </AppLocaleProvider>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('grant-mls-listing-select')).toBeDefined();
        expect(screen.getByTestId('grant-mls-agent-select')).toBeDefined();
      });

      expect(screen.getByText(/Môi Giới Tự Đăng Ký — myagent@gmail\.com/)).toBeDefined();
      fireEvent.click(screen.getByTestId('grant-mls-permission-manage'));
      fireEvent.click(screen.getByTestId('grant-mls-submit-btn'));

      await waitFor(() => {
        expect(grantSpy).toHaveBeenCalledWith({
          listingId: 'lst_approved_99',
          recipientId: 'usr_my_agent',
          permission: 'MANAGE',
          expiresAt: undefined,
        });
        expect(onSuccess).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('10. Delete, Archive, Outbound MLS Revoke & Lead Note UI', () => {
    it('allows revoking an active outbound MLS share inside GrantMlsModal', async () => {
      vi.spyOn(apiClient, 'getMyListings').mockResolvedValueOnce({
        data: [
          {
            id: 'lst_approved_100',
            title: 'Biệt thự Thảo Điền đã duyệt',
            description: 'Mô tả biệt thự',
            propertyType: 'VILLA',
            transactionType: 'FOR_SALE',
            priceVnd: '25000000000',
            rentalPeriod: null,
            areaSqm: 250,
            province: 'TP. Hồ Chí Minh',
            district: 'Thủ Đức',
            ward: 'Thảo Điền',
            streetAddress: null,
            latitude: null,
            longitude: null,
            status: 'APPROVED',
            createdAt: '2026-11-30T00:00:00.000Z',
            updatedAt: '2026-11-30T00:00:00.000Z',
            images: [],
          },
        ],
        meta: { total: 1, page: 1, limit: 50, totalPages: 1 },
      });
      vi.spyOn(apiClient, 'getEligibleMlsAgents').mockResolvedValueOnce([]);
      vi.spyOn(apiClient, 'getListingMlsShares').mockResolvedValueOnce({
        data: [
          {
            id: 'share_active_01',
            permission: 'VIEW',
            isActive: true,
            revokedAt: null,
            expiresAt: null,
            createdAt: '2026-12-01T00:00:00.000Z',
            receivedBy: {
              id: 'agent_1',
              fullName: 'Môi giới A',
              email: 'agenta@example.test',
            },
          },
        ],
        meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
      });
      const revokeSpy = vi.spyOn(apiClient, 'revokeMlsShare').mockResolvedValueOnce({
        id: 'share_active_01',
        isActive: false,
      });

      render(
        <AppLocaleProvider locale="vi">
          <GrantMlsModal isOpen={true} onClose={vi.fn()} />
        </AppLocaleProvider>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('revoke-outbound-share-btn-share_active_01')).toBeDefined();
      });

      fireEvent.click(screen.getByTestId('revoke-outbound-share-btn-share_active_01'));

      await waitFor(() => {
        expect(revokeSpy).toHaveBeenCalledWith('share_active_01');
      });
    });

    it('sends optional follow-up note when agent completes a lead', async () => {
      vi.spyOn(apiClient, 'getAssignedContactRequests').mockResolvedValueOnce({
        data: [
          {
            id: 'lead_note_01',
            listingId: 'lst_1',
            buyerId: 'buyer_1',
            message: 'Tôi muốn xem nhà cuối tuần',
            contactConsent: true,
            status: 'IN_PROGRESS',
            createdAt: '2026-12-01T00:00:00.000Z',
            updatedAt: '2026-12-01T00:00:00.000Z',
            buyer: {
              id: 'buyer_1',
              fullName: 'Nguyễn Văn Mua',
              email: 'buyer@example.test',
              phone: '0909123456',
            },
            listing: {
              id: 'lst_1',
              title: 'Nhà phố Quận 1',
              description: 'Mô tả nhà phố Quận 1',
              propertyType: 'HOUSE',
              transactionType: 'FOR_SALE',
              priceVnd: '12000000000',
              rentalPeriod: null,
              areaSqm: 100,
              district: 'Quận 1',
              province: 'TP. Hồ Chí Minh',
              ward: null,
              status: 'APPROVED',
              createdAt: '2026-12-01T00:00:00.000Z',
              updatedAt: '2026-12-01T00:00:00.000Z',
              images: [],
            },
          },
        ],
        meta: { total: 1, page: 1, limit: 50, totalPages: 1 },
      });
      const updateSpy = vi.spyOn(apiClient, 'updateContactRequestStatus').mockResolvedValueOnce({
        id: 'lead_note_01',
        listingId: 'lst_1',
        buyerId: 'buyer_1',
        message: 'Tôi muốn xem nhà cuối tuần',
        status: 'COMPLETED',
        contactConsent: true,
        assignedAgentId: 'agent_1',
        createdAt: '2026-12-01T00:00:00.000Z',
      });

      render(
        <AppLocaleProvider locale="vi">
          <AssignedLeadsTab locale="vi" />
        </AppLocaleProvider>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('lead-note-input-lead_note_01')).toBeDefined();
      });

      fireEvent.change(screen.getByTestId('lead-note-input-lead_note_01'), {
        target: { value: 'Đã dẫn khách xem nhà trực tiếp' },
      });
      fireEvent.click(screen.getByTestId('complete-lead-btn-lead_note_01'));

      await waitFor(() => {
        expect(updateSpy).toHaveBeenCalledWith(
          'lead_note_01',
          'COMPLETED',
          'Đã dẫn khách xem nhà trực tiếp',
        );
      });
    });
  });
});
