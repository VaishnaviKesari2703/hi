import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Stack,
  Typography,
} from "@mui/material";
import { GoogleLogin } from "@react-oauth/google";
import { useAuth } from "../context/AuthContext";

const GOOGLE_SIGN_IN_HINT =
  "Sign in with Google to unlock your personalized MindEase space.";

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSuccess = async (credentialResponse) => {
    const { credential } = credentialResponse;
    if (!credential) {
      setError("Missing credential. Please try again.");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const payload = JSON.parse(
        atob(credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))
      );

      const userProfile = {
        name: payload.name,
        email: payload.email,
        picture: payload.picture,
      };

      login(userProfile);
      navigate("/", { replace: true });
    } catch (decodeError) {
      console.error("Failed to decode Google credential", decodeError);
      setError("We couldn't process your Google profile. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: (theme) => theme.palette.background.default,
        display: "flex",
        alignItems: "center",
      }}
    >
      <Container maxWidth="sm">
        <Card elevation={6} sx={{ borderRadius: 4 }}>
          <CardContent sx={{ p: { xs: 4, md: 6 } }}>
            <Stack spacing={3} alignItems="center" textAlign="center">
              <Stack spacing={1}>
                <Typography variant="h4" fontWeight={700}>
                  Welcome to MindEase
                </Typography>
                <Typography variant="body1" color="text.secondary">
                  {GOOGLE_SIGN_IN_HINT}
                </Typography>
              </Stack>

              <Stack spacing={2} alignItems="center" sx={{ width: "100%" }}>
                <GoogleLogin onSuccess={handleSuccess} onError={() => setError("Sign in was cancelled. Please try again.")} />
                <Button
                  fullWidth
                  size="large"
                  variant="outlined"
                  onClick={() => window.open("https://accounts.google.com/SignUp", "_blank")}
                >
                  Create a Google Account
                </Button>
              </Stack>

              {isLoading && (
                <Typography variant="body2" color="text.secondary">
                  Signing you in...
                </Typography>
              )}

              {error && (
                <Typography variant="body2" color="error">
                  {error}
                </Typography>
              )}
            </Stack>
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
}
