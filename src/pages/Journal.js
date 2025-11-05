import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box, Grid, Card, CardContent, CardActions, Typography, Button, Stack, TextField, Slider, Divider, CircularProgress, Chip
} from "@mui/material";
import { db, collection, doc, setDoc, serverTimestamp } from "../firebase";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PsychologyIcon from "@mui/icons-material/Psychology";
import SaveIcon from "@mui/icons-material/Save";
import FavoriteIcon from "@mui/icons-material/Favorite";
import BoltIcon from "@mui/icons-material/Bolt";
import TipsAndUpdatesIcon from "@mui/icons-material/TipsAndUpdates";
import { recommendSpotify, spotifyEmbedUrl } from "../components/spotifyrecs";
import LibraryMusicIcon from "@mui/icons-material/LibraryMusic";
import YouTubeIcon from "@mui/icons-material/YouTube";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { analyzeSentimentSmart, generateTipsFromEntry, searchYoutubeVideos } from "../components/api";
import VoiceEntry from "../components/VoiceEntry";
import { useAuth } from "../context/AuthContext";

const ENTRIES_STORAGE_KEY = "mindease_entries";
const JOURNAL_UPDATE_EVENT = "mindease-entries-updated";
const PENDING_FIRESTORE_QUEUE_KEY = "mindease_entries_pending_firestore";
const YOUTUBE_MAX_RESULTS = 4;
const RANDOM_ID_SEGMENT_LENGTH = 6;

function loadPendingFirestoreEntries() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PENDING_FIRESTORE_QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn("Unable to read pending Firestore entries", error);
    return [];
  }
}

function persistPendingFirestoreEntries(entries) {
  if (typeof window === "undefined") return;
  try {
    if (!entries || entries.length === 0) {
      window.localStorage.removeItem(PENDING_FIRESTORE_QUEUE_KEY);
    } else {
      window.localStorage.setItem(PENDING_FIRESTORE_QUEUE_KEY, JSON.stringify(entries));
    }
  } catch (error) {
    console.warn("Unable to persist pending Firestore entries", error);
  }
}

function enqueuePendingFirestoreEntry(entry) {
  const queue = loadPendingFirestoreEntries().filter((item) => item.id !== entry.id);
  queue.unshift(entry);
  persistPendingFirestoreEntries(queue);
}

function buildFirestorePayload(entry) {
  return {
    text: entry.text,
    mood: entry.mood,
    energy: entry.energy,
    date: entry.date,
    sentiment: entry.sentiment ?? null,
    userEmail: entry.userEmail ?? null,
    userName: entry.userName ?? null,
    createdAtClient: entry.createdAt,
    updatedAtClient: entry.updatedAt,
    createdAtServer: serverTimestamp(),
  };
}

async function persistEntryToFirestore(entry) {
  try {
    const entriesRef = collection(db, "entries");
    const entryId = String(entry.id);
    const ref = doc(entriesRef, entryId);
    const payload = buildFirestorePayload(entry);
    await setDoc(ref, payload, { merge: true });
    return entryId;
  } catch (error) {
    console.error("Error saving entry to Firestore", error);
    return null;
  }
}

async function syncPendingEntriesWithFirestore() {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return;
  }

  const pending = loadPendingFirestoreEntries();
  if (!pending.length) return;

  const failures = [];
  for (const entry of pending) {
    const remoteId = await persistEntryToFirestore(entry);
    if (!remoteId) {
      failures.push(entry);
    }
  }

  persistPendingFirestoreEntries(failures);
}

function generateEntryId() {
  const randomness = Math.random().toString(36).slice(2, 2 + RANDOM_ID_SEGMENT_LENGTH);
  return `${Date.now()}-${randomness}`;
}

function deriveYoutubeQuery(entry, sentimentScore, moodValue, energyValue) {
  const text = entry.toLowerCase();
  const hasWord = (word) => text.includes(word);

  if (hasWord("panic") || hasWord("anxious") || hasWord("anxiety") || sentimentScore <= -0.4) {
    return "guided meditation for anxiety relief";
  }
  if (hasWord("stress") || hasWord("stressed") || hasWord("overwhelmed")) {
    return "breathing exercises to reduce stress";
  }
  if (hasWord("sad") || hasWord("down") || hasWord("lonely")) {
    return "uplifting mindfulness meditation for emotional healing";
  }
  if (hasWord("sleep") || hasWord("insomnia") || energyValue <= 3) {
    return "sleep relaxation meditation with soft music";
  }
  if (sentimentScore >= 0.35 && moodValue >= 7) {
    return "positive mindset motivation video";
  }
  if (moodValue <= 4) {
    return "calming meditation to improve mood";
  }
  return "mindfulness meditation for balance";
}

export default function Journal() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [entry, setEntry] = useState("");
  const [mood, setMood] = useState(7);
  const [energy, setEnergy] = useState(6);
  const [analysis, setAnalysis] = useState(null);
  const [sentiment, setSentiment] = useState(null);
  const [aiTips, setAiTips] = useState(null);
  const [saving, setSaving] = useState(false);
  
  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    void syncPendingEntriesWithFirestore();

    const handleOnline = () => {
      void syncPendingEntriesWithFirestore();
    };

    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, []);

  // Lightweight client-side fallback generator when server isn't available.
  function generateLocalTips(text, sentimentScore = 0, energyVal = 5) {
    const tips = [];
    if (sentimentScore >= 0.25) {
      tips.push("You express positive feelings — try building on this by noting one small win to repeat.");
      tips.push("Keep a quick note of what supported that feeling (people, activity, time of day).");
      tips.push("Keep up the momentum with a 2-minute breathing break to lock in the positive mood.");
    } else if (sentimentScore <= -0.25) {
      tips.push("It sounds like you’re dealing with difficult emotions — consider one small self-care step (walk, call a friend).");
      tips.push("If you can, schedule a brief soothing activity in the next hour (tea, stretch, fresh air).");
      tips.push("Name one manageable thing you can do in the next 10 minutes to reduce stress.");
    } else {
      tips.push("Your entry seems mixed — try labeling two specific emotions you noticed and why they might be there.");
      tips.push("A quick grounding exercise: 5 deep breaths focusing on sensations for one minute.");
      tips.push("If energy is low, a short walk or glass of water can help reset your focus.");
    }

    const action = sentimentScore <= -0.25
      ? "Do one small soothing action in the next 10 minutes (call someone, step outside, or stretch)."
      : "Spend 2 minutes listing one thing you can do right now to feel even a little better.";

    return { tips, action };
  }
  const [loading, setLoading] = useState(false);
  const [musicRec, setMusicRec] = useState(null);
  const [youtubeVideos, setYoutubeVideos] = useState([]);
  const [youtubeLoading, setYoutubeLoading] = useState(false);
  const [youtubeError, setYoutubeError] = useState(null);
  const hasYoutubeContent = youtubeLoading || !!youtubeError || youtubeVideos.length > 0;

  // Handle voice transcripts
  const handleTranscript = (transcript) => {
    setEntry((current) => {
      const needsSpace = current.length > 0 && !current.endsWith(" ");
      return current + (needsSpace ? " " : "") + transcript;
    });
  };

  // --- Analyze with Google NLP ---
  const analyzeEntry = async () => {
    if (!entry.trim()) {
      setAnalysis("Please write something first.");
      setYoutubeVideos([]);
      setYoutubeError(null);
      setYoutubeLoading(false);
      return;
    }
    try {
      setLoading(true);
      setYoutubeLoading(true);
      setAnalysis("Analyzing your entry...");
      setAiTips(null);
      setMusicRec(null);
      setYoutubeVideos([]);
      setYoutubeError(null);

      const nlp = await analyzeSentimentSmart(entry);
      const s = nlp.sentiment || { score: 0, magnitude: 0 };
      const score = s.score ?? 0;
      const magnitude = s.magnitude ?? 0;

      let feedback = `Score: ${score.toFixed(2)}, Magnitude: ${magnitude.toFixed(2)}. `;
      if (score > 0.25) feedback += "Your entry reflects mostly positive emotions.";
      else if (score < -0.25) feedback += "You seem to be expressing difficult emotions. Consider some self-care.";
      else feedback += "Your entry feels balanced or mixed.";
      setAnalysis(feedback);

      const chosenPlaylist = recommendSpotify(score, energy);
      setMusicRec(chosenPlaylist);

      setSentiment(s);

      try {
        const query = deriveYoutubeQuery(entry, score, mood, energy);
        const videos = await searchYoutubeVideos(query, YOUTUBE_MAX_RESULTS);
        setYoutubeVideos(videos);
        if (!videos.length) {
          setYoutubeError("No YouTube suggestions matched this entry. Try updating your journal details.");
        }
      } catch (youtubeErr) {
        console.error("YouTube search failed", youtubeErr);
        setYoutubeError("Could not load YouTube suggestions right now.");
      }

      const tipsRes = await generateTipsFromEntry(entry, score, magnitude ? magnitude : energy);
      if (tipsRes && tipsRes.ok && tipsRes.result) {
        const r = tipsRes.result;
        if (r.tips && Array.isArray(r.tips)) {
          setAiTips({ tips: r.tips, action: r.action || r.immediate_action || null });
        } else if (r.raw) {
          setAiTips({ raw: r.raw });
        } else {
          setAiTips({ raw: JSON.stringify(r) });
        }
      } else {
        console.warn("Tips API failed or returned error", tipsRes);
        const fallback = generateLocalTips(entry, score, energy);
        setAiTips({ tips: fallback.tips, action: fallback.action, note: "(local suggestions)" });
      }
    } catch (e) {
      console.error(e);
      setAnalysis("Analysis failed. Please try again.");
      setMusicRec(null);
      setYoutubeVideos([]);
      setYoutubeError("We could not analyze the entry.");
    } finally {
      setLoading(false);
      setYoutubeLoading(false);
    }
  };



  const saveEntry = async () => {
    if (saving) return;
    if (!entry.trim()) {
      alert("Please write something before saving.");
      return;
    }

    setSaving(true);

    try {
      const userEmail = user?.email ?? null;
      const userName = user?.name ?? null;
      const now = new Date();
      const nowIso = now.toISOString();
      const localDateLabel = now.toLocaleDateString();

      await syncPendingEntriesWithFirestore();

      let storedEntries = [];
      try {
        storedEntries = JSON.parse(localStorage.getItem(ENTRIES_STORAGE_KEY) || "[]");
        if (!Array.isArray(storedEntries)) storedEntries = [];
      } catch (error) {
        console.warn("Unable to read local journal entries", error);
        storedEntries = [];
      }

      const baseEntry = {
        text: entry,
        mood,
        energy,
        date: localDateLabel,
        sentiment: sentiment ? { score: sentiment.score, magnitude: sentiment.magnitude } : null,
        userEmail,
        userName,
      };

      const entryId = generateEntryId();
      const localEntry = {
        ...baseEntry,
        id: entryId,
        firebaseId: null,
        createdAt: nowIso,
        updatedAt: nowIso,
        synced: false,
        syncedAt: null,
      };

      const remoteId = await persistEntryToFirestore(localEntry);
      if (remoteId) {
        localEntry.firebaseId = remoteId;
        localEntry.synced = true;
        localEntry.syncedAt = new Date().toISOString();
      } else {
        enqueuePendingFirestoreEntry(localEntry);
      }

      try {
        const updatedEntries = [localEntry, ...storedEntries.filter((item) => item.id !== localEntry.id)];
        localStorage.setItem(ENTRIES_STORAGE_KEY, JSON.stringify(updatedEntries));
        window.dispatchEvent(new Event(JOURNAL_UPDATE_EVENT));
      } catch (error) {
        console.warn("Unable to persist entry locally", error);
      }

      setEntry("");
      setMood(7);
      setEnergy(6);
      setAnalysis(null);
      setSentiment(null);

      alert(
        localEntry.synced
          ? "Entry saved to the cloud!"
          : "Saved locally. We'll sync it to the cloud when you're back online."
      );
    } catch (error) {
      console.error("Unexpected error while saving entry", error);
      alert("Something went wrong while saving your entry. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", display: "flex", flexDirection: "column", bgcolor: "background.default" }}>
      <Grid container spacing={2} sx={{ flex: 1, p: 3 }}>
        {/* Left side */}
        <Grid item xs={12} size={{md: 8}}>
          <Card sx={{ borderRadius: 3, mb: 2 }}>
            <CardContent>
              <Button startIcon={<ArrowBackIcon />} onClick={() => navigate("/")} sx={{ mb: 2 }}>
                Back to Dashboard
              </Button>

              <Typography variant="h5" sx={{ fontWeight: 600, mb: 1 }}>
                How are you feeling today?
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Write freely — your thoughts, feelings, or experiences. We'll analyze for patterns.
              </Typography>

              {/* name/email inputs removed per design update */}

              <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 3, mt: 1 }}>
                <Button
                  variant="contained"
                  color="secondary"
                  startIcon={<VoiceEntry onTranscript={handleTranscript} disabled={loading} />}
                  onClick={() => {
                    const voiceButton = document.querySelector('[aria-label="Start voice entry"]');
                    if (voiceButton) voiceButton.click();
                  }}
                >
                  Start Voice Journal Entry
                </Button>
                <Typography variant="caption" color="text.secondary">
                  Click to start recording your thoughts
                </Typography>
              </Stack>

              <Box sx={{ position: 'relative' }}>
                <TextField
                  label="Journal Entry"
                  multiline
                  minRows={8}
                  value={entry}
                  onChange={(e) => setEntry(e.target.value)}
                  fullWidth
                  placeholder="Start writing here..."
                />
              </Box>

              <Divider sx={{ my: 3 }} />

              <Stack spacing={3}>
                <Stack direction="row" spacing={2} alignItems="center">
                  <FavoriteIcon color="error" />
                  <Typography sx={{ minWidth: 120 }}>Mood: {mood}/10</Typography>
                  <Slider value={mood} min={1} max={10} onChange={(_, v) => setMood(v)} sx={{ flex: 1 }} />
                </Stack>
                <Stack direction="row" spacing={2} alignItems="center">
                  <BoltIcon color="warning" />
                  <Typography sx={{ minWidth: 120 }}>Energy: {energy}/10</Typography>
                  <Slider value={energy} min={1} max={10} onChange={(_, v) => setEnergy(v)} sx={{ flex: 1 }} />
                </Stack>
              </Stack>

              <Stack direction="row" spacing={2} sx={{ mt: 3 }}>
                <Button
                  variant="contained"
                  startIcon={<PsychologyIcon />}
                  onClick={analyzeEntry}
                  disabled={loading}
                >
                  {loading ? "Analyzing..." : "Analyze Entry"}
                </Button>
                <Button 
                  variant="outlined" 
                  startIcon={<SaveIcon />} 
                  onClick={saveEntry}
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save Entry"}
                </Button>
              </Stack>
            </CardContent>
          </Card>
          {hasYoutubeContent && (
            <Card sx={{ borderRadius: 3 }}>
              <CardContent>
                <Typography variant="h6" sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
                  <YouTubeIcon /> YouTube suggestions
                </Typography>

                {youtubeLoading ? (
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ color: "text.secondary" }}>
                    <CircularProgress size={20} />
                    <Typography variant="body2">Finding soothing videos...</Typography>
                  </Stack>
                ) : youtubeError ? (
                  <Typography variant="body2" color="error">{youtubeError}</Typography>
                ) : youtubeVideos.length ? (
                  <Grid container spacing={2}>
                    {youtubeVideos.map((video) => (
                      <Grid item xs={12} sm={6} md={4} key={video.videoId}>
                        <Card
                          component="a"
                          href={`https://www.youtube.com/watch?v=${video.videoId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          variant="outlined"
                          sx={{
                            height: "100%",
                            borderRadius: 3,
                            display: "flex",
                            flexDirection: "column",
                            textDecoration: "none",
                            transition: "transform 140ms ease, box-shadow 140ms ease",
                            '&:hover': {
                              transform: "translateY(-3px)",
                              boxShadow: 6,
                            },
                          }}
                        >
                          {video.thumbnail ? (
                            <Box
                              component="img"
                              src={video.thumbnail}
                              alt={video.title}
                              loading="lazy"
                              sx={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover" }}
                            />
                          ) : (
                            <Box
                              sx={{
                                width: "100%",
                                aspectRatio: "16 / 9",
                                bgcolor: "grey.200",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                color: "error.main",
                              }}
                            >
                              <YouTubeIcon />
                            </Box>
                          )}
                          <CardContent sx={{ flexGrow: 1, p: 2 }}>
                            <Typography
                              variant="body1"
                              sx={{
                                fontWeight: 600,
                                color: "text.primary",
                                display: "-webkit-box",
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: "vertical",
                                overflow: "hidden",
                              }}
                            >
                              {video.title}
                            </Typography>
                            <Chip
                              label={video.channelTitle}
                              size="small"
                              color="primary"
                              variant="outlined"
                              sx={{
                                mt: 1,
                                maxWidth: "100%",
                                textOverflow: "ellipsis",
                                overflow: "hidden",
                              }}
                            />
                          </CardContent>
                          <CardActions sx={{ px: 2, pb: 2, pt: 0, justifyContent: "flex-end" }}>
                            <Button size="small" endIcon={<OpenInNewIcon fontSize="small" />} sx={{ textTransform: "none" }}>
                              Watch
                            </Button>
                          </CardActions>
                        </Card>
                      </Grid>
                    ))}
                  </Grid>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Run Analyze to receive video suggestions tailored to your entry.
                  </Typography>
                )}
              </CardContent>
            </Card>
          )}
        </Grid>
        {/* Right side */}
        <Grid item xs={12} size={{md: 4}}>
          <Card sx={{ borderRadius: 3, mb: 2 }}>
            <CardContent>
              <Typography variant="h6" sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
                <PsychologyIcon /> AI Analysis
              </Typography>
                {analysis ? (
                  <Typography variant="body1">{analysis}</Typography>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Write your entry and click <b>Analyze</b> to get Google NLP insights.
                  </Typography>
                )}
                {aiTips && (
                  <Box sx={{ mt: 2 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Personalized tips</Typography>
                    {aiTips.note && (
                      <Typography variant="caption" color="text.secondary">{aiTips.note}</Typography>
                    )}
                    {aiTips.tips ? (
                      <ul>
                        {aiTips.tips.map((t, i) => (
                          <li key={i}><Typography variant="body2">{t}</Typography></li>
                        ))}
                      </ul>
                    ) : (
                      <Typography variant="body2">{aiTips.raw}</Typography>
                    )}
                    {aiTips.action && (
                      <Typography variant="body2" sx={{ mt: 1, fontWeight: 600 }}>Immediate action: {aiTips.action}</Typography>
                    )}
                  </Box>
                )}
            </CardContent>
          </Card>

          <Card sx={{ borderRadius: 3 }}>
            <CardContent>
              <Typography variant="h6" sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
                <TipsAndUpdatesIcon /> Today’s Tip
              </Typography>
              <Typography variant="body2">
                <b>Mindful Break:</b> Step away for 2 minutes, stretch, or sip water. Micro-breaks boost focus & mood 🌿
              </Typography>
            </CardContent>
          </Card>
          {musicRec && (
            <Card sx={{ borderRadius: 3, mt: 2}}>
              <CardContent>
                <Typography variant="h6" sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
                  <LibraryMusicIcon /> Recommended Music
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {musicRec.name} - {musicRec.mood}
                </Typography>
                <Box sx={{ position: "relative", width: "100%", height: 352, borderRadius: 2, overflow: "hidden" }}>
                  <iframe
                    title="Spotify Recommendation"
                    src={spotifyEmbedUrl(musicRec.id)}
                    width="100%"
                    height="100%"
                    frameBorder="0"
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                    loading="lazy"
                  ></iframe>
                </Box>
              </CardContent>
            </Card>
          )}
        </Grid>
      </Grid>
    </Box>
  );
}
