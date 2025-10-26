import React, { useState, useCallback, useEffect } from 'react';
import { IconButton, Tooltip, CircularProgress, Box, Alert } from '@mui/material';
import MicIcon from '@mui/icons-material/Mic';
import StopIcon from '@mui/icons-material/Stop';

const LANG = 'en-US';

export default function VoiceEntry({ onTranscript, disabled, variant = 'icon' }) {
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState(null);
  const [recognition, setRecognition] = useState(null);

  // Initialize speech recognition
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Speech recognition is not supported in this browser.');
      return;
    }

    const recognitionInstance = new SpeechRecognition();
    recognitionInstance.continuous = true;
    recognitionInstance.interimResults = true;
    recognitionInstance.lang = LANG;

    recognitionInstance.onstart = () => {
      setIsRecording(true);
      setError(null);
    };

    recognitionInstance.onerror = (event) => {
      if (event.error === 'not-allowed') {
        setError('Microphone access was denied. Please allow microphone access to use voice entry.');
      } else {
        setError(`Error during speech recognition: ${event.error}`);
      }
      setIsRecording(false);
    };

    recognitionInstance.onend = () => {
      setIsRecording(false);
    };

    recognitionInstance.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map(result => result[0].transcript)
        .join(' ');
      
      // Only send final results
      if (event.results[event.results.length - 1].isFinal) {
        onTranscript(transcript);
      }
    };

    setRecognition(recognitionInstance);

    return () => {
      if (recognitionInstance) {
        try {
          recognitionInstance.stop();
        } catch (e) {
          // Ignore errors when stopping on unmount
        }
      }
    };
  }, [onTranscript]);

  const toggleRecording = useCallback(() => {
    if (!recognition) return;

    if (isRecording) {
      recognition.stop();
    } else {
      setError(null);
      try {
        recognition.start();
      } catch (e) {
        setError('Could not start recording. Please try again.');
      }
    }
  }, [recognition, isRecording]);

  // For icon-only variant
  if (variant === 'icon') {
    return (
      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
        <Tooltip title={isRecording ? "Stop recording" : "Start voice entry"}>
          <IconButton
            onClick={toggleRecording}
            disabled={disabled || !recognition}
            color={isRecording ? "error" : "primary"}
            aria-label={isRecording ? "Stop voice entry" : "Start voice entry"}
            sx={{
              position: 'relative',
              ...(isRecording ? {
                animation: 'pulse 1.5s ease-in-out infinite',
                '@keyframes pulse': {
                  '0%': { boxShadow: '0 0 0 0 rgba(239, 68, 68, 0.4)' },
                  '70%': { boxShadow: '0 0 0 10px rgba(239, 68, 68, 0)' },
                  '100%': { boxShadow: '0 0 0 0 rgba(239, 68, 68, 0)' }
                }
              } : {})
            }}
          >
            {isRecording ? <StopIcon /> : <MicIcon />}
            {isRecording && (
              <CircularProgress
                size={44}
                sx={{
                  position: 'absolute',
                  left: -4,
                  top: -4,
                  color: 'error.main',
                }}
              />
            )}
          </IconButton>
        </Tooltip>
        {error && (
          <Alert severity="error" sx={{ py: 0 }}>
            {error}
          </Alert>
        )}
      </Box>
    );
  }

  // For inline variant (just the icon with recording state)
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', position: 'relative' }}>
      {isRecording ? <StopIcon /> : <MicIcon />}
      {isRecording && (
        <CircularProgress
          size={16}
          sx={{
            position: 'absolute',
            left: 4,
            top: 4,
            color: 'error.main',
          }}
        />
      )}
    </Box>
  );
}