# MindEase
Cloud AI Mental Wellness Web App

## Environment setup
1. Copy `.env.example` to `.env` in the project root and fill in the required values.
2. Copy `server/.env.example` to `server/.env` for the backend service.
3. Never commit files that contain real secrets. Keep `.env` files local and configure deployment targets through their secret manager.

### Required variables
- `REACT_APP_GOOGLE_CLIENT_ID`: OAuth client ID used by Google sign-in. Populate with the value created in Google Cloud Console.
- `REACT_APP_GOOGLE_CLOUD_API_KEY`: Google Cloud Natural Language API key used by the frontend. Required for live sentiment analysis (leave empty to use the simulated analyser).
- `REACT_APP_API_URL`: Base URL for API calls from the frontend (e.g. `http://localhost:4000`).
- `REACT_APP_YOUTUBE_CLIENT_ID`: Optional OAuth client ID for YouTube integrations.
- `REACT_APP_YOUTUBE_API_KEY`: YouTube Data API key for fetching related videos.
- `OPENAI_API_KEY`: OpenAI API key consumed by the Node.js backend.
- `PORT`: Optional; overrides the backend port (defaults to `4000`).

After populating the variables, restart the dev servers so changes take effect.
