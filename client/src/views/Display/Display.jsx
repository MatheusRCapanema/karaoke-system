import { useEffect, useRef, useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import socket, { joinRoom } from '../../socket'

export default function Display() {
  const { code }   = useParams()
  const navigate   = useNavigate()

  // ── Room validation ──────────────────────────────────────────────────────────
  const [roomStatus, setRoomStatus] = useState('checking')

  useEffect(() => {
    fetch(`/api/rooms/${code}`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json() })
      .then(() => setRoomStatus('ok'))
      .catch(() => setRoomStatus('not-found'))
  }, [code])

  // ── Player state ─────────────────────────────────────────────────────────────
  const [currentSong, setCurrentSong] = useState(null)
  const [queue, setQueue]             = useState([])
  const [playerReady, setPlayerReady] = useState(false)
  const [activated, setActivated]     = useState(false)
  const [roomClosed, setRoomClosed]   = useState(false)

  const playerRef  = useRef(null)
  const pendingRef = useRef(null)

  // ── YouTube IFrame API ───────────────────────────────────────────────────────
  useEffect(() => {
    const initPlayer = () => {
      if (playerRef.current) return
      playerRef.current = new window.YT.Player('yt-player', {
        height: '100%', width: '100%',
        playerVars: {
          controls: 1, rel: 0, modestbranding: 1,
          playsinline: 1, iv_load_policy: 3, autoplay: 1, fs: 1,
        },
        events: {
          onReady: () => setPlayerReady(true),
          onStateChange: (e) => { if (e.data === 0) socket.emit('song:end') },
          onError: (e) => console.warn('[YT] error:', e.data),
        },
      })
    }

    window.onYouTubeIframeAPIReady = initPlayer

    if (!document.querySelector('[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement('script')
      tag.src = 'https://www.youtube.com/iframe_api'
      document.head.appendChild(tag)
    } else if (window.YT?.Player) {
      initPlayer()
    }
  }, [])

  // ── Load + play ──────────────────────────────────────────────────────────────
  const loadAndPlay = useCallback((videoId) => {
    if (!playerRef.current) { pendingRef.current = videoId; return }
    playerRef.current.loadVideoById(videoId)
    setTimeout(() => playerRef.current?.playVideo?.(), 600)
  }, [])

  useEffect(() => {
    if (!playerReady || !pendingRef.current) return
    loadAndPlay(pendingRef.current)
    pendingRef.current = null
  }, [playerReady, loadAndPlay])

  // ── Socket events ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (roomStatus !== 'ok') return

    const onSync  = (s) => { setCurrentSong(s.currentSong); setQueue(s.queue) }
    const onStart = (song) => {
      setCurrentSong(song)
      if (activated) loadAndPlay(song.videoId)
      else pendingRef.current = song.videoId
    }
    const onEnded  = () => { setCurrentSong(null); playerRef.current?.stopVideo?.() }
    const onClosed = () => { setCurrentSong(null); setRoomClosed(true); playerRef.current?.stopVideo?.() }
    const onNotFound = () => setRoomStatus('not-found')

    socket.on('state:sync',    onSync)
    socket.on('song:start',    onStart)
    socket.on('song:ended',    onEnded)
    socket.on('room:closed',   onClosed)
    socket.on('room:not-found', onNotFound)

    joinRoom(code)

    return () => {
      socket.off('state:sync',    onSync)
      socket.off('song:start',    onStart)
      socket.off('song:ended',    onEnded)
      socket.off('room:closed',   onClosed)
      socket.off('room:not-found', onNotFound)
    }
  }, [roomStatus, activated, code, loadAndPlay])

  // ── Activate ─────────────────────────────────────────────────────────────────
  const handleActivate = useCallback(() => {
    setActivated(true)
    const videoId = pendingRef.current || currentSong?.videoId
    if (videoId && playerReady) { loadAndPlay(videoId); pendingRef.current = null }
  }, [currentSong?.videoId, playerReady, loadAndPlay])

  // ── Room not found ────────────────────────────────────────────────────────────
  if (roomStatus === 'not-found') {
    return (
      <div className="room-not-found" style={{ background: '#000', color: '#fff' }}>
        <div className="room-not-found-icon">🚫</div>
        <h1 className="room-not-found-title">Sala {code?.toUpperCase()} não encontrada</h1>
        <p className="room-not-found-desc">Esta sala foi encerrada ou o código é inválido.</p>
      </div>
    )
  }

  if (roomStatus === 'checking') return null

  return (
    <div className="display-page" style={{ background: '#000' }}>

      {/* YouTube player — always in DOM */}
      <div
        id="yt-wrapper"
        style={{
          position: 'fixed', inset: 0,
          opacity: currentSong && activated ? 1 : 0,
          transition: 'opacity .5s ease',
          pointerEvents: currentSong && activated ? 'auto' : 'none',
          background: '#000', zIndex: 1,
        }}
      >
        <div id="yt-player" style={{ width: '100%', height: '100%' }} />
      </div>

      {/* Activation overlay */}
      {!activated && (
        <div className="display-activate-overlay" onClick={handleActivate} style={{ zIndex: 10 }}>
          <div className="display-activate-content animate-scale-in">
            <div className="display-activate-icon">🎤</div>
            <h1 className="text-gradient">KaraokeSystem</h1>
            <p>Sala <strong>{code?.toUpperCase()}</strong></p>
            <p style={{ marginTop: '.5rem', opacity: .7 }}>Toque para ativar o display</p>
            <div className="display-activate-hint">Necessário para permitir o áudio</div>
          </div>
        </div>
      )}

      {/* Waiting screen */}
      {activated && !currentSong && !roomClosed && (
        <div className="display-waiting animate-scale-in" style={{ position: 'fixed', inset: 0, zIndex: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div className="display-bg">
            <div className="display-orb display-orb-1" />
            <div className="display-orb display-orb-2" />
            <div className="display-orb display-orb-3" />
          </div>
          <div style={{ position: 'relative', zIndex: 1, textAlign: 'center' }}>
            <div className="display-waiting-mic">🎤</div>
            <h1 className="display-waiting-title text-gradient">Sala {code?.toUpperCase()}</h1>
            <p className="display-waiting-sub">Aguardando próxima música…</p>
            {queue.length > 0 && (
              <div className="display-waiting-queue">
                {queue.length} música{queue.length > 1 ? 's' : ''} na fila
              </div>
            )}
          </div>
        </div>
      )}

      {/* Room closed */}
      {roomClosed && (
        <div className="display-waiting" style={{ position: 'fixed', inset: 0, zIndex: 20, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#000' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🔒</div>
            <h1 className="text-gradient" style={{ fontFamily: 'var(--font-display)', fontSize: '2rem' }}>Sessão Encerrada</h1>
            <p style={{ color: 'rgba(255,255,255,.6)', marginTop: '.5rem' }}>O operador encerrou a sala de karaokê.</p>
          </div>
        </div>
      )}

      {/* Next up bar */}
      {activated && currentSong && queue.length > 0 && (
        <div className="display-next animate-fade-in" style={{ position: 'fixed', bottom: '1.25rem', left: '50%', transform: 'translateX(-50%)', zIndex: 5 }}>
          <span className="display-next-label">A seguir:</span>
          <span className="display-next-singer">🎤 {queue[0].singerName}</span>
          <span className="display-next-title"> · {queue[0].title}</span>
        </div>
      )}
    </div>
  )
}
