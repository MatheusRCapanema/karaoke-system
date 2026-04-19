/**
 * In-memory state for the karaoke session.
 * Lives as long as the server is running.
 */
const state = {
  queue: [],        // Array of song objects waiting to be played
  currentSong: null, // Song currently playing (or null)
  history: [],       // Songs already played
  isPlaying: false,  // Whether a song is actively playing
  lyricsOffset: 0,   // Seconds to shift lyrics timing (can be negative)
}

export const getFullState = () => ({
  queue: [...state.queue],
  currentSong: state.currentSong ? { ...state.currentSong } : null,
  history: state.history.slice(0, 10),
  isPlaying: state.isPlaying,
  lyricsOffset: state.lyricsOffset,
})

export const addToQueue = (song) => {
  state.queue.push(song)
}

export const removeFromQueue = (songId) => {
  state.queue = state.queue.filter((s) => s.id !== songId)
}

export const reorderQueue = (newQueue) => {
  state.queue = newQueue
}

/** Moves queue[0] to currentSong and starts playing. Returns the song or null. */
export const playNext = () => {
  if (state.queue.length === 0) return null

  // Archive current song to history before overwriting
  if (state.currentSong) {
    state.history.unshift(state.currentSong)
    if (state.history.length > 50) state.history.pop()
  }

  state.currentSong = state.queue.shift()
  state.isPlaying = true
  return state.currentSong
}

/** Ends the current song and archives it. */
export const endCurrent = () => {
  if (state.currentSong) {
    state.history.unshift(state.currentSong)
    if (state.history.length > 50) state.history.pop()
  }
  state.currentSong = null
  state.isPlaying = false
}

export const setLyricsOffset = (v) => {
  state.lyricsOffset = Number(v) || 0
}
