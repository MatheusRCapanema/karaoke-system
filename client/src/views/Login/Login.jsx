import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { signInWithGoogle } from '../../firebase'
import { useAuth } from '../../context/AuthContext'

export default function Login() {
  const { user, loading } = useAuth()
  const navigate          = useNavigate()
  const [signingIn, setSigningIn] = useState(false)
  const [error, setError]         = useState('')

  // Already logged in → go to operator panel
  if (!loading && user) {
    navigate('/operator', { replace: true })
    return null
  }

  const handleSignIn = async () => {
    try {
      setSigningIn(true)
      setError('')
      await signInWithGoogle()
      navigate('/operator')
    } catch (err) {
      console.error('[Firebase Auth] error:', err.code, err.message)

      if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') {
        // User closed popup — do nothing
        return
      }

      const messages = {
        'auth/operation-not-allowed':
          '⚙️ Google Sign-in não está habilitado.\nAcesse Firebase Console → Authentication → Sign-in method → Google → Ativar.',
        'auth/unauthorized-domain':
          '🌐 Domínio não autorizado no Firebase.\nAcesse Firebase Console → Authentication → Settings → Authorized domains → adicione o domínio atual.',
        'auth/popup-blocked':
          '🚫 Popup bloqueado pelo navegador.\nPermita popups para este site nas configurações do navegador e tente novamente.',
        'auth/network-request-failed':
          '📡 Sem conexão com a internet. Verifique sua rede.',
        'auth/invalid-api-key':
          '🔑 API Key do Firebase inválida. Verifique o arquivo firebase.js.',
      }

      setError(messages[err.code] || `Erro: ${err.code || err.message}`)
    } finally {
      setSigningIn(false)
    }
  }

  return (
    <div className="login-page">
      {/* Animated orb background */}
      <div className="display-bg">
        <div className="display-orb display-orb-1" />
        <div className="display-orb display-orb-2" />
        <div className="display-orb display-orb-3" />
      </div>

      <div className="login-card animate-scale-in">
        <div className="login-icon">🎤</div>
        <h1 className="text-gradient login-title">KaraokeSystem</h1>
        <p className="login-sub">Portal do Operador</p>
        <p className="login-desc">
          Faça login para criar e gerenciar sua sala de karaokê em tempo real.
        </p>

        {error && (
          <div className="guest-error" style={{ marginBottom: '1rem', whiteSpace: 'pre-line', textAlign: 'left', fontSize: '.82rem' }}>
            {error}
          </div>
        )}

        <button
          id="btn-google-signin"
          className="btn-google"
          onClick={handleSignIn}
          disabled={signingIn || loading}
        >
          {signingIn ? (
            <><span className="spinner-sm" /> Entrando…</>
          ) : (
            <>
              {/* Google "G" icon */}
              <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
              </svg>
              Entrar com Google
            </>
          )}
        </button>

        <p className="login-note">Apenas o operador precisa fazer login. Convidados entram pelo código da sala.</p>
      </div>
    </div>
  )
}
