import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

export default function Home() {
  const navigate = useNavigate()
  const [code, setCode]     = useState('')
  const [error, setError]   = useState('')
  const [checking, setChecking] = useState(false)

  const joinRoom = async (e) => {
    e.preventDefault()
    const c = code.trim().toUpperCase()
    if (!c) return
    setChecking(true)
    setError('')
    try {
      const res = await fetch(`/api/rooms/${c}`)
      if (!res.ok) throw new Error()
      navigate(`/sala/${c}`)
    } catch {
      setError('Sala não encontrada. Verifique o código.')
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="home-page">
      {/* Animated background */}
      <div className="display-bg">
        <div className="display-orb display-orb-1" />
        <div className="display-orb display-orb-2" />
        <div className="display-orb display-orb-3" />
      </div>

      <div className="home-content animate-scale-in">
        {/* Logo */}
        <div className="home-logo">
          <span className="home-logo-icon">🎤</span>
          <h1 className="text-gradient home-logo-text">KaraokeSystem</h1>
        </div>
        <p className="home-tagline">Sistema de karaokê para eventos ao vivo</p>

        {/* Join room — for guests */}
        <div className="home-card home-card-guest animate-fade-in">
          <h2 className="home-card-title">🎵 Entrar em uma Sala</h2>
          <p className="home-card-desc">Insira o código da sala compartilhado pelo operador</p>
          <form onSubmit={joinRoom} className="home-join-form">
            <input
              id="input-room-code"
              type="text"
              className="input home-code-input"
              placeholder="Código (ex: ABC123)"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={6}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
            />
            <button
              id="btn-join-room"
              type="submit"
              className="btn btn-primary"
              disabled={checking || !code.trim()}
            >
              {checking ? '⏳' : 'Entrar →'}
            </button>
          </form>
          {error && <p className="home-join-error">{error}</p>}
        </div>

        {/* Operator — requires login */}
        <div className="home-card home-card-operator animate-fade-in" style={{ animationDelay: '.1s' }}>
          <h2 className="home-card-title">🎛️ Sou Operador</h2>
          <p className="home-card-desc">Faça login para criar e gerenciar sua sala de karaokê</p>
          <button
            id="btn-go-operator"
            className="btn btn-primary"
            onClick={() => navigate('/login')}
          >
            Acessar Painel →
          </button>
        </div>
      </div>
    </div>
  )
}
