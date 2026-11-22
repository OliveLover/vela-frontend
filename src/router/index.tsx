import { createBrowserRouter } from 'react-router-dom'
import AppLayout from '../components/layout/AppLayout.tsx'
import AdminDashboardPage from '../pages/admin/dashboard/DashboardPage.tsx'
import AdminPlansPage from '../pages/admin/plans/PlansPage.tsx'
import AdminShopsPage from '../pages/admin/shops/ShopsPage.tsx'
import AdminStatsPage from '../pages/admin/stats/StatsPage.tsx'
import AdminSubscriptionsPage from '../pages/admin/subscriptions/SubscriptionsPage.tsx'
import AdminUsersPage from '../pages/admin/users/UsersPage.tsx'
import AdminLoginPage from '../pages/admin/auth/AdminLoginPage.tsx'
import AdminSettingsPage from '../pages/admin/settings/SettingsPage.tsx'
import AdminChangelogPage from '../pages/admin/changelog/ChangelogPage.tsx'
import AdminTutorialsPage from '../pages/admin/tutorials/TutorialsPage.tsx'
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage.tsx'
import LoginPage from '../pages/auth/LoginPage.tsx'
import ResetPasswordPage from '../pages/auth/ResetPasswordPage.tsx'
import SignupPage from '../pages/auth/SignupPage.tsx'
import VerifyEmailPage from '../pages/auth/VerifyEmailPage.tsx'
import OwnerDashboardPage from '../pages/owner/dashboard/DashboardPage.tsx'
import MyPagePage from '../pages/owner/myPage/MyPagePage.tsx'
import SettingsPage from '../pages/owner/settings/SettingsPage.tsx'
import SubscriptionPage from '../pages/owner/subscription/SubscriptionPage.tsx'
import LandingPage from '../pages/public/LandingPage.tsx'
import BookingHistoryPage from '../pages/shared/bookings/BookingHistoryPage.tsx'
import BookingsPage from '../pages/shared/bookings/BookingsPage.tsx'
import CustomersPage from '../pages/shared/customers/CustomersPage.tsx'
import MembershipOverviewPage from '../pages/shared/memberships/MembershipOverviewPage.tsx'
import MembershipPlansPage from '../pages/shared/memberships/MembershipPlansPage.tsx'
import CheckoutPage from '../pages/shared/payments/CheckoutPage.tsx'
import PaymentHistoryPage from '../pages/shared/payments/PaymentHistoryPage.tsx'
import PhotoGalleryPage from '../pages/shared/photoGallery/PhotoGalleryPage.tsx'
import ServicesPage from '../pages/shared/services/ServicesPage.tsx'
import StaffPage from '../pages/shared/staff/StaffPage.tsx'
import SubscriptionOverviewPage from '../pages/shared/subscriptions/SubscriptionOverviewPage.tsx'
import SubscriptionPlansPage from '../pages/shared/subscriptions/SubscriptionPlansPage.tsx'
import ShopDashboardPage from '../pages/shop/dashboard/DashboardPage.tsx'
import PrivateRoute from './PrivateRoute.tsx'

export const router = createBrowserRouter([
  { path: '/', element: <LandingPage /> },
  { path: '/login', element: <LoginPage /> },
  // 메인 UI 어디에도 이 경로로 가는 링크를 안 둠 — URL을 직접 알아야만 접근 가능
  { path: '/admin/login', element: <AdminLoginPage /> },
  { path: '/signup', element: <SignupPage /> },
  { path: '/verify-email', element: <VerifyEmailPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },

  // ─── SUPER_ADMIN ──────────────────────────
  {
    path: '/admin/dashboard',
    element: (
      <PrivateRoute roles={['SUPER_ADMIN']}>
        <AppLayout>
          <AdminDashboardPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/admin/plans',
    element: (
      <PrivateRoute roles={['SUPER_ADMIN']}>
        <AppLayout>
          <AdminPlansPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/admin/users',
    element: (
      <PrivateRoute roles={['SUPER_ADMIN']}>
        <AppLayout>
          <AdminUsersPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/admin/shops',
    element: (
      <PrivateRoute roles={['SUPER_ADMIN']}>
        <AppLayout>
          <AdminShopsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/admin/subscriptions',
    element: (
      <PrivateRoute roles={['SUPER_ADMIN']}>
        <AppLayout>
          <AdminSubscriptionsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/admin/stats',
    element: (
      <PrivateRoute roles={['SUPER_ADMIN']}>
        <AppLayout>
          <AdminStatsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/admin/settings',
    element: (
      <PrivateRoute roles={['SUPER_ADMIN']}>
        <AppLayout>
          <AdminSettingsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/admin/changelog',
    element: (
      <PrivateRoute roles={['SUPER_ADMIN']}>
        <AppLayout>
          <AdminChangelogPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/admin/tutorials',
    element: (
      <PrivateRoute roles={['SUPER_ADMIN']}>
        <AppLayout>
          <AdminTutorialsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },

  // ─── OWNER ────────────────────────────────
  {
    path: '/owner/dashboard',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <OwnerDashboardPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/bookings',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <BookingsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/bookings/history',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <BookingHistoryPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/customers',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <CustomersPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/photo-gallery',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <PhotoGalleryPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/services',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <ServicesPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/memberships',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <MembershipPlansPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/memberships/overview',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <MembershipOverviewPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/subscription-plans',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <SubscriptionPlansPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/subscriptions/overview',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <SubscriptionOverviewPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/payments/checkout',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <CheckoutPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/payments/history',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <PaymentHistoryPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/staff',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <StaffPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/settings',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <SettingsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/subscription',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <SubscriptionPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/owner/my-page',
    element: (
      <PrivateRoute roles={['OWNER']}>
        <AppLayout>
          <MyPagePage />
        </AppLayout>
      </PrivateRoute>
    ),
  },

  // ─── MANAGER / STAFF ──────────────────────
  {
    path: '/shop/dashboard',
    element: (
      <PrivateRoute roles={['MANAGER', 'STAFF']}>
        <AppLayout>
          <ShopDashboardPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/bookings',
    element: (
      <PrivateRoute roles={['MANAGER', 'STAFF']}>
        <AppLayout>
          <BookingsPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/bookings/history',
    element: (
      <PrivateRoute roles={['MANAGER']}>
        <AppLayout>
          <BookingHistoryPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/customers',
    element: (
      <PrivateRoute roles={['MANAGER', 'STAFF']}>
        <AppLayout>
          <CustomersPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/photo-gallery',
    element: (
      <PrivateRoute roles={['MANAGER', 'STAFF']}>
        <AppLayout>
          <PhotoGalleryPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/services',
    element: (
      <PrivateRoute roles={['MANAGER']}>
        <AppLayout>
          <ServicesPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/memberships',
    element: (
      <PrivateRoute roles={['MANAGER']}>
        <AppLayout>
          <MembershipPlansPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/memberships/overview',
    element: (
      <PrivateRoute roles={['MANAGER', 'STAFF']}>
        <AppLayout>
          <MembershipOverviewPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/subscription-plans',
    element: (
      <PrivateRoute roles={['MANAGER']}>
        <AppLayout>
          <SubscriptionPlansPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/subscriptions/overview',
    element: (
      <PrivateRoute roles={['MANAGER', 'STAFF']}>
        <AppLayout>
          <SubscriptionOverviewPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/payments/checkout',
    element: (
      <PrivateRoute roles={['MANAGER', 'STAFF']}>
        <AppLayout>
          <CheckoutPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/payments/history',
    element: (
      <PrivateRoute roles={['MANAGER', 'STAFF']}>
        <AppLayout>
          <PaymentHistoryPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/staff',
    element: (
      <PrivateRoute roles={['MANAGER']}>
        <AppLayout>
          <StaffPage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
  {
    path: '/shop/my-page',
    element: (
      <PrivateRoute roles={['MANAGER', 'STAFF']}>
        <AppLayout>
          <MyPagePage />
        </AppLayout>
      </PrivateRoute>
    ),
  },
])
