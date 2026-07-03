const supabaseAdmin = require('../config/supabase');

/**
 * Middleware de autenticación (HU-01).
 *
 * Espera un header:
 *   Authorization: Bearer <access_token>
 *
 * Valida el token contra Supabase (supabase-js admin: auth.getUser)
 * y, si es válido, adjunta el usuario de Supabase a req.supabaseUser
 * para que los controllers puedan usar su uid/email.
 */
async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const [scheme, token] = authHeader.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({
        error: 'No autorizado. Falta el header Authorization: Bearer <token>.',
      });
    }

    const { data, error } = await supabaseAdmin.auth.getUser(token);

    if (error || !data?.user) {
      return res.status(401).json({
        error: 'Token inválido o expirado.',
      });
    }

    // Usuario validado por Supabase, disponible en el resto del request
    req.supabaseUser = data.user;

    next();
  } catch (err) {
    next(err);
  }
}

module.exports = requireAuth;
