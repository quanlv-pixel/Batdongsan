import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GET as getSavedListings } from '@/app/api/saved-listings/route';
import { GET as getSavedListingIds } from '@/app/api/saved-listings/ids/route';
import {
  POST as saveListing,
  DELETE as unsaveListing,
} from '@/app/api/saved-listings/[listingId]/route';

const mockCookieGet = vi.fn();

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: mockCookieGet,
  })),
}));

vi.mock('@/lib/server-config', () => ({
  getBackendBaseUrl: () => 'http://localhost:3001',
}));

describe('BFF Saved Listings Route Handlers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 when batdongsan_session cookie is missing across all routes', async () => {
    mockCookieGet.mockReturnValue(undefined);

    const resList = await getSavedListings(new Request('http://localhost:3000/api/saved-listings'));
    expect(resList.status).toBe(401);

    const resIds = await getSavedListingIds();
    expect(resIds.status).toBe(401);

    const resPost = await saveListing(new Request('http://localhost:3000/api/saved-listings/lst_1', { method: 'POST' }), {
      params: Promise.resolve({ listingId: 'lst_1' }),
    });
    expect(resPost.status).toBe(401);

    const resDel = await unsaveListing(new Request('http://localhost:3000/api/saved-listings/lst_1', { method: 'DELETE' }), {
      params: Promise.resolve({ listingId: 'lst_1' }),
    });
    expect(resDel.status).toBe(401);
  });

  it('sanitizes public allowlist fields on GET /api/saved-listings', async () => {
    mockCookieGet.mockReturnValue({ value: 'jwt_token' });
    vi.spyOn(global, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        data: [
          {
            id: 'saved_1',
            savedAt: '2026-11-01T00:00:00.000Z',
            listing: {
              id: 'lst_1',
              title: 'Căn hộ test',
              description: 'Mô tả',
              propertyType: 'APARTMENT',
              transactionType: 'FOR_SALE',
              priceVnd: '3000000000',
              rentalPeriod: null,
              areaSqm: 70,
              province: 'Hà Nội',
              district: 'Cầu Giấy',
              ward: 'Dịch Vọng',
              status: 'APPROVED',
              streetAddress: 'SECRET STREET',
              latitude: 21.03,
              longitude: 105.78,
              createdAt: '2026-11-01T00:00:00.000Z',
              updatedAt: '2026-11-01T00:00:00.000Z',
              images: [],
            },
          },
        ],
        meta: { total: 1, page: 1, limit: 12, totalPages: 1 },
      }),
    } as Response);

    const res = await getSavedListings(
      new Request('http://localhost:3000/api/saved-listings?page=1&limit=12'),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].listing.streetAddress).toBeUndefined();
    expect(body.data[0].listing.latitude).toBeUndefined();
    expect(body.data[0].listing.longitude).toBeUndefined();
  });

  it('proxies GET /ids, POST, and DELETE cleanly when authenticated', async () => {
    mockCookieGet.mockReturnValue({ value: 'jwt_token' });
    const fetchSpy = vi
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ listingIds: ['lst_1'] }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ saved: true, listingId: 'lst_1' }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ saved: false, listingId: 'lst_1' }),
      } as Response);

    const idsRes = await getSavedListingIds();
    expect(idsRes.status).toBe(200);
    expect(await idsRes.json()).toEqual({ listingIds: ['lst_1'] });

    const postRes = await saveListing(
      new Request('http://localhost:3000/api/saved-listings/lst_1', { method: 'POST' }),
      { params: Promise.resolve({ listingId: 'lst_1' }) },
    );
    expect(postRes.status).toBe(200);
    expect(await postRes.json()).toEqual({ saved: true, listingId: 'lst_1' });

    const delRes = await unsaveListing(
      new Request('http://localhost:3000/api/saved-listings/lst_1', { method: 'DELETE' }),
      { params: Promise.resolve({ listingId: 'lst_1' }) },
    );
    expect(delRes.status).toBe(200);
    expect(await delRes.json()).toEqual({ saved: false, listingId: 'lst_1' });
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it('returns generic 500 without leaking internal error details when fetch throws', async () => {
    mockCookieGet.mockReturnValue({ value: 'jwt_token' });
    vi.spyOn(global, 'fetch').mockRejectedValueOnce(
      new Error('Sensitive backend connection failure'),
    );

    const res = await getSavedListingIds();
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.message).toBe('Internal Server Error');
    expect(JSON.stringify(body)).not.toContain('Sensitive backend');
  });
});
