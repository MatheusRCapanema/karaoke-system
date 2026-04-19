import { io } from 'socket.io-client'

// Socket starts disconnected — call joinRoom() to connect with room context
const socket = io(window.location.origin, {
  autoConnect:         false,
  transports:          ['websocket', 'polling'],
  reconnectionAttempts: 10,
  reconnectionDelay:   1000,
})

// Track current room for auto-rejoin on reconnect
let _roomCode = null
let _token    = null

/**
 * Connect socket and join a specific room.
 * @param {string} roomCode  - 6-char room code
 * @param {string|null} token - Firebase ID token (operator only)
 */
export const joinRoom = (roomCode, token = null) => {
  _roomCode = roomCode?.toUpperCase()
  _token    = token

  const emit = () => socket.emit('join:room', { roomCode: _roomCode, token: _token })

  if (socket.connected) {
    emit()
  } else {
    socket.connect()
    socket.once('connect', emit)
  }
}

// Auto-rejoin on reconnection (token may need refresh — handled by caller)
socket.on('reconnect', () => {
  if (_roomCode) socket.emit('join:room', { roomCode: _roomCode, token: _token })
})

export default socket
