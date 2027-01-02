import {
  applySecurityAndCors,
  checkRateLimit,
  createAdminSupabase,
  createEphemeralSupabase,
  createUserScopedSupabase,
  isValidUuid,
  parseJsonBody,
  sanitizeSafeHttpUrl,
  sealChallenge,
  unsealChallenge,
  verifyAuthOtp,
} from '../../_lib/authOtp.js';

export default async function handler(req: any, res: any) {
  if (!applySecurityAndCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (
    !checkRateLimit(
      req,
      res,
      'auth_code_verify',
      30,
      15 * 60 * 1000,
      'Too many verification attempts. Please wait before trying again.'
    )
  ) {
    return;
  }

  try {
    const body = await parseJsonBody(req);
    const { challengeId, challengeToken, code } = body || {};
    const cleanCode = typeof code === 'string' ? code.replace(/\s+/g, '').trim() : '';

    if (!isValidUuid(challengeId) || !/^\d{6}$/.test(cleanCode)) {
      return res.status(400).json({ error: 'Please enter the 6-digit verification code sent to your email.' });
    }

    const challenge = unsealChallenge(challengeToken);
    const now = Date.now();
    if (!challenge || challenge.challengeId !== challengeId || now > challenge.expiresAt) {
      return res.status(400).json({ error: 'Verification code expired or invalid. Please request a new code.' });
    }

    if (challenge.mode === 'reset_password') {
      return res.status(400).json({ error: 'Use the password reset form to verify your reset code.' });
    }

    if (challenge.attempts >= 5) {
      return res.status(429).json({ error: 'Too many invalid attempts. Please request a new verification code.' });
    }

    if (!verifyAuthOtp(challengeId, cleanCode, challenge.codeHash)) {
      const nextAttempts = challenge.attempts + 1;
      if (nextAttempts >= 5) {
        return res.status(429).json({ error: 'Too many invalid attempts. Please request a new verification code.' });
      }
      const updatedToken = sealChallenge({ ...challenge, attempts: nextAttempts });
      return res.status(401).json({
        error: 'Invalid verification code. Please check your email and try again.',
        challengeToken: updatedToken,
      });
    }

    const ephemeralClient = createEphemeralSupabase();
    if (!ephemeralClient) {
      return res.status(503).json({ error: 'Authentication service unavailable.' });
    }
    const adminSupabase = createAdminSupabase();

    if (challenge.mode === 'signin') {
      let session: any = null;
      let user: any = null;
      let role: string | null = null;

      // Fast path: reuse the valid session already created during step 1 and fetch user + role in parallel
      if (challenge.payload?.access_token && challenge.payload?.refresh_token) {
        const dbClient = adminSupabase || createUserScopedSupabase(challenge.payload.access_token);
        const [userOutcome, roleOutcome] = await Promise.all([
          ephemeralClient.auth.getUser(challenge.payload.access_token),
          dbClient && challenge.userId
            ? dbClient.from('profiles').select('role').eq('id', challenge.userId).maybeSingle()
            : Promise.resolve({ data: null } as any),
        ]);
        if (userOutcome?.data?.user) {
          session = challenge.payload;
          user = userOutcome.data.user;
          role = roleOutcome?.data?.role ? String(roleOutcome.data.role).toUpperCase() : null;
        }
      }

      // Fallback if stored access token expired or was invalidated
      if ((!session || !user) && adminSupabase) {
        const { data: linkData, error: linkErr } = await adminSupabase.auth.admin.generateLink({
          type: 'magiclink',
          email: challenge.email,
        });
        const tokenHash = linkData?.properties?.hashed_token;
        if (!linkErr && tokenHash) {
          const { data: otpData, error: otpErr } = await ephemeralClient.auth.verifyOtp({
            token_hash: tokenHash,
            type: 'magiclink',
          });
          if (!otpErr && otpData?.session && otpData?.user) {
            session = otpData.session;
            user = otpData.user;
          }
        }
      }

      if (!session || !user) {
        return res.status(500).json({ error: 'Failed to establish authenticated session.' });
      }

      if (!role && user?.id) {
        const dbClient = adminSupabase || createUserScopedSupabase(session.access_token);
        if (dbClient) {
          const { data: prof } = await dbClient
            .from('profiles')
            .select('role')
            .eq('id', user.id)
            .maybeSingle();
          role = prof?.role ? String(prof.role).toUpperCase() : null;
        }
      }

      return res.status(200).json({
        success: true,
        mode: 'signin',
        session,
        user,
        role,
      });
    } else {
      const signupPassword = String(challenge.payload?.password || '');
      const metadata = challenge.payload?.metadata || {};
      const safeRole = String(metadata.role || 'INVESTOR').toUpperCase() === 'FOUNDER' ? 'FOUNDER' : 'INVESTOR';

      let createdUser: any = null;
      let activeSession: any = null;

      if (adminSupabase) {
        const { data: created, error: createErr } = await adminSupabase.auth.admin.createUser({
          email: challenge.email,
          password: signupPassword,
          email_confirm: true,
          user_metadata: {
            ...metadata,
            role: safeRole,
          },
        });

        if (createErr || !created?.user) {
          const msg = (createErr?.message || '').toLowerCase();
          if (msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
            return res.status(409).json({ error: 'This email is already in use. Please sign in instead.' });
          }
          return res.status(400).json({ error: 'Failed to create account.' });
        }

        createdUser = created.user;
        const [{ data: signInData }, { error: profileUpsertErr }] = await Promise.all([
          ephemeralClient.auth.signInWithPassword({
            email: challenge.email,
            password: signupPassword,
          }),
          adminSupabase.from('profiles').upsert(
            {
              id: createdUser.id,
              email: challenge.email,
              full_name: metadata.full_name || challenge.email.split('@')[0],
              role: safeRole,
              title: metadata.title || '',
              location: metadata.location || '',
              age: metadata.age || null,
              plan: 'free',
            },
            { onConflict: 'id' }
          ),
        ]);
        if (profileUpsertErr) {
          console.warn('[Auth] Serverless profile upsert warning on signup:', profileUpsertErr.message);
        }
        activeSession = signInData?.session || null;

        if (!activeSession) {
          const { data: linkData, error: linkErr } = await adminSupabase.auth.admin.generateLink({
            type: 'magiclink',
            email: challenge.email,
          });
          const tokenHash = linkData?.properties?.hashed_token;
          if (!linkErr && tokenHash) {
            const { data: otpData } = await ephemeralClient.auth.verifyOtp({
              token_hash: tokenHash,
              type: 'magiclink',
            });
            if (otpData?.session) {
              activeSession = otpData.session;
            }
          }
        }
      } else {
        const safeRedirectTo =
          sanitizeSafeHttpUrl(req.headers?.origin, 250) ||
          sanitizeSafeHttpUrl(process.env.APP_URL, 250) ||
          undefined;
        const { data: signUpData, error: signUpErr } = await ephemeralClient.auth.signUp({
          email: challenge.email,
          password: signupPassword,
          options: {
            ...(safeRedirectTo ? { emailRedirectTo: safeRedirectTo } : {}),
            data: {
              ...metadata,
              role: safeRole,
            },
          },
        });

        if (signUpErr || !signUpData?.user) {
          const code = String((signUpErr as any)?.code || '').toLowerCase();
          const status = Number((signUpErr as any)?.status || 0);
          const msg = (signUpErr?.message || '').toLowerCase();
          console.warn(`[Auth] Serverless Supabase signUp error (code=${code || 'none'}, status=${status}):`, signUpErr?.message || 'Unknown');
          if (code === 'user_already_exists' || msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
            return res.status(409).json({ error: 'This email is already in use. Please sign in instead.' });
          }
          if (
            code === 'over_email_send_rate_limit' ||
            msg.includes('email rate limit') ||
            (msg.includes('email') && msg.includes('rate limit'))
          ) {
            console.warn('[Auth] Supabase built-in email confirmation rate limit reached because SUPABASE_SERVICE_ROLE_KEY is missing.');
            return res.status(503).json({
              error: 'The email confirmation service temporarily reached its hourly sending limit. Please try again shortly.',
              code: 'over_email_send_rate_limit',
            });
          }
          if (msg.includes('only request this after')) {
            return res.status(429).json({
              error: signUpErr?.message || 'Please wait a moment before trying again.',
            });
          }
          if (status === 429 || code === 'over_request_rate_limit' || msg.includes('rate limit') || msg.includes('too many')) {
            return res.status(429).json({ error: 'Signup is temporarily busy. Please wait a minute and try again.' });
          }
          return res.status(400).json({ error: 'Failed to create account.' });
        }

        if (Array.isArray((signUpData.user as any).identities) && (signUpData.user as any).identities.length === 0) {
          return res.status(409).json({ error: 'This email is already in use. Please sign in instead.' });
        }

        createdUser = signUpData.user;
        activeSession = signUpData.session || null;
      }

      return res.status(200).json({
        success: true,
        mode: 'signup',
        session: activeSession,
        user: createdUser,
        role: safeRole,
        requiresConfirmation: !activeSession,
      });
    }
  } catch (err: any) {
    console.error('Auth verify-code error:', err?.message || err);
    return res.status(500).json({ error: 'Verification failed. Please try again.' });
  }
}
