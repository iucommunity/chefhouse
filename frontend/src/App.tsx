import { Routes, Route } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import Layout from './components/layout/Layout'
import HomePage from './pages/HomePage'
import ExplorePage from './pages/ExplorePage'
import FeedPage from './pages/FeedPage'
import ProfilePage from './pages/ProfilePage'
import LoginPage from './pages/LoginPage'
import ChefSignupPage from './pages/ChefSignupPage'
import FanSignupPage from './pages/FanSignupPage'
import ChefDetailPage from './pages/ChefDetailPage'
import ExperienceDetailPage from './pages/ExperienceDetailPage'

function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="explore" element={<ExplorePage />} />
          <Route path="feed" element={<FeedPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="chef/:id" element={<ChefDetailPage />} />
          <Route path="experience/:id" element={<ExperienceDetailPage />} />
        </Route>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/chef/signup" element={<ChefSignupPage />} />
        <Route path="/fan/signup" element={<FanSignupPage />} />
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

