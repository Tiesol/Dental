import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '@/features/auth';
import { TiempoRealProvider } from '@/features/tiempo-real';
import { GlobalErrorNotice } from '@/shared/components/GlobalErrorNotice';
import { AppRoutes } from './router';

export function App() {
  return (
    <AuthProvider>
      <TiempoRealProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
        <GlobalErrorNotice />
      </TiempoRealProvider>
    </AuthProvider>
  );
}
