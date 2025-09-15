import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box, Container, Grid, Card, CardContent, Typography, Button, Stack, Chip, Divider,
  IconButton, Tooltip, LinearProgress, Checkbox, List, ListItem, ListItemText, ListItemIcon,
  Accordion, AccordionSummary, AccordionDetails, Avatar, Tabs, Tab, ToggleButtonGroup, ToggleButton,
  Badge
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

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  ChartTooltip,
  Legend
);

export default function Home() {
  const navigate = useNavigate();

  const [tab, setTab] = useState(0);
  const [view, setView] = useState("week"); // week | month
  const [goals, setGoals] = useState({
    breathe: false,
    walk: false,
    hydrate: true,
    sleep: false,
  });

  const recentEntries = [
    { id: 1, title: "Quiet coffee and a short walk", mood: 7.5, date: "Sep 12" },
    { id: 2, title: "Busy day at work—handled well", mood: 6.8, date: "Sep 11" },
    { id: 3, title: "Felt low, called a friend", mood: 5.4, date: "Sep 10" },
    { id: 4, title: "Gym + meal prep", mood: 7.2, date: "Sep 9" },
  ];

  const goalsList = [
    { key: "breathe", label: "5-min breathing", icon: <SelfImprovementIcon /> },
    { key: "walk", label: "10-min walk", icon: <SportsGymnasticsIcon /> },
    { key: "hydrate", label: "8 glasses water", icon: <WaterDropIcon /> },
    { key: "sleep", label: "Sleep before 11pm", icon: <NightlightRoundIcon /> },
  ];

  const goalsCompleted = Object.values(goals).filter(Boolean).length;
  const goalsProgress = (goalsCompleted / goalsList.length) * 100;

  // ----------------------------------
  // Chart.js
  // ----------------------------------
  const chartRef = useRef(null);
  const chartInstanceRef = useRef(null);
  const labels = useMemo(
    () => (view === "week" ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] : ["W1", "W2", "W3", "W4"]),
    [view]
  );
  const moodData = useMemo(
    () =>
      labels.map(() => +(Math.random() * (view === "week" ? 4 : 3) + (view === "week" ? 5 : 6)).toFixed(1)),
    [labels, view]
  );
  const energyData = useMemo(
    () =>
      labels.map(() => +(Math.random() * (view === "week" ? 3.5 : 2.5) + (view === "week" ? 4.5 : 5)).toFixed(1)),
    [labels, view]
  );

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
          { label: "Mood", data: moodData, borderColor: "#8b5cf6", backgroundColor: gradMood, tension: 0.35, fill: true, pointRadius: 3 },
          { label: "Energy", data: energyData, borderColor: "#10b981", backgroundColor: gradEnergy, tension: 0.35, fill: true, pointRadius: 3 },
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
              <Avatar src="frontend/public/logo.jpg" sx={{ bgcolor: "#111827" }}/>
              <Box>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>Welcome to MindEase</Typography>
                  <Badge color="secondary" badgeContent={<LocalFireDepartmentIcon fontSize="small" />} anchorOrigin={{ vertical: 'top', horizontal: 'right' }}>
                    <Chip label="12-day streak" color="secondary" variant="filled" size="small" />
                  </Badge>
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  You’re doing great — keep the momentum going today.
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" spacing={1} flexWrap="wrap">
              <Tooltip title="Start a quick entry">
                <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/journal")} sx={{ borderRadius: 2 }}>
                  New Journal Entry
                </Button>
              </Tooltip>
              <Tooltip title="Focus mode (5 min)">
                <Button variant="outlined" startIcon={<TimerIcon />} sx={{ borderRadius: 2 }}>
                  5-min Focus
                </Button>
              </Tooltip>
            </Stack>
          </CardContent>
        </Card>

        {/* KPI STRIP */}
        <Grid container spacing={3}>
          <Grid item xs={12} size={{md:3}}>
            <AnalyticsCard title="Current Mood" icon={<FavoriteBorderIcon />} value="6.7 / 10" change="+0.4 today" changeType="positive" />
          </Grid>
          <Grid item xs={12} size={{md:3}}>
            <AnalyticsCard title="Weekly Avg" icon={<TrendingUpIcon />} value="6.1 / 10" change="-0.3 vs last wk" changeType="negative" />
          </Grid>
          <Grid item xs={12} size={{md:3}}>
            <AnalyticsCard title="Burnout Risk" icon={<WarningAmberIcon />} value="Moderate" tag="Watchlist" tagColor="warning" />
          </Grid>
          <Grid item xs={12} size={{md:3}}>
            <AnalyticsCard title="Journal Streak" icon={<CalendarMonthIcon />} value="12 days" subtitle="Keep it up!" />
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
                  Track how you’re feeling and sustaining energy over time.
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
                  {recentEntries.map((e) => (
                    <ListItem key={e.id} disableGutters divider>
                      <ListItemIcon>
                        <Avatar sx={{ bgcolor: "primary.main", width: 28, height: 28, fontSize: 14 }}>
                          {e.mood.toFixed(0)}
                        </Avatar>
                      </ListItemIcon>
                      <ListItemText
                        primary={e.title}
                        secondary={`Mood ${e.mood} • ${e.date}`}
                        primaryTypographyProps={{ fontWeight: 500 }}
                      />
                    </ListItem>
                  ))}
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
                    <ActionRow title="Box breathing (4-4-4-4)" subtitle="1 cycle right now" cta="Start" />
                    <ActionRow title="5-minute journaling" subtitle="Reflect on one win" cta="Open" onClick={() => navigate("/journal")} />
                    <ActionRow title="Digital detox" subtitle="3 minutes without screens" cta="Begin" />
                  </Stack>
                )}
                {tab === 1 && (
                  <Stack spacing={1}>
                    <ActionRow title="Stretch break" subtitle="Neck + shoulders" cta="Start" />
                    <ActionRow title="Water check" subtitle="Drink a glass" cta="Done" />
                    <ActionRow title="Walk loop" subtitle="Around your place" cta="Begin" />
                  </Stack>
                )}
                {tab === 2 && (
                  <Stack spacing={1}>
                    <ActionRow title="Playlist time" subtitle="3 uplifting tracks" cta="Play" />
                    <ActionRow title="Call a friend" subtitle="Say hi to someone" cta="Call" />
                    <ActionRow title="Mini hobby" subtitle="5 minutes of fun" cta="Go" />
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
                      Short, frequent breaks can beat long, infrequent ones. Try a 3–5 minute reset every hour.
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
      </Container>
    </Box>
  );
}

/* ----------------- Subcomponents ----------------- */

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