# Supabase setup — ALIENS Coaching Cloud

The current ALIENS test phase uses a simple email/password account flow:
- Create account with name, Gmail address and password.
- With **Confirm email OFF**, Supabase returns a session and the new account opens immediately.
- After sign-out, the same email and password are required to sign in.
- Forgot Password sends a reset link to the registered email. The link opens the app's new-password form.

## 1. Vercel environment variables

Confirm these are set for Production, Preview and Development:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Use only the publishable key in the browser. Never place a Supabase service-role key, `sb_secret_...` key, Gmail password, SMTP credential or Resend API key in frontend code or a `VITE_*` variable.

## 2. Supabase email/password configuration for this test

1. Open Supabase Dashboard → Authentication → Sign In / Providers → Email.
2. Make sure Email provider is enabled and new user sign-ups are allowed.
3. Turn **Confirm email OFF** for this controlled test.
4. Save the changes.

With Confirm email disabled, Supabase creates the account and returns a login session immediately. The app keeps that session and opens the account success page. This also avoids the built-in confirmation email limit during account creation.

**Testing-only warning:** turning Confirm email off means Supabase accepts an email address without verifying that the user owns it. Turn confirmation back on before real public users use the system. Supabase's built-in email service is restricted and rate-limited; it is not a production email provider.

## 3. Configure the Vercel redirect URL for password recovery

In Supabase → Authentication → URL Configuration:

- Site URL: `https://coaching-testpreparation.vercel.app`
- Add this Redirect URL: `https://coaching-testpreparation.vercel.app/**`

The app uses the current site origin as the reset-link redirect. Add any Vercel preview hostname separately if you test password recovery on preview deployments.

## 4. Forgot Password email delivery — no purchased domain required

The Forgot Password form is implemented using Supabase Auth's `resetPasswordForEmail()`. The email delivery still depends on an SMTP provider. For a small test, you can use a Gmail account with Google 2-Step Verification and an App Password:

- SMTP Host: `smtp.gmail.com`
- SMTP Port: `587`
- SMTP Username: the full Gmail address used to send email
- SMTP Password: a Google App Password (not the normal Gmail password)
- Sender email: the same Gmail address
- Sender name: `ALIENS Coaching Cloud`

Enter these under Supabase → Authentication → SMTP Settings after enabling Custom SMTP. Do not paste Gmail credentials into Vercel or the React app. Google may enforce account and sending limits; Gmail SMTP is suitable only for a small test, not high-volume production mail.

If you do not configure a working SMTP sender, account creation and sign-in can still work with Confirm email OFF, but Forgot Password emails may not reach the user.

## 5. Database schema (separate from the login test)

The initial application schema is `supabase/schema.sql`. Run it in Supabase SQL Editor only when moving on to database-backed coaching features. It is not required just to test Supabase Auth account creation, sign-in, sign-out and password recovery.

The initial schema does not create an institute, assign the Platform Owner, create test users, or insert demo records. Keep the Platform Owner bootstrap as a separate controlled step.

## 6. Security before launch

Before public launch:
- Turn Confirm email ON.
- Configure and test a reliable custom SMTP provider.
- Review the Supabase Auth rate limits and password policy.
- Keep the publishable key in the browser and all privileged keys server-side.


## 7. Initialize the first institute and activate the database-backed dashboard

After the initial schema has run successfully:

1. Return to the ALIENS website and refresh it.
2. The first signed-in account will see the **Create your institute** setup screen.
3. Enter the institute name and a URL-safe slug (lowercase letters, numbers and hyphens).
4. The app calls the database function `create_first_institute`. It creates the first institute and makes the current signed-in user its `institute_admin`.
5. The RPC is protected: it can only create an institute when the database contains no institutes, and a transaction lock prevents two simultaneous first-run claims.

If an institute already exists, the function refuses to create another one. An existing administrator must invite the new account instead.

## 8. First database-backed workflow

The first connected operational screen is **AdmitCRM → Leads**:
- Reads the current institute's enquiries from `public.enquiries`.
- Creates enquiries with a unique enquiry code and the signed-in user as creator.
- Supabase Row Level Security checks institute membership and role before allowing access.

Other module tables are created by the initial schema, but their screens are not all wired to full CRUD yet. They should be connected module-by-module rather than showing demo data as real records.



## 9. Learning Engine migration

The initial `schema.sql` is the database foundation. The course-to-lesson learning workflow adds a second migration:

- `supabase/migrations/20261204_learning_engine.sql`

Run it **once** in Supabase SQL Editor after the initial schema has succeeded. It is safe to re-run. It adds:
- Chapter-linked lesson content, video URL, publish state and publication timestamp.
- Student lesson progress and Row Level Security.
- An admin-controlled way to activate the current account as a Teacher for testing lessons.
- Secure, one-time, email-bound student invitation codes and the student account linking function.

After running the migration, refresh the Vercel app. Under Institute Setup create Course → Subject → Chapter → Batch. Under TutorDesk → Lessons activate the Teacher profile, create lesson text and publish it to the batch. Under TutorDesk → Students create a student profile, assign the batch and generate a one-time invite code. The student creates an ALIENS account using the same invited email and the code. The account then opens the Student Learning Portal.

The reader uses the browser's built-in speech synthesis, so no paid text-to-speech provider is required. It highlights one paragraph at a time. A compatible current browser (Chrome/Edge) is recommended.

## 10. AI Tutor server configuration

The AI route is `api/ai/tutor.js`. It validates the caller's Supabase access token, confirms the active Student membership, calls Groq from the Vercel server and saves the question, answer and conversation to Supabase.

Add these variables in Vercel → Project → Settings → Environment Variables for Production, Preview and Development:

- `SUPABASE_SERVICE_ROLE_KEY` — Supabase server-only service role key. Set type to Secret/Encrypted. Never add a `VITE_` prefix.
- `GROQ_API_KEY` — Groq API key. Set type to Secret/Encrypted. Never add a `VITE_` prefix.
- `GROQ_MODEL` — optional model id. The route defaults to `openai/gpt-oss-20b`.

Also add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` as server-side aliases if desired; otherwise the endpoint can read the already-configured `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.

After adding server environment variables, redeploy Production. Do not paste either secret into the React app, GitHub source, browser console or chat.

If the two secret variables are not configured, the AI endpoint deliberately returns an explicit configuration error; it does not show a fake AI answer.

## 11. Current implementation boundary

Working in this learning iteration:
- Course, Subject, Chapter and Batch create/read/edit/delete/status updates.
- Teacher lesson authoring, lesson content editing, batch publication and preview.
- Student invitation and account-to-profile linking with one-time, email-bound code.
- Student batch lesson list, line-by-line browser voice reading and saved lesson progress.
- Text-based DoubtDesk AI requests and database history after Groq server configuration.

Not yet included:
- Direct PDF/video file uploads to Supabase Storage.
- Image OCR / photo question processing and speech-to-text input.
- Native audio generation and recorded teacher voice.
- Homework authoring/marking and graded test engine.
These require their own storage, transcription, media or assessment workflows; they must not be presented as enabled until implemented and tested.
