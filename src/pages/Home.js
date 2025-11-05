import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box, Container, Grid, Card, CardContent, Typography, Button, Stack, Chip, Divider,
  IconButton, Tooltip, LinearProgress, Checkbox, List, ListItem, ListItemText, ListItemIcon,
  Dialog, DialogTitle, DialogContent, DialogActions, Snackbar, Alert,
  Accordion, AccordionSummary, AccordionDetails, Avatar, Tabs, Tab, ToggleButtonGroup, ToggleButton
} from "@mui/material";

// Icons
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import TipsAndUpdatesIcon from "@mui/icons-material/TipsAndUpdates";
import AutoGraphIcon from "@mui/icons-material/AutoGraph";
import SelfImprovementIcon from "@mui/icons-material/SelfImprovement";
import LocalFireDepartmentIcon from "@mui/icons-material/LocalFireDepartment";
import NightlightRoundIcon from "@mui/icons-material/NightlightRound";
import WaterDropIcon from "@mui/icons-material/WaterDrop";
import SportsGymnasticsIcon from "@mui/icons-material/SportsGymnastics";
import PlaylistAddCheckIcon from "@mui/icons-material/PlaylistAddCheck";
import BarChartIcon from "@mui/icons-material/BarChart";
import TimerIcon from "@mui/icons-material/Timer";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";

import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip as ChartTooltip,
  Legend,
} from "chart.js";
import { useAuth } from "../context/AuthContext";

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  ChartTooltip,
  Legend
);

const JOURNAL_ENTRIES_KEY = "mindease_entries";
const JOURNAL_UPDATE_EVENT = "mindease-entries-updated";
const DAY_IN_MS = 24 * 60 * 60 * 1000;
const INITIAL_STREAK_STATE = {
  current: 0,
  longest: 0,
  lastEntry: null,
  needsEntryToday: false,
  isBroken: true,
};

function loadJournalEntries() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(JOURNAL_ENTRIES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn("Unable to read journal entries", error);
    return [];
  }
}

function parseEntryDate(entry) {
  if (!entry) return null;
  const candidates = [entry.createdAt, entry.updatedAt, entry.date, entry.id];
  for (const candidate of candidates) {
    if (candidate === undefined || candidate === null) continue;
    const date = new Date(candidate);
    if (!Number.isNaN(date.getTime())) {
      return date;
    }
  }
  return null;
}

function average(values) {
  const valid = values.filter((value) => Number.isFinite(value));
  if (!valid.length) return null;
  return valid.reduce((total, value) => total + value, 0) / valid.length;
}

function formatDelta(delta, suffix) {
  if (!Number.isFinite(delta)) return null;
  const rounded = Math.round(delta * 10) / 10;
  const sanitized = Object.is(rounded, -0) ? 0 : rounded;
  const sign = sanitized > 0 ? "+" : "";
  return `${sign}${sanitized.toFixed(1)} ${suffix}`;
}

function formatEntryPreview(text, date) {
  if (typeof text === "string" && text.trim().length > 0) {
    const firstLine = text.trim().split(/\r?\n/)[0];
    if (firstLine.length <= 60) return firstLine;
    return `${firstLine.slice(0, 57)}...`;
  }
  return `${formatFriendlyDate(date)} reflection`;
}

function formatRelativeDate(date) {
  const today = toStartOfDay(new Date());
  const target = toStartOfDay(date);
  if (!target) return "";
  const diff = dayDiff(today, target);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff <= 7) return `${diff} day${diff === 1 ? "" : "s"} ago`;
  return formatFriendlyDate(target);
}

function computeMoodEnergyMetrics(entries) {
  const defaults = {
    current: {
      value: "—",
      change: null,
      changeType: "positive",
      subtitle: "Log a journal entry to start tracking trends.",
    },
    weekly: {
      value: "—",
      change: null,
      changeType: "positive",
      subtitle: "Add entries this week to unlock insights.",
    },
    burnout: {
      value: "No data",
      change: null,
      changeType: "positive",
      subtitle: "Log mood and energy to assess burnout risk.",
      tag: null,
      tagColor: "default",
      highlight: false,
    },
    recent: [],
  };

  if (!Array.isArray(entries) || !entries.length) {
    return defaults;
  }

  const normalized = entries
    .map((entry) => {
      const date = parseEntryDate(entry);
      if (!date) return null;
      const mood = Number(entry.mood);
      const energy = Number(entry.energy);
      return {
        ...entry,
        mood: Number.isFinite(mood) ? mood : null,
        energy: Number.isFinite(energy) ? energy : null,
        date,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.date - a.date);

  if (!normalized.length) {
    return defaults;
  }

  const latest = normalized[0];
  const previous = normalized[1] ?? null;

  const result = { ...defaults };

  if (latest.mood !== null) {
    result.current.value = `${latest.mood.toFixed(1)} / 10`;
  }
  if (latest.energy !== null) {
    result.current.subtitle = `Energy ${latest.energy.toFixed(1)} / 10`;
  }
  if (previous && previous.mood !== null && latest.mood !== null) {
    const delta = latest.mood - previous.mood;
    result.current.change = formatDelta(delta, "today");
    result.current.changeType = delta >= 0 ? "positive" : "negative";
  }

  const today = toStartOfDay(new Date());
  const weekStart = new Date(today.getTime() - 6 * DAY_IN_MS);
  const previousWeekStart = new Date(weekStart.getTime() - 7 * DAY_IN_MS);
  const previousWeekEnd = new Date(weekStart.getTime() - DAY_IN_MS);

  const thisWeekEntries = normalized.filter((entry) => entry.date >= weekStart && entry.date <= today);
  const previousWeekEntries = normalized.filter(
    (entry) => entry.date >= previousWeekStart && entry.date <= previousWeekEnd
  );

  const thisWeekMood = average(thisWeekEntries.map((entry) => entry.mood));
  const previousWeekMood = average(previousWeekEntries.map((entry) => entry.mood));
  const thisWeekEnergy = average(thisWeekEntries.map((entry) => entry.energy));

  if (thisWeekMood !== null) {
    result.weekly.value = `${thisWeekMood.toFixed(1)} / 10`;
    result.weekly.subtitle =
      thisWeekEntries.length > 0
        ? `${thisWeekEntries.length} entr${thisWeekEntries.length === 1 ? "y" : "ies"} this week`
        : result.weekly.subtitle;
  }
  if (thisWeekMood !== null && previousWeekMood !== null) {
    const delta = thisWeekMood - previousWeekMood;
    result.weekly.change = formatDelta(delta, "vs last wk");
    result.weekly.changeType = delta >= 0 ? "positive" : "negative";
  }

  const moodScore = thisWeekMood ?? latest.mood;
  const energyScore = thisWeekEnergy ?? latest.energy;

  if (moodScore !== null && energyScore !== null) {
    if (moodScore >= 7 && energyScore >= 7) {
      result.burnout.value = "Low";
      result.burnout.tag = "Stable";
      result.burnout.tagColor = "success";
      result.burnout.subtitle = "Mood & energy are in a healthy range.";
    } else if (moodScore >= 5 && energyScore >= 5) {
      result.burnout.value = "Moderate";
      result.burnout.tag = "Watchlist";
      result.burnout.tagColor = "warning";
      result.burnout.subtitle = "Keep up the routines that recharge you.";
    } else {
      result.burnout.value = "Elevated";
      result.burnout.tag = "Take action";
      result.burnout.tagColor = "error";
      result.burnout.subtitle = "Schedule recovery time and lean on your supports.";
      result.burnout.highlight = true;
    }

    const baselineMood = previousWeekMood ?? (previous?.mood ?? null);
    if (baselineMood !== null) {
      const delta = moodScore - baselineMood;
      result.burnout.change = formatDelta(delta, "trend");
      result.burnout.changeType = delta >= 0 ? "positive" : "negative";
    }
  }

  result.recent = normalized.slice(0, 4).map((entry, index) => ({
    id: entry.id ?? entry.createdAt ?? entry.date.getTime() ?? index,
    title: formatEntryPreview(entry.text, entry.date),
    mood: entry.mood,
    energy: entry.energy,
    dateLabel: formatRelativeDate(entry.date),
  }));

  return result;
}

function useJournalStreak() {
  const [streak, setStreak] = useState(() => ({ ...INITIAL_STREAK_STATE }));

  const refreshStreak = useCallback(() => {
    let storedEntries = [];
    try {
      const raw = localStorage.getItem(JOURNAL_ENTRIES_KEY);
      storedEntries = raw ? JSON.parse(raw) : [];
    } catch {
      storedEntries = [];
    }

    if (!Array.isArray(storedEntries) || storedEntries.length === 0) {
      setStreak({ ...INITIAL_STREAK_STATE });
      return;
    }

    const dayMap = new Map();
    storedEntries.forEach((entry) => {
      const date = parseEntryToDay(entry);
      if (!date) return;
      const key = formatDayKey(date);
      if (!dayMap.has(key)) {
        dayMap.set(key, date);
      }
    });

    if (dayMap.size === 0) {
      setStreak({ ...INITIAL_STREAK_STATE });
      return;
    }

    const days = Array.from(dayMap.values()).sort((a, b) => b - a);
    const today = toStartOfDay(new Date());
    const lastEntry = days[0];
    const diffFromToday = dayDiff(today, lastEntry);
    const needsEntryToday = diffFromToday === 1;
    const isBroken = diffFromToday > 1;

    let currentChain = days.length > 0 ? 1 : 0;
    for (let i = 1; i < days.length; i += 1) {
      if (dayDiff(days[i - 1], days[i]) === 1) {
        currentChain += 1;
      } else {
        break;
      }
    }
    if (isBroken) {
      currentChain = 0;
    }

    let longest = 0;
    let streakRun = 0;
    for (let i = 0; i < days.length; i += 1) {
      if (i === 0) {
        streakRun = 1;
      } else if (dayDiff(days[i - 1], days[i]) === 1) {
        streakRun += 1;
      } else {
        streakRun = 1;
      }
      if (streakRun > longest) {
        longest = streakRun;
      }
    }

    setStreak({
      current: currentChain,
      longest,
      lastEntry,
      needsEntryToday: !isBroken && needsEntryToday,
      isBroken,
    });
  }, []);

  useEffect(() => {
    refreshStreak();
    const onStorage = (event) => {
      if (event.key === JOURNAL_ENTRIES_KEY) {
        refreshStreak();
      }
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(JOURNAL_UPDATE_EVENT, refreshStreak);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(JOURNAL_UPDATE_EVENT, refreshStreak);
    };
  }, [refreshStreak]);

  return streak;
}

export default function Home() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const firstName = user?.name?.split(" ")[0] || null;

  const [tab, setTab] = useState(0);
  const [view, setView] = useState("week"); // week | month
  const [goals, setGoals] = useState({
    breathe: false,
    walk: false,
    hydrate: true,
    sleep: false,
  });
  const [activityDialog, setActivityDialog] = useState({
    open: false,
    title: "",
    content: null,
    primaryLabel: null,
    onPrimary: null,
  });
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "success",
  });
  const [entries, setEntries] = useState(() => loadJournalEntries());
  const metrics = useMemo(() => computeMoodEnergyMetrics(entries), [entries]);
  const { current, weekly, burnout, recent: recentEntries } = metrics;
  const streak = useJournalStreak();

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const syncEntries = () => setEntries(loadJournalEntries());
    window.addEventListener("storage", syncEntries);
    window.addEventListener(JOURNAL_UPDATE_EVENT, syncEntries);
    return () => {
      window.removeEventListener("storage", syncEntries);
      window.removeEventListener(JOURNAL_UPDATE_EVENT, syncEntries);
    };
  }, []);

  const streakValue =
    streak.current > 0 ? `${streak.current} day${streak.current === 1 ? "" : "s"}` : "0 days";
  const streakSubtitle =
    streak.current > 0
      ? streak.needsEntryToday
        ? "Log today to keep it alive."
        : "Keep it up!"
      : "Start journaling today.";
  const streakTag =
    streak.longest > 0 ? `Best: ${streak.longest}d` : undefined;

  const goalsList = [
    { key: "breathe", label: "5-min breathing", icon: <SelfImprovementIcon /> },
    { key: "walk", label: "10-min walk", icon: <SportsGymnasticsIcon /> },
    { key: "hydrate", label: "8 glasses water", icon: <WaterDropIcon /> },
    { key: "sleep", label: "Sleep before 11pm", icon: <NightlightRoundIcon /> },
  ];

  const goalsCompleted = Object.values(goals).filter(Boolean).length;
  const goalsProgress = (goalsCompleted / goalsList.length) * 100;

  // -------------- Focus timer ----------------
  const FOCUS_DURATION = 5 * 60; // seconds
  const [focusActive, setFocusActive] = useState(false);
  const [focusTimeLeft, setFocusTimeLeft] = useState(FOCUS_DURATION);
  const focusIntervalRef = useRef(null);
  const [focusDialogOpen, setFocusDialogOpen] = useState(false);
  const [focusModalOpen, setFocusModalOpen] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);

  // Format mm:ss
  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const playBeep = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = 880;
      g.gain.value = 0.05;
      o.connect(g);
      g.connect(ctx.destination);
      o.start();
      setTimeout(() => {
        o.stop();
        ctx.close();
      }, 900);
    } catch (e) {
      // fallback to alert if audio API blocked
      try { alert("Focus complete!"); } catch {}
    }
  };

  const startFocus = () => {
    if (focusActive) return;
    setFocusActive(true);
    setFocusPaused(false);
    setFocusTimeLeft(FOCUS_DURATION);
    setFocusModalOpen(true);
    focusIntervalRef.current = setInterval(() => {
      setFocusTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(focusIntervalRef.current);
          focusIntervalRef.current = null;
          setFocusActive(false);
          setFocusModalOpen(false);
          setFocusDialogOpen(true);
          playBeep();
          return 0;
        }
        return t - 1;
      });
    }, 1000);
  };

  const cancelFocus = () => {
    if (focusIntervalRef.current) {
      clearInterval(focusIntervalRef.current);
      focusIntervalRef.current = null;
    }
    setFocusActive(false);
    setFocusPaused(false);
    setFocusModalOpen(false);
    setFocusTimeLeft(FOCUS_DURATION);
  };

  const pauseFocus = () => {
    if (!focusActive || focusPaused) return;
    if (focusIntervalRef.current) {
      clearInterval(focusIntervalRef.current);
      focusIntervalRef.current = null;
    }
    setFocusPaused(true);
  };

  const resumeFocus = () => {
    if (!focusActive || !focusPaused) return;
    setFocusPaused(false);
    focusIntervalRef.current = setInterval(() => {
      setFocusTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(focusIntervalRef.current);
          focusIntervalRef.current = null;
          setFocusActive(false);
          setFocusModalOpen(false);
          setFocusDialogOpen(true);
          playBeep();
          return 0;
        }
        return t - 1;
      });
    }, 1000);
  };

  useEffect(() => {
    return () => {
      if (focusIntervalRef.current) {
        clearInterval(focusIntervalRef.current);
        focusIntervalRef.current = null;
      }
    };
  }, []);

  const openActivityDialog = (config) => {
    setActivityDialog({
      open: true,
      title: config.title || "",
      content: config.content || null,
      primaryLabel: config.primaryLabel ?? null,
      onPrimary: config.onPrimary || null,
    });
  };

  const closeActivityDialog = () => {
    setActivityDialog((prev) => ({
      ...prev,
      open: false,
    }));
  };

  const openSnackbar = (message, severity = "success") => {
    if (!message) return;
    setSnackbar({ open: true, message, severity });
  };

  const handleSnackbarClose = (_, reason) => {
    if (reason === "clickaway") return;
    setSnackbar((prev) => ({ ...prev, open: false }));
  };

  const renderChecklist = (items) => (
    <List dense sx={{ pl: 0 }}>
      {items.map((item) => (
        <ListItem key={item} disableGutters sx={{ alignItems: "flex-start" }}>
          <ListItemIcon sx={{ minWidth: 28, mt: 0.4 }}>
            <CheckCircleIcon color="primary" fontSize="small" />
          </ListItemIcon>
          <ListItemText primaryTypographyProps={{ variant: "body2" }} primary={item} />
        </ListItem>
      ))}
    </List>
  );

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  // ----------------------------------
  // Chart.js
  // ----------------------------------
  const chartRef = useRef(null);
  const chartInstanceRef = useRef(null);
  const chartSeries = useMemo(() => {
    const series = computeMoodEnergySeries(entries, view);
    if (series.labels.length) return series;
    if (view === "week") {
      return {
        labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
        mood: Array(7).fill(null),
        energy: Array(7).fill(null),
      };
    }
    return {
      labels: ["W1", "W2", "W3", "W4"],
      mood: Array(4).fill(null),
      energy: Array(4).fill(null),
    };
  }, [entries, view]);
  const labels = chartSeries.labels;
  const moodData = chartSeries.mood;
  const energyData = chartSeries.energy;

  useEffect(() => {
    if (!chartRef.current) return;
    if (chartInstanceRef.current) chartInstanceRef.current.destroy();

    const ctx = chartRef.current.getContext("2d");
    const gradMood = ctx.createLinearGradient(0, 0, 0, 280);
    gradMood.addColorStop(0, "rgba(139, 92, 246, 0.3)");
    gradMood.addColorStop(1, "rgba(139, 92, 246, 0.05)");

    const gradEnergy = ctx.createLinearGradient(0, 0, 0, 280);
    gradEnergy.addColorStop(0, "rgba(16, 185, 129, 0.3)");
    gradEnergy.addColorStop(1, "rgba(16, 185, 129, 0.05)");

    chartInstanceRef.current = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "Mood",
            data: moodData,
            borderColor: "#8b5cf6",
            backgroundColor: gradMood,
            tension: 0.35,
            fill: true,
            pointRadius: 3,
            spanGaps: true,
          },
          {
            label: "Energy",
            data: energyData,
            borderColor: "#10b981",
            backgroundColor: gradEnergy,
            tension: 0.35,
            fill: true,
            pointRadius: 3,
            spanGaps: true,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: true } },
        scales: {
          y: { min: 0, max: 10, ticks: { stepSize: 1 }, grid: { color: "rgba(0,0,0,0.05)" } },
          x: { grid: { display: false } },
        },
      },
    });

    return () => chartInstanceRef.current?.destroy();
  }, [labels, moodData, energyData]);

  // ----------------------------------
  // Handlers
  // ----------------------------------
  const toggleGoal = (key) => setGoals((g) => ({ ...g, [key]: !g[key] }));

  const handleActivityAction = (activityKey) => {
    switch (activityKey) {
      case "boxBreathing":
        openActivityDialog({
          title: "Box breathing (4-4-4-4)",
          content: (
            <Stack spacing={1.5}>
              <Typography variant="body1">
                Use this four-step rhythm to calm your nervous system in under a minute.
              </Typography>
              {renderChecklist([
                "Inhale gently through your nose for 4 seconds",
                "Hold your breath softly for 4 seconds",
                "Exhale through pursed lips for 4 seconds",
                "Hold with empty lungs for 4 seconds",
              ])}
              <Typography variant="body2" color="text.secondary">
                Repeat the cycle four times, keeping your shoulders relaxed. Stop if you feel light-headed.
              </Typography>
            </Stack>
          ),
          primaryLabel: "Start cycle",
          onPrimary: () => {
            setGoals((g) => ({ ...g, breathe: true }));
            openSnackbar("Find a comfy seat and follow the 4-4-4-4 rhythm.");
            return true;
          },
        });
        break;
      case "digitalDetox":
        if (focusActive) {
          openSnackbar("You already have a focus session running.", "info");
        } else {
          startFocus();
          openSnackbar("Starting a 5-minute focus reset. Screens down!", "info");
        }
        break;
      case "stretchBreak":
        openActivityDialog({
          title: "Stretch break",
          content: (
            <Stack spacing={1.5}>
              <Typography variant="body1">Give your neck and shoulders a quick reset.</Typography>
              {renderChecklist([
                "Roll your shoulders backwards 8 times, then forwards",
                "Gently tilt ear to shoulder and hold 20 seconds on each side",
                "Clasp hands behind your back, open the chest, and breathe deeply",
              ])}
              <Typography variant="body2" color="text.secondary">
                Move slowly and discontinue if you feel any pain.
              </Typography>
            </Stack>
          ),
          primaryLabel: "Done",
        });
        break;
      case "waterCheck":
        setGoals((g) => ({ ...g, hydrate: true }));
        openSnackbar("Hydration goal marked complete. Cheers!", "success");
        break;
      case "walkLoop":
        openActivityDialog({
          title: "Walk loop",
          content: (
            <Stack spacing={1.5}>
              <Typography variant="body1">Take a quick walk to refresh body and mind.</Typography>
              {renderChecklist([
                "Lace up comfy shoes or slip-ons",
                "Walk at an easy pace for at least 5 minutes",
                "Notice three things you can see, hear, and feel along the way",
              ])}
            </Stack>
          ),
          primaryLabel: "Start 5-min timer",
          onPrimary: () => {
            setGoals((g) => ({ ...g, walk: true }));
            if (focusActive) {
              openSnackbar("A focus timer is already running.", "info");
              return true;
            }
            startFocus();
            openSnackbar("Timer running - enjoy your walk!", "info");
            return true;
          },
        });
        break;
      case "playlistTime":
        if (typeof window !== "undefined") {
          try {
            window.open("https://open.spotify.com/playlist/37i9dQZF1DX3rxVfibe1L0", "_blank", "noopener,noreferrer");
            openSnackbar("Opening an uplifting playlist for you.", "success");
          } catch (error) {
            openSnackbar("Couldn't open Spotify. Try launching your favorite playlist manually.", "warning");
          }
        } else {
          openSnackbar("Queue up three uplifting tracks and press play.", "info");
        }
        break;
      case "callFriend":
        openActivityDialog({
          title: "Call a friend",
          content: (
            <Stack spacing={1.5}>
              <Typography variant="body1">Reach out to someone who gives you energy.</Typography>
              {renderChecklist([
                "Pick one person you've been meaning to catch up with",
                'Send a quick "Got 5 minutes to chat?" message',
                "Share one highlight from your day and ask for theirs",
              ])}
            </Stack>
          ),
          primaryLabel: "I'll reach out",
          onPrimary: () => {
            openSnackbar("Nice! Send that message and enjoy the chat.", "success");
            return true;
          },
        });
        break;
      case "miniHobby":
        openActivityDialog({
          title: "Mini hobby",
          content: (
            <Stack spacing={1.5}>
              <Typography variant="body1">Spend five playful minutes on something you love.</Typography>
              {renderChecklist([
                "Sketch, doodle, or hand-letter a fun phrase",
                "Play a short music riff or hum along to a favorite song",
                "Tend a plant, solve a puzzle piece, or craft something tiny",
              ])}
            </Stack>
          ),
          primaryLabel: "Start 5-min timer",
          onPrimary: () => {
            if (focusActive) {
              openSnackbar("A focus timer is already running.", "info");
              return true;
            }
            startFocus();
            openSnackbar("Five-minute timer running - enjoy your hobby!", "info");
            return true;
          },
        });
        break;
      default:
        break;
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", display: "flex", flexDirection: "column", bgcolor: "background.default" }}>
      <Container maxWidth="xl" sx={{ py: 4, flex: 1, display: "flex", flexDirection: "column", gap: 2 }}>
        {/* HERO */}
        <Card
          sx={{
            borderRadius: 3,
            p: 1,
            background: "linear-gradient(135deg, #eef2ff 0%, #ecfdf5 100%)",
            border: "1px solid rgba(0,0,0,0.05)",
          }}
        >
          <CardContent
            sx={{
              display: "flex",
              alignItems: { xs: "flex-start", md: "center" },
              justifyContent: "space-between",
              gap: 2,
              flexWrap: "wrap",
            }}
          >
            <Stack direction="row" spacing={2} alignItems="center">
              <Avatar
                src={user?.picture}
                alt={user?.name || "MindEase user"}
                sx={{ width: 64, height: 64, bgcolor: "#111827" }}
              />
              <Box>
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={1.5}
                  alignItems={{ xs: "flex-start", sm: "center" }}
                >
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>
                    {firstName ? `Welcome back, ${firstName}!` : "Welcome to MindEase"}
                  </Typography>
                  <JournalStreak streak={streak} />
                </Stack>
                {user?.email && (
                  <Typography variant="body2" color="text.secondary">
                    Signed in as {user.email}
                  </Typography>
                )}
                <Typography variant="body2" color="text.secondary">
                  You are doing great - keep the momentum going today.
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" spacing={1} flexWrap="wrap">
              <Tooltip title="Start a quick entry">
                <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/journal")} sx={{ borderRadius: 2 }}>
                  New Journal Entry
                </Button>
              </Tooltip>
              <Tooltip title={focusActive ? "Focus running" : "Focus mode (5 min)"}>
                <Button
                  variant={focusActive ? "contained" : "outlined"}
                  startIcon={<TimerIcon />}
                  sx={{ borderRadius: 2 }}
                  onClick={() => (focusActive ? cancelFocus() : startFocus())}
                  disabled={false}
                >
                  {focusActive ? formatTime(focusTimeLeft) : "5-min Focus"}
                </Button>
              </Tooltip>
              <Tooltip title="Sign out of MindEase">
                <Button
                  variant="text"
                  startIcon={<LogoutRoundedIcon />}
                  onClick={handleLogout}
                  sx={{ borderRadius: 2 }}
                >
                  Sign out
                </Button>
              </Tooltip>
            </Stack>
          </CardContent>
        </Card>

        {/* KPI STRIP */}
        <Grid container spacing={3}>
          <Grid item xs={12} size={{md:3}}>
            <AnalyticsCard
              title="Current Mood"
              icon={<FavoriteBorderIcon />}
              value={current.value}
              change={current.change}
              changeType={current.changeType}
              subtitle={current.subtitle}
            />
          </Grid>
          <Grid item xs={12} size={{md:3}}>
            <AnalyticsCard
              title="Weekly Avg"
              icon={<TrendingUpIcon />}
              value={weekly.value}
              change={weekly.change}
              changeType={weekly.changeType}
              subtitle={weekly.subtitle}
            />
          </Grid>
          <Grid item xs={12} size={{md:3}}>
            <AnalyticsCard
              title="Burnout Risk"
              icon={<WarningAmberIcon />}
              value={burnout.value}
              change={burnout.change}
              changeType={burnout.changeType}
              subtitle={burnout.subtitle}
              tag={burnout.tag}
              tagColor={burnout.tagColor}
              highlight={burnout.highlight}
            />
          </Grid>
          <Grid item xs={12} size={{md:3}}>
            <AnalyticsCard
              title="Journal Streak"
              icon={<CalendarMonthIcon />}
              value={streakValue}
              subtitle={streakSubtitle}
              tag={streakTag}
              tagColor={streak.needsEntryToday ? "warning" : "success"}
              highlight={streak.needsEntryToday}
            />
          </Grid>
        </Grid>

        {/* MAIN GRID */}
        <Grid container spacing={2} sx={{ flex: 1 }}>
          {/* Trends */}
          <Grid item xs={12} size={{md:7}} sx={{ display: "flex" }}>
            <Card sx={{ borderRadius: 3, flex: 1, display: "flex", flexDirection: "column" }}>
              <CardContent sx={{ display: "flex", flexDirection: "column", gap: 1, flex: 1 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography variant="h6" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <BarChartIcon /> Mood & Energy
                  </Typography>
                  <ToggleButtonGroup
                    size="small"
                    exclusive
                    value={view}
                    onChange={(_, v) => v && setView(v)}
                  >
                    <ToggleButton value="week">Week</ToggleButton>
                    <ToggleButton value="month">Month</ToggleButton>
                  </ToggleButtonGroup>
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  Track how you're feeling and sustaining energy over time.
                </Typography>
                <Box sx={{ position: "relative", flex: 1, minHeight: 320 }}>
                  <canvas ref={chartRef} />
                </Box>
              </CardContent>
            </Card>
          </Grid>

          {/* Goals + Tips */}
          <Grid item xs={12} size={{md:5}} sx={{ display: "flex" }}>
            <Card sx={{ borderRadius: 3, flex: 1 }}>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography variant="h6" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <PlaylistAddCheckIcon /> Daily Goals
                  </Typography>
                  <Box sx={{ minWidth: 160 }}>
                    <LinearProgress
                      variant="determinate"
                      value={goalsProgress}
                      sx={{ height: 8, borderRadius: 1 }}
                    />
                    <Typography variant="caption" color="text.secondary">
                      {goalsCompleted}/{goalsList.length} completed
                    </Typography>
                  </Box>
                </Stack>

                <List dense sx={{ mt: 1 }}>
                  {goalsList.map(({ key, label, icon }) => (
                    <ListItem
                      key={key}
                      disableGutters
                      secondaryAction={
                        <IconButton edge="end" onClick={() => toggleGoal(key)} aria-label="toggle goal">
                          <CheckCircleIcon color={goals[key] ? "success" : "disabled"} />
                        </IconButton>
                      }
                    >
                      <ListItemIcon sx={{ minWidth: 36 }}>{icon}</ListItemIcon>
                      <ListItemText primary={label} />
                      <Checkbox checked={goals[key]} onChange={() => toggleGoal(key)} />
                    </ListItem>
                  ))}
                </List>

                <Divider sx={{ my: 2 }} />

                <Typography variant="h6" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <TipsAndUpdatesIcon /> Quick Tips
                </Typography>

                <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: "wrap" }}>
                  <Chip label="2-min deep breathing" icon={<SelfImprovementIcon />} />
                  <Chip label="Gratitude jot" icon={<TipsAndUpdatesIcon />} />
                  <Chip label="Stretch & reset" icon={<SportsGymnasticsIcon />} />
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          {/* Recent Entries */}
          <Grid item xs={12} size={{md:7}} sx={{ display: "flex" }}>
            <Card sx={{ borderRadius: 3, flex: 1 }}>
              <CardContent>
                <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
                  <Typography variant="h6">Recent Journal Entries</Typography>
                  <Button size="small" endIcon={<ArrowForwardIcon />} onClick={() => navigate("/journal")}>
                    Open Journal
                  </Button>
                </Stack>
                <List dense>
                  {recentEntries.length ? (
                    recentEntries.map((entry) => {
                      const moodBadge = Number.isFinite(entry.mood) ? Math.round(entry.mood) : "—";
                      const details = [];
                      if (Number.isFinite(entry.mood)) {
                        details.push(`Mood ${entry.mood.toFixed(1)}/10`);
                      }
                      if (Number.isFinite(entry.energy)) {
                        details.push(`Energy ${entry.energy.toFixed(1)}/10`);
                      }
                      details.push(entry.dateLabel);

                      return (
                        <ListItem key={entry.id} disableGutters divider>
                          <ListItemIcon>
                            <Avatar sx={{ bgcolor: "primary.main", width: 28, height: 28, fontSize: 14 }}>
                              {moodBadge}
                            </Avatar>
                          </ListItemIcon>
                          <ListItemText
                            primary={entry.title}
                            secondary={details.join(" • ")}
                            primaryTypographyProps={{ fontWeight: 500 }}
                          />
                        </ListItem>
                      );
                    })
                  ) : (
                    <ListItem disableGutters>
                      <ListItemText
                        primary="No reflections yet"
                        secondary="Log your first journal entry to populate this list."
                      />
                    </ListItem>
                  )}
                </List>
              </CardContent>
            </Card>
          </Grid>

          {/* Recommended Activities */}
          <Grid item xs={12} size={{md:5}} sx={{ display: "flex" }}>
            <Card sx={{ borderRadius: 3, flex: 1 }}>
              <CardContent>
                <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
                  <Typography variant="h6" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <AutoGraphIcon /> Recommended for You
                  </Typography>
                  <Tabs value={tab} onChange={(_, v) => setTab(v)} size="small" textColor="secondary" indicatorColor="secondary">
                    <Tab label="Mind" />
                    <Tab label="Body" />
                    <Tab label="Fun" />
                  </Tabs>
                </Stack>

                {tab === 0 && (
                  <Stack spacing={1}>
                    <ActionRow
                      title="Box breathing (4-4-4-4)"
                      subtitle="1 cycle right now"
                      cta="Start"
                      onClick={() => handleActivityAction("boxBreathing")}
                    />
                    <ActionRow title="5-minute journaling" subtitle="Reflect on one win" cta="Open" onClick={() => navigate("/journal")} />
                    <ActionRow
                      title="Digital detox"
                      subtitle="5-minute focus reset"
                      cta="Begin"
                      onClick={() => handleActivityAction("digitalDetox")}
                    />
                  </Stack>
                )}
                {tab === 1 && (
                  <Stack spacing={1}>
                    <ActionRow
                      title="Stretch break"
                      subtitle="Neck + shoulders"
                      cta="Start"
                      onClick={() => handleActivityAction("stretchBreak")}
                    />
                    <ActionRow
                      title="Water check"
                      subtitle="Drink a glass"
                      cta="Done"
                      onClick={() => handleActivityAction("waterCheck")}
                    />
                    <ActionRow
                      title="Walk loop"
                      subtitle="Around your place"
                      cta="Begin"
                      onClick={() => handleActivityAction("walkLoop")}
                    />
                  </Stack>
                )}
                {tab === 2 && (
                  <Stack spacing={1}>
                    <ActionRow
                      title="Playlist time"
                      subtitle="3 uplifting tracks"
                      cta="Play"
                      onClick={() => handleActivityAction("playlistTime")}
                    />
                    <ActionRow
                      title="Call a friend"
                      subtitle="Say hi to someone"
                      cta="Call"
                      onClick={() => handleActivityAction("callFriend")}
                    />
                    <ActionRow
                      title="Mini hobby"
                      subtitle="5 minutes of fun"
                      cta="Go"
                      onClick={() => handleActivityAction("miniHobby")}
                    />
                  </Stack>
                )}
              </CardContent>
            </Card>
          </Grid>

          {/* Resources / Learn */}
          <Grid item xs={12} size={{md:12}} sx={{ display: "flex" }}>
            <Card sx={{ borderRadius: 3, flex: 1 }}>
              <CardContent>
                <Typography variant="h6" sx={{ mb: 1 }}>Wellness Resources</Typography>
                <Accordion disableGutters>
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Typography>Better sleep basics</Typography>
                  </AccordionSummary>
                  <AccordionDetails>
                    <Typography variant="body2" color="text.secondary">
                      Try a consistent wind-down routine: dim lights, no screens 30 minutes before bed, and a short stretch.
                    </Typography>
                  </AccordionDetails>
                </Accordion>
                <Accordion disableGutters>
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Typography>Stress management 101</Typography>
                  </AccordionSummary>
                  <AccordionDetails>
                    <Typography variant="body2" color="text.secondary">
                      Short, frequent breaks can beat long, infrequent ones. Try a 3-5 minute reset every hour.
                    </Typography>
                  </AccordionDetails>
                </Accordion>
                <Accordion disableGutters>
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Typography>Build consistent habits</Typography>
                  </AccordionSummary>
                  <AccordionDetails>
                    <Typography variant="body2" color="text.secondary">
                      Start tiny, pair with an existing routine, and celebrate small wins to build momentum.
                    </Typography>
                  </AccordionDetails>
                </Accordion>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        <Dialog open={activityDialog.open} onClose={closeActivityDialog} fullWidth maxWidth="sm">
          {activityDialog.title ? <DialogTitle>{activityDialog.title}</DialogTitle> : null}
          {activityDialog.content ? (
            <DialogContent dividers>{activityDialog.content}</DialogContent>
          ) : (
            <DialogContent>
              <Typography variant="body2">Take a mindful minute to reset.</Typography>
            </DialogContent>
          )}
          <DialogActions>
            <Button onClick={closeActivityDialog}>Close</Button>
            {activityDialog.primaryLabel && (
              <Button
                variant="contained"
                onClick={() => {
                  const shouldClose = activityDialog.onPrimary ? activityDialog.onPrimary() : true;
                  if (shouldClose !== false) {
                    closeActivityDialog();
                  }
                }}
              >
                {activityDialog.primaryLabel}
              </Button>
            )}
          </DialogActions>
        </Dialog>

        {/* Focus running modal */}
        <Dialog open={focusModalOpen} onClose={() => { /* keep open unless cancelled */ }}>
          <DialogTitle>Focus session</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, minWidth: 300 }}>
            <Typography variant="h2" sx={{ fontSize: 48, fontWeight: 700 }}>{formatTime(focusTimeLeft)}</Typography>
            <Box sx={{ width: '100%' }}>
              <LinearProgress variant="determinate" value={((FOCUS_DURATION - focusTimeLeft) / FOCUS_DURATION) * 100} />
            </Box>
            <Stack direction="row" spacing={2}>
              {!focusPaused ? (
                <Button variant="contained" onClick={pauseFocus}>Pause</Button>
              ) : (
                <Button variant="contained" onClick={resumeFocus}>Resume</Button>
              )}
              <Button variant="outlined" color="error" onClick={cancelFocus}>Cancel</Button>
            </Stack>
          </DialogContent>
        </Dialog>

        {/* Focus complete dialog */}
        <Dialog open={focusDialogOpen} onClose={() => setFocusDialogOpen(false)}>
          <DialogTitle>Focus session complete</DialogTitle>
          <DialogContent>
            <Typography>You finished a 5-minute focus session. Nice work - take a moment to stretch.</Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => { setFocusDialogOpen(false); }}>Close</Button>
            <Button onClick={() => { setFocusDialogOpen(false); startFocus(); }} autoFocus>
              Start another
            </Button>
          </DialogActions>
        </Dialog>

        <Snackbar
          open={snackbar.open}
          autoHideDuration={4000}
          onClose={handleSnackbarClose}
          anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        >
          <Alert onClose={handleSnackbarClose} severity={snackbar.severity} sx={{ width: "100%" }} variant="filled">
            {snackbar.message}
          </Alert>
        </Snackbar>

      </Container>
    </Box>
  );
}

/* ----------------- Subcomponents ----------------- */

function JournalStreak({ streak = INITIAL_STREAK_STATE }) {
  const chipLabel = streak.current > 0 ? `${streak.current}-day streak` : "Start your streak";
  const chipColor = streak.current > 0 ? "success" : "default";
  const tooltipTitle = streak.lastEntry
    ? `Best streak: ${streak.longest} day${streak.longest === 1 ? "" : "s"}. Last journaled on ${formatFriendlyDate(streak.lastEntry)}.`
    : "Save a journal entry to start your streak.";

  return (
    <Stack spacing={0.25} alignItems="flex-start">
      <Tooltip title={tooltipTitle}>
        <Chip
          icon={<LocalFireDepartmentIcon fontSize="small" />}
          label={chipLabel}
          color={chipColor}
          size="small"
          variant={streak.current > 0 ? "filled" : "outlined"}
          sx={{
            borderRadius: 999,
            fontWeight: 600,
            px: 1.5,
            ...(streak.needsEntryToday ? { boxShadow: "0 0 0 2px rgba(16, 185, 129, 0.35)" } : {}),
          }}
        />
      </Tooltip>
      {streak.needsEntryToday && (
        <Typography variant="caption" color="text.secondary">
          Log today to keep it alive.
        </Typography>
      )}
      {streak.current === 0 && streak.lastEntry && (
        <Typography variant="caption" color="text.secondary">
          Last journaled on {formatFriendlyDate(streak.lastEntry)}.
        </Typography>
      )}
    </Stack>
  );
}

function parseEntryToDay(entry) {
  const sources = [entry.createdAt, entry.id, entry.date];
  for (const source of sources) {
    const date = source ? toStartOfDay(source) : null;
    if (date) {
      return date;
    }
  }
  return null;
}

function toStartOfDay(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  date.setHours(0, 0, 0, 0);
  return date;
}

function formatDayKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function normalizeMoodEnergyEntries(entries) {
  return entries
    .map((entry) => {
      const date = parseEntryDate(entry);
      if (!date) return null;
      const day = toStartOfDay(date);
      if (!day) return null;

      const mood = Number(entry.mood);
      const energy = Number(entry.energy);
      if (!Number.isFinite(mood) && !Number.isFinite(energy)) {
        return null;
      }

      return {
        ...entry,
        date: day,
        mood: Number.isFinite(mood) ? mood : null,
        energy: Number.isFinite(energy) ? energy : null,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.date - b.date);
}

function formatWeekRangeLabel(start, end) {
  const formatter = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
  return `${formatter.format(start)} - ${formatter.format(end)}`;
}

function computeMoodEnergySeries(entries, view) {
  const normalized = normalizeMoodEnergyEntries(entries);
  if (!normalized.length) {
    return { labels: [], mood: [], energy: [] };
  }

  const today = toStartOfDay(new Date());
  const latestDate = normalized[normalized.length - 1].date;
  const endDate = latestDate > today ? latestDate : today;

  if (view === "month") {
    const labels = [];
    const moodSeries = [];
    const energySeries = [];

    const windowStart = new Date(endDate);
    windowStart.setDate(endDate.getDate() - 27);

    for (let offset = 0; offset < 4; offset += 1) {
      const periodStart = new Date(windowStart);
      periodStart.setDate(windowStart.getDate() + offset * 7);
      const periodEnd = new Date(periodStart);
      periodEnd.setDate(periodStart.getDate() + 6);

      const bucket = normalized.filter((entry) => entry.date >= periodStart && entry.date <= periodEnd);
      const moodValues = bucket.map((entry) => entry.mood).filter((value) => value !== null);
      const energyValues = bucket.map((entry) => entry.energy).filter((value) => value !== null);

      labels.push(formatWeekRangeLabel(periodStart, periodEnd));
      moodSeries.push(moodValues.length ? +average(moodValues).toFixed(2) : null);
      energySeries.push(energyValues.length ? +average(energyValues).toFixed(2) : null);
    }

    return { labels, mood: moodSeries, energy: energySeries };
  }

  const labels = [];
  const moodSeries = [];
  const energySeries = [];

  const dayBuckets = new Map();
  normalized.forEach((entry) => {
    const key = formatDayKey(entry.date);
    if (!dayBuckets.has(key)) {
      dayBuckets.set(key, { mood: [], energy: [] });
    }
    if (entry.mood !== null) dayBuckets.get(key).mood.push(entry.mood);
    if (entry.energy !== null) dayBuckets.get(key).energy.push(entry.energy);
  });

  const windowStart = new Date(endDate);
  windowStart.setDate(endDate.getDate() - 6);

  for (let offset = 0; offset < 7; offset += 1) {
    const current = new Date(windowStart);
    current.setDate(windowStart.getDate() + offset);
    const key = formatDayKey(current);
    const bucket = dayBuckets.get(key);

    labels.push(current.toLocaleDateString(undefined, { weekday: "short" }));
    moodSeries.push(bucket?.mood?.length ? +average(bucket.mood).toFixed(2) : null);
    energySeries.push(bucket?.energy?.length ? +average(bucket.energy).toFixed(2) : null);
  }

  return { labels, mood: moodSeries, energy: energySeries };
}

function dayDiff(later, earlier) {
  return Math.round((later.getTime() - earlier.getTime()) / DAY_IN_MS);
}

function formatFriendlyDate(date) {
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function AnalyticsCard({ title, icon, value, change, changeType, tag, tagColor = "default", subtitle, highlight }) {
  return (
    <Card sx={{ borderRadius: 3, height: "100%", ...(highlight ? { borderLeft: "4px solid #ef4444" } : {}) }}>
      <CardContent>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
          <Typography variant="subtitle2">{title}</Typography>
          <Box sx={{ color: "text.secondary" }}>{icon}</Box>
        </Stack>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>{value}</Typography>
        {change && (
          <Typography variant="body2" sx={{ fontWeight: 600, color: changeType === "positive" ? "#10b981" : "#ef4444" }}>
            {change}
          </Typography>
        )}
        {subtitle && <Typography variant="body2" sx={{ color: "#10b981", fontWeight: 500 }}>{subtitle}</Typography>}
        {tag && <Chip size="small" color={tagColor} label={tag} sx={{ mt: 1, fontWeight: 600 }} />}
      </CardContent>
    </Card>
  );
}

function ActionRow({ title, subtitle, cta, onClick }) {
  return (
    <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "background.default", border: "1px solid rgba(0,0,0,0.06)" }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Box>
          <Typography sx={{ fontWeight: 600 }}>{title}</Typography>
          <Typography variant="body2" color="text.secondary">{subtitle}</Typography>
        </Box>
        <Button size="small" variant="contained" onClick={onClick} sx={{ borderRadius: 2 }}>
          {cta}
        </Button>
      </Stack>
    </Box>
  );
}
