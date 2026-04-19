// ── In-memory multi-room state store ─────────────────────────────────────────
// Each room is keyed by a 6-char uppercase code (e.g. "XYZ789")

const rooms = new Map()

const ROOM_EXPIRY_MS = 2 * 60 * 60 * 1000 // 2 hours of inactivity
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no ambiguous chars

const generateCode = () =>
  Array.from({ length: 6 }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join('')

// ── Room lifecycle ────────────────────────────────────────────────────────────

export const createRoom = ({ operatorId, operatorName, operatorEmail, operatorPhoto }) => {
  // One room per operator — return existing code if already has one
  for (const [code, room] of rooms) {
    if (room.operatorId === operatorId) return code
  }

  let code
  do { code = generateCode() } while (rooms.has(code))

  rooms.set(code, {
    code,
    operatorId,
    operatorName,
    operatorEmail:  operatorEmail  || '',
    operatorPhoto:  operatorPhoto  || '',
    queue:          [],
    currentSong:    null,
    isPlaying:      false,
    history:        [],
    createdAt:      Date.now(),
    lastActivity:   Date.now(),
  })

  console.log(`  🏠 Room ${code} created by ${operatorName}`)
  return code
}

export const getRoom      = (code) => rooms.get(code?.toUpperCase())
export const roomExists   = (code) => rooms.has(code?.toUpperCase())

export const deleteRoom = (code) => {
  rooms.delete(code?.toUpperCase())
  console.log(`  🗑️  Room ${code} deleted`)
}

// ── State snapshot (safe to send to clients) ──────────────────────────────────

export const getFullRoomState = (code) => {
  const room = getRoom(code)
  if (!room) return null
  return {
    code:          room.code,
    operatorName:  room.operatorName,
    operatorPhoto: room.operatorPhoto,
    queue:         room.queue,
    currentSong:   room.currentSong,
    isPlaying:     room.isPlaying,
    history:       room.history,
    lyricsOffset:  0,
  }
}

// ── Queue operations ──────────────────────────────────────────────────────────

export const addToQueue = (code, song) => {
  const room = getRoom(code)
  if (!room) return
  room.queue.push(song)
  room.lastActivity = Date.now()
}

export const removeFromQueue = (code, id) => {
  const room = getRoom(code)
  if (!room) return
  room.queue = room.queue.filter((s) => s.id !== id)
}

export const reorderQueue = (code, newQueue) => {
  const room = getRoom(code)
  if (!room) return
  room.queue = newQueue
}

// ── Playback operations ───────────────────────────────────────────────────────

export const playNext = (code) => {
  const room = getRoom(code)
  if (!room || room.queue.length === 0) return null

  if (room.currentSong) {
    room.history.unshift(room.currentSong)
    if (room.history.length > 50) room.history.pop()
  }

  room.currentSong = room.queue.shift()
  room.isPlaying   = true
  room.lastActivity = Date.now()
  return room.currentSong
}

export const endCurrent = (code) => {
  const room = getRoom(code)
  if (!room) return

  if (room.currentSong) {
    room.history.unshift(room.currentSong)
    if (room.history.length > 50) room.history.pop()
  }

  room.currentSong = null
  room.isPlaying   = false
}

// ── Expiry cleanup ────────────────────────────────────────────────────────────
// Returns array of codes that should be closed (caller handles socket emit)

export const cleanupExpiredRooms = () => {
  const now     = Date.now()
  const expired = []

  for (const [code, room] of rooms) {
    const idle = now - room.lastActivity
    if (room.queue.length === 0 && !room.currentSong && idle > ROOM_EXPIRY_MS) {
      expired.push(code)
    }
  }

  return expired
}
