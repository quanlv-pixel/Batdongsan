import crypto from 'node:crypto';
import tls from 'node:tls';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterDto } from './dto/register.dto.js';
import {
  LoginDto,
  RequestPasswordResetDto,
  ResetPasswordDto,
  VerifyPasswordResetDto,
} from './dto/login.dto.js';
import { Role, RegistrationIntent } from '../generated/prisma/enums.js';

interface PasswordResetMeta {
  email: string;
  codeHash: string;
  expiresAt: string;
  failedAttempts: number;
  usedAt: string | null;
}

const OTP_TTL_SECONDS = 600;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_MS = 30_000;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const normalizedEmail = dto.email.toLowerCase().trim();

    const registrationIntent = dto.registrationIntent ?? RegistrationIntent.BUYER;

    // Assign initial role based on self-selected registrationIntent (BUYER/OWNER/AGENT).
    // ADMIN is never assignable via public self-registration.
    let assignedRole: Role;
    switch (registrationIntent) {
      case RegistrationIntent.AGENT:
        assignedRole = Role.AGENT;
        break;
      case RegistrationIntent.OWNER:
        assignedRole = Role.OWNER;
        break;
      case RegistrationIntent.BUYER:
      default:
        assignedRole = Role.BUYER;
        break;
    }

    const existingSameRole = await this.prisma.user.findFirst({
      where: {
        email: normalizedEmail,
        role: assignedRole,
      },
      select: { id: true },
    });

    if (existingSameRole) {
      throw new ConflictException(
        `Email này đã được đăng ký với vai trò ${assignedRole}. Vui lòng đăng nhập hoặc chọn vai trò khác.`,
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        fullName: dto.fullName.trim(),
        phone: dto.phone?.trim() || null,
        registrationIntent,
        role: assignedRole,
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        registrationIntent: true,
        createdAt: true,
      },
    });

    return user;
  }

  async login(dto: LoginDto) {
    const normalizedEmail = dto.email.toLowerCase().trim();

    const candidates = await this.prisma.user.findMany({
      where: {
        email: normalizedEmail,
        isActive: true,
        ...(dto.userId ? { id: dto.userId } : {}),
      },
      orderBy: { createdAt: 'asc' },
    });

    // Timing-attack safe comparison: do not reveal whether email or password was invalid
    if (candidates.length === 0) {
      await bcrypt.compare(dto.password, '$2a$10$abcdefghijklmnopqrstuvwxyz1234567890123456789012345678');
      throw new UnauthorizedException('Invalid credentials');
    }

    const matchedUsers: typeof candidates = [];
    for (const candidate of candidates) {
      const isMatch = await bcrypt.compare(dto.password, candidate.passwordHash);
      if (isMatch) {
        matchedUsers.push(candidate);
      }
    }

    if (matchedUsers.length === 0) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (matchedUsers.length > 1) {
      return {
        requiresAccountSelection: true,
        accounts: matchedUsers.map((u) => ({
          id: u.id,
          email: u.email,
          fullName: u.fullName,
          role: u.role,
          createdAt: u.createdAt,
        })),
      };
    }

    const user = matchedUsers[0];
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
    };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        phone: true,
        avatarUrl: true,
        registrationIntent: true,
        isActive: true,
        createdAt: true,
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('User account not found or inactive');
    }

    return user;
  }

  private hashResetCode(userId: string, code: string): string {
    const secret = process.env.JWT_SECRET || 'batdongsan-otp';
    return crypto
      .createHmac('sha256', secret)
      .update(`${userId}:${code}`)
      .digest('hex');
  }

  private safeCompareHex(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }

  private async resolveSingleActiveUser(email: string, userId?: string) {
    const normalizedEmail = email.toLowerCase().trim();
    const candidates = await this.prisma.user.findMany({
      where: {
        email: normalizedEmail,
        isActive: true,
        ...(userId ? { id: userId } : {}),
      },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        createdAt: true,
      },
    });

    if (candidates.length === 0) {
      throw new NotFoundException('No active account found with this email');
    }

    if (candidates.length > 1) {
      return {
        multiple: true as const,
        accounts: candidates.map((u) => ({
          id: u.id,
          email: u.email,
          fullName: u.fullName,
          role: u.role,
          createdAt: u.createdAt,
        })),
      };
    }

    return { multiple: false as const, user: candidates[0] };
  }

  private async sendGmailOtpEmail(
    toEmail: string,
    fullName: string,
    code: string,
  ): Promise<'gmail' | 'dev_console'> {
    const gmailUser = process.env.GMAIL_USER?.trim();
    const gmailAppPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '');

    if (!gmailUser || !gmailAppPassword) {
      if (process.env.NODE_ENV === 'production') {
        throw new ServiceUnavailableException('Gmail SMTP is not configured on the server');
      }
      console.info(`[AuthService][DEV] Password reset OTP for ${toEmail}: ${code}`);
      return 'dev_console';
    }

    const safeName = fullName.replace(/[<>\r\n]/g, '').trim() || 'User';
    const subject = 'Mã xác nhận khôi phục mật khẩu Batdongsan';
    const encodedSubject = `=?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`;
    const htmlBody = [
      '<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">',
      `<h2 style="color:#0F766E;margin-top:0;">Khôi phục mật khẩu Batdongsan</h2>`,
      `<p>Xin chào <strong>${safeName}</strong>,</p>`,
      '<p>Mã xác nhận đặt lại mật khẩu của bạn là:</p>',
      `<div style="font-size:28px;font-weight:bold;letter-spacing:6px;color:#142B4A;background:#f0fdfa;border:1px solid #99f6e4;border-radius:8px;padding:14px;text-align:center;margin:16px 0;">${code}</div>`,
      '<p style="font-size:13px;color:#475569;">Mã có hiệu lực trong <strong>10 phút</strong>. Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này.</p>',
      '</div>',
    ].join('');

    const base64Body = Buffer.from(htmlBody, 'utf8')
      .toString('base64')
      .replace(/(.{76})/g, '$1\r\n');

    const rawMessage = [
      `Date: ${new Date().toUTCString()}`,
      `Message-ID: <${crypto.randomUUID()}@batdongsan.local>`,
      `From: "Batdongsan" <${gmailUser}>`,
      `To: <${toEmail}>`,
      `Subject: ${encodedSubject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      base64Body,
    ].join('\r\n');

    await new Promise<void>((resolve, reject) => {
      const socket = tls.connect(
        { host: 'smtp.gmail.com', port: 465, servername: 'smtp.gmail.com' },
        () => {
          // Wait for 220 greeting
        },
      );
      socket.setTimeout(15_000);

      let buffer = '';
      const pendingLines: string[] = [];
      let currentWaiter: ((line: string) => void) | null = null;
      let currentReject: ((err: Error) => void) | null = null;

      const fail = (err: Error) => {
        if (currentReject) {
          const r = currentReject;
          currentWaiter = null;
          currentReject = null;
          r(err);
        }
        socket.destroy();
      };

      socket.on('error', fail);
      socket.on('timeout', () => fail(new Error('Gmail SMTP connection timed out')));

      const processLines = () => {
        while (true) {
          const idx = buffer.indexOf('\r\n');
          if (idx === -1) break;
          const line = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);
          // Multi-line SMTP response has '-' at index 3; final line has ' ' at index 3
          if (line.length >= 4 && line[3] === '-') {
            continue;
          }
          if (currentWaiter) {
            const w = currentWaiter;
            currentWaiter = null;
            currentReject = null;
            w(line);
          } else {
            pendingLines.push(line);
          }
        }
      };

      socket.on('data', (chunk: Buffer) => {
        buffer += chunk.toString('utf8');
        processLines();
      });

      const readResponse = (expectedPrefix: string) =>
        new Promise<void>((res, rej) => {
          const handleLine = (line: string) => {
            if (line.startsWith(expectedPrefix)) {
              res();
            } else {
              rej(new Error(`SMTP unexpected response: ${line}`));
            }
          };

          if (pendingLines.length > 0) {
            const nextLine = pendingLines.shift()!;
            handleLine(nextLine);
            return;
          }

          currentWaiter = handleLine;
          currentReject = rej;
          processLines();
        });

      const sendCmd = async (cmd: string, expectedPrefix: string) => {
        socket.write(`${cmd}\r\n`);
        await readResponse(expectedPrefix);
      };

      void (async () => {
        try {
          await readResponse('220');
          await sendCmd('EHLO batdongsan.local', '250');
          await sendCmd('AUTH LOGIN', '334');
          await sendCmd(Buffer.from(gmailUser, 'utf8').toString('base64'), '334');
          await sendCmd(Buffer.from(gmailAppPassword, 'utf8').toString('base64'), '235');
          await sendCmd(`MAIL FROM:<${gmailUser}>`, '250');
          await sendCmd(`RCPT TO:<${toEmail}>`, '250');
          await sendCmd('DATA', '354');
          const stuffedBody = rawMessage.replace(/\r\n\./g, '\r\n..');
          socket.write(`${stuffedBody}\r\n.\r\n`);
          await readResponse('250');
          await sendCmd('QUIT', '221');
          socket.end();
          resolve();
        } catch (err) {
          socket.destroy();
          reject(err instanceof Error ? err : new Error(String(err)));
        }
      })();
    }).catch((err) => {
      console.error('[AuthService] Failed to send Gmail OTP:', err instanceof Error ? err.message : err);
      throw new ServiceUnavailableException('Failed to deliver verification code via Gmail');
    });

    return 'gmail';
  }

  async requestPasswordReset(dto: RequestPasswordResetDto) {
    const resolved = await this.resolveSingleActiveUser(dto.email, dto.userId);
    if (resolved.multiple) {
      return {
        requiresAccountSelection: true,
        accounts: resolved.accounts,
      };
    }

    const user = resolved.user;

    // Enforce 30s resend cooldown outside unit tests when an unused OTP was just sent
    if (process.env.NODE_ENV !== 'test') {
      const latestLog = await this.prisma.auditLog.findFirst({
        where: {
          entityType: 'PasswordReset',
          entityId: user.id,
          action: 'auth.password_reset.requested',
        },
        orderBy: { createdAt: 'desc' },
      });
      if (latestLog) {
        const meta = latestLog.meta as unknown as PasswordResetMeta | null;
        const elapsedMs = Date.now() - new Date(latestLog.createdAt).getTime();
        if (meta && !meta.usedAt && elapsedMs < OTP_RESEND_COOLDOWN_MS) {
          throw new BadRequestException(
            'Please wait 30 seconds before requesting another verification code',
          );
        }
      }
    }

    const code = crypto.randomInt(100000, 1000000).toString();
    const deliveryMode = await this.sendGmailOtpEmail(user.email, user.fullName, code);

    const meta: PasswordResetMeta = {
      email: user.email,
      codeHash: this.hashResetCode(user.id, code),
      expiresAt: new Date(Date.now() + OTP_TTL_SECONDS * 1000).toISOString(),
      failedAttempts: 0,
      usedAt: null,
    };

    await this.prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'auth.password_reset.requested',
        entityType: 'PasswordReset',
        entityId: user.id,
        meta: meta as any,
      },
    });

    return {
      sent: true,
      deliveryMode,
      email: user.email,
      userId: user.id,
      expiresInSeconds: OTP_TTL_SECONDS,
    };
  }

  private async validateResetOtpRecord(email: string, code: string, userId?: string) {
    const resolved = await this.resolveSingleActiveUser(email, userId);
    if (resolved.multiple) {
      throw new BadRequestException('Please select a specific account for this email');
    }

    const user = resolved.user;
    const latestLog = await this.prisma.auditLog.findFirst({
      where: {
        entityType: 'PasswordReset',
        entityId: user.id,
        action: 'auth.password_reset.requested',
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!latestLog || !latestLog.meta) {
      throw new BadRequestException('Invalid or expired verification code');
    }

    const meta = latestLog.meta as unknown as PasswordResetMeta;
    if (meta.usedAt) {
      throw new BadRequestException('Invalid or expired verification code');
    }

    if (new Date(meta.expiresAt).getTime() <= Date.now()) {
      throw new BadRequestException('Invalid or expired verification code');
    }

    if ((meta.failedAttempts ?? 0) >= OTP_MAX_ATTEMPTS) {
      throw new BadRequestException('Too many failed attempts. Please request a new verification code');
    }

    const expectedHash = this.hashResetCode(user.id, code.trim());
    if (!this.safeCompareHex(meta.codeHash, expectedHash)) {
      const nextAttempts = (meta.failedAttempts ?? 0) + 1;
      await this.prisma.auditLog.update({
        where: { id: latestLog.id },
        data: {
          meta: {
            ...meta,
            failedAttempts: nextAttempts,
          } as any,
        },
      });
      throw new BadRequestException('Invalid or expired verification code');
    }

    return { user, latestLog, meta };
  }

  async verifyPasswordResetCode(dto: VerifyPasswordResetDto) {
    const { user } = await this.validateResetOtpRecord(dto.email, dto.code, dto.userId);
    return {
      verified: true,
      email: user.email,
      userId: user.id,
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const { user, latestLog, meta } = await this.validateResetOtpRecord(
      dto.email,
      dto.code,
      dto.userId,
    );

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    const usedAt = new Date().toISOString();

    const applyReset = async (tx: any) => {
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash },
      });
      await tx.auditLog.update({
        where: { id: latestLog.id },
        data: {
          meta: {
            ...meta,
            usedAt,
          } as any,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: 'auth.password_reset.completed',
          entityType: 'User',
          entityId: user.id,
          meta: { email: user.email, resetAt: usedAt },
        },
      });
    };

    if (typeof (this.prisma as any).$transaction === 'function') {
      await (this.prisma as any).$transaction(applyReset);
    } else {
      await applyReset(this.prisma);
    }

    return {
      success: true,
      message: 'Password reset successfully',
    };
  }
}
