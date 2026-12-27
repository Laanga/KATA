import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams, origin: requestOrigin } = new URL(request.url);
  const code = searchParams.get('code');
  const type = searchParams.get('type');
  const requestedNext = searchParams.get('next') ?? '/home';
  const next =
    requestedNext.startsWith('/') &&
    !requestedNext.startsWith('//') &&
    !requestedNext.includes('\\')
      ? requestedNext
      : '/home';

  if (code) {
    const supabase = await createClient();

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      console.error('[Auth] Code exchange failed:', error);
      return NextResponse.redirect(
        `${requestOrigin}/login?error=${encodeURIComponent(error.message)}`,
      );
    }

    const user = data.user;
    const emailConfirmed = !!user?.email_confirmed_at;
    const hasUsername = user?.user_metadata?.username;

    if (user && user.identities?.some((id) => id.provider === 'google')) {
      const googleIdentity = user.identities.find((id) => id.provider === 'google');
      const googleAvatar = googleIdentity?.identity_data?.avatar_url;

      const isValidImageUrl = (url: string | undefined | null) => {
        if (!url) return false;
        return url.startsWith('https://') || url.startsWith('http://');
      };

      if (isValidImageUrl(googleAvatar) && user.user_metadata?.avatar_url === undefined) {
        await supabase.auth.updateUser({
          data: { avatar_url: googleAvatar },
        });
      }
    }

    let redirectUrl = next;

    if (type === 'recovery') {
      redirectUrl = '/reset-password';
    } else if (!emailConfirmed) {
      redirectUrl = '/verify-email';
    } else if (!hasUsername) {
      redirectUrl = '/choose-username';
    } else if (type === 'signup' && emailConfirmed && hasUsername) {
      redirectUrl = '/home';
    }

    // En la misma dirección que la ha atendido: la sesión acaba de guardarse en sus cookies.
    return NextResponse.redirect(new URL(redirectUrl, request.url));
  }

  return NextResponse.redirect(`${requestOrigin}/login?error=no_code`);
}
