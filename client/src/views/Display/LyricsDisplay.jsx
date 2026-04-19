import { useMemo } from 'react'
import { parseLRC, getActiveLine } from '../../utils/lrc'

const WINDOW_BEFORE = 2
const WINDOW_AFTER  = 4

export default function LyricsDisplay({ syncedLyrics, plainLyrics, currentTime }) {
  const lrcLines = useMemo(() => parseLRC(syncedLyrics), [syncedLyrics])

  const activeIndex = useMemo(
    () => (lrcLines.length ? getActiveLine(lrcLines, currentTime) : -1),
    [lrcLines, currentTime]
  )

  /* ── Synced lyrics (LRC) ── */
  if (lrcLines.length > 0) {
    const start = Math.max(0, activeIndex - WINDOW_BEFORE)
    const end   = Math.min(lrcLines.length, activeIndex + WINDOW_AFTER + 1)
    const visible = lrcLines.slice(start, end)

    return (
      <div className="lyrics-container">
        {visible.map((line, wi) => {
          const actualIdx = start + wi
          const dist      = actualIdx - activeIndex
          const isActive  = dist === 0
          const cls = isActive ? 'lyrics-active' : dist < 0 ? 'lyrics-prev' : 'lyrics-next'

          return (
            <div
              key={actualIdx}
              className={`lyrics-line ${cls}`}
              data-dist={Math.abs(dist)}
            >
              {line.text || <span className="lyrics-pause">♪</span>}
            </div>
          )
        })}
      </div>
    )
  }

  /* ── Plain lyrics fallback ── */
  if (plainLyrics) {
    return (
      <div className="lyrics-container lyrics-plain-container">
        {plainLyrics.split('\n').map((line, i) => (
          <p key={i} className="lyrics-line lyrics-plain-line">
            {line || <br />}
          </p>
        ))}
      </div>
    )
  }

  /* ── No lyrics ── */
  return (
    <div className="lyrics-container lyrics-none">
      <span>♪</span>
      <p>Sem letras disponíveis para esta música</p>
    </div>
  )
}
