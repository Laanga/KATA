const MESSAGES: Record<string, string> = {
  invalid_credentials: 'El correo o la contraseña no son correctos.',
  user_already_exists: 'Ya hay una cuenta con este correo. Inicia sesión o recupera la contraseña.',
  email_exists: 'Ya hay una cuenta con este correo. Inicia sesión o recupera la contraseña.',
  email_not_confirmed: 'Confirma tu correo antes de iniciar sesión.',
  email_address_invalid: 'Ese correo no parece válido. Revísalo.',
  over_email_send_rate_limit: 'Se han enviado demasiados correos. Espera unos minutos.',
  over_request_rate_limit: 'Demasiados intentos. Espera unos minutos.',
  weak_password: 'Elige una contraseña más larga o menos común.',
  same_password: 'La contraseña nueva tiene que ser distinta de la anterior.',
  signup_disabled: 'Ahora mismo no se pueden crear cuentas nuevas.',
  session_expired: 'La sesión ha caducado. Vuelve a iniciarla.',
  session_not_found: 'La sesión ha caducado. Vuelve a iniciarla.',
};

/** Supabase responde en inglés: traduce los casos conocidos y no muestra el resto tal cual. */
export function authErrorMessage(error: unknown, fallback: string): string {
  const code =
    error && typeof error === 'object' && 'code' in error ? String(error.code ?? '') : '';
  return MESSAGES[code] ?? fallback;
}
