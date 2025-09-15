import { createTheme } from '@mui/material/styles';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#3b82f6' },    // matches your blue
    secondary: { main: '#10b981' },  // matches your green
    background: { default: '#f8fafc' }
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: `'Inter', system-ui, -apple-system, Segoe UI, Roboto, "Helvetica Neue", Arial`,
    h5: { fontWeight: 700 },
    h6: { fontWeight: 600 },
    subtitle2: { color: '#64748b' }
  },
});
export default theme;