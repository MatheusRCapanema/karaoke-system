import { useEffect, useState, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { useAuth } from '../../context/AuthContext'
import { signOutUser } from '../../firebase'
import socket, { joinRoom } from '../../socket'

export default function Operator() {
  const { user, loading: authLoading } = useAuth()
  const navigate = useNavigate()

  // ── Room state ──────────────────────────────────────────────────────────────
  const [roomCode, setRoomCode] = useState(() => localStorage.getItem('op-room') || null)
  const [roomState, setRoomState] = useState({
    queue: [], currentSong: null, isPlaying: false, history: [], lyricsOffset: 0,
  })
  const [connected, setConnected]     = useState(false)
  const [creatingRoom, setCreatingRoom] = useState(false)
  const [roomError, setRoomError]     = useState('')

  // ── UI state ────────────────────────────────────────────────────────────────
  const [tab, setTab]               = useState('current')
  const [showHistory, setShowHistory] = useState(false)
  const [skipConfirm, setSkipConfirm] = useState(false)
  const [copiedGuest, setCopiedGuest] = useState(false)
  const [copiedDisplay, setCopiedDisplay] = useState(false)
  const skipTimerRef = useRef(null)

  // ── URLs ────────────────────────────────────────────────────────────────────
  const origin     = window.location.origin
  const guestUrl   = roomCode ? `${origin}/sala/${roomCode}` : ''
  const displayUrl = roomCode ? `${origin}/sala/${roomCode}/display` : ''

  // ── Auth guard ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!authLoading && !user) navigate('/login', { replace: true })
  }, [user, authLoading, navigate])

  // ── Socket connection + room join ───────────────────────────────────────────
  useEffect(() => {
    if (!user || !roomCode) return

    let active = true

    const onConnect    = () => active && setConnected(true)
    const onDisconnect = () => active && setConnected(false)
    const onSync       = (s) => active && setRoomState(s)
    const onNotFound   = () => {
      if (!active) return
      localStorage.removeItem('op-room')
      setRoomCode(null)
      setRoomError('Sala não encontrada. Crie uma nova sala.')
    }
    const onClosed = () => {
      if (!active) return
      localStorage.removeItem('op-room')
      setRoomCode(null)
    }

    socket.on('connect',       onConnect)
    socket.on('disconnect',    onDisconnect)
    socket.on('state:sync',    onSync)
    socket.on('room:not-found', onNotFound)
    socket.on('room:closed',   onClosed)

    // Join with fresh operator token
    user.getIdToken().then((token) => joinRoom(roomCode, token))

    return () => {
      active = false
      socket.off('connect',       onConnect)
      socket.off('disconnect',    onDisconnect)
      socket.off('state:sync',    onSync)
      socket.off('room:not-found', onNotFound)
      socket.off('room:closed',   onClosed)
    }
  }, [user, roomCode])

  // ── Room management ─────────────────────────────────────────────────────────
  const createRoom = async () => {
    if (!user) return
    setCreatingRoom(true)
    setRoomError('')
    try {
      const token = await user.getIdToken()
      const res   = await fetch('/api/rooms/create', {
        method: 'POST', headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      localStorage.setItem('op-room', data.code)
      setRoomCode(data.code)
    } catch (err) {
      setRoomError('Erro ao criar sala: ' + err.message)
    } finally {
      setCreatingRoom(false)
    }
  }

  const handleCloseRoom = () => {
    socket.emit('room:close')
    localStorage.removeItem('op-room')
    setRoomCode(null)
    setRoomState({ queue: [], currentSong: null, isPlaying: false, history: [], lyricsOffset: 0 })
  }

  const handleSignOut = async () => {
    if (roomCode) handleCloseRoom()
    await signOutUser()
    navigate('/login')
  }

  // ── Playback controls ───────────────────────────────────────────────────────
  const handlePlay = () => socket.emit('song:play')

  const handleSkip = () => {
    if (!skipConfirm) {
      setSkipConfirm(true)
      clearTimeout(skipTimerRef.current)
      skipTimerRef.current = setTimeout(() => setSkipConfirm(false), 3000)
      return
    }
    clearTimeout(skipTimerRef.current)
    setSkipConfirm(false)
    socket.emit('song:skip')
  }

  const handleRemove = (id)     => socket.emit('queue:remove', id)
  const handleMove   = (idx, dir) => {
    const newQ   = [...roomState.queue]
    const target = idx + dir
    if (target < 0 || target >= newQ.length) return
    ;[newQ[idx], newQ[target]] = [newQ[target], newQ[idx]]
    socket.emit('queue:reorder', newQ)
  }

  // ── Copy helpers ────────────────────────────────────────────────────────────
  const copyUrl = (url, setter) => {
    navigator.clipboard?.writeText(url)
    setter(true)
    setTimeout(() => setter(false), 2000)
  }

  // ── Loading / redirect states ───────────────────────────────────────────────
  if (authLoading) return <LoadingScreen />
  if (!user)       return null  // redirect in progress

  // ── LOBBY — no active room ──────────────────────────────────────────────────
  if (!roomCode) {
    return (
      <div className="lobby-page">
        <div className="display-bg">
          <div className="display-orb display-orb-1" />
          <div className="display-orb display-orb-2" />
          <div className="display-orb display-orb-3" />
        </div>

        <div className="lobby-card animate-scale-in">
          {/* User header */}
          <div className="lobby-header">
            <div className="lobby-user">
              {user.photoURL && (
                <img src={user.photoURL} alt="" className="lobby-user-photo" />
              )}
              <div>
                <p className="lobby-user-name">{user.displayName || user.email}</p>
                <p className="lobby-user-email">{user.email}</p>
              </div>
            </div>
            <button className="btn btn-ghost" style={{ fontSize: '.8rem' }} onClick={handleSignOut}>
              Sair
            </button>
          </div>

          <div className="login-icon">🎤</div>
          <h1 className="text-gradient" style={{ fontFamily: 'var(--font-display)', fontSize: '1.6rem', fontWeight: 900, marginBottom: '.5rem' }}>
            Criar Sala
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '.9rem', marginBottom: '1.5rem', lineHeight: 1.5 }}>
            Crie uma sala de karaokê e compartilhe o QR Code com seus convidados.
          </p>

          {roomError && <div className="guest-error" style={{ marginBottom: '1rem' }}>{roomError}</div>}

          <button
            id="btn-create-room"
            className="btn btn-primary btn-lg"
            onClick={createRoom}
            disabled={creatingRoom}
            style={{ width: '100%' }}
          >
            {creatingRoom ? '⏳ Criando…' : '🎤 Criar Sala'}
          </button>
        </div>
      </div>
    )
  }

  // ── OPERATOR PANEL — room active ────────────────────────────────────────────
  const { currentSong, queue, history } = roomState
  const canPlay = queue.length > 0
  const canSkip = !!currentSong

  return (
    <div className="operator-page">
      {/* Header */}
      <header className="op-header">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '.1rem' }}>
          <div className="op-logo text-gradient">🎛️ Operador</div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '.85rem', letterSpacing: '.12em', color: 'var(--primary-light)' }}>
            SALA {roomCode}
          </div>
        </div>
        <div style={{ display: 'flex', align: 'center', gap: '.75rem' }}>
          <span className={`status-dot ${connected ? 'connected' : 'disconnected'}`} style={{ alignSelf: 'center' }} />
          {user.photoURL && (
            <img src={user.photoURL} alt="" style={{ width: 32, height: 32, borderRadius: '50%', border: '2px solid var(--glass-border)' }} />
          )}
          <button className="btn btn-ghost" style={{ fontSize: '.78rem', padding: '.3rem .6rem' }} onClick={handleSignOut}>
            Sair
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="op-tabs" role="tablist">
        <button id="op-tab-current" role="tab" className={`op-tab ${tab === 'current' ? 'active' : ''}`} onClick={() => setTab('current')}>
          ▶️ Agora
        </button>
        <button id="op-tab-queue" role="tab" className={`op-tab ${tab === 'queue' ? 'active' : ''}`} onClick={() => setTab('queue')}>
          🎵 Fila {queue.length > 0 && <span className="op-badge">{queue.length}</span>}
        </button>
        <button id="op-tab-qr" role="tab" className={`op-tab ${tab === 'qr' ? 'active' : ''}`} onClick={() => setTab('qr')}>
          📱 QR
        </button>
      </div>

      <div className="op-content">

        {/* ── TAB: AGORA ── */}
        {tab === 'current' && (
          <div className="op-current animate-fade-in">
            {currentSong ? (
              <div className="op-now-playing">
                <div className="op-np-thumb">
                  <img src={currentSong.thumbnail} alt={currentSong.title} />
                  <div className="op-np-overlay">▶️</div>
                </div>
                <div className="op-np-info">
                  <div className="op-np-singer">🎤 {currentSong.singerName}</div>
                  <h2 className="op-np-title">{currentSong.title}</h2>
                  <p className="op-np-channel">{currentSong.channelTitle}</p>
                </div>
              </div>
            ) : (
              <div className="op-no-song">
                <span className="op-no-song-icon">⏸️</span>
                <p>Nenhuma música tocando</p>
                {queue.length > 0
                  ? <p className="op-no-song-hint">Pressione ▶ Play para iniciar</p>
                  : <p className="op-no-song-hint">Fila vazia — convidados adicionam via QR Code</p>
                }
              </div>
            )}

            {/* Playback controls */}
            <div className="op-controls">
              <button id="btn-play" className="btn btn-primary btn-lg op-play-btn" onClick={handlePlay} disabled={!canPlay}>
                ▶️ Play Próxima
              </button>
              <button
                id="btn-skip"
                className={`btn btn-lg op-skip-btn ${skipConfirm ? 'btn-danger' : 'btn-ghost'}`}
                onClick={handleSkip}
                disabled={!canSkip}
              >
                {skipConfirm ? '⚠️ Confirmar?' : '⏭️ Pular'}
              </button>
            </div>

            {/* Encerrar sala */}
            <div style={{ marginTop: 'auto', paddingTop: '1rem' }}>
              <button className="btn btn-ghost" style={{ width: '100%', fontSize: '.8rem', color: 'var(--text-muted)' }} onClick={handleCloseRoom}>
                🔒 Encerrar Sala
              </button>
            </div>

            {/* History */}
            <div className="op-history">
              <button className="op-history-toggle" onClick={() => setShowHistory((v) => !v)}>
                📋 Histórico ({history.length}) {showHistory ? '▲' : '▼'}
              </button>
              {showHistory && (
                <div className="op-history-list animate-fade-in">
                  {history.length === 0
                    ? <p className="op-history-empty">Nenhuma música tocada ainda</p>
                    : history.map((s, i) => (
                        <div key={i} className="op-history-item">
                          <img src={s.thumbnail} alt="" className="op-history-thumb" />
                          <div>
                            <p className="op-history-title">{s.title}</p>
                            <p className="op-history-singer">🎤 {s.singerName}</p>
                          </div>
                        </div>
                      ))
                  }
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── TAB: FILA ── */}
        {tab === 'queue' && (
          <div className="op-queue animate-fade-in">
            {queue.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">🎵</div>
                <p className="empty-state-title">Fila vazia</p>
                <p className="empty-state-desc">Compartilhe o QR Code para os convidados adicionarem músicas</p>
                <button className="btn btn-primary" onClick={() => setTab('qr')}>Ver QR Code 📱</button>
              </div>
            ) : (
              <div className="queue-list">
                {queue.map((song, idx) => (
                  <div key={song.id} className="queue-item animate-fade-in">
                    <div className="queue-item-pos">{idx + 1}</div>
                    <img src={song.thumbnail} alt="" className="queue-item-thumb" />
                    <div className="queue-item-info">
                      <p className="queue-item-title">{song.title}</p>
                      <p className="queue-item-singer">🎤 {song.singerName}</p>
                    </div>
                    <div className="queue-item-actions">
                      <button className="btn btn-icon btn-ghost" onClick={() => handleMove(idx, -1)} disabled={idx === 0}>⬆</button>
                      <button className="btn btn-icon btn-ghost" onClick={() => handleMove(idx, 1)} disabled={idx === queue.length - 1}>⬇</button>
                      <button className="btn btn-icon btn-danger" onClick={() => handleRemove(song.id)}>✕</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── TAB: QR ── */}
        {tab === 'qr' && (
          <div className="op-qr animate-fade-in">
            <div className="op-qr-card">
              <h2 className="op-qr-title">🎤 Convidados</h2>
              <p className="op-qr-desc">Escaneie para entrar na sala <strong>{roomCode}</strong></p>

              <div className="op-qr-code">
                <QRCodeSVG value={guestUrl} size={200} bgColor="transparent" fgColor="#f8fafc" level="M" />
              </div>

              <div className="op-qr-url">
                <code>{guestUrl}</code>
              </div>
              <button className="btn btn-ghost" style={{ width: '100%', marginBottom: '1.5rem' }} onClick={() => copyUrl(guestUrl, setCopiedGuest)}>
                {copiedGuest ? '✅ Copiado!' : '📋 Copiar link dos convidados'}
              </button>

              <hr style={{ border: 'none', borderTop: '1px solid var(--glass-border)', marginBottom: '1.5rem' }} />

              <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, marginBottom: '.5rem' }}>🖥️ Display / TV</h3>
              <p style={{ fontSize: '.8rem', color: 'var(--text-muted)', marginBottom: '.75rem' }}>
                Abra este link no computador/TV que ficará na tela
              </p>
              <div className="op-qr-url">
                <code>{displayUrl}</code>
              </div>
              <button className="btn btn-ghost" style={{ width: '100%' }} onClick={() => copyUrl(displayUrl, setCopiedDisplay)}>
                {copiedDisplay ? '✅ Copiado!' : '📋 Copiar link do Display'}
              </button>

              <p className="op-qr-note" style={{ marginTop: '1rem' }}>📶 Todos devem estar na mesma rede ou com acesso ao domínio</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function LoadingScreen() {
  return (
    <div className="loading-page">
      <div className="spinner" />
      <p>Carregando…</p>
    </div>
  )
}
