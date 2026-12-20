// ============================================================
// Batdongsan — Idempotent Development Seed Script
// Version: 1.1 | Target: PostgreSQL 16
// Phase 2A: Database Foundation & Comprehensive Seed Data
// ============================================================

import "dotenv/config";
import bcrypt from "bcryptjs";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../backend/src/generated/prisma/client.js";

// Validate connection string
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error(
    "DATABASE_URL environment variable is required to execute seeding. Please verify your .env file."
  );
}

// Validate demo password from environment
const rawPassword = process.env.SEED_DEMO_PASSWORD;
const obviousPlaceholders = [
  "password",
  "123456",
  "admin",
  "YOUR_PASSWORD_HERE",
  "CHANGE_ME",
  "",
];

if (!rawPassword || obviousPlaceholders.includes(rawPassword.trim())) {
  throw new Error(
    "Security check failed: SEED_DEMO_PASSWORD environment variable is missing or set to an insecure placeholder. Please configure a valid SEED_DEMO_PASSWORD in database/.env before running seed."
  );
}

const useSsl =
  process.env.DATABASE_SSL === 'true' ||
  (/sslmode=(require|prefer|no-verify|verify-ca|verify-full)/i.test(connectionString) ||
    (process.env.DATABASE_SSL !== 'false' &&
      !connectionString.includes('sslmode=disable') &&
      !/localhost|127\.0\.0\.1|::1/i.test(connectionString)));

const normalizedConnectionString =
  /sslmode=(require|prefer)/i.test(connectionString) &&
  !/uselibpqcompat=/i.test(connectionString)
    ? `${connectionString}${connectionString.includes('?') ? '&' : '?'}uselibpqcompat=true`
    : connectionString;

// Initialize Prisma client with driver adapter
const pool = new pg.Pool({
  connectionString: normalizedConnectionString,
  ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("🌱 Starting idempotent development seed for Batdongsan...");

  // Compute password hash once (never print plaintext or hash)
  const passwordHash = bcrypt.hashSync(rawPassword, 10);

  // ─────────────────────────────────────────────────────────────
  // 1. Seed 5 Distinct Synthetic Development Accounts
  // ─────────────────────────────────────────────────────────────
  const seedUsers = [
    {
      id: "seed_user_admin_01",
      email: "admin@example.test",
      passwordHash,
      fullName: "Quản trị viên Hệ thống",
      phone: "0901000001",
      avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
      role: "ADMIN" as const,
      registrationIntent: "AGENT" as const,
      isActive: true,
    },
    {
      id: "seed_user_owner_01",
      email: "owner@example.test",
      passwordHash,
      fullName: "Trần Thị Chủ Nhà",
      phone: "0901000003",
      avatarUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80",
      role: "OWNER" as const,
      registrationIntent: "OWNER" as const,
      isActive: true,
    },
    {
      id: "seed_user_buyer_01",
      email: "buyer@example.test",
      passwordHash,
      fullName: "Lê Văn Người Mua",
      phone: "0901000004",
      avatarUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80",
      role: "BUYER" as const,
      registrationIntent: "BUYER" as const,
      isActive: true,
    },
    {
      id: "seed_user_agent_a",
      email: "agent_a@example.test",
      passwordHash,
      fullName: "Nguyễn Văn Môi Giới (Đại lý A)",
      phone: "0901000002",
      avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80",
      role: "AGENT" as const,
      registrationIntent: "AGENT" as const,
      isActive: true,
    },
    {
      id: "seed_user_agent_b",
      email: "agent_b@example.test",
      passwordHash,
      fullName: "Phạm Thị Môi Giới (Đại lý B)",
      phone: "0901000005",
      avatarUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80",
      role: "AGENT" as const,
      registrationIntent: "AGENT" as const,
      isActive: true,
    },
    {
      id: "seed_user_owner_02",
      email: "owner2@example.test",
      passwordHash,
      fullName: "Nguyễn Minh Hoàng",
      phone: "0901000006",
      avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80",
      role: "OWNER" as const,
      registrationIntent: "OWNER" as const,
      isActive: true,
    },
    {
      id: "seed_user_agent_c",
      email: "agent_c@example.test",
      passwordHash,
      fullName: "Võ Quốc Bảo (Đại lý C)",
      phone: "0901000007",
      avatarUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80",
      role: "AGENT" as const,
      registrationIntent: "AGENT" as const,
      isActive: true,
    },
    {
      id: "seed_user_buyer_02",
      email: "buyer2@example.test",
      passwordHash,
      fullName: "Đỗ Thu Hà",
      phone: "0901000008",
      avatarUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80",
      role: "BUYER" as const,
      registrationIntent: "BUYER" as const,
      isActive: true,
    },
    {
      id: "seed_user_buyer_03",
      email: "buyer3@example.test",
      passwordHash,
      fullName: "Bùi Anh Tuấn",
      phone: "0901000009",
      avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
      role: "BUYER" as const,
      registrationIntent: "BUYER" as const,
      isActive: true,
    },
  ];

  console.log(`- Upserting ${seedUsers.length} synthetic user accounts...`);
  for (const user of seedUsers) {
    await prisma.user.upsert({
      where: { id: user.id },
      update: {
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        role: user.role,
        registrationIntent: user.registrationIntent,
        isActive: user.isActive,
      },
      create: user,
    });
  }

  // Retrieve user references
  const adminUser = await prisma.user.findUniqueOrThrow({ where: { id: "seed_user_admin_01" } });
  const ownerUser = await prisma.user.findUniqueOrThrow({ where: { id: "seed_user_owner_01" } });
  const owner2User = await prisma.user.findUniqueOrThrow({ where: { id: "seed_user_owner_02" } });
  const buyerUser = await prisma.user.findUniqueOrThrow({ where: { id: "seed_user_buyer_01" } });
  const buyer2User = await prisma.user.findUniqueOrThrow({ where: { id: "seed_user_buyer_02" } });
  const buyer3User = await prisma.user.findUniqueOrThrow({ where: { id: "seed_user_buyer_03" } });
  const agentAUser = await prisma.user.findUniqueOrThrow({ where: { id: "seed_user_agent_a" } });
  const agentBUser = await prisma.user.findUniqueOrThrow({ where: { id: "seed_user_agent_b" } });
  const agentCUser = await prisma.user.findUniqueOrThrow({ where: { id: "seed_user_agent_c" } });

  const now = new Date();
  const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

  // ─────────────────────────────────────────────────────────────
  // 2. Seed 10 Realistic Synthetic Listings
  // ─────────────────────────────────────────────────────────────
  const seedListings = [
    {
      id: "seed_listing_01",
      title: "Căn hộ cao cấp 2PN view sông Sài Gòn, Vinhomes Golden River",
      description: "Căn hộ tầng 18 tháp Aqua 1, đầy đủ nội thất nhập khẩu cao cấp, ban công nhìn toàn cảnh sông Sài Gòn và Bitexco. Tiện ích hồ bơi vô cực, gym, công viên ven sông.",
      propertyType: "APARTMENT" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(7800000000), // 7.8 tỷ VNĐ
      rentalPeriod: null, // Bắt buộc null cho FOR_SALE
      areaSqm: 78.5,
      province: "TP. Hồ Chí Minh",
      district: "Quận 1",
      ward: "Phường Bến Nghé",
      streetAddress: "Số 2 Tôn Đức Thắng (Riêng tư)",
      latitude: 10.7812,
      longitude: 106.7061,
      status: "APPROVED" as const,
      ownerId: ownerUser.id,
      images: [
        "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_02",
      title: "Nhà phố liền kề Khu Đô Thị Phú Mỹ Hưng, nội thất cao cấp",
      description: "Nhà phố 1 trệt 3 lầu sân thượng, diện tích đất 6x18m. Khu vực an ninh 24/7, gần trường quốc tế SSIS, bệnh viện FV. Sổ hồng chính chủ, sang tên ngay.",
      propertyType: "HOUSE" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(22500000000), // 22.5 tỷ VNĐ
      rentalPeriod: null,
      areaSqm: 280.0,
      province: "TP. Hồ Chí Minh",
      district: "Quận 7",
      ward: "Phường Tân Phong",
      streetAddress: "Đường Nguyễn Cao, KP Hưng Phước 4 (Riêng tư)",
      latitude: 10.7289,
      longitude: 106.7118,
      status: "APPROVED" as const,
      ownerId: ownerUser.id,
      images: [
        "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_03",
      title: "Căn hộ dịch vụ studio hiện đại gần Hồ Tây, view thoáng",
      description: "Căn hộ studio tầng 5, trang bị đầy đủ máy giặt, bếp từ, tủ lạnh, giường đệm cao cấp. Giá thuê đã bao gồm dọn phòng tuần 2 lần và nước sinh hoạt.",
      propertyType: "APARTMENT" as const,
      transactionType: "FOR_RENT" as const,
      priceVnd: BigInt(12000000), // 12 triệu/tháng
      rentalPeriod: "MONTH" as const,
      areaSqm: 42.0,
      province: "Hà Nội",
      district: "Quận Tây Hồ",
      ward: "Phường Quảng An",
      streetAddress: "Ngõ 12 Đặng Thai Mai (Riêng tư)",
      latitude: 21.0622,
      longitude: 105.8291,
      status: "APPROVED" as const,
      ownerId: ownerUser.id,
      images: [
        "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_04",
      title: "Biệt thự đơn lập Ciputra Tây Hồ, hợp đồng thuê theo năm",
      description: "Biệt thự khu G, diện tích 300m2 xây 3 tầng, sân vườn trước sau trồng nhiều cây xanh, garage 2 xe hơi. Cho thuê dài hạn theo năm, phù hợp cho chuyên gia nước ngoài.",
      propertyType: "VILLA" as const,
      transactionType: "FOR_RENT" as const,
      priceVnd: BigInt(840000000), // 840 triệu VNĐ/năm
      rentalPeriod: "YEAR" as const, // Kiểm thử giá trị chu kỳ thuê theo NĂM
      areaSqm: 300.0,
      province: "Hà Nội",
      district: "Quận Bắc Từ Liêm",
      ward: "Phường Xuân Đỉnh",
      streetAddress: "Khu đô thị Nam Thăng Long Ciputra (Riêng tư)",
      latitude: 21.0754,
      longitude: 105.7892,
      status: "APPROVED" as const,
      ownerId: ownerUser.id,
      images: [
        "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_05",
      title: "Đất nền khu đô thị sinh thái Hòa Xuân ven sông Cẩm Lệ",
      description: "Lô đất hướng Đông Nam mát mẻ, đường 7m5 lề 4m. Hạ tầng hoàn thiện, dân cư đông đúc, gần cầu Hòa Xuân và trường mầm non. Pháp lý sổ đỏ đầy đủ.",
      propertyType: "LAND" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(3650000000), // 3.65 tỷ VNĐ
      rentalPeriod: null,
      areaSqm: 100.0,
      province: "Đà Nẵng",
      district: "Quận Cẩm Lệ",
      ward: "Phường Hòa Xuân",
      streetAddress: "Khu đô thị Hòa Xuân (Riêng tư)",
      latitude: 15.9984,
      longitude: 108.2145,
      status: "APPROVED" as const,
      ownerId: ownerUser.id,
      images: [
        "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_06",
      title: "Mặt bằng kinh doanh mặt tiền đường Trần Hưng Đạo, thanh toán theo quý",
      description: "Mặt bằng trệt lửng diện tích sử dụng 160m2, vị trí trung tâm sầm uất ngay gần sông Hàn. Thích hợp mở showroom, quán cà phê hoặc phòng giao dịch. Thanh toán theo quý.",
      propertyType: "COMMERCIAL" as const,
      transactionType: "FOR_RENT" as const,
      priceVnd: BigInt(135000000), // 135 triệu VNĐ/quý (45tr/tháng)
      rentalPeriod: "QUARTER" as const, // Kiểm thử giá trị chu kỳ thuê theo QUÝ
      areaSqm: 160.0,
      province: "Đà Nẵng",
      district: "Quận Hải Châu",
      ward: "Phường An Hải Tây",
      streetAddress: "Đường Trần Hưng Đạo (Riêng tư)",
      latitude: 16.0612,
      longitude: 108.2301,
      status: "APPROVED" as const,
      ownerId: agentAUser.id, // Sở hữu bởi Agent A
      images: [
        "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_07",
      title: "Căn hộ 1PN phân khu The Origami Vinhomes Grand Park",
      description: "Căn hộ vừa nhận bàn giao nhà, mới 100%, trang bị rèm cửa và máy lạnh. Đang chờ kiểm duyệt để hiển thị công khai.",
      propertyType: "APARTMENT" as const,
      transactionType: "FOR_RENT" as const,
      priceVnd: BigInt(6500000), // 6.5 triệu/tháng
      rentalPeriod: "MONTH" as const,
      areaSqm: 47.0,
      province: "TP. Hồ Chí Minh",
      district: "TP. Thủ Đức",
      ward: "Phường Long Thạnh Mỹ",
      streetAddress: "Đường Nguyễn Xiển (Riêng tư)",
      latitude: 10.8492,
      longitude: 106.8401,
      status: "PENDING" as const, // Đang chờ duyệt (FR-06)
      ownerId: ownerUser.id,
      images: [
        "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_08",
      title: "Nhà phố phân lô đường Cầu Giấy, ngõ thông ô tô đỗ cửa",
      description: "Nhà xây mới 5 tầng có thang máy, cách mặt đường Cầu Giấy 50m. Hồ sơ đang được kiểm duyệt trước khi xuất hiện trên kết quả tìm kiếm.",
      propertyType: "HOUSE" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(11200000000), // 11.2 tỷ VNĐ
      rentalPeriod: null,
      areaSqm: 55.0,
      province: "Hà Nội",
      district: "Quận Cầu Giấy",
      ward: "Phường Dịch Vọng",
      streetAddress: "Ngõ 155 Cầu Giấy (Riêng tư)",
      latitude: 21.0345,
      longitude: 105.7956,
      status: "PENDING" as const, // Đang chờ duyệt (FR-06)
      ownerId: agentBUser.id, // Sở hữu bởi Agent B
      images: [
        "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_09",
      title: "Bản thảo: Đất vườn sinh thái Lái Thiêu Thuận An Bình Dương",
      description: "Tin đăng lưu nháp cá nhân của chủ nhà chưa gửi kiểm duyệt. Kiểm tra quy tắc bảo vệ: không được xuất hiện trong tìm kiếm công khai (BR-01).",
      propertyType: "LAND" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(5200000000),
      rentalPeriod: null,
      areaSqm: 450.0,
      province: "Bình Dương",
      district: "TP. Thuận An",
      ward: "Phường Lái Thiêu",
      streetAddress: "Đường Cách Mạng Tháng 8 (Riêng tư)",
      latitude: 10.9021,
      longitude: 106.7011,
      status: "DRAFT" as const, // Bản nháp (FR-05)
      ownerId: ownerUser.id,
      images: [
        "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_10",
      title: "Căn hộ không đủ điều kiện pháp lý, tin đăng bị từ chối duyệt",
      description: "Tin đăng thử nghiệm luồng từ chối kiểm duyệt (FR-06, BR-08). Có bản ghi ModerationLog lưu lý do từ chối kiểm duyệt của Quản trị viên.",
      propertyType: "APARTMENT" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(1800000000),
      rentalPeriod: null,
      areaSqm: 50.0,
      province: "TP. Hồ Chí Minh",
      district: "Quận Bình Thạnh",
      ward: "Phường 25",
      streetAddress: "Đường Điện Biên Phủ (Riêng tư)",
      latitude: 10.8011,
      longitude: 106.7145,
      status: "REJECTED" as const, // Bị từ chối duyệt
      ownerId: ownerUser.id,
      images: [
        "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_11",
      title: "Căn hộ Masteri Thảo Điền 2PN nội thất gỗ sồi cao cấp, view Landmark 81",
      description: "Căn hộ tầng 22 tháp T4, diện tích 72m2, 2 phòng ngủ thoáng sáng. Kết nối trực tiếp tuyến Metro số 1, gần trường quốc tế BIS, siêu thị Vincom Mega Mall.",
      propertyType: "APARTMENT" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(5400000000),
      rentalPeriod: null,
      areaSqm: 72.0,
      province: "TP. Hồ Chí Minh",
      district: "TP. Thủ Đức",
      ward: "Phường Thảo Điền",
      streetAddress: "159 Xa lộ Hà Nội (Riêng tư)",
      latitude: 10.8025,
      longitude: 106.7412,
      status: "APPROVED" as const,
      ownerId: owner2User.id,
      createdAt: daysAgo(1),
      images: [
        "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_12",
      title: "Căn hộ Empire City Thủ Thiêm 3PN trực diện sông Sài Gòn",
      description: "Căn góc tháp Linden Residences diện tích 127m2, ban công rộng nhìn thẳng sông và trung tâm Quận 1. Bàn giao nội thất sang trọng, có suất đậu ô tô định danh.",
      propertyType: "APARTMENT" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(16800000000),
      rentalPeriod: null,
      areaSqm: 127.0,
      province: "TP. Hồ Chí Minh",
      district: "TP. Thủ Đức",
      ward: "Phường Thủ Thiêm",
      streetAddress: "Khu chức năng số 2B Thủ Thiêm (Riêng tư)",
      latitude: 10.7689,
      longitude: 106.7165,
      status: "APPROVED" as const,
      ownerId: agentAUser.id,
      createdAt: daysAgo(2),
      images: [
        "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_13",
      title: "Nhà phố 4 tầng hẻm xe hơi đường Lê Văn Sỹ, trung tâm Quận 3",
      description: "Diện tích 4.5x15m, kết cấu 1 trệt 3 lầu, 4 phòng ngủ khép kín. Hẻm nhựa 6m thông thoáng, cách mặt tiền 30m, tiện ở kết hợp mở văn phòng công ty.",
      propertyType: "HOUSE" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(13900000000),
      rentalPeriod: null,
      areaSqm: 67.5,
      province: "TP. Hồ Chí Minh",
      district: "Quận 3",
      ward: "Phường 12",
      streetAddress: "Hẻm 353 Lê Văn Sỹ (Riêng tư)",
      latitude: 10.7867,
      longitude: 106.6789,
      status: "APPROVED" as const,
      ownerId: ownerUser.id,
      createdAt: daysAgo(3),
      images: [
        "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_14",
      title: "Căn hộ cho thuê Vinhomes Central Park 2PN đầy đủ nội thất mới",
      description: "Căn hộ tháp Park 5, tầng trung view công viên 14ha. Đầy đủ tivi, máy giặt sấy, sofa, bếp từ. Dọn vào ở ngay, ưu tiên khách thuê dài hạn.",
      propertyType: "APARTMENT" as const,
      transactionType: "FOR_RENT" as const,
      priceVnd: BigInt(22000000),
      rentalPeriod: "MONTH" as const,
      areaSqm: 81.0,
      province: "TP. Hồ Chí Minh",
      district: "Quận Bình Thạnh",
      ward: "Phường 22",
      streetAddress: "208 Nguyễn Hữu Cảnh (Riêng tư)",
      latitude: 10.7945,
      longitude: 106.7218,
      status: "APPROVED" as const,
      ownerId: agentBUser.id,
      createdAt: daysAgo(4),
      images: [
        "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_15",
      title: "Biệt thự sân vườn Riviera Cove Quận 9, an ninh khép kín ven sông",
      description: "Biệt thự song lập diện tích đất 380m2, thiết kế hiện đại với hồ bơi riêng và sân vườn BBQ. Cộng đồng cư dân văn minh, bảo vệ 24/7.",
      propertyType: "VILLA" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(32000000000),
      rentalPeriod: null,
      areaSqm: 380.0,
      province: "TP. Hồ Chí Minh",
      district: "TP. Thủ Đức",
      ward: "Phường Phước Long B",
      streetAddress: "Đường D1 Khu Riviera Cove (Riêng tư)",
      latitude: 10.8185,
      longitude: 106.7892,
      status: "APPROVED" as const,
      ownerId: owner2User.id,
      createdAt: daysAgo(5),
      images: [
        "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_16",
      title: "Văn phòng cho thuê mặt tiền đường Cộng Hòa, gần sân bay Tân Sơn Nhất",
      description: "Sàn văn phòng trống suốt 180m2 tại tầng 4 tòa nhà hạng B, có 2 thang máy tốc độ cao, hầm gửi xe rộng và máy phát điện dự phòng.",
      propertyType: "COMMERCIAL" as const,
      transactionType: "FOR_RENT" as const,
      priceVnd: BigInt(58000000),
      rentalPeriod: "MONTH" as const,
      areaSqm: 180.0,
      province: "TP. Hồ Chí Minh",
      district: "Quận Tân Bình",
      ward: "Phường 13",
      streetAddress: "364 Cộng Hòa (Riêng tư)",
      latitude: 10.8018,
      longitude: 106.6419,
      status: "APPROVED" as const,
      ownerId: agentCUser.id,
      createdAt: daysAgo(6),
      images: [
        "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_17",
      title: "Căn hộ 2PN Vinhomes Smart City phân khu Tonkin, sẵn sổ đỏ",
      description: "Căn hộ 64m2 tầng 12A, ban công Đông Nam mát mẻ quanh năm. Gần công viên trung tâm, trường học Vinschool và nhà để xe nổi.",
      propertyType: "APARTMENT" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(4150000000),
      rentalPeriod: null,
      areaSqm: 64.0,
      province: "Hà Nội",
      district: "Quận Nam Từ Liêm",
      ward: "Phường Tây Mỗ",
      streetAddress: "Đại lộ Thăng Long, Tây Mỗ (Riêng tư)",
      latitude: 21.0052,
      longitude: 105.7418,
      status: "APPROVED" as const,
      ownerId: owner2User.id,
      createdAt: daysAgo(7),
      images: [
        "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_18",
      title: "Nhà riêng 5 tầng phố Đội Cấn, Ba Đình, sổ đỏ vuông vắn",
      description: "Diện tích 48m2 xây 5 tầng chắc chắn, mặt tiền 4m, ngõ rộng 3.5m cách phố lớn 40m. Khu dân trí cao, gần Lotte Center và công viên Thủ Lệ.",
      propertyType: "HOUSE" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(9200000000),
      rentalPeriod: null,
      areaSqm: 48.0,
      province: "Hà Nội",
      district: "Quận Ba Đình",
      ward: "Phường Cống Vị",
      streetAddress: "Ngõ 279 Đội Cấn (Riêng tư)",
      latitude: 21.0358,
      longitude: 105.8142,
      status: "APPROVED" as const,
      ownerId: agentBUser.id,
      createdAt: daysAgo(8),
      images: [
        "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_19",
      title: "Biệt thự Vinhomes Riverside Hoa Sữa view sông nội khu, cho thuê lâu dài",
      description: "Biệt thự song lập 250m2, 4 phòng ngủ, phòng khách thông tầng sang trọng, sân vườn ven kênh đào thơ mộng. Phù hợp gia đình hoặc chuyên gia.",
      propertyType: "VILLA" as const,
      transactionType: "FOR_RENT" as const,
      priceVnd: BigInt(65000000),
      rentalPeriod: "MONTH" as const,
      areaSqm: 250.0,
      province: "Hà Nội",
      district: "Quận Long Biên",
      ward: "Phường Phúc Lợi",
      streetAddress: "Đường Hoa Sữa 5, Vinhomes Riverside (Riêng tư)",
      latitude: 21.0468,
      longitude: 105.9134,
      status: "APPROVED" as const,
      ownerId: agentAUser.id,
      createdAt: daysAgo(9),
      images: [
        "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_20",
      title: "Căn hộ 1PN+1 Royal City Nguyễn Trãi, nội thất cơ bản, giá tốt",
      description: "Căn hộ 55m2 tòa R4, sạch sẽ thoáng mát, hưởng trọn tiện ích TTTM Vincom Mega Mall, bể bơi bốn mùa và sân trượt băng.",
      propertyType: "APARTMENT" as const,
      transactionType: "FOR_RENT" as const,
      priceVnd: BigInt(15500000),
      rentalPeriod: "MONTH" as const,
      areaSqm: 55.0,
      province: "Hà Nội",
      district: "Quận Thanh Xuân",
      ward: "Phường Thượng Đình",
      streetAddress: "72A Nguyễn Trãi (Riêng tư)",
      latitude: 21.0029,
      longitude: 105.8156,
      status: "APPROVED" as const,
      ownerId: ownerUser.id,
      createdAt: daysAgo(10),
      images: [
        "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_21",
      title: "Shophouse 2 mặt tiền khu Ngoại Giao Đoàn, thích hợp ngân hàng & showroom",
      description: "Diện tích sàn 220m2 (2 tầng thông), mặt tiền kính 8m, vỉa hè rộng đỗ được nhiều ô tô. Hợp đồng thuê ổn định theo năm.",
      propertyType: "COMMERCIAL" as const,
      transactionType: "FOR_RENT" as const,
      priceVnd: BigInt(960000000),
      rentalPeriod: "YEAR" as const,
      areaSqm: 220.0,
      province: "Hà Nội",
      district: "Quận Bắc Từ Liêm",
      ward: "Phường Xuân Tảo",
      streetAddress: "Đường Nguyễn Văn Huyên kéo dài (Riêng tư)",
      latitude: 21.0642,
      longitude: 105.7981,
      status: "APPROVED" as const,
      ownerId: agentCUser.id,
      createdAt: daysAgo(11),
      images: [
        "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_22",
      title: "Căn hộ view biển Mỹ Khê 2PN tòa Monarchy, đầy đủ tiện nghi",
      description: "Căn hộ tầng 16 nhìn thẳng ra biển Mỹ Khê và cầu Rồng, nội thất phong cách tối giản Bắc Âu. Sổ hồng sở hữu lâu dài.",
      propertyType: "APARTMENT" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(3100000000),
      rentalPeriod: null,
      areaSqm: 68.0,
      province: "Đà Nẵng",
      district: "Quận Sơn Trà",
      ward: "Phường An Hải Tây",
      streetAddress: "535 Trần Hưng Đạo (Riêng tư)",
      latitude: 16.0589,
      longitude: 108.2314,
      status: "APPROVED" as const,
      ownerId: owner2User.id,
      createdAt: daysAgo(12),
      images: [
        "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_23",
      title: "Đất nền biển Ngũ Hành Sơn gần bãi tắm Tân Trà, đường 10.5m",
      description: "Lô đất vuông vức 6x20m (120m2), cách biển 400m, phù hợp xây căn hộ dịch vụ cho thuê hoặc boutique hotel. Pháp lý rõ ràng.",
      propertyType: "LAND" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(4800000000),
      rentalPeriod: null,
      areaSqm: 120.0,
      province: "Đà Nẵng",
      district: "Quận Ngũ Hành Sơn",
      ward: "Phường Hòa Hải",
      streetAddress: "Đường Trường Sa, Khu Tân Trà (Riêng tư)",
      latitude: 15.9912,
      longitude: 108.2634,
      status: "APPROVED" as const,
      ownerId: agentAUser.id,
      createdAt: daysAgo(13),
      images: [
        "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_24",
      title: "Nhà phố 3 tầng gần biển Phạm Văn Đồng, khu phố du lịch Sơn Trà",
      description: "Nhà 3 tầng 5 phòng ngủ sạch đẹp, đang vận hành homestay ổn định, thu nhập tốt. Sẵn sàng bàn giao toàn bộ nội thất.",
      propertyType: "HOUSE" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(7400000000),
      rentalPeriod: null,
      areaSqm: 95.0,
      province: "Đà Nẵng",
      district: "Quận Sơn Trà",
      ward: "Phường Phước Mỹ",
      streetAddress: "Đường Dương Đình Nghệ (Riêng tư)",
      latitude: 16.0715,
      longitude: 108.2419,
      status: "APPROVED" as const,
      ownerId: ownerUser.id,
      createdAt: daysAgo(14),
      images: [
        "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_25",
      title: "Căn hộ giá tốt 2PN Bcons Bee Dĩ An, Bình Dương gần Làng Đại học",
      description: "Căn hộ mới bàn giao 55m2, 2 phòng ngủ 2 WC, thuận tiện di chuyển về TP. Thủ Đức qua Quốc lộ 1K. Hỗ trợ xem nhà mọi ngày.",
      propertyType: "APARTMENT" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(1650000000),
      rentalPeriod: null,
      areaSqm: 55.0,
      province: "Bình Dương",
      district: "TP. Dĩ An",
      ward: "Phường Bình An",
      streetAddress: "Đường Trần Đại Nghĩa, Nội Hóa (Riêng tư)",
      latitude: 10.8921,
      longitude: 106.7985,
      status: "APPROVED" as const,
      ownerId: owner2User.id,
      createdAt: daysAgo(15),
      images: [
        "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_26",
      title: "Kho xưởng tiêu chuẩn KCN VSIP 1 Thuận An, xe container ra vào 24/7",
      description: "Diện tích nhà xưởng 650m2, nền bê tông chịu lực, có sẵn trạm điện 3 pha, hệ thống PCCC thẩm duyệt và khu văn phòng 60m2.",
      propertyType: "OTHER" as const,
      transactionType: "FOR_RENT" as const,
      priceVnd: BigInt(195000000),
      rentalPeriod: "QUARTER" as const,
      areaSqm: 650.0,
      province: "Bình Dương",
      district: "TP. Thuận An",
      ward: "Phường Bình Hòa",
      streetAddress: "Đường số 8 KCN VSIP 1 (Riêng tư)",
      latitude: 10.9284,
      longitude: 106.7312,
      status: "APPROVED" as const,
      ownerId: agentCUser.id,
      createdAt: daysAgo(16),
      images: [
        "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_27",
      title: "Đất thổ cư mặt tiền đường nhựa 8m gần trung tâm Thủ Dầu Một",
      description: "Diện tích 150m2 (5x30m), thổ cư 100%, dân cư sầm uất gần chợ và bệnh viện đa khoa tỉnh. Sổ hồng riêng sang tên trong ngày.",
      propertyType: "LAND" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(2350000000),
      rentalPeriod: null,
      areaSqm: 150.0,
      province: "Bình Dương",
      district: "TP. Thủ Dầu Một",
      ward: "Phường Phú Lợi",
      streetAddress: "Đường Huỳnh Văn Lũy (Riêng tư)",
      latitude: 10.9854,
      longitude: 106.6652,
      status: "APPROVED" as const,
      ownerId: ownerUser.id,
      createdAt: daysAgo(17),
      images: [
        "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_28",
      title: "Biệt thự nghỉ dưỡng view đồi thông Đà Lạt, sân vườn hoa hồng rộng rãi",
      description: "Biệt thự gỗ kết hợp kính hiện đại, diện tích đất 420m2 tại Phường 3 Đà Lạt. Không gian yên tĩnh, thích hợp nghỉ dưỡng hoặc kinh doanh villa cao cấp.",
      propertyType: "VILLA" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(15600000000),
      rentalPeriod: null,
      areaSqm: 420.0,
      province: "Lâm Đồng",
      district: "TP. Đà Lạt",
      ward: "Phường 3",
      streetAddress: "Đường Đống Đa (Riêng tư)",
      latitude: 11.9312,
      longitude: 108.4451,
      status: "APPROVED" as const,
      ownerId: owner2User.id,
      createdAt: daysAgo(18),
      images: [
        "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_29",
      title: "Căn hộ biển Gold Coast Nha Trang 2PN trực diện vịnh, cho thuê tháng",
      description: "Căn hộ tầng 24 tòa Bắc, đầy đủ nội thất cao cấp, ngay trung tâm phố biển Trần Hưng Đạo, đi bộ 2 phút ra bãi tắm.",
      propertyType: "APARTMENT" as const,
      transactionType: "FOR_RENT" as const,
      priceVnd: BigInt(14000000),
      rentalPeriod: "MONTH" as const,
      areaSqm: 62.0,
      province: "Khánh Hòa",
      district: "TP. Nha Trang",
      ward: "Phường Lộc Thọ",
      streetAddress: "01 Trần Hưng Đạo (Riêng tư)",
      latitude: 12.2448,
      longitude: 109.1956,
      status: "APPROVED" as const,
      ownerId: agentBUser.id,
      createdAt: daysAgo(19),
      images: [
        "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_30",
      title: "Nhà phố thương mại Vinhomes Imperia Hải Phòng, mặt đường lớn",
      description: "Shophouse 4 tầng xây thô hoàn thiện mặt ngoài, diện tích đất 112m2, vị trí sầm uất ngay cửa ngõ trung tâm thành phố.",
      propertyType: "COMMERCIAL" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(14200000000),
      rentalPeriod: null,
      areaSqm: 112.0,
      province: "Hải Phòng",
      district: "Quận Hồng Bàng",
      ward: "Phường Thượng Lý",
      streetAddress: "Khu đô thị Vinhomes Imperia (Riêng tư)",
      latitude: 20.8614,
      longitude: 106.6632,
      status: "APPROVED" as const,
      ownerId: agentCUser.id,
      createdAt: daysAgo(20),
      images: [
        "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_31",
      title: "Nhà trệt lầu mới xây khu dân cư Hưng Phú, Cái Răng, Cần Thơ",
      description: "Nhà 1 trệt 1 lầu diện tích 85m2, 3 phòng ngủ, lộ giới 12m ô tô quay đầu thoải mái. Gần siêu thị Go! Cần Thơ và cầu Quang Trung.",
      propertyType: "HOUSE" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(3450000000),
      rentalPeriod: null,
      areaSqm: 85.0,
      province: "Cần Thơ",
      district: "Quận Cái Răng",
      ward: "Phường Hưng Phú",
      streetAddress: "Đường số 4 KDC Hưng Phú (Riêng tư)",
      latitude: 10.0156,
      longitude: 105.7881,
      status: "APPROVED" as const,
      ownerId: owner2User.id,
      createdAt: daysAgo(21),
      images: [
        "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_32",
      title: "Đất vườn nghỉ dưỡng gần biển Long Hải, Vũng Tàu, sẵn cây ăn trái",
      description: "Thửa đất 520m2 (trong đó 100m2 thổ cư), đường ô tô 6m vào tận nơi, cách biển Long Hải 10 phút di chuyển. Phù hợp làm nhà vườn cuối tuần.",
      propertyType: "OTHER" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(2950000000),
      rentalPeriod: null,
      areaSqm: 520.0,
      province: "Bà Rịa - Vũng Tàu",
      district: "Huyện Long Đất",
      ward: "Thị trấn Long Hải",
      streetAddress: "Tỉnh lộ 44A, Long Hải (Riêng tư)",
      latitude: 10.3881,
      longitude: 107.2345,
      status: "APPROVED" as const,
      ownerId: ownerUser.id,
      createdAt: daysAgo(22),
      images: [
        "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_33",
      title: "Căn hộ duplex 2 tầng Estella Heights Quận 2, hồ bơi tràn bờ",
      description: "Căn hộ thông tầng 160m2, thiết kế sang trọng với 3 phòng ngủ lớn. Tin đăng mới gửi kiểm duyệt để chuẩn bị mở bán.",
      propertyType: "APARTMENT" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(18500000000),
      rentalPeriod: null,
      areaSqm: 160.0,
      province: "TP. Hồ Chí Minh",
      district: "TP. Thủ Đức",
      ward: "Phường An Phú",
      streetAddress: "88 Song Hành, An Phú (Riêng tư)",
      latitude: 10.8021,
      longitude: 106.7478,
      status: "PENDING" as const,
      ownerId: agentCUser.id,
      createdAt: daysAgo(1),
      images: [
        "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_34",
      title: "Mặt bằng góc 2 mặt tiền đường Hai Bà Trưng, Quận 1 cho thuê",
      description: "Mặt bằng 110m2 vị trí đắc địa gần công viên Lê Văn Tám, phù hợp thương hiệu F&B hoặc flagship store. Đang chờ quản trị viên duyệt tin.",
      propertyType: "COMMERCIAL" as const,
      transactionType: "FOR_RENT" as const,
      priceVnd: BigInt(85000000),
      rentalPeriod: "MONTH" as const,
      areaSqm: 110.0,
      province: "TP. Hồ Chí Minh",
      district: "Quận 1",
      ward: "Phường Tân Định",
      streetAddress: "245 Hai Bà Trưng (Riêng tư)",
      latitude: 10.7892,
      longitude: 106.6915,
      status: "PENDING" as const,
      ownerId: owner2User.id,
      createdAt: daysAgo(2),
      images: [
        "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1000&q=80",
      ],
    },
    {
      id: "seed_listing_35",
      title: "Bản thảo: Nhà phố khu đô thị Sala Đại Quang Minh, Thủ Thiêm",
      description: "Bản nháp đang hoàn thiện hình ảnh thực tế trước khi gửi duyệt kiểm định chất lượng.",
      propertyType: "HOUSE" as const,
      transactionType: "FOR_SALE" as const,
      priceVnd: BigInt(45000000000),
      rentalPeriod: null,
      areaSqm: 140.0,
      province: "TP. Hồ Chí Minh",
      district: "TP. Thủ Đức",
      ward: "Phường An Lợi Đông",
      streetAddress: "Đường Nguyễn Cơ Thạch, KĐT Sala (Riêng tư)",
      latitude: 10.7721,
      longitude: 106.7234,
      status: "DRAFT" as const,
      ownerId: owner2User.id,
      createdAt: daysAgo(3),
      images: [
        "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1000&q=80",
      ],
    },
  ];

  console.log(`- Upserting ${seedListings.length} synthetic listings and images...`);
  for (const item of seedListings) {
    const { images, createdAt, ...listingData } = item as typeof item & { createdAt?: Date };

    await prisma.listing.upsert({
      where: { id: item.id },
      update: {
        title: listingData.title,
        description: listingData.description,
        propertyType: listingData.propertyType,
        transactionType: listingData.transactionType,
        priceVnd: listingData.priceVnd,
        rentalPeriod: listingData.rentalPeriod,
        areaSqm: listingData.areaSqm,
        province: listingData.province,
        district: listingData.district,
        ward: listingData.ward,
        streetAddress: listingData.streetAddress,
        latitude: listingData.latitude,
        longitude: listingData.longitude,
        status: listingData.status,
        ...(createdAt ? { createdAt } : {}),
      },
      create: {
        ...listingData,
        ...(createdAt ? { createdAt } : {}),
      },
    });

    // Upsert images idempotently using deterministic primary key
    for (let i = 0; i < images.length; i++) {
      const imgId = `${item.id}_img_${i + 1}`;
      await prisma.listingImage.upsert({
        where: { id: imgId },
        update: {
          url: images[i],
          order: i,
        },
        create: {
          id: imgId,
          listingId: item.id,
          url: images[i],
          order: i,
        },
      });
    }
  }

  // ─────────────────────────────────────────────────────────────
  // 3. Seed ModerationLogs (APPROVED & REJECTED examples)
  // ─────────────────────────────────────────────────────────────
  console.log("- Upserting sample ModerationLog records...");
  const moderationLogs = [
    {
      id: "seed_mod_log_10",
      listingId: "seed_listing_10",
      moderatorId: adminUser.id,
      fromStatus: "PENDING" as const,
      toStatus: "REJECTED" as const,
      reason: "Tin đăng thiếu ảnh giấy tờ chứng minh quyền sở hữu hoặc giấy ủy quyền hợp lệ theo quy chế kiểm duyệt.",
    },
    {
      id: "seed_mod_log_01",
      listingId: "seed_listing_01",
      moderatorId: adminUser.id,
      fromStatus: "PENDING" as const,
      toStatus: "APPROVED" as const,
      reason: "Thông tin pháp lý, diện tích và hình ảnh xác thực đầy đủ.",
    },
    {
      id: "seed_mod_log_11",
      listingId: "seed_listing_11",
      moderatorId: adminUser.id,
      fromStatus: "PENDING" as const,
      toStatus: "APPROVED" as const,
      reason: "Đã kiểm tra thông tin căn hộ và hồ sơ chủ sở hữu hợp lệ.",
    },
    {
      id: "seed_mod_log_15",
      listingId: "seed_listing_15",
      moderatorId: adminUser.id,
      fromStatus: "PENDING" as const,
      toStatus: "APPROVED" as const,
      reason: "Đủ điều kiện hiển thị công khai trên sàn giao dịch.",
    },
    {
      id: "seed_mod_log_20",
      listingId: "seed_listing_20",
      moderatorId: adminUser.id,
      fromStatus: "PENDING" as const,
      toStatus: "APPROVED" as const,
      reason: "Tin cho thuê hợp lệ, đúng quy định giá và chu kỳ thuê.",
    },
  ];

  for (const log of moderationLogs) {
    await prisma.moderationLog.upsert({
      where: { id: log.id },
      update: {
        listingId: log.listingId,
        moderatorId: log.moderatorId,
        fromStatus: log.fromStatus,
        toStatus: log.toStatus,
        reason: log.reason,
      },
      create: log,
    });
  }

  // ─────────────────────────────────────────────────────────────
  // 4. Seed MLS Sharing Records (FR-07, BR-07)
  // Demonstrating: VIEW permission, MANAGE permission, and Revocation History
  // ─────────────────────────────────────────────────────────────
  console.log("- Upserting sample MLS share records (VIEW, MANAGE & Revoked History)...");
  const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const sixtyDaysLater = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const seedMlsShares = [
    // Ví dụ 1: Quyền VIEW đang hoạt động (Owner chia sẻ cho Agent A trên tin đã duyệt seed_listing_01)
    {
      id: "seed_mls_share_01",
      listingId: "seed_listing_01",
      grantedById: ownerUser.id,
      receivedById: agentAUser.id,
      permission: "VIEW" as const,
      isActive: true,
      revokedAt: null,
      expiresAt: thirtyDaysLater,
    },
    // Ví dụ 2: Quyền MANAGE đang hoạt động (Agent A chia sẻ quyền đồng quản lý cho Agent B trên tin seed_listing_06)
    {
      id: "seed_mls_share_02",
      listingId: "seed_listing_06",
      grantedById: agentAUser.id,
      receivedById: agentBUser.id,
      permission: "MANAGE" as const,
      isActive: true,
      revokedAt: null,
      expiresAt: sixtyDaysLater,
    },
    // Ví dụ 3: Bản ghi lịch sử quyền đã bị thu hồi (Lưu vết lịch sử BR-07, isActive=false, có revokedAt)
    {
      id: "seed_mls_share_03",
      listingId: "seed_listing_02",
      grantedById: ownerUser.id,
      receivedById: agentBUser.id,
      permission: "VIEW" as const,
      isActive: false,
      revokedAt: sevenDaysAgo,
      expiresAt: thirtyDaysLater,
    },
    {
      id: "seed_mls_share_04",
      listingId: "seed_listing_11",
      grantedById: owner2User.id,
      receivedById: agentCUser.id,
      permission: "MANAGE" as const,
      isActive: true,
      revokedAt: null,
      expiresAt: sixtyDaysLater,
    },
    {
      id: "seed_mls_share_05",
      listingId: "seed_listing_15",
      grantedById: owner2User.id,
      receivedById: agentAUser.id,
      permission: "VIEW" as const,
      isActive: true,
      revokedAt: null,
      expiresAt: thirtyDaysLater,
    },
    {
      id: "seed_mls_share_06",
      listingId: "seed_listing_17",
      grantedById: owner2User.id,
      receivedById: agentBUser.id,
      permission: "VIEW" as const,
      isActive: true,
      revokedAt: null,
      expiresAt: thirtyDaysLater,
    },
    {
      id: "seed_mls_share_07",
      listingId: "seed_listing_22",
      grantedById: owner2User.id,
      receivedById: agentCUser.id,
      permission: "MANAGE" as const,
      isActive: true,
      revokedAt: null,
      expiresAt: sixtyDaysLater,
    },
  ];

  for (const share of seedMlsShares) {
    await prisma.mlsShare.upsert({
      where: { id: share.id },
      update: {
        permission: share.permission,
        isActive: share.isActive,
        revokedAt: share.revokedAt,
        expiresAt: share.expiresAt,
      },
      create: share,
    });
  }

  // ─────────────────────────────────────────────────────────────
  // 5. Seed Contact Requests & Request Assignments (FR-08, FR-09, BR-04, BR-05, BR-06)
  // Demonstrating: explicit consent, assignment, and re-assignment history
  // ─────────────────────────────────────────────────────────────
  console.log("- Upserting sample contact requests and assignments...");

  // Yêu cầu liên hệ 1: Người mua gửi yêu cầu tư vấn cho tin seed_listing_01, có consent, được phân công cho Agent A
  await prisma.contactRequest.upsert({
    where: { id: "seed_contact_req_01" },
    update: {
      listingId: "seed_listing_01",
      buyerId: buyerUser.id,
      message: "Tôi rất quan tâm đến căn hộ Vinhomes Golden River này, muốn đặt lịch xem nhà vào cuối tuần.",
      contactConsent: true, // BR-04: Đồng ý chia sẻ thông tin liên hệ
      status: "IN_PROGRESS",
    },
    create: {
      id: "seed_contact_req_01",
      listingId: "seed_listing_01",
      buyerId: buyerUser.id,
      message: "Tôi rất quan tâm đến căn hộ Vinhomes Golden River này, muốn đặt lịch xem nhà vào cuối tuần.",
      contactConsent: true,
      status: "IN_PROGRESS",
    },
  });

  // Phân công duy nhất đang hoạt động cho Request 1 (BR-05)
  await prisma.requestAssignment.upsert({
    where: { id: "seed_req_assign_01" },
    update: {
      contactRequestId: "seed_contact_req_01",
      agentId: agentAUser.id,
      isActive: true,
      releasedAt: null,
    },
    create: {
      id: "seed_req_assign_01",
      contactRequestId: "seed_contact_req_01",
      agentId: agentAUser.id,
      isActive: true,
      releasedAt: null,
    },
  });

  // Yêu cầu liên hệ 2: Kiểm thử lịch sử chuyển giao điều phối môi giới (BR-05 & BR-06)
  await prisma.contactRequest.upsert({
    where: { id: "seed_contact_req_02" },
    update: {
      listingId: "seed_listing_03",
      buyerId: buyerUser.id,
      message: "Tôi muốn hỏi chi tiết về quy định nuôi thú cưng và chi phí dịch vụ căn hộ studio Tây Hồ.",
      contactConsent: true,
      status: "IN_PROGRESS",
    },
    create: {
      id: "seed_contact_req_02",
      listingId: "seed_listing_03",
      buyerId: buyerUser.id,
      message: "Tôi muốn hỏi chi tiết về quy định nuôi thú cưng và chi phí dịch vụ căn hộ studio Tây Hồ.",
      contactConsent: true,
      status: "IN_PROGRESS",
    },
  });

  // Phân công cũ (đã bàn giao/hết hiệu lực): Agent A bàn giao lại (isActive=false, có releasedAt)
  await prisma.requestAssignment.upsert({
    where: { id: "seed_req_assign_02_historical" },
    update: {
      contactRequestId: "seed_contact_req_02",
      agentId: agentAUser.id,
      isActive: false,
      releasedAt: sevenDaysAgo,
    },
    create: {
      id: "seed_req_assign_02_historical",
      contactRequestId: "seed_contact_req_02",
      agentId: agentAUser.id,
      isActive: false,
      releasedAt: sevenDaysAgo,
    },
  });

  // Phân công mới (đang phụ trách hiện tại): Agent B tiếp nhận (isActive=true)
  await prisma.requestAssignment.upsert({
    where: { id: "seed_req_assign_02_active" },
    update: {
      contactRequestId: "seed_contact_req_02",
      agentId: agentBUser.id,
      isActive: true,
      releasedAt: null,
    },
    create: {
      id: "seed_req_assign_02_active",
      contactRequestId: "seed_contact_req_02",
      agentId: agentBUser.id,
      isActive: true,
      releasedAt: null,
    },
  });

  // Các yêu cầu liên hệ bổ sung (03 -> 08) tạo bức tranh vận hành thực tế
  const extraContactRequests = [
    {
      id: "seed_contact_req_03",
      listingId: "seed_listing_11",
      buyerId: buyer2User.id,
      message: "Xin hỏi căn Masteri Thảo Điền này có hỗ trợ vay ngân hàng và xem nhà vào thứ 7 được không?",
      contactConsent: true,
      status: "NEW" as const, // Chưa phân công -> Admin có thể demo phân công lead mới
    },
    {
      id: "seed_contact_req_04",
      listingId: "seed_listing_15",
      buyerId: buyer3User.id,
      message: "Gia đình tôi muốn đi xem trực tiếp biệt thự Riviera Cove trong tuần này.",
      contactConsent: true,
      status: "NEW" as const, // Chưa phân công
    },
    {
      id: "seed_contact_req_05",
      listingId: "seed_listing_17",
      buyerId: buyerUser.id,
      message: "Nhờ chuyên viên tư vấn thêm về phí sang tên và lịch sử thanh toán căn Smart City.",
      contactConsent: true,
      status: "IN_PROGRESS" as const,
      assignment: {
        id: "seed_req_assign_05",
        agentId: agentCUser.id,
        isActive: true,
        releasedAt: null,
      },
    },
    {
      id: "seed_contact_req_06",
      listingId: "seed_listing_22",
      buyerId: buyer2User.id,
      message: "Tôi muốn đặt lịch xem căn Monarchy view biển Đà Nẵng.",
      contactConsent: true,
      status: "IN_PROGRESS" as const,
      assignment: {
        id: "seed_req_assign_06",
        agentId: agentCUser.id,
        isActive: true,
        releasedAt: null,
      },
    },
    {
      id: "seed_contact_req_07",
      listingId: "seed_listing_05",
      buyerId: buyer3User.id,
      message: "Đã xem thực tế lô đất Hòa Xuân, nhờ môi giới hỗ trợ chốt cọc.",
      contactConsent: true,
      status: "COMPLETED" as const,
      assignment: {
        id: "seed_req_assign_07",
        agentId: agentAUser.id,
        isActive: false,
        releasedAt: daysAgo(2),
      },
    },
    {
      id: "seed_contact_req_08",
      listingId: "seed_listing_25",
      buyerId: buyerUser.id,
      message: "Tôi đã tìm được căn khác phù hợp hơn, xin hủy yêu cầu tư vấn này.",
      contactConsent: true,
      status: "REJECTED" as const,
      assignment: {
        id: "seed_req_assign_08",
        agentId: agentBUser.id,
        isActive: false,
        releasedAt: daysAgo(4),
      },
    },
  ];

  for (const req of extraContactRequests) {
    const { assignment, ...reqData } = req;
    await prisma.contactRequest.upsert({
      where: { id: req.id },
      update: {
        listingId: reqData.listingId,
        buyerId: reqData.buyerId,
        message: reqData.message,
        contactConsent: reqData.contactConsent,
        status: reqData.status,
      },
      create: reqData,
    });

    if (assignment) {
      await prisma.requestAssignment.upsert({
        where: { id: assignment.id },
        update: {
          contactRequestId: req.id,
          agentId: assignment.agentId,
          isActive: assignment.isActive,
          releasedAt: assignment.releasedAt,
        },
        create: {
          id: assignment.id,
          contactRequestId: req.id,
          agentId: assignment.agentId,
          isActive: assignment.isActive,
          releasedAt: assignment.releasedAt,
        },
      });
    }
  }

  // ─────────────────────────────────────────────────────────────
  // 6. Seed Saved Listings (Tin đã lưu của Người mua)
  // ─────────────────────────────────────────────────────────────
  console.log("- Upserting sample SavedListing records...");
  const savedPairs = [
    { userId: buyerUser.id, listingId: "seed_listing_01" },
    { userId: buyerUser.id, listingId: "seed_listing_02" },
    { userId: buyerUser.id, listingId: "seed_listing_11" },
    { userId: buyerUser.id, listingId: "seed_listing_15" },
    { userId: buyerUser.id, listingId: "seed_listing_22" },
    { userId: buyer2User.id, listingId: "seed_listing_05" },
    { userId: buyer2User.id, listingId: "seed_listing_18" },
  ];

  for (const pair of savedPairs) {
    await prisma.savedListing.upsert({
      where: {
        userId_listingId: {
          userId: pair.userId,
          listingId: pair.listingId,
        },
      },
      update: {},
      create: pair,
    });
  }

  // ─────────────────────────────────────────────────────────────
  // 7. Seed Agent Contracts (Hợp đồng môi giới nội bộ)
  // ─────────────────────────────────────────────────────────────
  console.log("- Upserting AgentContract records...");
  const contractSeeds = [
    {
      id: "seed_contract_agent_a",
      agentId: agentAUser.id,
      contractCode: "HD-2026-001",
      employmentType: "FULL_TIME" as const,
      baseSalaryVnd: 12_000_000n,
      commissionRate: 2.5,
      startDate: new Date("2026-01-01T00:00:00.000Z"),
      endDate: new Date("2027-01-01T00:00:00.000Z"),
      status: "ACTIVE" as const,
    },
    {
      id: "seed_contract_agent_b",
      agentId: agentBUser.id,
      contractCode: "HD-2026-002",
      employmentType: "PARTNER" as const,
      baseSalaryVnd: 0n,
      commissionRate: 3.0,
      startDate: new Date("2026-02-01T00:00:00.000Z"),
      endDate: new Date("2027-02-01T00:00:00.000Z"),
      status: "ACTIVE" as const,
    },
  ];
  for (const contract of contractSeeds) {
    await prisma.agentContract.upsert({
      where: { agentId: contract.agentId },
      update: {
        contractCode: contract.contractCode,
        employmentType: contract.employmentType,
        baseSalaryVnd: contract.baseSalaryVnd,
        commissionRate: contract.commissionRate,
        startDate: contract.startDate,
        endDate: contract.endDate,
        status: contract.status,
      },
      create: contract,
    });
  }

  // ─────────────────────────────────────────────────────────────
  // 8. Seed Bulk Approved Listings (scale to 100+ public listings)
  // ─────────────────────────────────────────────────────────────
  console.log("- Upserting 80 bulk APPROVED listings (with VIP/Silver/Free boost tiers)...");
  const bulkLocations = [
    { province: "TP. Hồ Chí Minh", district: "Quận 1", ward: "Phường Bến Nghé" },
    { province: "TP. Hồ Chí Minh", district: "TP. Thủ Đức", ward: "Phường Thảo Điền" },
    { province: "TP. Hồ Chí Minh", district: "Quận 7", ward: "Phường Tân Phú" },
    { province: "Hà Nội", district: "Quận Cầu Giấy", ward: "Phường Dịch Vọng" },
    { province: "Hà Nội", district: "Quận Tây Hồ", ward: "Phường Quảng An" },
    { province: "Đà Nẵng", district: "Quận Hải Châu", ward: "Phường Thạch Thang" },
    { province: "Đà Nẵng", district: "Quận Sơn Trà", ward: "Phường Phước Mỹ" },
    { province: "Hải Phòng", district: "Quận Hồng Bàng", ward: "Phường Hoàng Văn Thụ" },
    { province: "Cần Thơ", district: "Quận Ninh Kiều", ward: "Phường An Khánh" },
    { province: "Khánh Hòa", district: "TP. Nha Trang", ward: "Phường Lộc Thọ" },
    { province: "Bình Dương", district: "TP. Thủ Dầu Một", ward: "Phường Phú Cường" },
    { province: "Đồng Nai", district: "TP. Biên Hòa", ward: "Phường Thống Nhất" },
  ];
  const bulkPropertyTypes = ["APARTMENT", "HOUSE", "VILLA", "LAND", "COMMERCIAL", "OTHER"] as const;
  const bulkImages = [
    "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1000&q=80",
    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",
    "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1000&q=80",
    "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1000&q=80",
    "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1000&q=80",
    "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1000&q=80",
    "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=80",
    "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1000&q=80",
  ];
  const bulkTypeLabels: Record<string, string> = {
    APARTMENT: "Căn hộ cao cấp",
    HOUSE: "Nhà phố hiện đại",
    VILLA: "Biệt thự sân vườn",
    LAND: "Đất nền sổ đỏ",
    COMMERCIAL: "Mặt bằng thương mại",
    OTHER: "Bất động sản đa năng",
  };
  const nowMs = Date.now();
  const diamondExpires = new Date(nowMs + 15 * 24 * 60 * 60 * 1000);
  const silverExpires = new Date(nowMs + 7 * 24 * 60 * 60 * 1000);
  const bulkOwners = [ownerUser.id, owner2User.id, agentAUser.id, agentBUser.id];

  for (let i = 1; i <= 80; i++) {
    const idx = String(i).padStart(3, "0");
    const id = `seed_listing_bulk_${idx}`;
    const loc = bulkLocations[(i - 1) % bulkLocations.length];
    const propertyType = bulkPropertyTypes[(i - 1) % bulkPropertyTypes.length];
    const isRent = i % 3 === 0;
    const transactionType = isRent ? ("FOR_RENT" as const) : ("FOR_SALE" as const);
    const rentalPeriod = isRent
      ? (["MONTH", "QUARTER", "YEAR"] as const)[i % 3]
      : null;
    const areaSqm = 45 + ((i * 11) % 240);
    const basePrice = isRent
      ? BigInt((10 + (i % 45)) * 1_000_000)
      : BigInt((20 + (i % 180)) * 100_000_000);

    const boostTier =
      i <= 6 ? ("DIAMOND" as const) : i <= 18 ? ("SILVER" as const) : ("FREE" as const);
    const boostPriority = i <= 6 ? 2 : i <= 18 ? 1 : 0;
    const boostExpiresAt =
      i <= 6 ? diamondExpires : i <= 18 ? silverExpires : null;

    const ownerId = bulkOwners[(i - 1) % bulkOwners.length];
    const title = `${bulkTypeLabels[propertyType]} ${loc.district} #${idx} ${isRent ? "cho thuê" : "chính chủ"}`;
    const description = `Tin bất động sản mẫu #${idx} tại ${loc.ward}, ${loc.district}, ${loc.province}. Diện tích sử dụng ${areaSqm}m2, pháp lý minh bạch, giao thông thuận tiện, phù hợp an cư hoặc đầu tư lâu dài.`;
    const imgUrl = bulkImages[(i - 1) % bulkImages.length];

    await prisma.listing.upsert({
      where: { id },
      update: {
        boostTier,
        boostPriority,
        boostExpiresAt,
      },
      create: {
        id,
        title,
        description,
        propertyType,
        transactionType,
        priceVnd: basePrice,
        rentalPeriod,
        areaSqm,
        province: loc.province,
        district: loc.district,
        ward: loc.ward,
        streetAddress: `Số ${10 + i} Đường Trung Tâm`,
        status: "APPROVED",
        boostTier,
        boostPriority,
        boostExpiresAt,
        ownerId,
        createdAt: new Date(nowMs - i * 3_600_000),
      },
    });

    await prisma.listingImage.upsert({
      where: { id: `${id}_img_1` },
      update: { url: imgUrl, order: 0 },
      create: {
        id: `${id}_img_1`,
        listingId: id,
        url: imgUrl,
        order: 0,
      },
    });
  }

  // ─────────────────────────────────────────────────────────────
  // 9. Seed Sample Consignment Requests (Ký gửi bán hộ)
  // ─────────────────────────────────────────────────────────────
  console.log("- Upserting sample ConsignmentRequest records...");
  const consignmentSeeds = [
    {
      id: "seed_consignment_01",
      ownerId: ownerUser.id,
      assignedAgentId: null,
      title: "Nhà phố 3 tầng gần biển Mỹ Khê cần môi giới bán hộ",
      propertyType: "HOUSE" as const,
      transactionType: "FOR_SALE" as const,
      expectedPriceVnd: 8_900_000_000n,
      areaSqm: 95,
      province: "Đà Nẵng",
      district: "Quận Sơn Trà",
      ward: "Phường Phước Mỹ",
      notes: "Sổ hồng chính chủ, muốn ký gửi độc quyền 2 tháng.",
      status: "NEW" as const,
    },
    {
      id: "seed_consignment_02",
      ownerId: ownerUser.id,
      assignedAgentId: agentAUser.id,
      title: "Căn hộ 2PN Quận 7 nội thất đầy đủ cần cho thuê nhanh",
      propertyType: "APARTMENT" as const,
      transactionType: "FOR_RENT" as const,
      expectedPriceVnd: 18_000_000n,
      areaSqm: 72,
      province: "TP. Hồ Chí Minh",
      district: "Quận 7",
      ward: "Phường Tân Phú",
      notes: "Ưu tiên khách thuê gia đình hoặc chuyên gia dài hạn.",
      status: "ASSIGNED" as const,
    },
    {
      id: "seed_consignment_03",
      ownerId: owner2User.id,
      assignedAgentId: agentBUser.id,
      title: "Biệt thự song lập khu đô thị Ciputra cần đăng bán",
      propertyType: "VILLA" as const,
      transactionType: "FOR_SALE" as const,
      expectedPriceVnd: 32_000_000_000n,
      areaSqm: 220,
      province: "Hà Nội",
      district: "Quận Tây Hồ",
      ward: "Phường Xuân La",
      notes: "Đã chụp ảnh sơ bộ, nhờ môi giới hỗ trợ khảo sát định giá.",
      status: "IN_PROGRESS" as const,
    },
  ];
  for (const c of consignmentSeeds) {
    await prisma.consignmentRequest.upsert({
      where: { id: c.id },
      update: {
        status: c.status,
        assignedAgentId: c.assignedAgentId,
      },
      create: c,
    });
  }

  // ─────────────────────────────────────────────────────────────
  // 10. Backfill Lead Scores on Seed Contact Requests (S/A/B/C mix)
  // ─────────────────────────────────────────────────────────────
  console.log("- Backfilling sample LeadScore values on existing contact requests...");
  const existingRequests = await prisma.contactRequest.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  const scorePresets = [
    {
      financialReadiness: "CASH_READY" as const,
      urgencyLevel: "WITHIN_30_DAYS" as const,
      leadScore: 91.25,
      leadRating: "S" as const,
      leadScoreBreakdown: { financial: 100, urgency: 100, verification: 100, engagement: 75, clarity: 100 },
    },
    {
      financialReadiness: "PRE_APPROVED_LOAN" as const,
      urgencyLevel: "ONE_TO_THREE_MONTHS" as const,
      leadScore: 78.25,
      leadRating: "A" as const,
      leadScoreBreakdown: { financial: 85, urgency: 75, verification: 100, engagement: 65, clarity: 100 },
    },
    {
      financialReadiness: "EXPLORING_LOAN" as const,
      urgencyLevel: "ONE_TO_THREE_MONTHS" as const,
      leadScore: 60.0,
      leadRating: "B" as const,
      leadScoreBreakdown: { financial: 50, urgency: 75, verification: 60, engagement: 55, clarity: 75 },
    },
    {
      financialReadiness: "UNKNOWN" as const,
      urgencyLevel: "BROWSING" as const,
      leadScore: 28.5,
      leadRating: "C" as const,
      leadScoreBreakdown: { financial: 20, urgency: 15, verification: 60, engagement: 25, clarity: 40 },
    },
  ];
  for (let i = 0; i < existingRequests.length; i++) {
    const preset = scorePresets[i % scorePresets.length];
    await prisma.contactRequest.update({
      where: { id: existingRequests[i].id },
      data: {
        financialReadiness: preset.financialReadiness,
        urgencyLevel: preset.urgencyLevel,
        leadScore: preset.leadScore,
        leadRating: preset.leadRating,
        leadScoreBreakdown: preset.leadScoreBreakdown,
      },
    });
  }

  console.log("✅ Seed completed successfully and verified idempotent.");
}

main()
  .catch((e) => {
    console.error("❌ Seed execution error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
