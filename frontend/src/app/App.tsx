import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '@/features/auth';
import { RealtimeProvider } from '@/features/tiempo-real';
import { GlobalErrorNotice } from '@/shared/components/GlobalErrorNotice';
import { AppRoutes } from './router';

export function App() {
  return (
    <AuthProvider>
      <RealtimeProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
        <GlobalErrorNotice />
      </RealtimeProvider>
    </AuthProvider>
  );
}
