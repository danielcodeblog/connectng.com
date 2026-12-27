# Security Summary

**Reviewed Files**: 25
**Issues Resolved**: 23

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Vulnerable Dependency | `package.json` | 35 | Outdated `nodemailer` version had known TLS certificate verification and recipient parsing advisories. | High | Fixed | Upgraded `nodemailer` to `^10.6.5`. |
| Unsanitized Link Rendering | `lib/urlSafety.ts`, `components/ChatInterface.tsx`, `components/community/CommunityTownHall.tsx`, `components/communityfeed.tsx`, `components/founderdashboard.tsx`, `components/swipedeck.tsx`, `components/AdminDashboard.tsx` | 13, 1154, 261, 1567, 484, 418, 3552 | User-supplied URLs (meeting links, websites, social profiles, attachments) were rendered directly in `<a href>` attributes without scheme checks, enabling `javascript:` or `data:text/html` script execution on click. | High | Fixed | Added `safeHttpUrl` and `safeMediaUrl` validators restricting links to normalized `http:`/`https:`, `blob:`, or base64 raster images. |
| Reverse Tabnabbing & Native Alert | `components/ChatInterface.tsx`, `App.tsx` | 1154, 980 | External `window.open` omitted `noopener,noreferrer`, and error paths used blocking `alert()` calls. | Low | Fixed | Added `'noopener,noreferrer'` to `window.open` and replaced `alert()` calls with in-app toast notifications. |
| Client Role Cache Spoofing | `App.tsx`, `components/AdminAuthScreen.tsx` | 180, 129 | Admin UI state trusted cached `localStorage` roles on boot before verifying server-side role membership, and admin login copied tokens into extra `localStorage` keys. | High | Fixed | Added `verifiedAdmin` state resolved exclusively via `/api/admin/check-role`, stopped caching `ADMIN` role in `localStorage`, and cleared session keys on logout/deletion. |
| Client-Side Admin Fallback & Hidden Logs | `components/AdminDashboard.tsx` | 401, 2798 | Failed admin API actions fell back to direct client Supabase mutations or showed fake success toasts, and three audit log rows were skipped by array index. | Medium | Fixed | Removed client fallback admin writes, fake-success catch handlers, and silent audit-log index filters. |
| Console PII Logging | `components/LandingContactForm.tsx` | 52 | Contact submission handler logged full user form payload to the browser console. | Low | Fixed | Removed the `console.log` call. |
| PostgREST Filter Injection | `server.ts` | 839 | Account deletion interpolated user email into a raw PostgREST `.or(...)` filter string. | High | Fixed | Replaced `.or(...)` string interpolation with separate parameterized `.eq()` queries and UUID validation. |
| Payment Replay & Trial Race Condition | `server.ts`, `services/schema.sql` | 474, 100 | `subscription_transactions` insert errors were ignored and trial activation lacked an atomic conditional update or deterministic reference, risking reference replay or double activation. | High | Fixed | Treated Postgres `23505` duplicate reference conflicts as errors, added atomic `.neq('plan', 'pro')` guard and `trial_${userId}` reference, and added `reference TEXT UNIQUE` to `services/schema.sql`. |
| Missing CORS Policy & CSP Headers | `server.ts` | 274, 302 | Express responses lacked `Content-Security-Policy` and explicit `/api/*` CORS origin enforcement. | High | Fixed | Added CSP (preserving preview iframe `frame-ancestors` and Paystack Checkout) plus strict `/api/*` origin validation and `OPTIONS` preflight handling. |
| Missing Rate Limits on Account Lifecycle | `server.ts` | 162 | Account deletion, deactivation, reactivation, and cancellation routes lacked rate limiting. | Medium | Fixed | Added `accountLifecycleLimiter` (15 requests per 15 minutes) to all four endpoints. |
| Admin Endpoint Privilege, Mass Assignment & Input Validation | `server.ts` | 1099, 1275, 1678 | Admin endpoints spread unvalidated `startup` payloads, allowed fallback `ADMIN` metadata on create, lacked UUID/integer/URL checks, and scoped `/api/admin/profile` by request email. | High | Fixed | Enforced `isValidUuid`, whitelisted startup fields, sanitized URLs, bounded age (13–120), required password length >= 8, failed closed without `service_role`, and scoped `/api/admin/profile` to authenticated `req.user.id`. |
| Notification Email Authorization & Link Sanitization | `server.ts`, `services/storageService.ts` | 1977, 196 | Authenticated callers could trigger notification emails referencing arbitrary recipients or unvalidated meeting links. | Medium | Fixed | Validated `recipientId` UUID, verified caller comment/meeting ownership in Supabase before sending, and sanitized `meetingLink` URLs. |
| Production Error Leakage | `server.ts` | 169 | Error handlers returned raw `err.message` strings directly to API clients. | Medium | Fixed | Routed error messages through `safeErrorMessage` to return generic messages in production. |
| Storage Upload Path Mismatch | `services/storageService.ts`, `supabase_schema.sql`, `services/schema.sql` | 24, 390 | Community post uploads targeted flat filenames while bucket `INSERT` RLS allowed any authenticated user to write to any path prefix. | Medium | Fixed | Switched client uploads to `${user.id}/...` via `uploadFile()` and enforced `(storage.foldername(name))[1] = auth.uid()::text` plus `allowed_mime_types` in SQL policies. |
| World-Readable Profiles PII | `supabase_schema.sql`, `services/schema.sql` | 62, 19 | `public.profiles` `SELECT` policy used `USING (true)` for anonymous callers, exposing emails and billing metadata. | High | Fixed | Restricted `public.profiles` `SELECT` to `authenticated` users and added a non-PII `public.public_profiles` view for public projection. |
| Post-Send Chat Message Tampering | `realtime_chat_read_receipts.sql` | 200 | `protect_message_immutable_fields` prevented non-senders from editing text but still let the original sender alter `content` and attachment metadata after read receipts. | Medium | Fixed | Locked `content`, `type`, `file_name`, `file_size`, and `duration` on updates by `sender_id`. |
| SPA Rewrite Shadowing `/api/*` | `vercel.json` | 3 | Catch-all `/(.*)` rewrite routed `/api/*` requests to `/index.html` and omitted static security headers. | Medium | Fixed | Updated rewrite to `/((?!api/).*)` and added `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and HSTS headers. |
| Dev Dependency Outdated (`vite`) | `package.json` | 52 | `vite` (`6.4.1`) dev server carried advisory notices (`<6.4.6`). | High | Fixed | Upgraded `vite` to `^6.4.6` (installed `6.4.6`) and confirmed all Vite advisories are cleared. |
| Vulnerable Dependency (`dompurify`) | `package.json` | 26 | Outdated `dompurify` (`3.4.17`) had a template-sanitization bypass affecting sanitized rich HTML rendering. | High | Fixed | Upgraded `dompurify` to `^3.5.0` and confirmed the advisory is cleared. |
| Unvalidated Town Hall URLs on Read & Write | `services/townhallService.ts` | 30, 115, 189 | Town Hall board `meetingLink` and `imageUrl` values were stored and mapped without scheme checks on create, update, or read. | Medium | Fixed | Added `safeHttpUrl` and `safeMediaUrl` checks in `mapRowToBoard`, `createTownHallBoard`, and `updateTownHallBoard`, rejecting invalid non-empty URLs before saving. |
| Unvalidated Lightbox Image URL | `components/communityfeed.tsx` | 1621 | The full-screen image lightbox rendered `viewingImage.url` directly in `<img src>` even though the download link checked `safeMediaUrl`. | Medium | Fixed | Conditionally rendered the lightbox `<img>` only when `safeMediaUrl(viewingImage.url)` returns a safe URL and passed the sanitized value to `src`. |
| Unvalidated Swipe Card Media URLs | `components/swipedeck.tsx` | 1240, 1257, 1275 | Swipe deck card backdrop images, foreground images, and video sources were rendered directly without URL validation or referrer policy. | Medium | Fixed | Guarded `card.imageUrl` with `safeMediaUrl` (+ `referrerPolicy="no-referrer"`) and `card.videoUrl` with `safeHttpUrl`. |
| Nested Transitive Package Advisories | `bun.lock` | — | Dependency audit flagged 42 remaining advisories across nested packages (`proxy-addr`, `ws`, `path-to-regexp`, `qs`, `es-toolkit`, `postcss`, and build tooling). | Low–Critical (mostly dev/transitive) | Needs Follow-Up | Run controlled dependency updates during routine maintenance, re-running build and security tests afterward. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server.ts`, `.env.example` | Service-role keys, Paystack secret keys, SMTP credentials, and Gemini API keys are read from server `process.env`; no secret values were found in `VITE_` client environment variables. |
| Auth & Admin Role Checks | `server.ts`, `App.tsx` | Backend `requireAuth` validates Supabase JWTs via `auth.getUser(token)`, and `requireAdmin` verifies `profiles.role === 'ADMIN'` in the database before executing admin routes. |
| Client Rich Text & Media Safety | `components/AdminBlogManager.tsx`, `components/BlogSection.tsx`, `components/BlogPage.tsx`, `components/communityfeed.tsx`, `components/swipedeck.tsx`, `services/townhallService.ts` | Dynamic HTML rendering passes through `DOMPurify` (`^3.5.0`), external links use `safeHttpUrl`, and user/board media sources use `safeMediaUrl` with `referrerPolicy="no-referrer"`. |
| Email Sending & Ownership Checks | `server.ts` | `/api/send-email` requires authentication, verifies caller ownership of the referenced chat/comment/meeting, escapes HTML email templates, and sanitizes meeting links. |
| Database Privilege Protection | `supabase_schema.sql`, `services/schema.sql` | `protect_profile_fields` trigger prevents authenticated/anonymous users from modifying `role`, `plan`, or subscription billing columns directly via Supabase client queries, and Town Hall writes check `is_caller_admin()`. |
| Messaging Access Control | `supabase_schema.sql`, `realtime_chat_read_receipts.sql` | Messages and read receipts verify participant membership in `public.chats` and block receipt forgery by message senders. |

## PoC Verification

### 1. Unsafe Link Scheme Execution (`javascript:` / `data:text/html`)
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsanitized URL Rendering |
| Impact | High |
| Affected File | `lib/urlSafety.ts:13`, `components/ChatInterface.tsx:1154`, `components/founderdashboard.tsx:484`, `components/swipedeck.tsx:418`, `components/community/CommunityTownHall.tsx:261`, `components/communityfeed.tsx:1567`, `components/AdminDashboard.tsx:3552` |
| Test Scenario | Startup profile `websiteUrl` or chat attachment URL set to `javascript:alert(1)` or `data:text/html,<script>alert(1)</script>`. |

#### How It Was Fixed
Added `safeHttpUrl` and `safeMediaUrl` in `lib/urlSafety.ts` to reject dangerous or non-web schemes before parsing and normalize external URLs with `new URL(...)`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Untrusted `websiteUrl` or `msg.text` arrives at component link renderers (`founderdashboard.tsx:484`, `ChatInterface.tsx:1154`). | Passed into `safeHttpUrl` / `safeMediaUrl` |
| 2 | `lib/urlSafety.ts:19` matches `/^(javascript\|vbscript\|data\|file\|about\|blob):/i` or `SAFE_DATA_IMAGE_RE` check rejects `data:text/html`. | Returns `null` |
| 3 | Component renders link conditionally only when the helper returns a non-null URL (`safeHttpUrl(...) && <a href=...>`). | **Handled Safely** |

#### Conclusion
**Fix Verified** - Dangerous script and HTML URI schemes return `null` and are never rendered as clickable `href` targets.

---

### 2. PostgREST `.or()` Filter String Interpolation in Account Deletion
#### Summary
| Field | Value |
|---|---|
| Issue Type | Query Filter Injection |
| Impact | High |
| Affected File | `server.ts:839` |
| Test Scenario | Authenticated `POST /api/user/delete-account` from an account whose email contains `,id.neq.00000000-0000-0000-0000-000000000000` or commas/operators. |

#### How It Was Fixed
Validated `user.id` with `isValidUuid` and replaced raw `.or(\`user_id.eq.${userId},guest_email.eq.${userEmail}\`)` interpolation with independent parameterized `.eq()` delete queries.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Authenticated caller sends `POST /api/user/delete-account` (`server.ts:832`). | Enters `requireAuth` and `accountLifecycleLimiter` |
| 2 | `isValidUuid(user?.id)` validates UUID format (`server.ts:839`). | Rejects malformed user IDs with HTTP 400 |
| 3 | Cleanup executes separate `.delete().eq('user_id', userId)` and `.delete().eq('guest_email', userEmail)` calls. | **Handled Safely** |

#### Conclusion
**Fix Verified** - User email characters are bound strictly as literal filter values rather than PostgREST query syntax.

---

### 3. Payment Reference Replay & Free-Trial Double Activation
#### Summary
| Field | Value |
|---|---|
| Issue Type | Business Logic / Replay & Race Condition |
| Impact | High |
| Affected File | `server.ts:474`, `services/schema.sql:100` |
| Test Scenario | Replaying the same Paystack `reference` to `POST /api/verify-payment` or sending concurrent `POST /api/user/start-trial` requests. |

#### How It Was Fixed
Enforced unique `reference` rejection on Postgres error code `23505` in `/api/verify-payment` and guarded `/api/user/start-trial` with an atomic `.neq('plan', 'pro')` update plus deterministic `trial_${userId}` transaction record.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Duplicate `reference` reaches `POST /api/verify-payment` (`server.ts:474`). | Enters `requireAuth` and `paymentVerificationLimiter` |
| 2 | `subscription_transactions.insert(...)` triggers unique violation `23505` on `reference`. | Returns HTTP 400 rejecting replay before profile upgrade |
| 3 | Concurrent `POST /api/user/start-trial` executes atomic `.update(...).eq('id', user.id).neq('plan', 'pro').select('id').maybeSingle()`. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Replayed payment references and racing trial requests cannot re-grant Pro status.

---

### 4. Client-Side Admin Cache Escalation & Cross-Origin Request Controls
#### Summary
| Field | Value |
|---|---|
| Issue Type | Client Authorization Bypass & Missing CORS/CSP |
| Impact | High |
| Affected File | `App.tsx:180`, `App.tsx:1470`, `server.ts:274`, `server.ts:302` |
| Test Scenario | Modifying `localStorage.connectup_cached_role = 'ADMIN'` in browser devtools or sending a cross-origin request from `https://attacker.example` to `/api/admin/users`. |

#### How It Was Fixed
Gated `<AdminDashboard />` on `role === UserRole.ADMIN && verifiedAdmin` where `verifiedAdmin` is populated strictly from `/api/admin/check-role`, banned caching `ADMIN` in `localStorage`, and added CSP + strict `/api/*` CORS origin validation in `server.ts`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Tampered `localStorage.connectup_cached_role = 'ADMIN'` is read on app boot (`App.tsx:176`). | `verifiedAdmin` remains `false` |
| 2 | Boot verification queries `/api/admin/check-role` (`App.tsx:287`); non-admin session receives `isAdmin: false`. | Clears privileged state (`AdminDashboard` never mounts) |
| 3 | Cross-origin fetch from `https://attacker.example` hits `app.use('/api/', ...)` (`server.ts:302`). | **Handled Safely** (HTTP 403 CORS rejection) |

#### Conclusion
**Fix Verified** - Client storage tampering cannot unlock the admin view and unauthorized cross-origin API callers are blocked with HTTP 403.

---

### 5. Database Profile PII Exposure, Storage Path Overwrite & Post-Send Message Tampering
#### Summary
| Field | Value |
|---|---|
| Issue Type | Database Access Control & Storage Authorization |
| Impact | High |
| Affected File | `supabase_schema.sql:24`, `supabase_schema.sql:62`, `services/schema.sql:19`, `realtime_chat_read_receipts.sql:200` |
| Test Scenario | Anonymous `anon` query selecting `email` and subscription columns from `public.profiles`, authenticated user uploading into another user's `avatars/<other_uid>/...` path, or message sender altering `content` after recipient marks message `read`. |

#### How It Was Fixed
Restricted `public.profiles` `SELECT` to `authenticated` users with a PII-free `public.public_profiles` view, added `(storage.foldername(name))[1] = auth.uid()::text` to storage `INSERT` policies, and locked message `content`/`type`/`file_name`/`file_size`/`duration` for `sender_id` in `protect_message_immutable_fields`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Anonymous caller queries `public.profiles` (`supabase_schema.sql:65`). | Policy `TO authenticated` denies `anon` role |
| 2 | Authenticated user attempts `storage.objects` `INSERT` outside `${auth.uid()}/` prefix (`supabase_schema.sql:28`). | `(storage.foldername(name))[1] = auth.uid()::text` evaluates false and rejects upload |
| 3 | Sender issues `UPDATE` on `public.messages` changing `content` (`realtime_chat_read_receipts.sql:200`). | **Handled Safely** (`NEW.content := OLD.content` preserves original text) |

#### Conclusion
**Fix Verified** - Database policies and triggers prevent anonymous profile PII scraping, cross-user storage writes, and silent message rewriting.

---

### 6. Town Hall Links, Community Lightbox & Swipe Card Media URL Validation
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsanitized URL & Media Rendering |
| Impact | Medium |
| Affected File | `services/townhallService.ts:30`, `services/townhallService.ts:115`, `services/townhallService.ts:189`, `components/communityfeed.tsx:1621`, `components/swipedeck.tsx:1240` |
| Test Scenario | Saving or reading a Town Hall board with a `javascript:` `meetingLink`, opening a community image lightbox with a `data:text/html` URL, or rendering a swipe card with an unsafe `imageUrl` or `videoUrl`. |

#### How It Was Fixed
Sanitized and rejected invalid non-empty Town Hall URLs in `services/townhallService.ts`, gated the `communityfeed.tsx` lightbox `<img>` on `safeMediaUrl(viewingImage.url)`, and guarded `swipedeck.tsx` card image/video sources with `safeMediaUrl` and `safeHttpUrl` plus `referrerPolicy="no-referrer"`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Admin submits a Town Hall board with `meetingLink: "javascript:alert(1)"` (`services/townhallService.ts:115`). | `safeHttpUrl` returns `null` and creation/update throws a validation error |
| 2 | Stored Town Hall row with an unsafe `image_url` or `meeting_link` is loaded (`services/townhallService.ts:30`). | `mapRowToBoard` strips it to `undefined` |
| 3 | User opens lightbox or swipe card with `data:text/html,...` media URL (`components/communityfeed.tsx:1621`, `components/swipedeck.tsx:1240`). | **Handled Safely** (`safeMediaUrl` / `safeHttpUrl` returns `null` and element is skipped) |

#### Conclusion
**Fix Verified** - Unsafe URL schemes are rejected on Town Hall writes and omitted when rendering Town Hall data, community lightbox images, and swipe deck media.
