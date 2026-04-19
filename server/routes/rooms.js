import express from 'express'
import { createRoom, getRoom, deleteRoom } from '../rooms.js'
import { requireAuth } from '../middleware/auth.js'

const router = express.Router()

// POST /api/rooms/create — operator creates a room (requires Firebase auth)
router.post('/create', requireAuth, (req, res) => {
  const { localId, email, displayName, photoUrl } = req.user

  const code = createRoom({
    operatorId:    localId,
    operatorName:  displayName || email?.split('@')[0] || 'Operador',
    operatorEmail: email     || '',
    operatorPhoto: photoUrl  || '',
  })

  res.json({ code })
})

// GET /api/rooms/:code — check if room exists (public — guests use this)
router.get('/:code', (req, res) => {
  const room = getRoom(req.params.code)
  if (!room) return res.status(404).json({ error: 'Sala não encontrada' })

  res.json({
    code:         room.code,
    operatorName: room.operatorName,
    queueLength:  room.queue.length,
    currentSong:  room.currentSong
      ? { title: room.currentSong.title, singerName: room.currentSong.singerName }
      : null,
  })
})

// DELETE /api/rooms/:code — operator closes room (requires auth + ownership)
router.delete('/:code', requireAuth, (req, res) => {
  const room = getRoom(req.params.code)
  if (!room) return res.status(404).json({ error: 'Sala não encontrada' })
  if (room.operatorId !== req.user.localId)
    return res.status(403).json({ error: 'Você não é o dono desta sala' })

  deleteRoom(req.params.code)
  res.json({ ok: true })
})

export default router
