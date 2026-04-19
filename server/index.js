import express from 'express'
import { createServer } from 'http'
import { Server } from 'socket.io'
import cors from 'cors'
import dotenv from 'dotenv'
import { existsSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import youtubeRouter from './routes/youtube.js'
import lyricsRouter  from './routes/lyrics.js'
import roomsRouter   from './routes/rooms.js'
import { setupSocketHandlers } from './socket/handlers.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

dotenv.config()

const app        = express()
const httpServer = createServer(app)
const io         = new Server(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
})

app.use(cors())
app.use(express.json())

app.use('/api/youtube', youtubeRouter)
app.use('/api/lyrics',  lyricsRouter)
app.use('/api/rooms',   roomsRouter)

app.get('/api/health', (_, res) => res.json({ ok: true, ts: Date.now() }))

setupSocketHandlers(io)

// ── Static files (production) ─────────────────────────────────────────────────
const distPath = path.join(__dirname, '../client/dist')
const isProd   = existsSync(distPath)

if (isProd) {
  app.use(express.static(distPath))
  app.get(/^(?!\/api).*/, (_, res) =>
    res.sendFile(path.join(distPath, 'index.html'))
  )
}

const PORT = process.env.PORT || 3001
httpServer.listen(PORT, () => {
  console.log('\n🎤 KaraokeSystem Server')
  console.log(`   HTTP  → http://localhost:${PORT}`)
  console.log(`   Mode  → ${isProd ? '📦 Production (serving built client)' : '🔧 Development (Vite handles client)'}`)
  console.log(`   API   → ${process.env.YOUTUBE_API_KEY ? '✅ YouTube API Key OK' : '⚠️  YOUTUBE_API_KEY missing!'}`)
  console.log('')
})
