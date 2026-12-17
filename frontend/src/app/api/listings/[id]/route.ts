import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getBackendBaseUrl } from '@/lib/server-config';

const VALID_PROPERTY_TYPES = [
  'APARTMENT',
  'HOUSE',
  'VILLA',
  'LAND',
  'COMMERCIAL',
  'OTHER',
];

const VALID_TRANSACTION_TYPES = ['FOR_SALE', 'FOR_RENT'];
const VALID_RENTAL_PERIODS = ['MONTH', 'QUARTER', 'YEAR'];
const IMAGE_PATTERN = /^(\/api\/uploads\/[a-zA-Z0-9._-]+|https?:\/\/.+)$/;

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get('batdongsan_session')?.value;

    if (!sessionCookie) {
      return NextResponse.json(
        {
          statusCode: 401,
          error: 'Unauthorized',
          message: 'Vui lòng đăng nhập để chỉnh sửa tin đăng.',
        },
        { status: 401 },
      );
    }

    const { id } = await params;
    if (!id || !id.trim()) {
      return NextResponse.json(
        { statusCode: 400, message: 'Mã tin đăng không hợp lệ.' },
        { status: 400 },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { statusCode: 400, message: 'Dữ liệu yêu cầu không hợp lệ (JSON malformed).' },
        { status: 400 },
      );
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { statusCode: 400, message: 'Payload yêu cầu phải là một đối tượng JSON.' },
        { status: 400 },
      );
    }

    const raw = body as Record<string, unknown>;
    const payload: Record<string, unknown> = {};

    if (raw.title !== undefined) {
      if (
        typeof raw.title !== 'string' ||
        raw.title.trim().length < 5 ||
        raw.title.trim().length > 200
      ) {
        return NextResponse.json(
          { statusCode: 400, message: 'Tiêu đề tin đăng phải từ 5 đến 200 ký tự.' },
          { status: 400 },
        );
      }
      payload.title = raw.title.trim();
    }

    if (raw.description !== undefined) {
      if (typeof raw.description !== 'string' || raw.description.trim().length < 10) {
        return NextResponse.json(
          { statusCode: 400, message: 'Mô tả tin đăng phải có ít nhất 10 ký tự.' },
          { status: 400 },
        );
      }
      payload.description = raw.description.trim();
    }

    if (raw.propertyType !== undefined) {
      if (
        typeof raw.propertyType !== 'string' ||
        !VALID_PROPERTY_TYPES.includes(raw.propertyType)
      ) {
        return NextResponse.json(
          { statusCode: 400, message: 'Loại bất động sản không hợp lệ.' },
          { status: 400 },
        );
      }
      payload.propertyType = raw.propertyType;
    }

    if (raw.transactionType !== undefined) {
      if (
        typeof raw.transactionType !== 'string' ||
        !VALID_TRANSACTION_TYPES.includes(raw.transactionType)
      ) {
        return NextResponse.json(
          { statusCode: 400, message: 'Hình thức giao dịch không hợp lệ.' },
          { status: 400 },
        );
      }
      payload.transactionType = raw.transactionType;
    }

    if (raw.rentalPeriod !== undefined) {
      if (raw.rentalPeriod === null) {
        payload.rentalPeriod = null;
      } else if (
        typeof raw.rentalPeriod !== 'string' ||
        !VALID_RENTAL_PERIODS.includes(raw.rentalPeriod)
      ) {
        return NextResponse.json(
          {
            statusCode: 400,
            message: 'Kỳ hạn thuê phải hợp lệ (MONTH, QUARTER, YEAR) hoặc null.',
          },
          { status: 400 },
        );
      } else {
        payload.rentalPeriod = raw.rentalPeriod;
      }
    }

    if (raw.priceVnd !== undefined) {
      const priceStr =
        typeof raw.priceVnd === 'number'
          ? String(raw.priceVnd)
          : typeof raw.priceVnd === 'string'
            ? raw.priceVnd.trim()
            : '';
      if (!/^[1-9]\d*$/.test(priceStr)) {
        return NextResponse.json(
          { statusCode: 400, message: 'Mức giá VNĐ phải là số nguyên dương lớn hơn 0.' },
          { status: 400 },
        );
      }
      payload.priceVnd = priceStr;
    }

    if (raw.areaSqm !== undefined) {
      const areaNum =
        typeof raw.areaSqm === 'number' ? raw.areaSqm : parseFloat(String(raw.areaSqm));
      if (isNaN(areaNum) || areaNum < 1) {
        return NextResponse.json(
          { statusCode: 400, message: 'Diện tích sử dụng phải tối thiểu 1 m².' },
          { status: 400 },
        );
      }
      payload.areaSqm = areaNum;
    }

    if (raw.province !== undefined) {
      if (typeof raw.province !== 'string' || raw.province.trim() === '') {
        return NextResponse.json(
          { statusCode: 400, message: 'Tỉnh / Thành phố là bắt buộc.' },
          { status: 400 },
        );
      }
      payload.province = raw.province.trim();
    }

    if (raw.district !== undefined) {
      if (typeof raw.district !== 'string' || raw.district.trim() === '') {
        return NextResponse.json(
          { statusCode: 400, message: 'Quận / Huyện là bắt buộc.' },
          { status: 400 },
        );
      }
      payload.district = raw.district.trim();
    }

    if (raw.ward !== undefined) {
      payload.ward = typeof raw.ward === 'string' ? raw.ward.trim() : '';
    }
    if (raw.streetAddress !== undefined) {
      payload.streetAddress =
        typeof raw.streetAddress === 'string' ? raw.streetAddress.trim() : '';
    }
    if (typeof raw.latitude === 'number' && !isNaN(raw.latitude)) {
      payload.latitude = raw.latitude;
    }
    if (typeof raw.longitude === 'number' && !isNaN(raw.longitude)) {
      payload.longitude = raw.longitude;
    }

    if (raw.images !== undefined) {
      if (!Array.isArray(raw.images)) {
        return NextResponse.json(
          { statusCode: 400, message: 'Danh sách hình ảnh không hợp lệ.' },
          { status: 400 },
        );
      }
      if (raw.images.length > 12) {
        return NextResponse.json(
          { statusCode: 400, message: 'Tối đa 12 hình ảnh cho mỗi tin đăng.' },
          { status: 400 },
        );
      }
      const validImages: string[] = [];
      for (const img of raw.images) {
        if (typeof img !== 'string' || !IMAGE_PATTERN.test(img.trim())) {
          return NextResponse.json(
            { statusCode: 400, message: 'Đường dẫn hình ảnh không hợp lệ.' },
            { status: 400 },
          );
        }
        validImages.push(img.trim());
      }
      payload.images = validImages;
    }

    const backendUrl = getBackendBaseUrl();
    const backendRes = await fetch(
      `${backendUrl}/api/listings/${encodeURIComponent(id.trim())}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionCookie}`,
        },
        body: JSON.stringify(payload),
      },
    );

    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  } catch (error: unknown) {
    console.error('[UpdateListingBFF] Error:', error);
    return NextResponse.json(
      {
        statusCode: 500,
        error: 'Internal Server Error',
        message: 'Internal Server Error',
      },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get('batdongsan_session')?.value;

    if (!sessionCookie) {
      return NextResponse.json(
        {
          statusCode: 401,
          error: 'Unauthorized',
          message: 'Vui lòng đăng nhập để xóa tin đăng.',
        },
        { status: 401 },
      );
    }

    const { id } = await context.params;
    if (!id || typeof id !== 'string' || id.trim().length === 0) {
      return NextResponse.json(
        {
          statusCode: 400,
          error: 'Bad Request',
          message: 'ID tin đăng không hợp lệ.',
        },
        { status: 400 },
      );
    }

    const backendUrl = getBackendBaseUrl();
    const backendRes = await fetch(
      `${backendUrl}/api/listings/${encodeURIComponent(id.trim())}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${sessionCookie}`,
        },
      },
    );

    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  } catch (error: unknown) {
    console.error('[DeleteListingBFF] Error:', error);
    return NextResponse.json(
      {
        statusCode: 500,
        error: 'Internal Server Error',
        message: 'Internal Server Error',
      },
      { status: 500 },
    );
  }
}
