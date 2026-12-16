import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import LoginPage from '@/app/[locale]/login/page';
import * as AuthContextModule from '@/context/AuthContext';
import { apiClient, ApiClientError } from '@/lib/api-client';

const { mockPush, mockSearchParamsRef } = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockSearchParamsRef: { current: new URLSearchParams() },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
  useSearchParams: () => mockSearchParamsRef.current,
}));

describe('LoginPage Component Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockPush.mockReset();
    mockSearchParamsRef.current = new URLSearchParams();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Form rendering: renders email, password inputs, submit button, and links', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    render(<LoginPage />);

    expect(screen.getByLabelText(/Email/i)).toBeDefined();
    expect(screen.getByPlaceholderText('Nhập mật khẩu')).toBeDefined();
    expect(screen.getByRole('button', { name: /Đăng nhập/i })).toBeDefined();
    expect(screen.getByText('Quên mật khẩu?')).toBeDefined();
    expect(screen.getByText('Đăng ký ngay')).toBeDefined();
  });

  it('2. Password visibility toggle works', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    render(<LoginPage />);

    const passwordInput = screen.getByPlaceholderText('Nhập mật khẩu') as HTMLInputElement;
    expect(passwordInput.type).toBe('password');

    const toggleBtn = screen.getByRole('button', { name: /Hiện mật khẩu/i });
    fireEvent.click(toggleBtn);
    expect(passwordInput.type).toBe('text');

    const hideBtn = screen.getByRole('button', { name: /Ẩn mật khẩu/i });
    fireEvent.click(hideBtn);
    expect(passwordInput.type).toBe('password');
  });

  it('3. Successful login calls login() and redirects to home page', async () => {
    const mockLogin = vi.fn().mockResolvedValue({
      id: 'usr_1',
      email: 'buyer@test.com',
      fullName: 'Buyer User',
      role: 'BUYER',
    });

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: mockLogin,
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    render(<LoginPage />);

    fireEvent.change(screen.getByPlaceholderText('Nhập địa chỉ email của bạn'), {
      target: { value: 'buyer@test.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Nhập mật khẩu'), {
      target: { value: 'password123' },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Đăng nhập/i }));
    });

    expect(mockLogin).toHaveBeenCalledWith({
      email: 'buyer@test.com',
      password: 'password123',
      rememberMe: false,
    });
    expect(mockPush).toHaveBeenCalledWith('/');
  });

  it('4. Invalid credentials shows clear Vietnamese error message', async () => {
    const mockLogin = vi.fn().mockRejectedValue(new ApiClientError(401, 'Invalid credentials'));

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: mockLogin,
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    render(<LoginPage />);

    fireEvent.change(screen.getByPlaceholderText('Nhập địa chỉ email của bạn'), {
      target: { value: 'buyer@test.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Nhập mật khẩu'), {
      target: { value: 'wrongpassword' },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Đăng nhập/i }));
    });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeDefined();
      expect(screen.getByText('Email hoặc mật khẩu không chính xác')).toBeDefined();
    });
  });

  it('5. Forgot password modal: completes 3-step Gmail OTP recovery and returns to login', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    const reqSpy = vi.spyOn(apiClient, 'requestPasswordReset').mockResolvedValueOnce({
      sent: true,
      deliveryMode: 'gmail',
      email: 'buyer@gmail.com',
      userId: 'usr_1',
      expiresInSeconds: 600,
    });
    const verifySpy = vi.spyOn(apiClient, 'verifyPasswordResetCode').mockResolvedValueOnce({
      verified: true,
      email: 'buyer@gmail.com',
      userId: 'usr_1',
    });
    const resetSpy = vi.spyOn(apiClient, 'resetPassword').mockResolvedValueOnce({
      success: true,
      message: 'Password reset successfully',
    });

    render(<LoginPage />);

    fireEvent.click(screen.getByText('Quên mật khẩu?'));
    expect(screen.getByText('Khôi phục mật khẩu')).toBeDefined();

    // Step 1: Enter email and request OTP
    fireEvent.change(screen.getByTestId('forgot-email-input'), {
      target: { value: 'buyer@gmail.com' },
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('forgot-send-code-btn'));
    });

    expect(reqSpy).toHaveBeenCalledWith({
      email: 'buyer@gmail.com',
      userId: undefined,
    });

    // Step 2: Enter 6-digit OTP and verify
    await waitFor(() => {
      expect(screen.getByTestId('forgot-otp-input')).toBeDefined();
    });
    fireEvent.change(screen.getByTestId('forgot-otp-input'), {
      target: { value: '482910' },
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('forgot-verify-code-btn'));
    });

    expect(verifySpy).toHaveBeenCalledWith({
      email: 'buyer@gmail.com',
      code: '482910',
      userId: 'usr_1',
    });

    // Step 3: Mismatched password check first, then valid reset
    await waitFor(() => {
      expect(screen.getByTestId('forgot-new-password-input')).toBeDefined();
    });
    fireEvent.change(screen.getByTestId('forgot-new-password-input'), {
      target: { value: 'NewPassword123!' },
    });
    fireEvent.change(screen.getByTestId('forgot-confirm-password-input'), {
      target: { value: 'Different123!' },
    });
    fireEvent.click(screen.getByTestId('forgot-reset-password-btn'));
    expect(screen.getByTestId('forgot-error-alert').textContent).toContain(
      'Mật khẩu xác nhận không khớp.',
    );

    fireEvent.change(screen.getByTestId('forgot-confirm-password-input'), {
      target: { value: 'NewPassword123!' },
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('forgot-reset-password-btn'));
    });

    expect(resetSpy).toHaveBeenCalledWith({
      email: 'buyer@gmail.com',
      code: '482910',
      newPassword: 'NewPassword123!',
      userId: 'usr_1',
    });

    // Step 4: Success -> Return to login
    await waitFor(() => {
      expect(screen.getByTestId('forgot-back-to-login-btn')).toBeDefined();
    });
    fireEvent.click(screen.getByTestId('forgot-back-to-login-btn'));

    expect(screen.queryByTestId('forgot-password-modal')).toBeNull();
    expect(screen.getByTestId('password-reset-success-banner')).toBeDefined();
    expect(
      (screen.getByPlaceholderText('Nhập địa chỉ email của bạn') as HTMLInputElement).value,
    ).toBe('buyer@gmail.com');
  });

  it('6. Remember-me checkbox toggles state and passes rememberMe: true to login()', async () => {
    const mockLogin = vi.fn().mockResolvedValue({
      id: 'usr_1',
      email: 'buyer@test.com',
      fullName: 'Buyer User',
      role: 'BUYER',
    });

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: mockLogin,
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    render(<LoginPage />);

    // Check that 15-minute validity note is rendered
    expect(
      screen.getByText(/Phiên đăng nhập hiện có hiệu lực tối đa 15 phút/i),
    ).toBeDefined();

    fireEvent.change(screen.getByPlaceholderText('Nhập địa chỉ email của bạn'), {
      target: { value: 'buyer@test.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Nhập mật khẩu'), {
      target: { value: 'password123' },
    });

    // Toggle remember-me checkbox
    const rememberCheckbox = screen.getByRole('checkbox');
    fireEvent.click(rememberCheckbox);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Đăng nhập/i }));
    });

    expect(mockLogin).toHaveBeenCalledWith({
      email: 'buyer@test.com',
      password: 'password123',
      rememberMe: true,
    });
  });

  it('7. Safe returnTo parameter redirects to intended internal target after login', async () => {
    mockSearchParamsRef.current = new URLSearchParams('returnTo=%2Fvi%2Fbat-dong-san%2Fseed_listing_01%3Fsource%3Dsearch');
    const mockLogin = vi.fn().mockResolvedValue({ id: 'usr_1', role: 'BUYER' });
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: mockLogin,
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    render(<LoginPage />);

    fireEvent.change(screen.getByPlaceholderText('Nhập địa chỉ email của bạn'), {
      target: { value: 'buyer@test.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Nhập mật khẩu'), {
      target: { value: 'password123' },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Đăng nhập/i }));
    });

    expect(mockPush).toHaveBeenCalledWith('/vi/bat-dong-san/seed_listing_01?source=search');
  });

  it('8. Unsafe returnTo (open redirect attempt) is rejected and falls back to home page', async () => {
    mockSearchParamsRef.current = new URLSearchParams('returnTo=%2F%5C%5Cevil.example');
    const mockLogin = vi.fn().mockResolvedValue({ id: 'usr_1', role: 'BUYER' });
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: mockLogin,
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    render(<LoginPage />);

    fireEvent.change(screen.getByPlaceholderText('Nhập địa chỉ email của bạn'), {
      target: { value: 'buyer@test.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Nhập mật khẩu'), {
      target: { value: 'password123' },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Đăng nhập/i }));
    });

    expect(mockPush).toHaveBeenCalledWith('/');
  });

  it('9. Multiple accounts on same email displays account picker and logs into selected account', async () => {
    const mockLogin = vi
      .fn()
      .mockResolvedValueOnce({
        requiresAccountSelection: true,
        accounts: [
          { id: 'usr_buyer', email: 'shared@gmail.com', fullName: 'Tài Khoản Mua', role: 'BUYER' },
          { id: 'usr_agent', email: 'shared@gmail.com', fullName: 'Tài Khoản Môi Giới', role: 'AGENT' },
        ],
      })
      .mockResolvedValueOnce({
        user: { id: 'usr_agent', email: 'shared@gmail.com', fullName: 'Tài Khoản Môi Giới', role: 'AGENT' },
      });

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: mockLogin,
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    render(<LoginPage />);

    fireEvent.change(screen.getByPlaceholderText('Nhập địa chỉ email của bạn'), {
      target: { value: 'shared@gmail.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Nhập mật khẩu'), {
      target: { value: 'password123' },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Đăng nhập/i }));
    });

    expect(screen.getByText('Chọn tài khoản đăng nhập')).toBeDefined();
    expect(screen.getByText('Tài Khoản Môi Giới')).toBeDefined();
    expect(mockPush).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(screen.getByText('Tài Khoản Môi Giới'));
    });

    expect(mockLogin).toHaveBeenLastCalledWith({
      email: 'shared@gmail.com',
      password: 'password123',
      rememberMe: false,
      userId: 'usr_agent',
    });
    expect(mockPush).toHaveBeenCalledWith('/');
  });

  it('10. Multi-account forgot password picker selects account and resets state when changing email', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    const reqSpy = vi
      .spyOn(apiClient, 'requestPasswordReset')
      .mockResolvedValueOnce({
        requiresAccountSelection: true,
        accounts: [
          { id: 'usr_buyer', email: 'shared@gmail.com', fullName: 'Người Mua', role: 'BUYER' },
          { id: 'usr_owner', email: 'shared@gmail.com', fullName: 'Chủ Nhà', role: 'OWNER' },
        ],
      })
      .mockResolvedValueOnce({
        sent: true,
        deliveryMode: 'gmail',
        email: 'shared@gmail.com',
        userId: 'usr_owner',
        expiresInSeconds: 600,
      })
      .mockResolvedValueOnce({
        sent: true,
        deliveryMode: 'gmail',
        email: 'other@gmail.com',
        userId: 'usr_other',
        expiresInSeconds: 600,
      });

    render(<LoginPage />);

    fireEvent.click(screen.getByText('Quên mật khẩu?'));
    fireEvent.change(screen.getByTestId('forgot-email-input'), {
      target: { value: 'shared@gmail.com' },
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('forgot-send-code-btn'));
    });

    expect(screen.getByText('Chủ Nhà')).toBeDefined();
    await act(async () => {
      fireEvent.click(screen.getByText('Chủ Nhà'));
    });

    expect(reqSpy).toHaveBeenNthCalledWith(2, {
      email: 'shared@gmail.com',
      userId: 'usr_owner',
    });

    await waitFor(() => {
      expect(screen.getByTestId('forgot-otp-input')).toBeDefined();
    });

    // Click "Đổi email" in Step 2 -> must clear forgotAccounts & forgotUserId
    fireEvent.click(screen.getByText('Đổi email'));
    await waitFor(() => {
      expect(screen.getByTestId('forgot-email-input')).toBeDefined();
    });

    fireEvent.change(screen.getByTestId('forgot-email-input'), {
      target: { value: 'other@gmail.com' },
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('forgot-send-code-btn'));
    });

    expect(reqSpy).toHaveBeenNthCalledWith(3, {
      email: 'other@gmail.com',
      userId: undefined,
    });
  });
});