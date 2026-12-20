/**
 * Batdongsan Frontend Shared TypeScript Contracts
 * Aligned with Backend NestJS DTOs & Prisma Enums
 */

export type Role = 'BUYER' | 'OWNER' | 'AGENT' | 'ADMIN';

export type RegistrationIntent = 'BUYER' | 'OWNER' | 'AGENT';

export type ListingStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'ARCHIVED';

export type PropertyType =
  | 'APARTMENT'
  | 'HOUSE'
  | 'VILLA'
  | 'LAND'
  | 'COMMERCIAL'
  | 'OTHER';

export type TransactionType = 'FOR_SALE' | 'FOR_RENT';

export type RentalPeriod = 'MONTH' | 'QUARTER' | 'YEAR';

export type ContactRequestStatus =
  | 'NEW'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'REJECTED';

export type MlsSharePermission = 'VIEW' | 'MANAGE';

export type BoostTier = 'FREE' | 'SILVER' | 'DIAMOND';
export type EmploymentType = 'FULL_TIME' | 'PARTNER';
export type ContractStatus = 'ACTIVE' | 'EXPIRED';
export type ConsignmentStatus = 'NEW' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type FinancialReadiness = 'CASH_READY' | 'PRE_APPROVED_LOAN' | 'EXPLORING_LOAN' | 'UNKNOWN';
export type UrgencyLevel = 'WITHIN_30_DAYS' | 'ONE_TO_THREE_MONTHS' | 'THREE_TO_SIX_MONTHS' | 'BROWSING';
export type LeadRating = 'S' | 'A' | 'B' | 'C';

export interface LeadScoreBreakdown {
  financial: number;
  urgency: number;
  verification: number;
  engagement: number;
  clarity: number;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  phone?: string | null;
  avatarUrl?: string | null;
  registrationIntent?: RegistrationIntent | null;
  isActive?: boolean;
  createdAt?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  rememberMe?: boolean;
  userId?: string;
}

export interface LoginAccountOption {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  createdAt?: string;
}

export interface LoginResponse {
  user?: User;
  requiresAccountSelection?: boolean;
  accounts?: LoginAccountOption[];
}

export interface PasswordResetRequestInput {
  email: string;
  userId?: string;
}

export interface PasswordResetRequestResponse {
  sent?: boolean;
  deliveryMode?: 'gmail' | 'dev_console';
  email?: string;
  userId?: string;
  expiresInSeconds?: number;
  requiresAccountSelection?: boolean;
  accounts?: LoginAccountOption[];
}

export interface VerifyPasswordResetInput {
  email: string;
  code: string;
  userId?: string;
}

export interface VerifyPasswordResetResponse {
  verified: boolean;
  email: string;
  userId: string;
}

export interface ResetPasswordInput {
  email: string;
  code: string;
  newPassword: string;
  userId?: string;
}

export interface ResetPasswordResponse {
  success: boolean;
  message: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  registrationIntent?: RegistrationIntent;
}

export interface RegisterResponse {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  registrationIntent?: RegistrationIntent | null;
  createdAt: string;
}

export interface CurrentUserResponse {
  user: User;
}

export interface ApiError {
  statusCode: number;
  message: string | string[];
  error?: string;
}

export interface ListingImage {
  id: string;
  url: string;
  order: number;
}

/**
 * Public listing item returned by GET /api/listings.
 * Matches strict select projection in Backend ListingsService.getPublicListings.
 * Private fields (streetAddress, latitude, longitude, ownerId, owner PII) are excluded.
 */
export interface PublicListingSummary {
  id: string;
  title: string;
  description: string;
  propertyType: PropertyType;
  transactionType: TransactionType;
  priceVnd: string;
  rentalPeriod: RentalPeriod | null;
  areaSqm: number;
  province: string;
  district: string;
  ward: string | null;
  status: ListingStatus;
  boostTier?: BoostTier;
  boostPriority?: number;
  boostExpiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
  images: ListingImage[];
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PublicListingsResponse {
  data: PublicListingSummary[];
  meta: PaginationMeta;
}

export type ListingSortOption =
  | 'newest'
  | 'price_asc'
  | 'price_desc'
  | 'area_desc';

export interface PublicListingsQuery {
  page?: number;
  limit?: number;
  province?: string;
  district?: string;
  ward?: string;
  propertyType?: PropertyType;
  transactionType?: TransactionType;
  minPrice?: string;
  maxPrice?: string;
  minArea?: number;
  maxArea?: number;
  q?: string;
  sort?: ListingSortOption;
}

export interface SavedListingItem {
  id: string;
  savedAt: string;
  listing: PublicListingSummary;
}

export interface SavedListingsResponse {
  data: SavedListingItem[];
  meta: PaginationMeta;
}

export interface SavedListingIdsResponse {
  listingIds: string[];
}

export interface CreateContactRequestInput {
  listingId: string;
  message?: string;
  contactConsent: boolean;
  financialReadiness?: FinancialReadiness;
  urgencyLevel?: UrgencyLevel;
}

export interface ContactRequestResponse {
  id: string;
  listingId: string;
  buyerId: string;
  message: string | null;
  contactConsent: boolean;
  status: ContactRequestStatus;
  financialReadiness?: FinancialReadiness | null;
  urgencyLevel?: UrgencyLevel | null;
  leadScore?: number;
  leadRating?: LeadRating;
  leadScoreBreakdown?: LeadScoreBreakdown | null;
  createdAt: string;
  assignedAgentId: string | null;
}

export * from './workspace';
export * from './admin';
export * from './assistant';
