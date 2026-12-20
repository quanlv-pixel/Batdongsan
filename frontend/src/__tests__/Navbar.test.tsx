import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { Navbar } from '@/components/common/Navbar';
import * as AuthContextModule from '@/context/AuthContext';
import { User } from '@/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

describe('Navbar Component Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Visitor state: renders Login and Register actions', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    render(<Navbar />);

    expect(screen.getAllByText('Đăng nhập').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Đăng ký').length).toBeGreaterThan(0);
    expect(screen.queryByText('Đăng xuất')).toBeNull();
  });

  it('2. BUYER state: displays full name and "Người mua" badge', () => {
    const mockUser: User = {
      id: 'usr_buyer',
      email: 'buyer@test.com',
      fullName: 'Nguyen Buyer',
      role: 'BUYER',
    };

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: mockUser,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    render(<Navbar />);

    expect(screen.getAllByText('Nguyen Buyer').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Người mua').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Đăng xuất').length).toBeGreaterThan(0);
  });

  it('3. OWNER state: displays "Chủ nhà" badge', () => {
    const mockUser: User = {
      id: 'usr_owner',
      email: 'owner@test.com',
      fullName: 'Tran Owner',
      role: 'OWNER',
    };

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: mockUser,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    render(<Navbar />);

    expect(screen.getAllByText('Chủ nhà').length).toBeGreaterThan(0);
    expect(screen.getByTestId('navbar-workspace-link')).toBeDefined();
  });

  it('4. AGENT state: displays "Môi giới" badge', () => {
    const mockUser: User = {
      id: 'usr_agent',
      email: 'agent@test.com',
      fullName: 'Le Agent',
      role: 'AGENT',
    };

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: mockUser,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    render(<Navbar />);

    expect(screen.getAllByText('Môi giới').length).toBeGreaterThan(0);
    expect(screen.getByTestId('navbar-workspace-link')).toBeDefined();
  });

  it('5. ADMIN state: displays "Quản trị viên" badge', () => {
    const mockUser: User = {
      id: 'usr_admin',
      email: 'admin@test.com',
      fullName: 'Admin User',
      role: 'ADMIN',
    };

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: mockUser,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    render(<Navbar />);

    expect(screen.getAllByText('Quản trị viên').length).toBeGreaterThan(0);
  });

  it('6. Logout interaction: calls logout handler', async () => {
    const mockLogout = vi.fn().mockResolvedValue(undefined);
    const mockUser: User = {
      id: 'usr_1',
      email: 'user@test.com',
      fullName: 'User Test',
      role: 'BUYER',
    };

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: mockUser,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: mockLogout,
      refreshUser: vi.fn(),
    });

    render(<Navbar />);

    const logoutButtons = screen.getAllByText('Đăng xuất');
    await act(async () => {
      logoutButtons[0].click();
    });

    expect(mockLogout).toHaveBeenCalledTimes(1);
  });

  it('7. Public navigation links: renders Trang chủ, Mua bán, and Cho thuê with valid hrefs', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    render(<Navbar />);

    const homeLink = screen.getByRole('link', { name: 'Trang chủ' });
    const saleLink = screen.getByRole('link', { name: 'Mua bán' });
    const rentLink = screen.getByRole('link', { name: 'Cho thuê' });

    expect(homeLink.getAttribute('href')).toBe('/');
    expect(saleLink.getAttribute('href')).toBe(
      '/bat-dong-san?transactionType=FOR_SALE',
    );
    expect(rentLink.getAttribute('href')).toBe(
      '/bat-dong-san?transactionType=FOR_RENT',
    );
  });

  it('8. Route integrity: does not render dead links or unimplemented nav items', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    const { container } = render(<Navbar />);
    const anchors = Array.from(container.querySelectorAll('a'));

    for (const anchor of anchors) {
      const href = anchor.getAttribute('href');
      expect(href).toBeTruthy();
      expect(href).not.toBe('#');
    }

    expect(screen.queryByText('Dự án')).toBeNull();
    expect(screen.queryByText('Tin tức')).toBeNull();
  });

  it('9. ADMIN state: renders exactly one admin portal link in desktop header with valid href', () => {
    const mockUser: User = {
      id: 'usr_admin',
      email: 'admin@test.com',
      fullName: 'System Administrator',
      role: 'ADMIN',
    };

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: mockUser,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    render(<Navbar />);

    const adminLink = screen.getByTestId('navbar-admin-link');
    expect(adminLink).toBeDefined();
    expect(adminLink.getAttribute('href')).toBe('/admin');
    expect(screen.queryByTestId('mobile-navbar-admin-link')).toBeNull();
    expect(screen.getAllByText('Quản trị')).toHaveLength(1);
    expect(screen.queryByTestId('navbar-workspace-link')).toBeNull();
    expect(screen.queryByText('Quản lý')).toBeNull();

    fireEvent.click(screen.getByTestId('mobile-menu-toggle'));
    expect(screen.queryByTestId('mobile-navbar-workspace-link')).toBeNull();
    expect(screen.getByTestId('mobile-navbar-admin-link')).toBeDefined();
    expect(screen.queryByTestId('navbar-saved-link')).toBeNull();
    expect(screen.queryByTestId('mobile-navbar-saved-link')).toBeNull();
  });

  it('10. Saved listings link is shown for BUYER/AGENT and hidden for OWNER, ADMIN, and GUEST', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    const { unmount } = render(<Navbar />);
    expect(screen.queryByTestId('navbar-saved-link')).toBeNull();
    unmount();

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: {
        id: 'usr_buyer',
        email: 'buyer@test.com',
        fullName: 'Nguyen Buyer',
        role: 'BUYER',
      },
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });

    const { unmount: unmountBuyer } = render(<Navbar />);
    const savedLink = screen.getByTestId('navbar-saved-link');
    expect(savedLink.getAttribute('href')).toBe('/tin-da-luu');
    unmountBuyer();

    // OWNER and ADMIN must NOT see Saved Listings link
    for (const role of ['OWNER', 'ADMIN'] as const) {
      vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
        user: {
          id: `usr_${role.toLowerCase()}`,
          email: `${role.toLowerCase()}@test.com`,
          fullName: `User ${role}`,
          role,
        },
        isAuthenticated: true,
        isLoading: false,
        login: vi.fn(),
        register: vi.fn(),
        logout: vi.fn(),
        refreshUser: vi.fn(),
      });
      const { unmount: unmountRole } = render(<Navbar />);
      expect(screen.queryByTestId('navbar-saved-link')).toBeNull();
      unmountRole();
    }
  });

  it('11. Sent requests link is shown only for BUYER and hidden for OWNER, AGENT, ADMIN, and GUEST', () => {
    const mockAuthBase = {
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    };

    // GUEST
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      ...mockAuthBase,
      user: null,
      isAuthenticated: false,
    });
    const { unmount: unmountGuest } = render(<Navbar />);
    expect(screen.queryByTestId('navbar-my-requests-link')).toBeNull();
    fireEvent.click(screen.getByTestId('mobile-menu-toggle'));
    expect(screen.queryByTestId('mobile-navbar-my-requests-link')).toBeNull();
    unmountGuest();

    // OWNER, AGENT, ADMIN -> hidden on both desktop and mobile
    for (const role of ['OWNER', 'AGENT', 'ADMIN'] as const) {
      vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
        ...mockAuthBase,
        user: {
          id: `usr_${role.toLowerCase()}`,
          email: `${role.toLowerCase()}@test.com`,
          fullName: `User ${role}`,
          role,
        },
        isAuthenticated: true,
      });
      const { unmount } = render(<Navbar />);
      expect(screen.queryByTestId('navbar-my-requests-link')).toBeNull();
      fireEvent.click(screen.getByTestId('mobile-menu-toggle'));
      expect(screen.queryByTestId('mobile-navbar-my-requests-link')).toBeNull();
      unmount();
    }

    // BUYER -> visible on both desktop and mobile
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      ...mockAuthBase,
      user: {
        id: 'usr_buyer',
        email: 'buyer@test.com',
        fullName: 'Nguyen Buyer',
        role: 'BUYER',
      },
      isAuthenticated: true,
    });
    render(<Navbar />);
    const desktopLink = screen.getByTestId('navbar-my-requests-link');
    expect(desktopLink.getAttribute('href')).toBe('/yeu-cau-cua-toi');
    fireEvent.click(screen.getByTestId('mobile-menu-toggle'));
    const mobileLink = screen.getByTestId('mobile-navbar-my-requests-link');
    expect(mobileLink.getAttribute('href')).toBe('/yeu-cau-cua-toi');
  });
});
