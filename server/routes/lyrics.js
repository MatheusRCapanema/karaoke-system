import { Router } from 'express'

const router = Router()

router.get('/search', async (req, res) => {
  const { artist, track } = req.query
  if (!artist || !track) {
    return res.status(400).json({ error: 'Parâmetros "artist" e "track" obrigatórios' })
  }

  try {
    const url =
      'https://lrclib.net/api/search?' +
      new URLSearchParams({ artist_name: artist, track_name: track })

    const r = await fetch(url, {
      headers: { 'User-Agent': 'KaraokeSystem/1.0' },
    })

    if (!r.ok) return res.json({ found: false })

    const data = await r.json()
    if (!Array.isArray(data) || !data.length) return res.json({ found: false })

    // Prefer entries with synced lyrics
    const best = data.find((d) => d.syncedLyrics?.trim()) || data[0]

    res.json({
      found: true,
      syncedLyrics: best.syncedLyrics || null,
      plainLyrics: best.plainLyrics || null,
      duration: best.duration,
    })
  } catch (err) {
    console.error('LRCLIB error:', err)
    res.json({ found: false })
  }
})

export default router
