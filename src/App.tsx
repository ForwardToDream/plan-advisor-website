import React, { useMemo } from 'react';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { AdvisorProvider, useAdvisor } from './store/AdvisorContext';
import { createAdvisorTheme } from './theme/advisorTheme';
import { MinimalAdvisorPage } from './features/workspace/MinimalAdvisorPage';

const ThemedApp: React.FC = () => {
  const { state } = useAdvisor();
  const theme = useMemo(() => createAdvisorTheme(state.themeMode), [state.themeMode]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <MinimalAdvisorPage />
    </ThemeProvider>
  );
};

export const App: React.FC = () => (
  <AdvisorProvider>
    <ThemedApp />
  </AdvisorProvider>
);

export default App;
