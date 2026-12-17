import { Loader2 } from 'lucide-react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Navbar } from './components/Navbar'
import { useAuth } from './context/AuthContext'
import { EmployeeDashboard } from './pages/EmployeeDashboard'
import { LoginPage } from './pages/LoginPage'
import { ManagerDashboard } from './pages/ManagerDashboard'

function AppRoutes() {
  const { currentUser, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-zinc-300">
        <div className="flex items-center gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
          <span>Restoring session...</span>
        </div>
      </div>
    )
  }

  if (!currentUser) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  const homePath = currentUser.role === 'manager' ? '/manager' : '/employee'

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Navbar />
      <Routes>
        <Route
          path="/manager"
          element={
            currentUser.role === 'manager' ? (
              <ManagerDashboard />
            ) : (
              <Navigate to="/employee" replace />
            )
          }
        />
        <Route
          path="/employee"
          element={
            currentUser.role === 'employee' ? (
              <EmployeeDashboard />
            ) : (
              <Navigate to="/manager" replace />
            )
          }
        />
        <Route path="*" element={<Navigate to={homePath} replace />} />
      </Routes>
    </div>
  )
}

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}

export default App
