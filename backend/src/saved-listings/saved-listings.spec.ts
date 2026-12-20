import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { SavedListingsController } from './saved-listings.controller.js';
import { SavedListingsService } from './saved-listings.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { ROLES_KEY } from '../auth/decorators/roles.decorator.js';
import { ListingStatus, PropertyType, Role, TransactionType } from '../generated/prisma/enums.js';

describe('SavedListingsModule Unit Tests', () => {
  let service: SavedListingsService;
  let controller: SavedListingsController;

  let listingsStore: Map<string, any>;
  let savedStore: Array<{
    id: string;
    userId: string;
    listingId: string;
    createdAt: Date;
  }>;

  const mockPrismaService = {
    listing: {
      findFirst: vi.fn(async ({ where, select }: { where: any; select?: any }) => {
        const item = listingsStore.get(where.id);
        if (!item) return null;
        if (where.status && item.status !== where.status) return null;
        if (select) {
          const out: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(select)) {
            if (v) out[k] = item[k];
          }
          return out;
        }
        return item;
      }),
    },
    savedListing: {
      findMany: vi.fn(async ({ where, select, skip, take }: { where: any; select?: any; skip?: number; take?: number }) => {
        const matched = savedStore
          .filter((entry) => {
            if (where.userId && entry.userId !== where.userId) return false;
            const listing = listingsStore.get(entry.listingId);
            if (!listing) return false;
            if (where.listing?.status && listing.status !== where.listing.status) return false;
            return true;
          })
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

        const s = skip ?? 0;
        const t = take ?? matched.length;
        const paged = matched.slice(s, s + t);

        return paged.map((entry) => {
          const listing = listingsStore.get(entry.listingId);
          if (select?.listingId && !select?.listing) {
            return { listingId: entry.listingId };
          }
          const listingSelect = select?.listing?.select;
          const formattedListing: Record<string, unknown> = {};
          if (listingSelect) {
            for (const [k, v] of Object.entries(listingSelect)) {
              if (v === true) formattedListing[k] = listing[k];
              else if (k === 'images') formattedListing[k] = listing.images ?? [];
            }
          }
          return {
            id: entry.id,
            createdAt: entry.createdAt,
            listing: listingSelect ? formattedListing : listing,
          };
        });
      }),
      count: vi.fn(async ({ where }: { where: any }) => {
        return savedStore.filter((entry) => {
          if (where.userId && entry.userId !== where.userId) return false;
          const listing = listingsStore.get(entry.listingId);
          if (!listing) return false;
          if (where.listing?.status && listing.status !== where.listing.status) return false;
          return true;
        }).length;
      }),
      upsert: vi.fn(async ({ where, create }: { where: any; create: any }) => {
        const existing = savedStore.find(
          (e) =>
            e.userId === where.userId_listingId.userId &&
            e.listingId === where.userId_listingId.listingId,
        );
        if (existing) return existing;
        const record = {
          id: `saved_${savedStore.length + 1}`,
          userId: create.userId,
          listingId: create.listingId,
          createdAt: new Date(),
        };
        savedStore.push(record);
        return record;
      }),
      deleteMany: vi.fn(async ({ where }: { where: any }) => {
        const before = savedStore.length;
        savedStore = savedStore.filter(
          (e) => !(e.userId === where.userId && e.listingId === where.listingId),
        );
        return { count: before - savedStore.length };
      }),
    },
  };

  beforeEach(async () => {
    listingsStore = new Map([
      [
        'lst_approved_1',
        {
          id: 'lst_approved_1',
          title: 'Căn hộ APPROVED 1',
          description: 'Mô tả căn hộ 1',
          propertyType: PropertyType.APARTMENT,
          transactionType: TransactionType.FOR_SALE,
          priceVnd: BigInt('3200000000'),
          rentalPeriod: null,
          areaSqm: 75,
          province: 'TP. Hồ Chí Minh',
          district: 'Quận 1',
          ward: 'Phường Bến Nghé',
          streetAddress: '123 Đường Riêng Tư',
          latitude: 10.77,
          longitude: 106.7,
          ownerId: 'usr_owner_1',
          status: ListingStatus.APPROVED,
          createdAt: new Date('2026-11-01T00:00:00.000Z'),
          updatedAt: new Date('2026-11-01T00:00:00.000Z'),
          images: [{ id: 'img_1', url: 'https://img.test/1.jpg', order: 0 }],
        },
      ],
      [
        'lst_draft_1',
        {
          id: 'lst_draft_1',
          title: 'Nhà DRAFT',
          description: 'Mô tả nháp',
          propertyType: PropertyType.HOUSE,
          transactionType: TransactionType.FOR_SALE,
          priceVnd: BigInt('5000000000'),
          rentalPeriod: null,
          areaSqm: 100,
          province: 'Hà Nội',
          district: 'Đống Đa',
          ward: null,
          status: ListingStatus.DRAFT,
          createdAt: new Date(),
          updatedAt: new Date(),
          images: [],
        },
      ],
    ]);
    savedStore = [];

    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [SavedListingsController],
      providers: [
        SavedListingsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    service = moduleRef.get(SavedListingsService);
    controller = moduleRef.get(SavedListingsController);
  });

  it('requires JwtAuthGuard and RolesGuard(BUYER, AGENT) on SavedListingsController', () => {
    const guards = Reflect.getMetadata('__guards__', SavedListingsController);
    expect(guards).toBeDefined();
    expect(guards).toContain(JwtAuthGuard);
    expect(guards).toContain(RolesGuard);
    const roles = Reflect.getMetadata(ROLES_KEY, SavedListingsController);
    expect(roles).toEqual([Role.BUYER, Role.AGENT]);
  });

  it('idempotently saves an APPROVED listing and returns saved: true', async () => {
    const first = await controller.saveListing('usr_buyer_1', 'lst_approved_1');
    const second = await controller.saveListing('usr_buyer_1', 'lst_approved_1');

    expect(first).toEqual({ saved: true, listingId: 'lst_approved_1' });
    expect(second).toEqual({ saved: true, listingId: 'lst_approved_1' });
    expect(savedStore).toHaveLength(1);
  });

  it('rejects saving non-APPROVED or non-existent listings with NotFoundException', async () => {
    await expect(service.saveListing('usr_buyer_1', 'lst_draft_1')).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.saveListing('usr_buyer_1', 'non_existent')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('returns saved listing IDs and paginated saved listings without exposing private fields', async () => {
    await service.saveListing('usr_buyer_1', 'lst_approved_1');

    const idsRes = await controller.getSavedListingIds('usr_buyer_1');
    expect(idsRes).toEqual({ listingIds: ['lst_approved_1'] });

    const listRes = await controller.getSavedListings('usr_buyer_1', { page: 1, limit: 12 });
    expect(listRes.meta.total).toBe(1);
    expect(listRes.data).toHaveLength(1);
    expect(listRes.data[0].listing.priceVnd).toBe('3200000000');
    expect((listRes.data[0].listing as any).streetAddress).toBeUndefined();
    expect((listRes.data[0].listing as any).latitude).toBeUndefined();
    expect((listRes.data[0].listing as any).longitude).toBeUndefined();
    expect((listRes.data[0].listing as any).ownerId).toBeUndefined();
  });

  it('idempotently unsaves a listing', async () => {
    await service.saveListing('usr_buyer_1', 'lst_approved_1');
    const res1 = await controller.unsaveListing('usr_buyer_1', 'lst_approved_1');
    const res2 = await controller.unsaveListing('usr_buyer_1', 'lst_approved_1');

    expect(res1).toEqual({ saved: false, listingId: 'lst_approved_1' });
    expect(res2).toEqual({ saved: false, listingId: 'lst_approved_1' });
    expect(savedStore).toHaveLength(0);
  });
});
