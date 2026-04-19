import { Router } from 'express'

const router = Router()

/** Converts ISO 8601 duration (PT5M54S) to display string (5:54) */
function parseDuration(iso) {
  if (!iso) return '?'
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!m) return '?'
  const h = parseInt(m[1] || 0)
  const min = parseInt(m[2] || 0)
  const s = parseInt(m[3] || 0)
  if (h > 0) return `${h}:${String(min).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${min}:${String(s).padStart(2, '0')}`
}

router.get('/search', async (req, res) => {
  const KEY = process.env.YOUTUBE_API_KEY
  if (!KEY) {
    return res.status(500).json({
      error: 'YouTube API Key não configurada. Crie o arquivo server/.env com YOUTUBE_API_KEY.',
    })
  }

  const { q } = req.query
  if (!q) return res.status(400).json({ error: 'Parâmetro "q" obrigatório' })

  try {
    // Search for karaoke videos
    const searchRes = await fetch(
      `https://www.googleapis.com/youtube/v3/search?` +
      new URLSearchParams({
        key: KEY,
        q: `${q} karaoke`,
        type: 'video',
        part: 'snippet',
        maxResults: 6,
      })
    )
    const search = await searchRes.json()

    if (search.error) {
      console.error('YouTube API error:', search.error)
      return res.status(400).json({ error: search.error.message })
    }

    if (!search.items?.length) return res.json([])

    // Fetch video durations
    const ids = search.items.map((i) => i.id.videoId).join(',')
    const detailRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?` +
      new URLSearchParams({ key: KEY, id: ids, part: 'contentDetails' })
    )
    const details = await detailRes.json()
    const durMap = Object.fromEntries(
      (details.items || []).map((i) => [i.id, parseDuration(i.contentDetails.duration)])
    )

    const results = search.items.map((item) => ({
      videoId: item.id.videoId,
      title: item.snippet.title,
      channelTitle: item.snippet.channelTitle,
      thumbnail:
        item.snippet.thumbnails.medium?.url ||
        item.snippet.thumbnails.default?.url ||
        '',
      duration: durMap[item.id.videoId] || '?',
    }))

    res.json(results)
  } catch (err) {
    console.error('YouTube route error:', err)
    res.status(500).json({ error: err.message })
  }
})

export default router
