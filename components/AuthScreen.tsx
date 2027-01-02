
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from "motion/react";
import gsap from 'gsap';
import { Mail, Lock, User, ArrowRight, ChevronLeft, ChevronRight, Lightbulb, Eye, EyeOff, Loader2, CheckCircle2, AlertCircle, Camera, MapPin, Landmark, ShieldCheck, KeyRound, Sparkles } from 'lucide-react';
import { Button } from './Button';
import { UserRole } from '../types';
import { supabase } from '../services/supabaseClient';
import { StorageService } from '../services/storageService';
import authImage from '../src/assets/images/com.png';
import { ConnectUpIcon } from './ui/ConnectUpLogo';

interface AuthScreenProps {
  onComplete: (role: UserRole, email?: string) => void;
  onViewLegal?: (type: 'privacy' | 'terms') => void;
  onBackHome?: () => void;
  initialMode?: 'user' | 'admin';
  initialIsSignUp?: boolean;
  initialView?: 'auth' | 'forgotPassword';
  onInitialViewConsumed?: () => void;
  onAuthModeChange?: (isSignUp: boolean) => void;
}

type AuthView = 'welcome' | 'auth' | 'verifyCode' | 'forgotPassword';

// --- UI COMPONENTS ---

const InputField = ({ 
  icon: Icon, 
  type = "text", 
  placeholder, 
  value, 
  onChange, 
  required = false,
  autoComplete,
  className = "",
  label
}: any) => (
  <div className={`relative group ${className}`}>
     {label && <label className="block text-sm font-medium text-zinc-500 mb-1.5 ml-1">{label}</label>}
     <input 
        type={type} 
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        autoComplete={autoComplete}
        className="auth-input w-full h-16 px-6 bg-zinc-50 border border-zinc-300 hover:border-amber-400 rounded-sm text-zinc-900 placeholder-zinc-400 focus:bg-white focus:outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/10 transition-all duration-200 font-medium text-lg shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)]"
     />
  </div>
);

const PasswordInput = ({ 
  value, 
  onChange, 
  placeholder = "Password",
  autoComplete,
  label,
  error,
  shakeKey,
  inputRef
}: { 
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  autoComplete?: string;
  label?: string;
  error?: string | null;
  shakeKey?: number;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) => {
  const [show, setShow] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!error || !shakeKey || !wrapperRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(
      wrapperRef.current,
      { x: 0 },
      {
        keyframes: [
          { x: -8, duration: 0.05 },
          { x: 8, duration: 0.06 },
          { x: -6, duration: 0.05 },
          { x: 5, duration: 0.05 },
          { x: -2, duration: 0.04 },
          { x: 0, duration: 0.04 }
        ],
        ease: 'power2.out',
        clearProps: 'transform'
      }
    );
  }, [shakeKey, error]);

  return (
      <div className="relative group" ref={wrapperRef}>
          {label && (
            <label className={`block text-sm font-medium mb-1.5 ml-1 transition-colors ${error ? 'text-red-600' : 'text-zinc-500'}`}>
              {label}
            </label>
          )}
          <div className="relative">
              <input 
                  ref={inputRef}
                  type={show ? "text" : "password"} 
                  value={value}
                  onChange={(e) => onChange(e.target.value)}
                  placeholder={placeholder}
                  required
                  autoComplete={autoComplete}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'auth-password-error' : undefined}
                  className={`auth-input w-full h-16 pl-6 pr-12 rounded-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:ring-2 transition-all duration-200 font-medium text-lg shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] border ${
                    error
                      ? 'bg-red-50/50 border-red-500 focus:bg-white focus:border-red-600 focus:ring-red-500/15'
                      : 'bg-zinc-50 border-zinc-300 hover:border-amber-400 focus:bg-white focus:border-brand-primary focus:ring-brand-primary/10'
                  }`}
              />
              <button 
                  type="button"
                  onClick={() => setShow(!show)}
                  aria-label={show ? 'Hide password' : 'Show password'}
                  className={`absolute inset-y-0 right-0 pr-4 flex items-center cursor-pointer z-20 focus:outline-none transition-colors ${
                    error ? 'text-red-500 hover:text-red-700' : 'text-zinc-400 hover:text-zinc-600'
                  }`}
              >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
          </div>
          {error && (
            <p
              id="auth-password-error"
              role="alert"
              className="mt-1.5 ml-1 text-xs font-semibold text-red-600 flex items-center gap-1.5"
            >
              <AlertCircle size={13} className="shrink-0" />
              <span>{error}</span>
            </p>
          )}
      </div>
  );
};

// SideVisual for Laptop/Desktop views with architectural illustration
const SideVisual = ({ className = "md:col-span-7" }: { className?: string }) => {
  return (
    <div className={`hidden md:flex ${className} relative flex-col justify-center items-center overflow-hidden h-full select-none bg-[#FDFCF8] transition-colors duration-500`}>
       <div className="relative z-10 w-full h-full">
          <img 
             src={authImage} 
             className="w-full h-full object-cover" 
             alt="ConnectUp Collage"
             referrerPolicy="no-referrer"
          />
       </div>
       
       {/* Decorative subtle texture or elements if needed */}
       <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")` }}></div>
    </div>
  );
};

const AuthScreen: React.FC<AuthScreenProps> = React.memo(({ onComplete, onViewLegal, onBackHome, initialIsSignUp = false, initialView = 'auth', onInitialViewConsumed, onAuthModeChange }) => {
  const [view, setView] = useState<AuthView>(initialView);
  const [isLogin, setIsLogin] = useState(!initialIsSignUp);
  useEffect(() => {
    setIsLogin(!initialIsSignUp);
  }, [initialIsSignUp]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordShakeKey, setPasswordShakeKey] = useState(0);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  
  // Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>(UserRole.INVESTOR);
  const [termsAccepted, setTermsAccepted] = useState(false);
  
  // Avatar
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Email OTP Verification State (Sign In & Sign Up)
  const [pendingChallenge, setPendingChallenge] = useState<{
    challengeId: string;
    challengeToken?: string;
    mode: 'signin' | 'signup';
    email: string;
    parsedAge?: number;
    deliveryStatus?: 'sending' | 'sent' | 'failed';
  } | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [needsEmailConfirmation, setNeedsEmailConfirmation] = useState(false);
  const [confirmationCooldown, setConfirmationCooldown] = useState(0);
  const [forgotCooldown, setForgotCooldown] = useState(0);
  const [isResendingConfirmation, setIsResendingConfirmation] = useState(false);
  const [resetChallenge, setResetChallenge] = useState<{
    challengeId: string;
    challengeToken?: string;
    email: string;
  } | null>(null);
  const [resetCode, setResetCode] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');

  const pendingSignupFallbackRef = useRef<{
    trimmedName: string;
    parsedAge: number;
    trimmedEmail: string;
    password: string;
    metadata: Record<string, any>;
  } | null>(null);

  useEffect(() => {
    if (initialView === 'forgotPassword') {
      setView('forgotPassword');
      setErrorMsg(null);
      setSuccessMsg(null);
      onInitialViewConsumed?.();
    }
  }, [initialView, onInitialViewConsumed]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (confirmationCooldown <= 0) return;
    const timer = setTimeout(() => setConfirmationCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(timer);
  }, [confirmationCooldown]);

  useEffect(() => {
    if (forgotCooldown <= 0) return;
    const timer = setTimeout(() => setForgotCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(timer);
  }, [forgotCooldown]);

  useEffect(() => {
    if (view !== 'verifyCode' || !pendingChallenge || pendingChallenge.deliveryStatus !== 'sending') {
      return;
    }
    let cancelled = false;
    let attempts = 0;
    let timerId: number | null = null;
    const challengeId = pendingChallenge.challengeId;
    const challengeEmail = pendingChallenge.email;
    const challengeMode = pendingChallenge.mode;

    const poll = async () => {
      if (cancelled) return;
      attempts += 1;
      try {
        const res = await fetch(`/api/auth/challenge-status/${encodeURIComponent(challengeId)}`, {
          cache: 'no-store',
        });
        if (cancelled) return;
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.status === 'sent') {
            setPendingChallenge((prev) =>
              prev && prev.challengeId === challengeId ? { ...prev, deliveryStatus: 'sent' } : prev
            );
            setSuccessMsg(
              `We sent a 6-digit ${challengeMode === 'signup' ? 'verification' : 'login'} code to ${challengeEmail}.`
            );
            return;
          }
          if (data?.status === 'failed') {
            if (challengeMode === 'signup' && pendingSignupFallbackRef.current) {
              const fb = pendingSignupFallbackRef.current;
              pendingSignupFallbackRef.current = null;
              setPendingChallenge(null);
              setVerificationCode('');
              try {
                await completeSignupViaSupabase(
                  fb.trimmedName,
                  fb.parsedAge,
                  fb.trimmedEmail,
                  fb.password,
                  fb.metadata
                );
              } catch (fbErr: any) {
                navigateTo('auth', false);
                setErrorMsg(getFriendlyErrorMessage(fbErr));
              }
              return;
            }
            setPendingChallenge((prev) =>
              prev && prev.challengeId === challengeId ? { ...prev, deliveryStatus: 'failed' } : prev
            );
            setSuccessMsg(null);
            setErrorMsg(data?.error || 'Could not send verification email. Please try resending.');
            return;
          }
        } else if (res.status === 404) {
          return;
        }
      } catch {
        // Retry silently while email is still in flight
      }
      if (attempts < 24 && !cancelled) {
        timerId = window.setTimeout(poll, attempts < 4 ? 350 : 750);
      }
    };

    timerId = window.setTimeout(poll, 350);
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [view, pendingChallenge?.challengeId, pendingChallenge?.deliveryStatus]);

  const clearMessages = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setPasswordError(null);
    setNeedsEmailConfirmation(false);
  };

  const navigateTo = (newView: AuthView, loginState?: boolean) => {
    clearMessages();
    if (loginState !== undefined) {
      setIsLogin(loginState);
      onAuthModeChange?.(!loginState);
    }
    setView(newView);
  };

  const handleAvatarSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
    }
  };

  const attemptProfileSetup = async (userId: string, userEmail: string, userAge?: number) => {
      let avatarUrl = undefined;
      // Ensure we have a session before trying to upload
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session && avatarFile) {
          try {
             const uploadedUrl = await StorageService.uploadProfilePicture(avatarFile, userId);
             if (uploadedUrl) avatarUrl = uploadedUrl;
          } catch (e) {
             console.error("Avatar upload failed, continuing with profile setup", e);
          }
      }

      // Explicitly write profile data via the API to ensure consistency
      // This acts as a fallback if the DB Trigger fails or has latency
      await StorageService.completeUserProfile(userId, userEmail, selectedRole, {
          name: name || userEmail.split('@')[0],
          title: title, 
          location: location, 
          age: userAge,
          avatarUrl: avatarUrl
      });
  };

  // Turn Supabase auth anomalies/errors into highly actionable, user-friendly feedback
  const getFriendlyErrorMessage = (error: any): string => {
    if (!error) return "An unexpected error occurred. Please try again.";
    const msg = error.message || String(error);
    const lower = msg.toLowerCase();
    
    if (lower.includes("invalid login credentials") || lower.includes("incorrect email or password")) {
      return "Incorrect password or email address. Please verify your details or use the Reset Password feature.";
    }
    if (lower.includes("email not confirmed")) {
      return "Please confirm your login email. We've sent a link to activate your account.";
    }
    if (lower.includes("user already registered") || lower.includes("already exists")) {
      return "This email is already in use. Please sign in instead.";
    }
    if (lower.includes("password should be at least")) {
      return "Security requirement: password must be at least 6 characters long.";
    }
    if (lower.includes("network error") || lower.includes("failed to fetch")) {
      return "Network connection issue. Please verify you are online and try again.";
    }
    const code = String(error.code || '').toLowerCase();
    if (
      code === 'over_email_send_rate_limit' ||
      lower.includes('email rate limit') ||
      lower.includes('hourly sending limit') ||
      (lower.includes('email') && lower.includes('rate limit'))
    ) {
      return "The email confirmation service temporarily hit its hourly sending limit. Please wait a few minutes and try again.";
    }
    if (lower.includes('only request this after')) {
      return msg;
    }
    if (lower.includes('otp_expired') || lower.includes('token has expired') || lower.includes('email link is invalid')) {
      return "This reset link has expired or is invalid. Please request a new password reset link.";
    }
    if (lower.includes('redirect') && (lower.includes('not allowed') || lower.includes('invalid'))) {
      return "Password reset redirect URL is not allowed in authentication settings. Please contact support.";
    }
    if (lower.includes("too many requests") || lower.includes("rate limit") || lower.includes("over rate limit")) {
      return "The service is temporarily busy. Please wait a minute and try again.";
    }
    return msg;
  };

  const isOtpFallbackEligible = (err: any): boolean => {
    const status = typeof err?.status === 'number' ? err.status : 0;
    if ([400, 401, 403, 409, 429].includes(status)) return false;
    if ([404, 405, 500, 502, 503, 504].includes(status)) return true;
    const lower = String(err?.message || '').toLowerCase();
    return (
      lower.includes('unavailable') ||
      lower.includes('smtp') ||
      lower.includes('signing secret') ||
      lower.includes('hostinger') ||
      lower.includes('timed out') ||
      lower.includes('unexpected response format') ||
      lower.includes('failed to fetch') ||
      lower.includes('network')
    );
  };

  const completeSignupViaSupabase = async (
    trimmedName: string,
    parsedAge: number,
    trimmedEmail: string,
    rawPassword: string,
    metadata: Record<string, any>
  ) => {
    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: trimmedEmail,
      password: rawPassword,
      options: {
        emailRedirectTo: window.location.origin,
        data: metadata,
      },
    });

    if (signUpError) {
      throw signUpError;
    }

    if (
      signUpData?.user &&
      Array.isArray((signUpData.user as any).identities) &&
      (signUpData.user as any).identities.length === 0
    ) {
      throw new Error('This email is already in use. Please sign in instead.');
    }

    if (signUpData?.session && signUpData?.user?.id) {
      await attemptProfileSetup(signUpData.user.id, trimmedEmail, parsedAge);
      onComplete(selectedRole, trimmedEmail);
      return;
    }

    if (signUpData?.user) {
      navigateTo('auth', true);
      setNeedsEmailConfirmation(true);
      setConfirmationCooldown(30);
      setSuccessMsg(
        `Account created for ${trimmedEmail}! Check your email inbox (and spam folder) for the confirmation link to activate your account.`
      );
      return;
    }

    throw new Error('Unable to complete account creation. Please try again.');
  };

  const parseAuthApiResponse = async (
    res: Response,
    fallbackMessage: string,
    onData?: (data: any) => void
  ) => {
    if (res.type === 'opaqueredirect' || res.redirected) {
      throw new Error('Your session expired. Please refresh the page and try again.');
    }
    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.toLowerCase().includes('application/json');
    const data = isJson ? await res.json().catch(() => null) : null;
    if (data && typeof data === 'object' && onData) {
      onData(data);
    }
    if (!res.ok) {
      const apiError: any = new Error(
        data && typeof data.error === 'string' && data.error.trim()
          ? data.error
          : !isJson && (res.status === 404 || res.status === 405)
          ? `The verification API is unavailable on this host (HTTP ${res.status}).`
          : !isJson && (res.status === 502 || res.status === 503 || res.status === 504)
          ? `The verification service timed out or is temporarily unavailable (HTTP ${res.status}).`
          : `${fallbackMessage} (HTTP ${res.status})`
      );
      apiError.status = res.status;
      throw apiError;
    }
    if (!data || typeof data !== 'object') {
      const fmtError: any = new Error(`${fallbackMessage} (unexpected response format)`);
      fmtError.status = res.status;
      throw fmtError;
    }
    return data;
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    clearMessages();
    
    const trimmedEmail = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    // Local client-side form safety verification
    if (!trimmedEmail) {
        setErrorMsg("Please provide your email address.");
        setIsLoading(false);
        return;
    }
    if (!emailRegex.test(trimmedEmail)) {
        setErrorMsg("Please enter a valid email address (e.g., mail@example.com).");
        setIsLoading(false);
        return;
    }
    if (!password) {
        setPasswordError("Password cannot be blank.");
        setPasswordShakeKey((k) => k + 1);
        passwordInputRef.current?.focus();
        setIsLoading(false);
        return;
    }

    // MOCK MODE HANDLER: Prevent network call if database is unavailable
    if (StorageService.isMockMode()) {
        onComplete(UserRole.INVESTOR, trimmedEmail || 'demo@connectup.com');
        setIsLoading(false);
        return;
    }

    try {
        const res = await fetch('/api/auth/request-code', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                mode: 'signin',
                email: trimmedEmail,
                password
            })
        });
        const data = await parseAuthApiResponse(res, 'Unable to send login verification code.');
        if (!data?.challengeId) {
            throw new Error(data?.error || 'Unable to send login verification code.');
        }

        const isAsyncSending = data?.delivery === 'sending';
        setPendingChallenge({
            challengeId: data.challengeId,
            challengeToken: typeof data.challengeToken === 'string' ? data.challengeToken : undefined,
            mode: 'signin',
            email: data.email || trimmedEmail,
            deliveryStatus: isAsyncSending ? 'sending' : 'sent'
        });
        setVerificationCode('');
        setResendCooldown(30);
        setView('verifyCode');
        setSuccessMsg(
          isAsyncSending
            ? `Sending your 6-digit login code to ${data.email || trimmedEmail}...`
            : `We sent a 6-digit login code to ${data.email || trimmedEmail}.`
        );
    } catch (err: any) {
        if (isOtpFallbackEligible(err)) {
          try {
            const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
              email: trimmedEmail,
              password,
            });
            if (authError) throw authError;
            if (!authData?.user) throw new Error('Unable to sign in. Please try again.');

            let userRole = await StorageService.checkUserRole(authData.user.id);
            if (!userRole) {
              const meta = authData.user.user_metadata || {};
              const rawMetaRole = String(meta.role || '').toUpperCase();
              const safeFallbackRole = rawMetaRole === 'FOUNDER' ? UserRole.FOUNDER : UserRole.INVESTOR;
              await StorageService.completeUserProfile(authData.user.id, authData.user.email || trimmedEmail, safeFallbackRole, {
                name: meta.full_name || trimmedEmail.split('@')[0],
                title: meta.title || '',
                location: meta.location || '',
                age: typeof meta.age === 'number' ? meta.age : undefined,
              });
              userRole = safeFallbackRole;
            }
            onComplete(userRole, trimmedEmail);
            return;
          } catch (directErr: any) {
            err = directErr;
          }
        }

        const friendly = getFriendlyErrorMessage(err);
        const lower = (err?.message || '').toLowerCase();
        const isEmailUnconfirmed =
          err?.status === 403 ||
          lower.includes('email not confirmed') ||
          lower.includes('confirm your login email');
        const isWrongCredentials =
          err?.status === 401 ||
          lower.includes('incorrect password') ||
          lower.includes('wrong password') ||
          lower.includes('invalid login credentials') ||
          lower.includes('incorrect email or password');

        if (isEmailUnconfirmed) {
          setNeedsEmailConfirmation(true);
        }
        if (isWrongCredentials) {
          setPasswordError('Wrong password or email. Please try again.');
          setPasswordShakeKey((k) => k + 1);
          setTimeout(() => {
            passwordInputRef.current?.focus();
            passwordInputRef.current?.select();
          }, 0);
        }
        setErrorMsg(friendly);
    } finally {
        setIsLoading(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setIsLoading(true);
      clearMessages();

      const trimmedName = name.trim();
      const trimmedEmail = email.trim();
      const parsedAge = age.trim() ? parseInt(age.trim(), 10) : undefined;
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      // Local client-side form safety verification
      if (!trimmedName) {
          setErrorMsg("Please provide your full name to set up your profile.");
          setIsLoading(false);
          return;
      }
      if (!age.trim() || parsedAge === undefined || isNaN(parsedAge) || parsedAge < 18 || parsedAge > 120) {
          setErrorMsg("Please enter a valid age (must be 18 or older).");
          setIsLoading(false);
          return;
      }
      if (!trimmedEmail) {
          setErrorMsg("Please enter an email address.");
          setIsLoading(false);
          return;
      }
      if (!emailRegex.test(trimmedEmail)) {
          setErrorMsg("Please enter a valid email address structure (e.g., mail@example.com).");
          setIsLoading(false);
          return;
      }
      if (!password || password.length < 6) {
          setErrorMsg("For security, your password must contain at least 6 characters.");
          setIsLoading(false);
          return;
      }
      if (!termsAccepted) {
          setErrorMsg("Please accept the Terms of Service and Privacy Policy to create your account.");
          setIsLoading(false);
          return;
      }

      // MOCK MODE HANDLER
      if (StorageService.isMockMode()) {
          onComplete(selectedRole, trimmedEmail || 'demo@connectup.com');
          setIsLoading(false);
          return;
      }

      const metadata = {
          full_name: trimmedName,
          role: selectedRole, // FOUNDER or INVESTOR
          title: title,
          location: location,
          age: parsedAge
      };

      try {
          const res = await fetch('/api/auth/request-code', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                  mode: 'signup',
                  email: trimmedEmail,
                  password,
                  metadata
              })
          });
          const data = await parseAuthApiResponse(res, 'Unable to send verification code.');
          if (!data?.challengeId) {
              throw new Error(data?.error || 'Unable to send verification code.');
          }

          const isAsyncSending = data?.delivery === 'sending';
          pendingSignupFallbackRef.current = isAsyncSending
            ? { trimmedName, parsedAge, trimmedEmail, password, metadata }
            : null;
          setPendingChallenge({
              challengeId: data.challengeId,
              challengeToken: typeof data.challengeToken === 'string' ? data.challengeToken : undefined,
              mode: 'signup',
              email: data.email || trimmedEmail,
              parsedAge,
              deliveryStatus: isAsyncSending ? 'sending' : 'sent'
          });
          setVerificationCode('');
          setResendCooldown(30);
          setView('verifyCode');
          setSuccessMsg(
            isAsyncSending
              ? `Sending your 6-digit verification code to ${data.email || trimmedEmail}...`
              : `We sent a 6-digit verification code to ${data.email || trimmedEmail}.`
          );
      } catch (err: any) {
          if (isOtpFallbackEligible(err)) {
              try {
                  await completeSignupViaSupabase(trimmedName, parsedAge, trimmedEmail, password, metadata);
                  return;
              } catch (fallbackErr: any) {
                  console.error("Direct Supabase Signup Fallback Error:", fallbackErr);
                  setErrorMsg(getFriendlyErrorMessage(fallbackErr));
                  return;
              }
          }
          console.error("Signup Flow Error:", err);
          setErrorMsg(getFriendlyErrorMessage(err));
      } finally {
          setIsLoading(false);
      }
  };

  const submitVerifyCode = async (rawCode: string) => {
      if (!pendingChallenge || isLoading) return;

      const cleanCode = rawCode.replace(/\D/g, '').trim();
      if (cleanCode.length !== 6) {
          setErrorMsg("Please enter the 6-digit verification code sent to your email.");
          return;
      }

      setIsLoading(true);
      clearMessages();

      try {
          const res = await fetch('/api/auth/verify-code', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                  challengeId: pendingChallenge.challengeId,
                  challengeToken: pendingChallenge.challengeToken,
                  code: cleanCode
              })
          });
          const data = await parseAuthApiResponse(
              res,
              'Verification failed. Please check the code and try again.',
              (payload) => {
                  if (typeof payload?.challengeToken === 'string') {
                      setPendingChallenge((prev) =>
                          prev ? { ...prev, challengeToken: payload.challengeToken } : prev
                      );
                  }
              }
          );

          if (data?.session?.access_token && data?.session?.refresh_token) {
              await supabase.auth.setSession({
                  access_token: data.session.access_token,
                  refresh_token: data.session.refresh_token
              });

              const challengeEmail = pendingChallenge.email;
              const challengeMode = pendingChallenge.mode;
              const challengeAge = pendingChallenge.parsedAge;

              pendingSignupFallbackRef.current = null;
              setPendingChallenge(null);
              setVerificationCode('');

              if (challengeMode === 'signup' && data?.user?.id) {
                  await attemptProfileSetup(data.user.id, challengeEmail, challengeAge);
                  onComplete(selectedRole, challengeEmail);
              } else if (data?.user?.id) {
                  const role = (data.role as UserRole) || await StorageService.checkUserRole(data.user.id);
                  if (role) {
                      onComplete(role, challengeEmail);
                  } else {
                      navigateTo('auth', false);
                  }
              }
          } else if (data?.requiresConfirmation) {
              pendingSignupFallbackRef.current = null;
              setPendingChallenge(null);
              setVerificationCode('');
              navigateTo('auth', true);
              setNeedsEmailConfirmation(true);
              setConfirmationCooldown(30);
              setSuccessMsg("Account created! Check your email inbox (and spam folder) to confirm activation.");
          } else {
              throw new Error('Could not complete authentication. Please try signing in again.');
          }
      } catch (err: any) {
          setErrorMsg(getFriendlyErrorMessage(err));
      } finally {
          setIsLoading(false);
      }
  };

  const handleVerifyCodeSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      await submitVerifyCode(verificationCode);
  };

  const handleResendCode = async () => {
      if (!pendingChallenge || resendCooldown > 0 || isLoading) return;
      setIsLoading(true);
      clearMessages();

      try {
          const res = await fetch('/api/auth/resend-code', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                  challengeId: pendingChallenge.challengeId,
                  challengeToken: pendingChallenge.challengeToken
              })
          });
          const data = await parseAuthApiResponse(res, 'Failed to resend verification code.');
          const isAsyncSending = data?.delivery === 'sending';
          setPendingChallenge((prev) =>
              prev
                ? {
                    ...prev,
                    ...(typeof data?.challengeToken === 'string' ? { challengeToken: data.challengeToken } : {}),
                    deliveryStatus: isAsyncSending ? 'sending' : 'sent',
                  }
                : prev
          );
          setResendCooldown(30);
          setSuccessMsg(
            isAsyncSending
              ? `Sending a new 6-digit code to ${pendingChallenge.email}...`
              : `A new 6-digit code was sent to ${pendingChallenge.email}.`
          );
      } catch (err: any) {
          if (pendingChallenge.mode === 'signup' && pendingSignupFallbackRef.current && isOtpFallbackEligible(err)) {
            const fb = pendingSignupFallbackRef.current;
            pendingSignupFallbackRef.current = null;
            setPendingChallenge(null);
            setVerificationCode('');
            try {
              await completeSignupViaSupabase(fb.trimmedName, fb.parsedAge, fb.trimmedEmail, fb.password, fb.metadata);
              return;
            } catch (fbErr: any) {
              navigateTo('auth', false);
              setErrorMsg(getFriendlyErrorMessage(fbErr));
              return;
            }
          }
          setErrorMsg(getFriendlyErrorMessage(err));
      } finally {
          setIsLoading(false);
      }
  };

  const handleResendConfirmation = async () => {
      if (isResendingConfirmation || confirmationCooldown > 0) return;
      const trimmedEmail = email.trim();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!trimmedEmail || !emailRegex.test(trimmedEmail)) {
          setErrorMsg("Please enter your email address first.");
          return;
      }

      setIsResendingConfirmation(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      try {
          if (StorageService.isMockMode()) {
              setSuccessMsg("Confirmation email sent (Mock Mode).");
              setConfirmationCooldown(30);
              return;
          }

          // Prefer server-side Gmail SMTP confirmation link so we bypass Supabase's hourly built-in cap
          try {
              const res = await fetch('/api/auth/resend-confirmation', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                      email: trimmedEmail,
                      redirectTo: window.location.origin,
                  }),
              });
              await parseAuthApiResponse(res, 'Failed to resend confirmation email.');
              setSuccessMsg(`Confirmation link sent to ${trimmedEmail}. Please check your inbox and spam folder.`);
              setConfirmationCooldown(30);
              return;
          } catch (serverErr: any) {
              if (!isOtpFallbackEligible(serverErr)) {
                  throw serverErr;
              }
          }

          const { error } = await supabase.auth.resend({
              type: 'signup',
              email: trimmedEmail,
              options: {
                  emailRedirectTo: window.location.origin,
              },
          });
          if (error) throw error;
          setSuccessMsg(`Confirmation link sent to ${trimmedEmail}. Please check your inbox and spam folder.`);
          setConfirmationCooldown(30);
      } catch (err: any) {
          setErrorMsg(getFriendlyErrorMessage(err));
      } finally {
          setIsResendingConfirmation(false);
      }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
      e.preventDefault();
      if (isLoading || forgotCooldown > 0) return;
      setIsLoading(true);
      clearMessages();

      const trimmedEmail = email.trim().toLowerCase();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!trimmedEmail || !emailRegex.test(trimmedEmail)) {
          setErrorMsg("Please enter a valid email address.");
          setIsLoading(false);
          return;
      }
      
      if (StorageService.isMockMode()) {
          setResetChallenge({ challengeId: 'mock-reset-id', email: trimmedEmail });
          setResetCode('');
          setResetNewPassword('');
          setResetConfirmPassword('');
          setForgotCooldown(30);
          setSuccessMsg("Mock Mode: Enter any 6-digit code to simulate password reset.");
          setIsLoading(false);
          return;
      }

      try {
          const res = await fetch('/api/auth/forgot-password', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: trimmedEmail }),
          });
          const data = await parseAuthApiResponse(res, 'Failed to send password reset code.');
          if (!data?.challengeId) {
              throw new Error(data?.error || 'Failed to send password reset code.');
          }
          setResetChallenge({
              challengeId: data.challengeId,
              challengeToken: typeof data.challengeToken === 'string' ? data.challengeToken : undefined,
              email: data.email || trimmedEmail,
          });
          setResetCode('');
          setResetNewPassword('');
          setResetConfirmPassword('');
          setForgotCooldown(30);
          setSuccessMsg(`If an account exists for ${trimmedEmail}, we've sent a 6-digit reset code. Please check your inbox and spam folder.`);
      } catch (err: any) {
          setErrorMsg(getFriendlyErrorMessage(err));
      } finally {
          setIsLoading(false);
      }
  };

  const handleResendResetCode = async () => {
      if (!resetChallenge || forgotCooldown > 0 || isLoading) return;
      setIsLoading(true);
      clearMessages();

      if (StorageService.isMockMode()) {
          setForgotCooldown(30);
          setSuccessMsg("A new mock reset code has been sent.");
          setIsLoading(false);
          return;
      }

      try {
          const res = await fetch('/api/auth/resend-code', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                  challengeId: resetChallenge.challengeId,
                  challengeToken: resetChallenge.challengeToken,
              }),
          });
          const data = await parseAuthApiResponse(res, 'Failed to resend reset code.');
          setResetChallenge((prev) =>
              prev
                ? {
                    ...prev,
                    ...(typeof data?.challengeToken === 'string' ? { challengeToken: data.challengeToken } : {}),
                  }
                : prev
          );
          setForgotCooldown(30);
          setSuccessMsg(`If an account exists for ${resetChallenge.email}, a new 6-digit reset code was sent.`);
      } catch (err: any) {
          setErrorMsg(getFriendlyErrorMessage(err));
      } finally {
          setIsLoading(false);
      }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!resetChallenge || isLoading) return;
      clearMessages();

      const cleanCode = resetCode.replace(/\D/g, '').trim();
      if (cleanCode.length !== 6) {
          setErrorMsg("Please enter the 6-digit reset code sent to your email.");
          return;
      }
      if (!resetNewPassword || resetNewPassword.length < 6) {
          setErrorMsg("Password must be at least 6 characters long.");
          return;
      }
      if (resetNewPassword !== resetConfirmPassword) {
          setErrorMsg("Passwords do not match.");
          return;
      }

      setIsLoading(true);
      if (StorageService.isMockMode()) {
          setResetChallenge(null);
          setResetCode('');
          setResetNewPassword('');
          setResetConfirmPassword('');
          navigateTo('auth', true);
          setSuccessMsg("Password reset successful (Mock Mode). You can now sign in.");
          setIsLoading(false);
          return;
      }

      try {
          const res = await fetch('/api/auth/reset-password', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                  challengeId: resetChallenge.challengeId,
                  challengeToken: resetChallenge.challengeToken,
                  code: cleanCode,
                  newPassword: resetNewPassword,
              }),
          });
          await parseAuthApiResponse(
              res,
              'Failed to reset password. Please check your code and try again.',
              (payload) => {
                  if (typeof payload?.challengeToken === 'string') {
                      setResetChallenge((prev) =>
                          prev ? { ...prev, challengeToken: payload.challengeToken } : prev
                      );
                  }
              }
          );

          setResetChallenge(null);
          setResetCode('');
          setResetNewPassword('');
          setResetConfirmPassword('');
          setPassword('');
          navigateTo('auth', true);
          setSuccessMsg("Password updated! You can now sign in with your new password.");
      } catch (err: any) {
          setErrorMsg(getFriendlyErrorMessage(err));
      } finally {
          setIsLoading(false);
      }
  };

  // --- Background Animation ---

  const renderBackground = () => (
    <div className="absolute inset-0 z-0 bg-black overflow-hidden pointer-events-none">
        {/* Soft Atmospheric Gradients */}
        <img 
          src="https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&q=10&w=600" 
          className="absolute inset-0 w-full h-full object-cover opacity-30"
          alt=""
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-black/60 to-black"></div>
        <motion.div 
            animate={{ 
                scale: [1, 1.2, 1],
                opacity: [0.1, 0.2, 0.1]
            }}
            transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
            className="absolute top-[-20%] right-[-10%] w-[80%] h-[80%] bg-brand-primary/20 rounded-none blur-[120px]"
        />
        <motion.div 
            animate={{ 
                scale: [1, 1.3, 1],
                opacity: [0.05, 0.1, 0.05]
            }}
            transition={{ duration: 20, repeat: Infinity, ease: "easeInOut", delay: 2 }}
            className="absolute bottom-[-20%] left-[-10%] w-[70%] h-[70%] bg-emerald-500/10 rounded-none blur-[100px]"
        />
        
        {/* Subtle Noise/Grain */}
        <div className="absolute inset-0 opacity-[0.02] mix-blend-multiply pointer-events-none" style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")` }}></div>
    </div>
  );

  const renderCard = (children: React.ReactNode, subtitle?: string) => (
      <div className="h-full w-full relative z-10 flex flex-col items-center justify-center px-6 overflow-y-hidden py-20">
          {onBackHome && (
              <button 
                  onClick={onBackHome} 
                  className="absolute top-6 left-6 flex items-center justify-center w-12 h-12 bg-white/5 border border-white/10 rounded-none hover:bg-white/10 transition-colors z-50 text-white"
                  title="Go back home"
              >
                  <ChevronLeft size={24} />
              </button>
          )}
          <div className="w-full max-w-sm flex flex-col items-center">
              <div className="text-center mb-12 w-full">
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-8"
                  >
                    <h1 className="text-4xl font-display font-bold tracking-tighter leading-none select-none text-white flex items-center justify-center gap-3">
                       <ConnectUpIcon className="w-9 h-9" />
                       <span>connect<span className="text-amber-400">up</span></span>
                    </h1>
                  </motion.div>
                  {subtitle && (
                    <motion.p 
                      initial={{ opacity: 0 }} 
                      animate={{ opacity: 1 }} 
                      className="text-zinc-400 text-sm font-medium"
                    >
                      {subtitle}
                    </motion.p>
                  )}
              </div>
              <div className="w-full">
                  {children}
              </div>
          </div>
      </div>
  );

  // --- VIEW RENDERING ---

  const welcomeRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLHeadingElement>(null);
  const buttonsRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (view === 'welcome' && welcomeRef.current) {
      const ctx = gsap.context(() => {
        // Entrance Timeline
        const tl = gsap.timeline({ defaults: { ease: "power4.out" } });
        
        tl.fromTo(bgRef.current, 
          { scale: 1.1, opacity: 0 }, 
          { scale: 1, opacity: 1, duration: 2 }
        )
        .fromTo(logoRef.current, 
          { y: 50, opacity: 0 }, 
          { y: 0, opacity: 1, duration: 1.2 }, 
          "-=1.2"
        )
        .fromTo(buttonsRef.current?.children || [], 
          { y: 50, opacity: 0 }, 
          { y: 0, opacity: 1, duration: 1, stagger: 0.2 }, 
          "-=0.8"
        );

        // Floating animation for the logo
        gsap.to(logoRef.current, {
          y: "-=15",
          duration: 3,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut"
        });
      }, welcomeRef);

      return () => ctx.revert();
    }
  }, [view]);

  if (view === 'welcome') {
    return (
      <div ref={welcomeRef} className="h-full w-full relative flex flex-col items-center justify-center overflow-hidden bg-black text-white">
         {onBackHome && (
             <button 
                 onClick={onBackHome} 
                 className="absolute top-6 left-6 flex items-center justify-center w-12 h-12 bg-white/5 border border-white/10 rounded-none hover:bg-white/10 transition-colors z-50 text-white"
                 title="Go back home"
             >
                 <ChevronLeft size={24} />
             </button>
         )}
         {/* Immersive Background */}
         <div ref={bgRef} className="absolute inset-0 overflow-hidden pointer-events-none">
             <img 
               src="https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&q=10&w=600" 
               className="absolute inset-0 w-full h-full object-cover opacity-10 mix-blend-overlay"
               alt=""
               referrerPolicy="no-referrer"
             />
             <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/80 to-black"></div>
             
             {/* Dynamic Light Orbs */}
             <div className="absolute top-[-10%] right-[-10%] w-[60%] h-[60%] bg-brand-primary/10 rounded-none blur-[120px]"></div>
             <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] bg-emerald-500/5 rounded-none blur-[100px]"></div>
         </div>
         
         <div className="relative z-10 w-full max-w-lg px-10 flex flex-col items-center">
             {/* Logo Section */}
             <div className="mb-24 md:mb-32 py-4">
                 <h1 ref={logoRef} className="text-6xl md:text-8xl font-display font-bold tracking-tighter leading-none select-none flex items-center justify-center gap-4">
                    <ConnectUpIcon className="w-14 h-14 md:w-20 md:h-20" />
                    <span>connect<span className="text-amber-400">up</span></span>
                 </h1>
             </div>
 
             {/* Action Buttons */}
             <div ref={buttonsRef} className="w-full max-w-sm space-y-5">
                 <motion.button 
                    whileHover={{ scale: 1.01, y: -1 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => navigateTo('auth', false)}
                    className="w-full h-16 bg-zinc-900 rounded-none text-white font-bold text-lg transition-all shadow-[0_20px_40px_rgba(0,0,0,0.1)] flex items-center justify-center group relative overflow-hidden ring-1 ring-zinc-200 hover:bg-white hover:text-black"
                 >
                    <span className="relative z-10 flex items-center">
                        Get Started
                        <ArrowRight size={20} className="ml-2 group-hover:translate-x-1 transition-transform duration-500" />
                    </span>
                 </motion.button>
             </div>
 
             {/* Footer Legal Links */}
             <div className="mt-24 flex items-center gap-6 opacity-30 hover:opacity-70 transition-opacity">
                <button 
                    onClick={() => onViewLegal?.('privacy')}
                    className="text-[10px] font-black uppercase tracking-[0.2em] hover:text-brand-primary text-zinc-900"
                >
                    Privacy
                </button>
                <button 
                    onClick={() => onViewLegal?.('terms')}
                    className="text-[10px] font-black uppercase tracking-[0.2em] hover:text-brand-primary text-zinc-900"
                >
                    Terms
                </button>
             </div>
         </div>
      </div>
    );
  }

  if (view === 'auth') {
      return (
        <div className="auth-screen min-h-screen w-full bg-white relative overflow-y-hidden">

          {/* Main Card */}
          <div className="w-full h-screen overflow-hidden flex flex-col md:grid md:grid-cols-10 relative z-10">
             
             {/* Left Column (Form Controls) */}
             <div className="col-span-12 md:col-span-5 p-6 sm:p-14 lg:p-18 flex flex-col justify-between flex-1 h-full overflow-y-auto md:overflow-y-hidden no-scrollbar bg-white md:border-r md:border-zinc-100 shadow-[0_24px_60px_rgba(0,0,0,0.05)]">
                 {/* Logo */}
                 <div className="flex items-center justify-center mb-8 select-none">
                    <div className="flex items-center gap-2 blur-[3px]">
                       <ConnectUpIcon className="w-6 h-6" />
                       <span className="font-display font-black text-xl tracking-tight text-zinc-900">connect<span className="text-amber-400">up</span></span>
                    </div>
                 </div>

                <div className="flex-1 flex flex-col justify-center">
                   <AnimatePresence mode="wait">
                      {isLogin ? (
                          <motion.form 
                              key="login"
                              initial={{ opacity: 0, y: 15 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -15 }}
                              transition={{ duration: 0.25 }}
                              onSubmit={handleLoginSubmit} 
                              className="w-full max-w-sm mx-auto"
                          >
                             {/* Greetings */}
                             <div className="mb-8 text-left">
                               <h2 className="text-4xl sm:text-5xl font-display font-extrabold tracking-tight text-zinc-900 leading-tight">
                                 Sign In
                               </h2>
                             </div>

                             {errorMsg && (
                                 <div className="p-4 bg-red-500/10 text-red-600 dark:text-red-400 rounded-none text-xs font-semibold flex items-center border border-red-200/50 dark:border-red-800/30 mb-4">
                                     <AlertCircle size={16} className="mr-2 shrink-0" /> {errorMsg}
                                 </div>
                             )}
                             {successMsg && (
                                 <div className="p-4 bg-green-500/10 text-green-600 dark:text-green-400 rounded-none text-xs font-semibold flex items-center border border-green-200/50 dark:border-green-800/30 mb-4">
                                     <CheckCircle2 size={16} className="mr-2 shrink-0" /> {successMsg}
                                 </div>
                             )}
                             {needsEmailConfirmation && (
                                 <div className="mb-4 -mt-2 flex items-center justify-between text-xs">
                                     <span className="text-zinc-500">Didn&apos;t receive the email?</span>
                                     <button
                                         type="button"
                                         onClick={handleResendConfirmation}
                                         disabled={isResendingConfirmation || confirmationCooldown > 0}
                                         className="font-bold text-brand-primary hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer flex items-center gap-1"
                                     >
                                         {isResendingConfirmation ? (
                                             <><Loader2 size={12} className="animate-spin" /> Sending...</>
                                         ) : confirmationCooldown > 0 ? (
                                             `Resend in ${confirmationCooldown}s`
                                         ) : (
                                             'Resend confirmation email'
                                         )}
                                     </button>
                                 </div>
                             )}

                             <div className="space-y-4">
                                 <InputField icon={Mail} type="email" placeholder="Email" value={email} onChange={setEmail} required autoComplete="email" label="Email Address" />
                                 <PasswordInput
                                   value={password}
                                   onChange={(val) => {
                                     setPassword(val);
                                     if (passwordError) setPasswordError(null);
                                   }}
                                   autoComplete="current-password"
                                   label="Password"
                                   error={passwordError}
                                   shakeKey={passwordShakeKey}
                                   inputRef={passwordInputRef}
                                 />
                             </div>
                             
                             <div className="flex items-center justify-start text-xs sm:text-sm mt-4 select-none">
                                <button 
                                   type="button" 
                                   onClick={() => navigateTo('forgotPassword')} 
                                   className="font-bold text-zinc-500 hover:text-brand-primary transition-colors cursor-pointer uppercase tracking-widest text-[10px]"
                                >
                                   Forgot Password?
                                </button>
                             </div>
                
                             <div className="mt-14 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                                 <Button 
                                    type="submit"
                                    disabled={isLoading}
                                    variant="primary"
                                    size="lg"
                                    fullWidth={true}
                                    className=""
                                 >
                                     {isLoading ? <Loader2 className="animate-spin size-4" /> : 'Sign In'}
                                 </Button>
                             </div>

                             <div className="mt-8 text-center text-sm">
                                 <span className="text-zinc-500">Don't have an account? </span>
                                 <button 
                                    type="button" 
                                    onClick={() => {
                                      setIsLogin(false);
                                      onAuthModeChange?.(true);
                                    }}
                                    className="font-bold text-brand-primary hover:underline cursor-pointer"
                                 >
                                    Sign Up
                                 </button>
                             </div>
                          </motion.form>
                      ) : (
                          <motion.form 
                              key="signup"
                              initial={{ opacity: 0, y: 15 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -15 }}
                              transition={{ duration: 0.25 }}
                              onSubmit={handleSignupSubmit} 
                              className="w-full max-w-sm mx-auto"
                          >
                             {/* Greetings */}
                             <div className="mb-6 text-left">
                               <h2 className="text-4xl sm:text-5xl font-display font-extrabold tracking-tight text-zinc-900 leading-tight">
                                 Sign Up
                               </h2>
                             </div>

                             {errorMsg && (
                                 <div className="p-4 bg-red-500/10 text-red-600 dark:text-red-400 rounded-none text-xs font-semibold flex items-center border border-red-200/50 dark:border-red-800/30 mb-4">
                                     <AlertCircle size={16} className="mr-2 shrink-0" /> {errorMsg}
                                 </div>
                             )}
                             {successMsg && (
                                 <div className="p-4 bg-green-500/10 text-green-600 dark:text-green-400 rounded-none text-xs font-semibold flex items-center border border-green-200/50 dark:border-green-800/30 mb-4">
                                     <CheckCircle2 size={16} className="mr-2 shrink-0" /> {successMsg}
                                 </div>
                             )}

                             <div className="flex p-1 bg-zinc-100 rounded-none border border-zinc-200/80 mb-4 font-display">
                                 <button 
                                    type="button" 
                                    onClick={() => setSelectedRole(UserRole.FOUNDER)} 
                                    className={`flex-1 py-2 rounded-none text-xs font-bold uppercase tracking-widest transition-all cursor-pointer ${selectedRole === UserRole.FOUNDER ? 'bg-brand-primary text-black shadow-sm' : 'text-zinc-500 hover:text-zinc-800'}`}
                                 >
                                    Founder
                                 </button>
                                 <button 
                                    type="button" 
                                    onClick={() => setSelectedRole(UserRole.INVESTOR)} 
                                    className={`flex-1 py-2 rounded-none text-xs font-bold uppercase tracking-widest transition-all cursor-pointer ${selectedRole === UserRole.INVESTOR ? 'bg-brand-primary text-black shadow-sm' : 'text-zinc-500 hover:text-zinc-800'}`}
                                 >
                                    Investor
                                 </button>
                             </div>
                
                             <div className="space-y-4">
                                 <InputField icon={User} placeholder="Full Name" value={name} onChange={setName} required autoComplete="name" label="Full Name" />
                                 <InputField icon={User} type="number" placeholder="Age (e.g. 28)" value={age} onChange={setAge} required label="Age" />
                                 <InputField icon={Mail} type="email" placeholder="Email" value={email} onChange={setEmail} required autoComplete="email" label="Email Address" />
                                 <PasswordInput value={password} onChange={setPassword} autoComplete="new-password" label="Password" />
                                 
                                 <div className="pt-2 flex items-start space-x-2">
                                     <input 
                                         type="checkbox" 
                                         id="terms" 
                                         checked={termsAccepted} 
                                         onChange={(e) => setTermsAccepted(e.target.checked)}
                                         className="mt-0.5 w-4 h-4 rounded border-zinc-200 bg-zinc-100 text-brand-primary focus:ring-brand-primary/10 accent-brand-primary cursor-pointer"
                                     />
                                     <label htmlFor="terms" className="text-xs text-zinc-500 select-none leading-normal font-medium">
                                         I accept the <button type="button" onClick={() => onViewLegal?.('terms')} className="text-brand-primary font-bold hover:underline">Terms of Service</button> and <button type="button" onClick={() => onViewLegal?.('privacy')} className="text-brand-primary font-bold hover:underline">Privacy Policy</button>.
                                     </label>
                                 </div>
                             </div>
                
                             <div className="mt-6 text-center text-sm">
                                 <span className="text-zinc-500">Already have an account? </span>
                                 <button 
                                    type="button" 
                                    onClick={() => {
                                      setIsLogin(true);
                                      onAuthModeChange?.(false);
                                    }}
                                    className="font-bold text-brand-primary hover:underline cursor-pointer"
                                 >
                                    Sign In
                                 </button>
                             </div>

                             <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                                     <button 
                                        type="submit"
                                        disabled={isLoading || !termsAccepted}
                                        className="px-10 py-4.5 bg-brand-primary hover:bg-zinc-900 hover:text-white text-black font-bold rounded-sm transition-all duration-200 cursor-pointer shadow-[0_8px_20px_rgba(234,179,8,0.15)] hover:shadow-[0_12px_24px_rgba(234,179,8,0.25)] active:scale-95 text-lg w-full flex items-center justify-center gap-2 select-none disabled:opacity-50"
                                     >
                                         {isLoading ? <Loader2 className="animate-spin size-4" /> : 'Join ConnectUp'}
                                     </button>
                             </div>
                          </motion.form>
                      )}
                   </AnimatePresence>
                </div>
             </div>

             {/* Right Column (Illustration) */}
             <SideVisual className="md:col-span-5" />
          </div>
        </div>
      );
  }

  if (view === 'verifyCode' && pendingChallenge) {
      return (
        <div className="auth-screen min-h-screen w-full bg-white relative overflow-y-hidden">
          <div className="w-full h-screen overflow-hidden flex flex-col md:grid md:grid-cols-10 relative z-10">
            <div className="col-span-12 md:col-span-5 p-6 sm:p-14 lg:p-18 flex flex-col justify-between flex-1 h-full overflow-y-auto md:overflow-y-hidden no-scrollbar bg-white md:border-r md:border-zinc-100 shadow-[0_24px_60px_rgba(0,0,0,0.05)]">
              <div className="flex items-center justify-center mb-8 select-none">
                <div className="flex items-center gap-2 blur-[3px]">
                  <ConnectUpIcon className="w-6 h-6" />
                  <span className="font-display font-black text-xl tracking-tight text-zinc-900">connect<span className="text-amber-400">up</span></span>
                </div>
              </div>

              <div className="flex-1 flex flex-col justify-center">
                <motion.form
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  onSubmit={handleVerifyCodeSubmit}
                  className="w-full max-w-sm mx-auto"
                >
                  <div className="mb-8 text-left">
                    <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-600 mb-3">
                      <ShieldCheck size={16} />
                      <span>Email Verification</span>
                    </div>
                    <h2 className="text-4xl sm:text-5xl font-display font-extrabold tracking-tight text-zinc-900 leading-tight">
                      Enter Code
                    </h2>
                    <p className="text-zinc-500 text-sm mt-2 font-medium">
                      Enter the 6-digit code sent to <span className="text-zinc-900 font-semibold">{pendingChallenge.email}</span> to {pendingChallenge.mode === 'signup' ? 'finish creating your account' : 'sign in'}.
                    </p>
                  </div>

                  {errorMsg && (
                    <div className="p-4 bg-red-500/10 text-red-600 rounded-none text-xs font-semibold flex items-center border border-red-200/50 mb-4">
                      <AlertCircle size={16} className="mr-2 shrink-0" /> {errorMsg}
                    </div>
                  )}
                  {successMsg && (
                    <div className="p-4 bg-green-500/10 text-green-700 rounded-none text-xs font-semibold flex items-center border border-green-200/50 mb-4">
                      {pendingChallenge.deliveryStatus === 'sending' ? (
                        <Loader2 size={16} className="mr-2 shrink-0 animate-spin" />
                      ) : (
                        <CheckCircle2 size={16} className="mr-2 shrink-0" />
                      )}{' '}
                      {successMsg}
                    </div>
                  )}

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-zinc-500 mb-1.5 ml-1">
                        6-Digit Verification Code
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        autoFocus
                        value={verificationCode}
                        onChange={(e) => {
                          const next = e.target.value.replace(/\D/g, '').slice(0, 6);
                          setVerificationCode(next);
                          if (next.length === 6 && !isLoading) {
                            submitVerifyCode(next);
                          }
                        }}
                        placeholder="000000"
                        required
                        className="auth-input w-full h-16 px-6 bg-zinc-50 border border-zinc-300 hover:border-amber-400 rounded-sm text-zinc-900 placeholder-zinc-300 focus:bg-white focus:outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/10 transition-all duration-200 font-mono font-bold text-2xl tracking-[0.4em] text-center shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)]"
                      />
                    </div>
                  </div>

                  <div className="mt-10 flex flex-col gap-3">
                    <Button
                      type="submit"
                      disabled={isLoading || verificationCode.length !== 6}
                      variant="primary"
                      size="lg"
                      fullWidth={true}
                    >
                      {isLoading ? <Loader2 className="animate-spin size-4" /> : 'Verify & Continue'}
                    </Button>

                    <div className="flex items-center justify-between pt-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          const wasLogin = pendingChallenge.mode === 'signin';
                          pendingSignupFallbackRef.current = null;
                          setPendingChallenge(null);
                          setVerificationCode('');
                          navigateTo('auth', wasLogin);
                        }}
                        className="font-bold text-zinc-500 hover:text-zinc-900 transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <ChevronLeft size={15} /> Back
                      </button>

                      <button
                        type="button"
                        onClick={handleResendCode}
                        disabled={resendCooldown > 0 || isLoading}
                        className="font-bold text-brand-primary hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer"
                      >
                        {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                      </button>
                    </div>
                  </div>
                </motion.form>
              </div>
            </div>

            <SideVisual className="md:col-span-5" />
          </div>
        </div>
      );
  }

  if (view === 'forgotPassword') {
      return (
        <div className="auth-screen min-h-screen w-full bg-white relative overflow-y-hidden">

          {/* Main Card */}
          <div className="w-full h-screen overflow-hidden flex flex-col md:grid md:grid-cols-10 relative z-10">
             
             {/* Left Column (Form Controls) */}
             <div className="col-span-12 md:col-span-5 p-6 sm:p-14 lg:p-18 flex flex-col justify-between flex-1 h-full overflow-y-auto no-scrollbar bg-white md:border-r md:border-zinc-100 shadow-[0_24px_60px_rgba(0,0,0,0.05)]">
                {/* Logo */}
                <div className="flex items-center justify-center mb-8 select-none">
                    <div className="flex items-center gap-2 blur-[3px]">
                       <ConnectUpIcon className="w-6 h-6" />
                       <span className="font-display font-black text-xl tracking-tight text-zinc-900">connect<span className="text-brand-primary">up</span></span>
                    </div>
                </div>

                <div className="flex-1 flex flex-col justify-center">
                    {!resetChallenge ? (
                      <form onSubmit={handleForgotPassword} className="w-full max-w-sm mx-auto">
                         {/* Greetings */}
                         <div className="mb-8 text-left">
                           <h2 className="text-4xl sm:text-5xl font-display font-extrabold tracking-tight text-zinc-900 leading-tight">
                             Reset Password
                           </h2>
                           <p className="text-zinc-500 text-sm mt-2 font-medium">
                             Enter your email address below and we&apos;ll send you a 6-digit verification code.
                           </p>
                         </div>

                          {errorMsg && (
                              <div role="alert" className="p-4 bg-red-500/10 text-red-600 rounded-none text-xs font-semibold flex items-center border border-red-200/50 mb-4">
                                  <AlertCircle size={16} className="mr-2 shrink-0" /> {errorMsg}
                              </div>
                          )}
                          {successMsg && (
                              <div role="status" className="p-4 bg-green-500/10 text-green-700 rounded-none text-xs font-semibold flex items-center border border-green-200/50 mb-4">
                                  <CheckCircle2 size={16} className="mr-2 shrink-0" /> {successMsg}
                              </div>
                          )}

                          <div className="space-y-4">
                             <InputField 
                                icon={Mail} 
                                type="email" 
                                placeholder="Email Address" 
                                value={email} 
                                onChange={setEmail} 
                                required
                                autoComplete="email"
                                label="Email Address"
                             />
                          </div>

                          <div className="mt-12 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                               <Button 
                                  type="submit" 
                                  disabled={isLoading || forgotCooldown > 0} 
                                  variant="primary"
                                  size="lg"
                                  fullWidth={false}
                                  className="w-full sm:w-auto"
                               >
                                   {isLoading ? (
                                     <Loader2 className="animate-spin size-4" />
                                   ) : forgotCooldown > 0 ? (
                                     `Resend in ${forgotCooldown}s`
                                   ) : (
                                     'Send Reset Code'
                                   )}
                               </Button>

                              <button 
                                 type="button" 
                                 onClick={() => { setResetChallenge(null); clearMessages(); navigateTo('auth', true); }} 
                                 className="text-sm font-bold text-zinc-500 hover:text-zinc-800 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                              >
                                  <ChevronLeft size={16} /> Back to Login
                              </button>
                          </div>
                      </form>
                    ) : (
                      <form onSubmit={handleResetPasswordSubmit} className="w-full max-w-sm mx-auto">
                         <div className="mb-8 text-left">
                           <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-600 mb-3">
                             <KeyRound size={16} />
                             <span>Password Reset Code</span>
                           </div>
                           <h2 className="text-4xl sm:text-5xl font-display font-extrabold tracking-tight text-zinc-900 leading-tight">
                             New Password
                           </h2>
                           <p className="text-zinc-500 text-sm mt-2 font-medium">
                             Enter the 6-digit code sent to <span className="text-zinc-900 font-semibold">{resetChallenge.email}</span> and choose a new password.
                           </p>
                         </div>

                          {errorMsg && (
                              <div role="alert" className="p-4 bg-red-500/10 text-red-600 rounded-none text-xs font-semibold flex items-center border border-red-200/50 mb-4">
                                  <AlertCircle size={16} className="mr-2 shrink-0" /> {errorMsg}
                              </div>
                          )}
                          {successMsg && (
                              <div role="status" className="p-4 bg-green-500/10 text-green-700 rounded-none text-xs font-semibold flex items-center border border-green-200/50 mb-4">
                                  <CheckCircle2 size={16} className="mr-2 shrink-0" /> {successMsg}
                              </div>
                          )}

                          <div className="space-y-4">
                             <div>
                               <label className="block text-sm font-medium text-zinc-500 mb-1.5 ml-1">
                                 6-Digit Reset Code
                               </label>
                               <input
                                 type="text"
                                 inputMode="numeric"
                                 autoComplete="one-time-code"
                                 maxLength={6}
                                 autoFocus
                                 value={resetCode}
                                 onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                 placeholder="000000"
                                 required
                                 className="auth-input w-full h-16 px-6 bg-zinc-50 border border-zinc-300 hover:border-amber-400 rounded-sm text-zinc-900 placeholder-zinc-300 focus:bg-white focus:outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/10 transition-all duration-200 font-mono font-bold text-2xl tracking-[0.4em] text-center shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)]"
                               />
                             </div>
                             <PasswordInput
                               value={resetNewPassword}
                               onChange={setResetNewPassword}
                               placeholder="At least 6 characters"
                               autoComplete="new-password"
                               label="New Password"
                             />
                             <PasswordInput
                               value={resetConfirmPassword}
                               onChange={setResetConfirmPassword}
                               placeholder="Repeat new password"
                               autoComplete="new-password"
                               label="Confirm New Password"
                             />
                          </div>

                          <div className="mt-10 flex flex-col gap-3">
                             <Button 
                                type="submit" 
                                disabled={isLoading || resetCode.length !== 6} 
                                variant="primary"
                                size="lg"
                                fullWidth={true}
                             >
                                 {isLoading ? <Loader2 className="animate-spin size-4" /> : 'Reset Password'}
                             </Button>

                             <div className="flex items-center justify-between pt-2 text-xs">
                               <button
                                 type="button"
                                 onClick={() => {
                                   setResetChallenge(null);
                                   setResetCode('');
                                   setResetNewPassword('');
                                   setResetConfirmPassword('');
                                   clearMessages();
                                 }}
                                 className="font-bold text-zinc-500 hover:text-zinc-900 transition-colors flex items-center gap-1 cursor-pointer"
                               >
                                 <ChevronLeft size={15} /> Change email
                               </button>

                               <button
                                 type="button"
                                 onClick={handleResendResetCode}
                                 disabled={forgotCooldown > 0 || isLoading}
                                 className="font-bold text-brand-primary hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer"
                               >
                                 {forgotCooldown > 0 ? `Resend in ${forgotCooldown}s` : 'Resend Code'}
                               </button>
                             </div>
                          </div>
                      </form>
                    )}
                </div>
             </div>

             {/* Right Column (Illustration) */}
             <SideVisual className="md:col-span-5" />
          </div>
        </div>
      );
  }

  return null;
});

export default AuthScreen;