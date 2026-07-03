const { createClient } = require('@supabase/supabase-js');
const ws = require('ws');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.warn(
    '[supabase] Advertencia: SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY no están definidas en .env. ' +
      'El middleware de autenticación fallará hasta que completes esas variables.'
  );
}

/**
 * Cliente "admin" de Supabase, usado SOLO en el backend.
 * Se usa con auth.getUser(token) para validar el JWT que envía Flutter
 * y obtener los datos del usuario autenticado (uid, email, etc).
 *
 * IMPORTANTE: SUPABASE_SERVICE_ROLE_KEY nunca debe exponerse al frontend.
 *
 * Nota: si SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY todavía no están
 * completadas en .env, se usa una URL de relleno para que el servidor
 * pueda levantar igual (por ejemplo, para probar /health). Cualquier
 * request que dependa de auth.getUser() fallará con un 401 claro hasta
 * que completes las variables reales.
 */
const supabaseAdmin = createClient(
  SUPABASE_URL || 'https://placeholder.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY || 'placeholder-service-role-key',
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    // Este backend solo usa auth.getUser() — nunca Realtime — pero
    // supabase-js igual instancia un RealtimeClient (WebSocket) al
    // crear el cliente. En runtimes sin WebSocket global nativo (Node
    // <22, que es lo que corre Vercel/Render por defecto hoy) eso
    // tira "Node.js detected but native WebSocket not found" apenas
    // se llama createClient(), incluso sin usar Realtime para nada.
    // Pasarle `ws` como transporte evita depender de esa API global.
    realtime: {
      transport: ws,
    },
  }
);

module.exports = supabaseAdmin;
