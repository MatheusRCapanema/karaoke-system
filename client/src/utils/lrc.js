/**
 * Parses LRC-format synced lyrics string into an array of { time, text } objects.
 * LRC format: [mm:ss.xx] lyric text  OR  [mm:ss.xxx] lyric text
 */
export function parseLRC(lrc) {
  if (!lrc) return []
  const regex = /^\[(\d{2}):(\d{2})\.(\d{2,3})\]\s*(.*)/
  return lrc
    .split('\n')
    .map((line) => {
      const m = line.match(regex)
      if (!m) return null
      const mins = parseInt(m[1])
      const secs = parseInt(m[2])
      // Support both centiseconds (2 digits) and milliseconds (3 digits)
      const ms = m[3].length === 3 ? parseInt(m[3]) : parseInt(m[3]) * 10
      return { time: mins * 60 + secs + ms / 1000, text: m[4].trim() }
    })
    .filter(Boolean)
    .sort((a, b) => a.time - b.time)
}

/**
 * Returns the index of the currently active lyric line for the given playback time.
 * Returns -1 if the song hasn't reached the first lyric yet.
 */
export function getActiveLine(lines, t) {
  if (!lines?.length) return -1
  let idx = -1
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time <= t) idx = i
    else break
  }
  return idx
}
