// src/utils/spotifyRecs.js
const PLAYLISTS = {
  POSITIVE_HIGH: {
    id: "37i9dQZF1DX3rxVfibe1L0", // Mood Booster
    name: "Mood Booster",
    mood: "Upbeat • Feel-good",
  },
  POSITIVE_CHILL: {
    id: "37i9dQZF1DX0UrRvztWcAU", // Good Vibes
    name: "Good Vibes",
    mood: "Positive • Chill",
  },
  NEUTRAL_FOCUS: {
    id: "37i9dQZF1DWZeKCadgRdKQ", // Deep Focus
    name: "Deep Focus",
    mood: "Balanced • Focus",
  },
  NEUTRAL_CHILL: {
    id: "37i9dQZF1DX4WYpdgoIcn6", // Chill Hits
    name: "Chill Hits",
    mood: "Neutral • Relax",
  },
  NEGATIVE_SOFT: {
    id: "37i9dQZF1DX4sWSpwq3LiO", // Peaceful Piano
    name: "Peaceful Piano",
    mood: "Calm • Gentle",
  },
  NEGATIVE_RELIEF: {
    id: "37i9dQZF1DWU0ScTcjJBdj", // Stress Relief
    name: "Stress Relief",
    mood: "Soothing • Unwind",
  },
};

export function recommendSpotify(score, energy) {
  const hiEnergy = energy >= 6;

  if (score >= 0.3) return hiEnergy ? PLAYLISTS.POSITIVE_HIGH : PLAYLISTS.POSITIVE_CHILL;
  if (score <= -0.3) return hiEnergy ? PLAYLISTS.NEGATIVE_RELIEF : PLAYLISTS.NEGATIVE_SOFT;
  return hiEnergy ? PLAYLISTS.NEUTRAL_FOCUS : PLAYLISTS.NEUTRAL_CHILL;
}

export function spotifyEmbedUrl(id) {
  return `https://open.spotify.com/embed/playlist/${id}?utm_source=generator`;
}