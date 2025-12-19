import { Routes, Route } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import Layout from './components/layout/Layout'
import HomePage from './pages/HomePage'
import DiscoverPage from './pages/DiscoverPage'
import FeedPage from './pages/FeedPage'
import ProfilePage from './pages/ProfilePage'
import LoginPage from './pages/LoginPage'
import ChefDetailPage from './pages/ChefDetailPage'
import FanDetailPage from './pages/FanDetailPage'
import SessionDetailPage from './pages/SessionDetailPage'
import ChefProfileCreatePage from './pages/chef/ChefProfileCreatePage'
import SessionCreatePage from './pages/chef/SessionCreatePage'
import SavedSessionsPage from './pages/SavedSessionsPage'
import JoinedSessionsPage from './pages/JoinedSessionsPage'
import PaymentSuccessPage from './pages/PaymentSuccessPage'
import ChefEarningsPage from './pages/ChefEarningsPage'
import FanProfileSetupPage from './pages/FanProfileSetupPage'
import AdminDashboardPage from './pages/admin/AdminDashboardPage'
import VenuesPage from './pages/VenuesPage'
import VenueDetailPage from './pages/VenueDetailPage'
import MessagesPage from './pages/MessagesPage'
import ChatPage from './pages/ChatPage'
import NotificationsPage from './pages/NotificationsPage'
import RoleSelectionPage from './pages/auth/RoleSelectionPage'
import AuthChoicePage from './pages/auth/AuthChoicePage'
import ChefSignupPage from './pages/auth/ChefSignupPage'
import FanSignupPage from './pages/auth/FanSignupPage'
import VerifyEmailPage from './pages/auth/VerifyEmailPage'
import WelcomePage from './pages/auth/WelcomePage'
import MagicLinkCallback from './pages/auth/MagicLinkCallback'
import VerifyEmailCallback from './pages/auth/VerifyEmailCallback'

function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="discover" element={<DiscoverPage />} />
          <Route path="feed" element={<FeedPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="saved" element={<SavedSessionsPage />} />
          <Route path="joined" element={<JoinedSessionsPage />} />
          <Route path="payment/success" element={<PaymentSuccessPage />} />
          <Route path="fan/profile/setup" element={<FanProfileSetupPage />} />
          <Route path="chef/earnings" element={<ChefEarningsPage />} />
          <Route path="admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="venues" element={<VenuesPage />} />
          <Route path="venue/:id" element={<VenueDetailPage />} />
          <Route path="messages" element={<MessagesPage />} />
          <Route path="messages/:chatId" element={<ChatPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="chef/:id" element={<ChefDetailPage />} />
          <Route path="fan/:id" element={<FanDetailPage />} />
          <Route path="chef/profile/create" element={<ChefProfileCreatePage />} />
          <Route path="chef/session/create" element={<SessionCreatePage />} />
          <Route path="chef/session/edit" element={<SessionCreatePage />} />
          <Route path="session/:id" element={<SessionDetailPage />} />
        </Route>
        {/* Authentication Routes */}
        <Route path="/auth/role" element={<RoleSelectionPage />} />
        <Route path="/auth/chef" element={<AuthChoicePage />} />
        <Route path="/auth/fan" element={<AuthChoicePage />} />
        <Route path="/auth/chef/signup" element={<ChefSignupPage />} />
        <Route path="/auth/fan/signup" element={<FanSignupPage />} />
        <Route path="/auth/verify" element={<VerifyEmailPage />} />
        <Route path="/auth/welcome" element={<WelcomePage />} />
        <Route path="/auth/magic-link" element={<MagicLinkCallback />} />
        <Route path="/auth/verify-email" element={<VerifyEmailCallback />} />
        <Route path="/login" element={<LoginPage />} />
      </Routes>
      <Toaster 
        position="top-right"
        toastOptions={{
          duration: 3000,
          style: {
            background: '#fff',
            color: '#1A1A1A',
            borderRadius: '12px',
            boxShadow: '0 4px 25px -5px rgba(0, 0, 0, 0.1)',
          },
        }}
      />
    </>
  )
}

export default App

