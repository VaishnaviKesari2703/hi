import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box, Grid, Card, CardContent, Typography, Button, Stack, TextField, Slider, Divider
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PsychologyIcon from "@mui/icons-material/Psychology";
import SaveIcon from "@mui/icons-material/Save";
import KeyboardVoiceIcon from "@mui/icons-material/KeyboardVoice";
import FavoriteIcon from "@mui/icons-material/Favorite";
import BoltIcon from "@mui/icons-material/Bolt";
import TipsAndUpdatesIcon from "@mui/icons-material/TipsAndUpdates";
import { recommendSpotify, spotifyEmbedUrl } from "../components/spotifyrecs";
import LibraryMusicIcon from "@mui/icons-material/LibraryMusic";
import { analyzeSentimentSmart } from "../components/api";

export default function Journal() {
  const navigate = useNavigate();

  const [entry, setEntry] = useState("");
  const [mood, setMood] = useState(7);
  const [energy, setEnergy] = useState(6);
  const [analysis, setAnalysis] = useState(null);
  const [sentiment, setSentiment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [musicRec, setMusicRec] = useState(null);

  // --- Analyze with Google NLP ---
  const analyzeEntry = async () => {
  if (!entry.trim()) {
    setAnalysis("Please write something first ✍️");
    return;
  }
  try {
    setLoading(true);
    setAnalysis("Analyzing…");
    const nlp = await analyzeSentimentSmart(entry);
    const s = nlp.sentiment || { score: 0, magnitude: 0 };
    const score = s.score ?? 0;
    const magnitude = s.magnitude ?? 0;

    let feedback = `Score: ${score.toFixed(2)}, Magnitude: ${magnitude.toFixed(2)}. `;
    if (score > 0.25) feedback += "Your entry reflects positive emotions 🌟";
    else if (score < -0.25) feedback += "You seem to be expressing negative emotions 💙. Consider self-care.";
    else feedback += "Your entry seems neutral or mixed 🌿";
    setAnalysis(feedback);

    const chosenPlaylist = recommendSpotify(score, energy);
    setMusicRec(chosenPlaylist);

    setSentiment(s);
  } catch (e) {
    console.error(e);
    setAnalysis("Analysis failed. Please try again.");
    setMusicRec(null);
  } finally {
    setLoading(false);
  }
};
  
  const saveEntry = () => {
    const stored = JSON.parse(localStorage.getItem("mindease_entries") || "[]");
    const newEntry = {
      id: Date.now(),
      text: entry,
      mood,
      energy,
      date: new Date().toLocaleDateString(),
      sentiment: sentiment ? { score: sentiment.score, magnitude: sentiment.magnitude } : null,
    };
    localStorage.setItem("mindease_entries", JSON.stringify([newEntry, ...stored]));
    alert("Entry saved ✅");
    setEntry(""); setMood(7); setEnergy(6); setAnalysis(null); setSentiment(null);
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
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Write freely — your thoughts, feelings, or experiences. We’ll analyze for patterns.
              </Typography>

              <TextField
                label="Journal Entry"
                multiline
                minRows={8}
                value={entry}
                onChange={(e) => setEntry(e.target.value)}
                fullWidth
                placeholder="Start writing here..."
              />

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
                <Button variant="outlined" startIcon={<SaveIcon />} onClick={saveEntry}>
                  Save Entry
                </Button>
                <Button variant="contained" color="secondary" startIcon={<KeyboardVoiceIcon />}>
                  Voice Entry
                </Button>
              </Stack>
            </CardContent>
          </Card>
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
                {musicRec.name} — {musicRec.mood}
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