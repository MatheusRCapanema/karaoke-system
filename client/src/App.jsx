import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import Home     from './views/Home'
import Login    from './views/Login/Login'
import Operator from './views/Operator/Operator'
import Guest    from './views/Guest/Guest'
import Display  from './views/Display/Display'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Landing page */}
          <Route path="/"    element={<Home />} />

          {/* Operator flow */}
          <Route path="/login"    element={<Login />} />
          <Route path="/operator" element={<Operator />} />

          {/* Room-scoped views (roomCode in URL) */}
          <Route path="/sala/:code"         element={<Guest />} />
          <Route path="/sala/:code/display" element={<Display />} />

          {/* Legacy redirects */}
          <Route path="/guest"   element={<Navigate to="/" replace />} />
          <Route path="/display" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
