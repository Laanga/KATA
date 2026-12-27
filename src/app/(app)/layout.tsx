import { AuthProvider } from '@/components/AuthProvider';
import { DataBoundary } from '@/components/DataBoundary';
import { OnboardingProvider } from '@/components/OnboardingProvider';
import { PageTransition } from '@/components/PageTransition';
import { StoreInitializer } from '@/components/StoreInitializer';
import BottomNavigation from '@/components/layout/BottomNavigation';
import { Navbar } from '@/components/layout/Navbar';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

/**
 * Pantallas con sesión. La sesión y la biblioteca viven aquí y no en el layout raíz para que la
 * portada, la ayuda y los textos legales no descarguen el cliente de Supabase.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      {/* Las consultas van del navegador a Supabase: adelanta esa conexión. */}
      {supabaseUrl && (
        <link rel="preconnect" href={new URL(supabaseUrl).origin} crossOrigin="anonymous" />
      )}
      <StoreInitializer />
      <Navbar />
      <PageTransition>
        <OnboardingProvider>
          <DataBoundary>{children}</DataBoundary>
        </OnboardingProvider>
      </PageTransition>
      <BottomNavigation />
    </AuthProvider>
  );
}
