import { createContext, useContext, useEffect, useState } from 'react'
import { onAuth } from '../firebase'

const AuthContext = createContext(null)

/**
 * Provides Firebase auth state to the whole app.
 * user === undefined  → still loading
 * user === null       → not logged in
 * user === {...}      → logged in Firebase user object
 */
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(undefined)

  useEffect(() => {
    return onAuth(setUser) // unsubscribe on unmount
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading: user === undefined }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
