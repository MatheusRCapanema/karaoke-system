import { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import socket, { joinRoom } from '../../socket'

export default function Guest() {
  const { code } = useParams()
  const navigate  = useNavigate()

  // ── Room validation ──────────────────────────────────────────────────────────
  const [roomStatus, setRoomStatus] = useState('checking') // 'checking' | 'ok' | 'not-found'
  const [roomInfo, setRoomInfo]     = useState(null)

  useEffect(() => {
    fetch(`/api/rooms/${code}`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json() })
      .then((data) => { setRoomInfo(data); setRoomStatus('ok') })
      .catch(() => setRoomStatus('not-found'))
  }, [code])

  // ── App state ────────────────────────────────────────────────────────────────
  const [state, setState]             = useState({ queue: [], currentSong: null })
  const [connected, setConnected]     = useState(socket.connected)
  const [roomClosed, setRoomClosed]   = useState(false)
  const [tab, setTab]                 = useState('search')

  // ── Guest name ───────────────────────────────────────────────────────────────
  const [name, setName]                   = useState(() => localStorage.getItem('karaoke-name') || '')
  const [nameConfirmed, setNameConfirmed] = useState(!!localStorage.getItem('karaoke-name'))

  // ── Search state ─────────────────────────────────────────────────────────────
  const [artist, setArtist]       = useState('')
  const [track, setTrack]         = useState('')
  const [searching, setSearching] = useState(false)
  const [results, setResults]     = useState([])
  const [searchError, setSearchError] = useState('')

  // ── Queue-add state ──────────────────────────────────────────────────────────
  const [adding, setAdding]     = useState(null)
  const [addedIds, setAddedIds] = useState(new Set())
  const [toast, setToast]       = useState('')
  const toastRef = useRef(null)

  // ── Socket join (after room confirmed + name entered) ───────────────────────
  useEffect(() => {
    if (roomStatus !== 'ok' || !nameConfirmed) return

    const onConnect    = () => setConnected(true)
    const onDisconnect = () => setConnected(false)
    const onSync       = (s) => setState(s)
    const onClosed     = () => setRoomClosed(true)

    socket.on('connect',      onConnect)
    socket.on('disconnect',   onDisconnect)
    socket.on('state:sync',   onSync)
    socket.on('room:closed',  onClosed)
    socket.on('room:not-found', () => setRoomStatus('not-found'))

    joinRoom(code)

    return () => {
      socket.off('connect',      onConnect)
      socket.off('disconnect',   onDisconnect)
      socket.off('state:sync',   onSync)
      socket.off('room:closed',  onClosed)
      socket.off('room:not-found')
    }
  }, [roomStatus, nameConfirmed, code])

  // ── Handlers ─────────────────────────────────────────────────────────────────
  const confirmName = () => {
    const n = name.trim()
    if (!n) return
    setName(n)
    localStorage.setItem('karaoke-name', n)
    setNameConfirmed(true)
  }

  const handleSearch = async (e) => {
    e.preventDefault()
    if (!artist.trim() && !track.trim()) return
    setSearching(true); setResults([]); setSearchError('')
    try {
      const q   = [artist, track].filter(Boolean).join(' ')
      const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(q)}`)
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setResults(data)
      if (!data.length) setSearchError('Nenhum resultado. Tente outros termos.')
    } catch (err) {
      setSearchError('Erro: ' + err.message)
    } finally {
      setSearching(false)
    }
  }

  const handleAdd = async (video) => {
    if (!nameConfirmed || adding || addedIds.has(video.videoId) || hasActiveSong) return
    setAdding(video.videoId)

    let lyricsData = { found: false }
    try {
      const r = await fetch(`/api/lyrics/search?artist=${encodeURIComponent(artist)}&track=${encodeURIComponent(track)}`)
      lyricsData = await r.json()
    } catch { /* lyrics optional */ }

    socket.emit('queue:add', {
      videoId:      video.videoId,
      title:        video.title,
      channelTitle: video.channelTitle,
      thumbnail:    video.thumbnail,
      duration:     video.duration,
      singerName:   name,
      artistName:   artist,
      trackName:    track,
      syncedLyrics: lyricsData.syncedLyrics || null,
      plainLyrics:  lyricsData.plainLyrics  || null,
    })

    setAddedIds((prev) => new Set([...prev, video.videoId]))
    setAdding(null)
    showToast(`"${video.title.slice(0, 40)}…" adicionada! 🎉`)
  }

  const showToast = (msg) => {
    setToast(msg)
    clearTimeout(toastRef.current)
    toastRef.current = setTimeout(() => setToast(''), 3500)
  }

  // ── Derived state ─────────────────────────────────────────────────────────────
  const myItems       = state.queue.filter((s) => s.singerName === name)
  const isPlaying     = state.currentSong?.singerName === name
  const hasActiveSong = isPlaying || myItems.length > 0

  // ── Loading ───────────────────────────────────────────────────────────────────
  if (roomStatus === 'checking') {
    return (
      <div className="loading-page">
        <div className="spinner" />
        <p>Verificando sala…</p>
      </div>
    )
  }

  // ── Room not found ────────────────────────────────────────────────────────────
  if (roomStatus === 'not-found') {
    return (
      <div className="room-not-found">
        <div className="room-not-found-icon">🚫</div>
        <h1 className="room-not-found-title">Sala não encontrada</h1>
        <p className="room-not-found-desc">
          O código <strong>{code?.toUpperCase()}</strong> é inválido ou a sala foi encerrada.
        </p>
        <p className="room-not-found-desc" style={{ fontSize: '.85rem' }}>
          Peça um novo QR Code ao operador.
        </p>
        <button className="btn btn-primary" onClick={() => navigate('/')}>Voltar</button>
      </div>
    )
  }

  // ── Room closed mid-session ───────────────────────────────────────────────────
  if (roomClosed) {
    return (
      <div className="room-not-found">
        <div className="room-not-found-icon">🔒</div>
        <h1 className="room-not-found-title">Sala encerrada</h1>
        <p className="room-not-found-desc">O operador encerrou a sessão de karaokê.</p>
        <button className="btn btn-primary" onClick={() => navigate('/')}>Voltar</button>
      </div>
    )
  }

  // ── Name entry ────────────────────────────────────────────────────────────────
  if (!nameConfirmed) {
    return (
      <div className="guest-page">
        <div className="guest-name-screen animate-scale-in">
          <div className="guest-name-icon">🎤</div>
          <h1 className="guest-name-title text-gradient">Sala {code?.toUpperCase()}</h1>
          {roomInfo && <p className="guest-name-sub">Operador: {roomInfo.operatorName}</p>}
          <p className="guest-name-sub">Como você quer aparecer na fila?</p>
          <form onSubmit={(e) => { e.preventDefault(); confirmName() }} className="guest-name-form">
            <input
              id="input-name"
              type="text"
              className="input guest-name-input"
              placeholder="Seu nome..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={30}
              autoFocus
              autoComplete="off"
            />
            <button id="btn-confirm-name" type="submit" className="btn btn-primary btn-lg" disabled={!name.trim()}>
              Entrar 🎤
            </button>
          </form>
        </div>
      </div>
    )
  }

  // ── Main guest UI ─────────────────────────────────────────────────────────────
  return (
    <div className="guest-page">
      <header className="guest-header">
        <div className="guest-header-user">
          <span className="guest-header-mic">🎤</span>
          <span className="guest-header-name">{name}</span>
          <span style={{ fontSize: '.7rem', color: 'var(--text-muted)', marginLeft: '.25rem' }}>· {code}</span>
        </div>
        <div className="guest-header-right">
          <span className={`status-dot ${connected ? 'connected' : 'disconnected'}`} />
          <button className="btn btn-ghost guest-change-name" onClick={() => { localStorage.removeItem('karaoke-name'); setNameConfirmed(false) }} title="Mudar nome">✏️</button>
        </div>
      </header>

      {state.currentSong && (
        <div className="guest-current">
          <span className="guest-current-label">▶️ Tocando:</span>
          <span className="guest-current-singer">🎤 {state.currentSong.singerName}</span>
          <span className="guest-current-title"> · {state.currentSong.title}</span>
        </div>
      )}

      {toast && <div className="guest-toast animate-slide-up">✅ {toast}</div>}

      <div className="guest-tabs">
        <button id="guest-tab-search" className={`guest-tab ${tab === 'search' ? 'active' : ''}`} onClick={() => setTab('search')}>🔍 Buscar</button>
        <button id="guest-tab-queue"  className={`guest-tab ${tab === 'queue'  ? 'active' : ''}`} onClick={() => setTab('queue')}>
          🎵 Fila {state.queue.length > 0 && <span className="guest-badge">{state.queue.length}</span>}
        </button>
      </div>

      <div className="guest-content">

        {/* ── BUSCAR ── */}
        {tab === 'search' && (
          <div className="guest-search animate-fade-in">
            <form onSubmit={handleSearch} className="guest-search-form">
              <input id="input-artist" type="text" className="input" placeholder="Artista  (ex: Queen)" value={artist} onChange={(e) => setArtist(e.target.value)} autoComplete="off" />
              <input id="input-track"  type="text" className="input" placeholder="Música  (ex: Bohemian Rhapsody)" value={track} onChange={(e) => setTrack(e.target.value)} autoComplete="off" />
              <button id="btn-search" type="submit" className="btn btn-primary" disabled={searching || (!artist.trim() && !track.trim())}>
                {searching ? '⏳ Buscando…' : '🔍 Buscar Karaokê'}
              </button>
            </form>

            {/* Blocked banner */}
            {hasActiveSong && (
              <div className="guest-blocked animate-fade-in">
                <div className="guest-blocked-icon">{isPlaying ? '🎤' : '⏳'}</div>
                <p className="guest-blocked-title">{isPlaying ? 'Sua música está tocando!' : 'Você já está na fila'}</p>
                <p className="guest-blocked-desc">
                  {isPlaying
                    ? 'Aproveite! Quando terminar você poderá adicionar outra música.'
                    : `Sua música está na posição #${state.queue.findIndex((s) => s.singerName === name) + 1}. Aguarde sua vez.`}
                </p>
                <button className="btn btn-ghost" onClick={() => setTab('queue')}>Ver fila 🎵</button>
              </div>
            )}

            {searchError && !hasActiveSong && <div className="guest-error">{searchError}</div>}

            {/* Skeleton */}
            {searching && (
              <div className="guest-results">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="result-card skeleton-card" style={{ animationDelay: `${i * .08}s` }}>
                    <div className="skeleton" style={{ width: 110, height: 62, borderRadius: 8, flexShrink: 0 }} />
                    <div className="result-card-info">
                      <div className="skeleton" style={{ height: 13, width: '75%', marginBottom: 8 }} />
                      <div className="skeleton" style={{ height: 11, width: '45%' }} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Results */}
            {!searching && results.length > 0 && (
              <div className="guest-results">
                {results.map((video) => {
                  const isAdded  = addedIds.has(video.videoId)
                  const isAdding = adding === video.videoId
                  return (
                    <div key={video.videoId} className="result-card animate-fade-in">
                      <a href={`https://youtube.com/watch?v=${video.videoId}`} target="_blank" rel="noopener noreferrer" className="result-card-thumb-link">
                        <img src={video.thumbnail} alt={video.title} className="result-card-thumb" />
                        <span className="result-thumb-duration">{video.duration}</span>
                      </a>
                      <div className="result-card-info">
                        <p className="result-card-title">{video.title}</p>
                        <p className="result-card-channel">{video.channelTitle}</p>
                      </div>
                      <button
                        id={`btn-add-${video.videoId}`}
                        className={`btn result-add-btn ${isAdded ? 'btn-success' : hasActiveSong ? 'btn-ghost' : 'btn-primary'}`}
                        onClick={() => handleAdd(video)}
                        disabled={isAdded || !!isAdding || hasActiveSong}
                        title={hasActiveSong ? 'Aguarde sua música atual terminar' : ''}
                      >
                        {isAdding ? '⏳' : isAdded ? '✅' : hasActiveSong ? '🔒' : '+ Fila'}
                      </button>
                    </div>
                  )
                })}
              </div>
            )}

            {!searching && !results.length && !searchError && (
              <div className="guest-search-hint">
                <span>🎵</span>
                <p>Informe o artista e o nome da música para buscar versões karaokê no YouTube</p>
              </div>
            )}
          </div>
        )}

        {/* ── FILA ── */}
        {tab === 'queue' && (
          <div className="guest-queue animate-fade-in">
            {myItems.length > 0 && (
              <div className="guest-my-songs">
                <p className="guest-section-title">Suas músicas</p>
                {myItems.map((song) => {
                  const pos = state.queue.findIndex((s) => s.id === song.id) + 1
                  return (
                    <div key={song.id} className="guest-my-song">
                      <div className="guest-my-song-pos">#{pos}</div>
                      <img src={song.thumbnail} alt="" className="guest-my-song-thumb" />
                      <div className="guest-my-song-info">
                        <p className="guest-my-song-title">{song.title}</p>
                        {pos === 1 && !state.currentSong && <span className="badge badge-success">Você é o próximo! 🎉</span>}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            <p className="guest-section-title">Fila completa</p>
            {state.queue.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">🎵</div>
                <p className="empty-state-title">Fila vazia</p>
                <p className="empty-state-desc">Seja o primeiro a adicionar uma música!</p>
                <button className="btn btn-primary" onClick={() => setTab('search')}>Buscar Música 🔍</button>
              </div>
            ) : (
              <div className="guest-queue-list">
                {state.queue.map((song, idx) => (
                  <div key={song.id} className={`guest-queue-item ${song.singerName === name ? 'guest-queue-mine' : ''}`}>
                    <div className="guest-queue-pos">{idx + 1}</div>
                    <img src={song.thumbnail} alt="" className="guest-queue-thumb" />
                    <div className="guest-queue-info">
                      <p className="guest-queue-title">{song.title}</p>
                      <p className="guest-queue-singer">🎤 {song.singerName}</p>
                    </div>
                    {song.singerName === name && <span className="badge badge-primary">Você</span>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
