import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ThemeProvider } from './context/ThemeContext';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class CockpitErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected cockpit runtime error',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            width: '100vw',
            height: '100vh',
            backgroundColor: '#000000',
            color: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            fontFamily: 'sans-serif',
            textAlign: 'center',
          }}
        >
          <img
            src="/assets/aistudio/Ishmin_Firey_run_25dce96d.png"
            alt="Ishmin Motors"
            style={{ width: '240px', marginBottom: '20px' }}
          />
          <div style={{ fontSize: '18px', fontWeight: 700, marginBottom: '8px' }}>
            Ishmin Cockpit Recovery Mode
          </div>
          <div
            style={{
              fontSize: '13px',
              color: '#fca5a5',
              fontFamily: 'monospace',
              maxWidth: '640px',
              marginBottom: '20px',
              wordBreak: 'break-word',
            }}
          >
            {this.state.errorMessage}
          </div>
          <button
            onClick={() => window.location.reload()}
            style={{
              backgroundColor: '#10b981',
              color: '#ffffff',
              border: 'none',
              borderRadius: '10px',
              padding: '10px 22px',
              fontSize: '14px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            RELOAD COCKPIT
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <CockpitErrorBoundary>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </CockpitErrorBoundary>
);
