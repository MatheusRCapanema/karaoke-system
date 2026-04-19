import {
  getRoom,
  getFullRoomState,
  addToQueue,
  removeFromQueue,
  reorderQueue,
  playNext,
  endCurrent,
  deleteRoom,
  cleanupExpiredRooms,
} from '../rooms.js'
import { verifyFirebaseToken } from '../middleware/auth.js'

export const setupSocketHandlers = (io) => {

  // ── Periodic room expiry cleanup (every 10 min) ─────────────────────────────
  setInterval(() => {
    const expired = cleanupExpiredRooms()
    for (const code of expired) {
      io.to(`room:${code}`).emit('room:closed', { reason: 'expired' })
      deleteRoom(code)
    }
  }, 10 * 60 * 1000)

  io.on('connection', (socket) => {
    console.log(`  ✅ ${socket.id} connected`)

    // ── Helpers ──────────────────────────────────────────────────────────────
    const code       = () => socket.data.roomCode
    const isOperator = () => !!socket.data.isOperator
    const toRoom     = (event, data) => io.to(`room:${code()}`).emit(event, data)
    const sync       = () => toRoom('state:sync', getFullRoomState(code()))

    // ── Join room ─────────────────────────────────────────────────────────────
    // Guests/Display: { roomCode }
    // Operator:       { roomCode, token: firebaseIdToken }
    socket.on('join:room', async ({ roomCode, token } = {}) => {
      const upperCode = roomCode?.toUpperCase()
      const room      = getRoom(upperCode)

      if (!room) {
        socket.emit('room:not-found')
        return
      }

      // Operator path — verify Firebase token
      if (token) {
        try {
          const user = await verifyFirebaseToken(token)
          if (user.localId !== room.operatorId) {
            socket.emit('room:unauthorized')
            return
          }
          socket.data.isOperator = true
        } catch {
          socket.emit('room:unauthorized')
          return
        }
      }

      socket.data.roomCode = upperCode
      await socket.join(`room:${upperCode}`)
      socket.emit('state:sync', getFullRoomState(upperCode))
      console.log(`  🚪 [${upperCode}] ${socket.id} joined${socket.data.isOperator ? ' (operator)' : ''}`)
    })

    // ── Queue management ──────────────────────────────────────────────────────
    socket.on('queue:add', (data) => {
      if (!code()) return
      const song = { id: crypto.randomUUID(), ...data, addedAt: Date.now() }
      addToQueue(code(), song)
      sync()
      console.log(`  🎵 [${code()}] "${song.title}" by ${song.singerName}`)
    })

    socket.on('queue:remove', (id) => {
      if (!code()) return
      removeFromQueue(code(), id)
      sync()
    })

    socket.on('queue:reorder', (newQueue) => {
      if (!code()) return
      reorderQueue(code(), newQueue)
      sync()
    })

    // ── Playback (operator only) ──────────────────────────────────────────────
    socket.on('song:play', () => {
      if (!code() || !isOperator()) return
      const song = playNext(code())
      if (song) {
        toRoom('song:start', song)
        sync()
        console.log(`  ▶️  [${code()}] Playing: "${song.title}"`)
      }
    })

    socket.on('song:skip', () => {
      if (!code() || !isOperator()) return
      endCurrent(code())
      toRoom('song:ended')
      sync()
      console.log(`  ⏭️  [${code()}] Skipped`)
    })

    // ── Song ended naturally (from Display) ───────────────────────────────────
    socket.on('song:end', () => {
      if (!code()) return
      endCurrent(code())
      toRoom('song:ended')
      sync()
    })

    // ── Close room (operator only) ────────────────────────────────────────────
    socket.on('room:close', () => {
      if (!code() || !isOperator()) return
      toRoom('room:closed', { reason: 'operator' })
      deleteRoom(code())
      console.log(`  🔒 [${code()}] Closed by operator`)
    })

    socket.on('disconnect', () => {
      console.log(`  ❌ ${socket.id} disconnected (room: ${code() || 'none'})`)
    })
  })
}
