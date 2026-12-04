import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { QuerySavedListingsDto } from './dto/query-saved-listings.dto.js';
import { ListingStatus } from '../generated/prisma/enums.js';

const PUBLIC_LISTING_SELECT = {
  id: true,
  title: true,
  description: true,
  propertyType: true,
  transactionType: true,
  priceVnd: true,
  rentalPeriod: true,
  areaSqm: true,
  province: true,
  district: true,
  ward: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  images: {
    select: { id: true, url: true, order: true },
    orderBy: { order: 'asc' as const },
  },
};

@Injectable()
export class SavedListingsService {
  constructor(private readonly prisma: PrismaService) {}

  private formatListing<T extends { priceVnd: bigint }>(listing: T) {
    return {
      ...listing,
      priceVnd: listing.priceVnd.toString(),
    };
  }

  /**
   * GET /api/saved-listings/ids
   * Returns saved APPROVED listing IDs for the authenticated user in one query.
   */
  async getSavedListingIds(userId: string) {
    const records = await this.prisma.savedListing.findMany({
      where: {
        userId,
        listing: { status: ListingStatus.APPROVED },
      },
      select: { listingId: true },
      orderBy: { createdAt: 'desc' },
    });

    return {
      listingIds: records.map((r) => r.listingId),
    };
  }

  /**
   * GET /api/saved-listings
   * Paginated list of saved APPROVED listings with strict public allowlist.
   */
  async getSavedListings(userId: string, query: QuerySavedListingsDto) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 12));
    const skip = (page - 1) * limit;

    const where = {
      userId,
      listing: { status: ListingStatus.APPROVED },
    };

    const [total, items] = await Promise.all([
      this.prisma.savedListing.count({ where }),
      this.prisma.savedListing.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          createdAt: true,
          listing: {
            select: PUBLIC_LISTING_SELECT,
          },
        },
      }),
    ]);

    return {
      data: items.map((item) => ({
        id: item.id,
        savedAt: item.createdAt,
        listing: this.formatListing(item.listing),
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * POST /api/saved-listings/:listingId
   * Idempotently saves an APPROVED listing for the authenticated user.
   */
  async saveListing(userId: string, listingId: string) {
    const listing = await this.prisma.listing.findFirst({
      where: {
        id: listingId,
        status: ListingStatus.APPROVED,
      },
      select: { id: true },
    });

    if (!listing) {
      throw new NotFoundException('Listing not found');
    }

    await this.prisma.savedListing.upsert({
      where: {
        userId_listingId: {
          userId,
          listingId,
        },
      },
      create: {
        userId,
        listingId,
      },
      update: {},
    });

    return {
      saved: true,
      listingId,
    };
  }

  /**
   * DELETE /api/saved-listings/:listingId
   * Idempotently removes a saved listing for the authenticated user.
   */
  async unsaveListing(userId: string, listingId: string) {
    await this.prisma.savedListing.deleteMany({
      where: {
        userId,
        listingId,
      },
    });

    return {
      saved: false,
      listingId,
    };
  }
}
