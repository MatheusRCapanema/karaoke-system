// Firebase token verification via REST API
// Uses the Firebase Web API key (safely public — already in client bundle)
// No Admin SDK / service account needed.

const FIREBASE_API_KEY =
  process.env.FIREBASE_API_KEY || 'AIzaSyDtlVqED74HgNRYuAujgT_s-INiYaU7cJo'

/**
 * Verifies a Firebase ID token and returns the user object.
 * Returns: { localId, email, displayName, photoUrl, ... }
 */
export const verifyFirebaseToken = async (idToken) => {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`,
    {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ idToken }),
    }
  )

  const data = await res.json()

  if (!res.ok || !data.users?.[0]) {
    throw new Error(data.error?.message || 'Token inválido ou expirado')
  }

  return data.users[0] // { localId (uid), email, displayName, photoUrl }
}

/**
 * Express middleware — verifies Firebase Bearer token.
 * Attaches req.user = { localId, email, displayName, photoUrl }
 */
export const requireAuth = async (req, res, next) => {
  const token = req.headers.authorization?.split('Bearer ')[1]
  if (!token) return res.status(401).json({ error: 'Token de autenticação obrigatório' })

  try {
    req.user = await verifyFirebaseToken(token)
    next()
  } catch (err) {
    res.status(401).json({ error: err.message })
  }
}
