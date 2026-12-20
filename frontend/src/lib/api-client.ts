import {
  CurrentUserResponse,
  LoginRequest,
  LoginResponse,
  PasswordResetRequestInput,
  PasswordResetRequestResponse,
  RegisterRequest,
  RegisterResponse,
  ResetPasswordInput,
  ResetPasswordResponse,
  VerifyPasswordResetInput,
  VerifyPasswordResetResponse,
  CreateContactRequestInput,
  ContactRequestResponse,
  MyListingsResponse,
  CreateListingInput,
  MyListingItem,
  AssignedLeadsResponse,
  ContactRequestStatus,
  InquiriesResponse,
  ReceivedMlsSharesResponse,
  GrantMlsShareInput,
  ReceivedMlsShareItem,
  ListingMlsSharesResponse,
  MlsAgentOption,
  MyContactRequestsResponse,
  UpdateListingInput,
  AdminListingsResponse,
  AdminListingItem,
  ModerationLogItem,
  AdminContactRequestsResponse,
  RequestAssignmentHistoryItem,
  AdminUsersResponse,
  AdminUserItem,
  AdminAgentOption,
  AdminMlsSharesResponse,
  Role,
  BoostTier,
  AgentContractItem,
  ConsignmentRequestItem,
  ConsignmentStatus,
  PropertyType,
  TransactionType,
  SavedListingIdsResponse,
  SavedListingsResponse,
} from '@/types';

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly errorDetails: string[];
  public readonly rawError?: string;

  constructor(statusCode: number, message: string | string[], rawError?: string) {
    const formattedMessage = Array.isArray(message) ? message.join(', ') : message;
    super(formattedMessage);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.errorDetails = Array.isArray(message) ? message : [message];
    this.rawError = rawError;
  }
}

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl = '') {
    this.baseUrl = baseUrl;
  }

  /**
   * Centralized HTTP request executor with timeout & error normalization
   */
  public async request<T>(
    endpoint: string,
    options: RequestInit = {},
    timeoutMs = 15000,
  ): Promise<T> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const url = `${this.baseUrl}${endpoint}`;
    const headers = new Headers(options.headers || {});

    if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
      headers.set('Content-Type', 'application/json');
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal,
      });

      // Handle HTTP 204 No Content
      if (response.status === 204) {
        return {} as T;
      }

      let data: Record<string, unknown> | null = null;
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        try {
          data = (await response.json()) as Record<string, unknown>;
        } catch {
          data = null;
        }
      } else {
        const text = await response.text();
        data = text ? { message: text } : null;
      }

      if (!response.ok) {
        const statusCode = response.status;
        const message =
          (data?.message as string | string[] | undefined) ||
          (statusCode === 401
            ? 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ'
            : statusCode === 403
              ? 'Bạn không có quyền thực hiện thao tác này'
              : statusCode === 404
                ? 'Không tìm thấy tài nguyên yêu cầu'
                : statusCode === 409
                  ? 'Dữ liệu đã bị thay đổi đồng thời. Vui lòng tải lại trang và thử lại.'
                  : 'Đã xảy ra lỗi trên máy chủ. Vui lòng thử lại sau.');
        const rawError = data?.error as string | undefined;

        throw new ApiClientError(statusCode, message, rawError);
      }

      return data as unknown as T;
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        throw err;
      }

      if (err instanceof Error && err.name === 'AbortError') {
        throw new ApiClientError(
          408,
          'Yêu cầu quá thời gian chờ (Timeout). Vui lòng kiểm tra lại kết nối mạng.',
          'Request Timeout',
        );
      }

      const errorMessage =
        err instanceof Error
          ? err.message
          : 'Không thể kết nối đến máy chủ. Vui lòng thử lại sau.';

      throw new ApiClientError(
        500,
        errorMessage,
        'Network Error',
      );
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // ── Authentication Endpoints (BFF) ───────────────────────────

  public async login(credentials: LoginRequest): Promise<LoginResponse> {
    return this.request<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  }

  public async register(data: RegisterRequest): Promise<RegisterResponse> {
    return this.request<RegisterResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  public async getMe(): Promise<CurrentUserResponse> {
    return this.request<CurrentUserResponse>('/api/auth/me', {
      method: 'GET',
    });
  }

  public async createContactRequest(
    data: CreateContactRequestInput,
  ): Promise<ContactRequestResponse> {
    return this.request<ContactRequestResponse>('/api/contact-requests', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  public async logout(): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>('/api/auth/logout', {
      method: 'POST',
    });
  }

  public async requestPasswordReset(
    data: PasswordResetRequestInput,
  ): Promise<PasswordResetRequestResponse> {
    return this.request<PasswordResetRequestResponse>('/api/auth/login', {
      method: 'PATCH',
      body: JSON.stringify({ action: 'request', ...data }),
    });
  }

  public async verifyPasswordResetCode(
    data: VerifyPasswordResetInput,
  ): Promise<VerifyPasswordResetResponse> {
    return this.request<VerifyPasswordResetResponse>('/api/auth/login', {
      method: 'PATCH',
      body: JSON.stringify({ action: 'verify', ...data }),
    });
  }

  public async resetPassword(
    data: ResetPasswordInput,
  ): Promise<ResetPasswordResponse> {
    return this.request<ResetPasswordResponse>('/api/auth/login', {
      method: 'PATCH',
      body: JSON.stringify({ action: 'reset', ...data }),
    });
  }

  // ── Workspace: Listings Endpoints (BFF) ─────────────────────

  public async getMyListings(params?: {
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<MyListingsResponse> {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return this.request<MyListingsResponse>(`/api/listings/mine${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    });
  }

  public async createListing(
    data: CreateListingInput,
  ): Promise<MyListingItem> {
    return this.request<MyListingItem>('/api/listings', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  public async updateListing(
    id: string,
    data: UpdateListingInput,
  ): Promise<MyListingItem> {
    return this.request<MyListingItem>(
      `/api/listings/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(data),
      },
    );
  }

  public async uploadListingImages(
    files: File[],
  ): Promise<{
    files: Array<{
      url: string;
      name: string;
      size: number;
      mimeType: string;
    }>;
  }> {
    const formData = new FormData();
    for (const file of files) {
      formData.append('files', file);
    }
    return this.request<{
      files: Array<{
        url: string;
        name: string;
        size: number;
        mimeType: string;
      }>;
    }>(
      '/api/uploads',
      {
        method: 'POST',
        body: formData,
      },
      60000,
    );
  }

  public async submitListing(
    id: string,
  ): Promise<{ id: string; status: string; message: string }> {
    return this.request<{ id: string; status: string; message: string }>(
      `/api/listings/${encodeURIComponent(id)}/submit`,
      {
        method: 'POST',
      },
    );
  }

  public async deleteListing(
    id: string,
  ): Promise<{ id: string; deleted: boolean; message: string }> {
    return this.request<{ id: string; deleted: boolean; message: string }>(
      `/api/listings/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
      },
    );
  }

  public async archiveListing(
    id: string,
  ): Promise<{ id: string; status: string; message: string }> {
    return this.request<{ id: string; status: string; message: string }>(
      `/api/listings/${encodeURIComponent(id)}/archive`,
      {
        method: 'POST',
      },
    );
  }

  public async boostListing(
    id: string,
    tier: BoostTier,
  ): Promise<{
    id: string;
    boostTier: BoostTier;
    boostPriority: number;
    boostExpiresAt: string | null;
    simulatedPriceVnd: number;
    message: string;
  }> {
    return this.request(
      `/api/listings/${encodeURIComponent(id)}/boost`,
      {
        method: 'POST',
        body: JSON.stringify({ tier }),
      },
    );
  }

  // ── Workspace: Contact Requests & Leads (BFF) ───────────────

  public async getMyContactRequests(params?: {
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<MyContactRequestsResponse> {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return this.request<MyContactRequestsResponse>(
      `/api/contact-requests/my-requests${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
    );
  }

  public async getAssignedContactRequests(params?: {
    status?: string;
    leadRating?: string;
    sortBy?: 'newest' | 'score';
    page?: number;
    limit?: number;
  }): Promise<AssignedLeadsResponse> {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.leadRating) query.set('leadRating', params.leadRating);
    if (params?.sortBy) query.set('sortBy', params.sortBy);
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return this.request<AssignedLeadsResponse>(
      `/api/contact-requests/assigned${qs ? `?${qs}` : ''}`,
      {
        method: 'GET',
      },
    );
  }

  public async updateContactRequestStatus(
    id: string,
    status: ContactRequestStatus,
    note?: string,
  ): Promise<ContactRequestResponse> {
    return this.request<ContactRequestResponse>(
      `/api/contact-requests/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status, note }),
      },
    );
  }

  public async getInquiriesForOwnedListings(params?: {
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<InquiriesResponse> {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return this.request<InquiriesResponse>(
      `/api/contact-requests/for-owned-listings${qs ? `?${qs}` : ''}`,
      {
        method: 'GET',
      },
    );
  }

  // ── Workspace: MLS Collaboration Endpoints (BFF) ───────────

  public async getReceivedMlsShares(params?: {
    page?: number;
    limit?: number;
    province?: string;
    district?: string;
    propertyType?: string;
    transactionType?: string;
  }): Promise<ReceivedMlsSharesResponse> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.province) query.set('province', params.province);
    if (params?.district) query.set('district', params.district);
    if (params?.propertyType) query.set('propertyType', params.propertyType);
    if (params?.transactionType) query.set('transactionType', params.transactionType);
    const qs = query.toString();
    return this.request<ReceivedMlsSharesResponse>(
      `/api/mls/shares/received${qs ? `?${qs}` : ''}`,
      {
        method: 'GET',
      },
    );
  }

  public async getEligibleMlsAgents(): Promise<MlsAgentOption[]> {
    return this.request<MlsAgentOption[]>('/api/mls/agents', {
      method: 'GET',
    });
  }

  public async grantMlsShare(
    data: GrantMlsShareInput,
  ): Promise<ReceivedMlsShareItem> {
    return this.request<ReceivedMlsShareItem>('/api/mls/shares', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  public async getListingMlsShares(
    listingId: string,
    params?: { isActive?: boolean; page?: number; limit?: number },
  ): Promise<ListingMlsSharesResponse> {
    const query = new URLSearchParams();
    if (params?.isActive !== undefined) query.set('isActive', String(params.isActive));
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return this.request<ListingMlsSharesResponse>(
      `/api/mls/listings/${encodeURIComponent(listingId)}/shares${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
    );
  }

  public async revokeMlsShare(
    shareId: string,
    reason?: string,
  ): Promise<{ id: string; isActive: boolean; message?: string }> {
    return this.request<{ id: string; isActive: boolean; message?: string }>(
      `/api/mls/shares/${encodeURIComponent(shareId)}/revoke`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      },
    );
  }

  // ── Admin: Moderation, Requests, Users & MLS Oversight ────────

  public async getAdminListings(params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
  }): Promise<AdminListingsResponse> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.status) query.set('status', params.status);
    if (params?.search) query.set('search', params.search);
    const qs = query.toString();
    return this.request<AdminListingsResponse>(
      `/api/admin/listings${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
    );
  }

  public async moderateListing(
    id: string,
    data: { status: 'APPROVED' | 'REJECTED'; reason?: string },
  ): Promise<AdminListingItem> {
    return this.request<AdminListingItem>(
      `/api/admin/listings/${encodeURIComponent(id)}/moderate`,
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
    );
  }

  public async getModerationHistory(id: string): Promise<ModerationLogItem[]> {
    return this.request<ModerationLogItem[]>(
      `/api/admin/listings/${encodeURIComponent(id)}/history`,
      { method: 'GET' },
    );
  }

  public async getAdminContactRequests(params?: {
    page?: number;
    limit?: number;
    status?: string;
    leadRating?: string;
    sortBy?: 'newest' | 'score';
    unassigned?: boolean;
    agentId?: string;
  }): Promise<AdminContactRequestsResponse> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.status) query.set('status', params.status);
    if (params?.leadRating) query.set('leadRating', params.leadRating);
    if (params?.sortBy) query.set('sortBy', params.sortBy);
    if (params?.unassigned !== undefined) query.set('unassigned', String(params.unassigned));
    if (params?.agentId) query.set('agentId', params.agentId);
    const qs = query.toString();
    return this.request<AdminContactRequestsResponse>(
      `/api/admin/requests${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
    );
  }

  public async assignContactRequest(
    id: string,
    data: { agentId: string; note?: string },
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      `/api/admin/requests/${encodeURIComponent(id)}/assign`,
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
    );
  }

  public async reassignContactRequest(
    id: string,
    data: { newAgentId: string; reason: string },
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      `/api/admin/requests/${encodeURIComponent(id)}/reassign`,
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
    );
  }

  public async reopenContactRequest(
    id: string,
    data: { reason: string },
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      `/api/admin/requests/${encodeURIComponent(id)}/reopen`,
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
    );
  }

  public async getContactRequestAssignments(
    id: string,
  ): Promise<RequestAssignmentHistoryItem[]> {
    const res = await this.request<{
      contactRequestId: string;
      assignments: RequestAssignmentHistoryItem[];
    }>(
      `/api/admin/requests/${encodeURIComponent(id)}/assignments`,
      { method: 'GET' },
    );
    return res.assignments;
  }

  public async getAdminUsers(params?: {
    page?: number;
    limit?: number;
    role?: string;
    isActive?: boolean;
    search?: string;
  }): Promise<AdminUsersResponse> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.role) query.set('role', params.role);
    if (params?.isActive !== undefined) query.set('isActive', String(params.isActive));
    if (params?.search) query.set('search', params.search);
    const qs = query.toString();
    return this.request<AdminUsersResponse>(
      `/api/admin/users${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
    );
  }

  public async getAdminAgents(): Promise<AdminAgentOption[]> {
    return this.request<AdminAgentOption[]>('/api/admin/agents', {
      method: 'GET',
    });
  }

  public async updateUserRole(
    id: string,
    data: { role: Role },
  ): Promise<AdminUserItem> {
    return this.request<AdminUserItem>(
      `/api/admin/users/${encodeURIComponent(id)}/role`,
      {
        method: 'PATCH',
        body: JSON.stringify(data),
      },
    );
  }

  public async updateUserStatus(
    id: string,
    data: { isActive: boolean },
  ): Promise<AdminUserItem> {
    return this.request<AdminUserItem>(
      `/api/admin/users/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify(data),
      },
    );
  }

  public async upsertAgentContract(
    id: string,
    data: Omit<AgentContractItem, 'id' | 'agentId' | 'createdAt' | 'updatedAt'>,
  ): Promise<AgentContractItem> {
    return this.request<AgentContractItem>(
      `/api/admin/users/${encodeURIComponent(id)}/contract`,
      {
        method: 'PATCH',
        body: JSON.stringify(data),
      },
    );
  }

  // ── Consignments (Ký gửi bán hộ) ─────────────────────────────

  public async createConsignment(data: {
    title: string;
    propertyType: PropertyType;
    transactionType: TransactionType;
    expectedPriceVnd: string;
    areaSqm: number;
    province: string;
    district: string;
    ward?: string;
    notes?: string;
  }): Promise<ConsignmentRequestItem> {
    return this.request<ConsignmentRequestItem>(
      '/api/contact-requests/consignments',
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
    );
  }

  public async getMyConsignments(): Promise<ConsignmentRequestItem[]> {
    return this.request<ConsignmentRequestItem[]>(
      '/api/contact-requests/consignments?scope=mine',
      { method: 'GET' },
    );
  }

  public async getAssignedConsignments(): Promise<ConsignmentRequestItem[]> {
    return this.request<ConsignmentRequestItem[]>(
      '/api/contact-requests/consignments?scope=assigned',
      { method: 'GET' },
    );
  }

  public async getAdminConsignments(): Promise<ConsignmentRequestItem[]> {
    return this.request<ConsignmentRequestItem[]>(
      '/api/contact-requests/consignments?scope=admin',
      { method: 'GET' },
    );
  }

  public async assignConsignment(
    id: string,
    agentId: string,
  ): Promise<ConsignmentRequestItem> {
    return this.request<ConsignmentRequestItem>(
      `/api/contact-requests/consignments/${encodeURIComponent(id)}/assign`,
      {
        method: 'PATCH',
        body: JSON.stringify({ agentId }),
      },
    );
  }

  public async updateConsignmentStatus(
    id: string,
    status: ConsignmentStatus,
  ): Promise<ConsignmentRequestItem> {
    return this.request<ConsignmentRequestItem>(
      `/api/contact-requests/consignments/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
    );
  }

  public async getAdminMlsShares(params?: {
    page?: number;
    limit?: number;
    isActive?: boolean;
  }): Promise<AdminMlsSharesResponse> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.isActive !== undefined) query.set('isActive', String(params.isActive));
    const qs = query.toString();
    return this.request<AdminMlsSharesResponse>(
      `/api/admin/mls${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
    );
  }

  public async revokeMlsShareAsAdmin(
    id: string,
    reason?: string,
  ): Promise<{ id: string; isActive: boolean }> {
    return this.request<{ id: string; isActive: boolean }>(
      `/api/admin/mls/${encodeURIComponent(id)}/revoke`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      },
    );
  }

  // ── Saved Listings (BFF) ────────────────────────────────────

  public async getSavedListingIds(): Promise<SavedListingIdsResponse> {
    return this.request<SavedListingIdsResponse>('/api/saved-listings/ids', {
      method: 'GET',
    });
  }

  public async getSavedListings(params?: {
    page?: number;
    limit?: number;
  }): Promise<SavedListingsResponse> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return this.request<SavedListingsResponse>(
      `/api/saved-listings${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
    );
  }

  public async saveListing(
    listingId: string,
  ): Promise<{ saved: boolean; listingId: string }> {
    return this.request<{ saved: boolean; listingId: string }>(
      `/api/saved-listings/${encodeURIComponent(listingId)}`,
      { method: 'POST' },
    );
  }

  public async unsaveListing(
    listingId: string,
  ): Promise<{ saved: boolean; listingId: string }> {
    return this.request<{ saved: boolean; listingId: string }>(
      `/api/saved-listings/${encodeURIComponent(listingId)}`,
      { method: 'DELETE' },
    );
  }
}

export const apiClient = new ApiClient();
