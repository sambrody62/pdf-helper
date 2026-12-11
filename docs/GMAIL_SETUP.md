# Set up Gmail sending

PDF Helper's **Email** button sends the PDF from her own Gmail. Google
needs to know about the app first. This is a one-time job for whoever hosts
the app. It takes about 15 minutes and costs nothing.

Until it's done, the email window says "Email isn't turned on in this app yet"
and the **Send** button is greyed out.

## 1. Make a Google Cloud project

1. Go to <https://console.cloud.google.com/> and sign in.
2. Click the project picker at the top, then **New project**. Name it
   `PDF Helper` and click **Create**. Make sure it is selected.

## 2. Turn on the Gmail API

1. Go to **APIs & Services → Library**.
2. Search for **Gmail API**, open it, click **Enable**.

## 3. Set up the consent screen (test mode)

1. Go to **APIs & Services → OAuth consent screen** (on newer consoles this is
   **Google Auth Platform → Branding / Audience / Data access**).
2. User type: **External**. Click **Create**.
3. App name: `PDF Helper`. Support email and developer email: your email.
   Save.
4. **Scopes / Data access**: click **Add or remove scopes** and add only
   `https://www.googleapis.com/auth/gmail.send`
   ("Send email on your behalf"). Save.
5. **Test users / Audience**: leave the app in **Testing**. Under
   **Test users** click **Add users** and add her Gmail address.
   Only test users can sign in while the app is in Testing.

## 4. Make the OAuth client

1. Go to **APIs & Services → Credentials → Create credentials → OAuth client
   ID**.
2. Application type: **Web application**. Name: `PDF Helper web`.
3. **Authorized JavaScript origins**, add both:
   - the hosted address of the app, for example `https://pdf.example.com`
     (just the origin: no path, no trailing slash)
   - `http://localhost:5173` (for running it locally)
4. Leave **Authorized redirect URIs** empty. The app uses the pop-up sign-in,
   which doesn't need one.
5. Click **Create** and copy the **Client ID** (it ends in
   `.apps.googleusercontent.com`). It is not a secret.

## 5. Put the client ID in the app

1. Copy `.env.example` to `.env.local` in the project folder.
2. Paste the ID after the `=`:
   ```
   VITE_GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
   ```
3. Rebuild and redeploy (`npm run build`), or restart `npm run dev`. The ID is
   baked in at build time, so a rebuild is needed after any change.

## 6. First send: "Google hasn't verified this app"

Because the app stays in Testing, Google shows a warning the first time
She signs in. This is expected. Tell her:

1. Press **Send**. A Google window opens. Pick your Gmail account.
2. You see **"Google hasn't verified this app"**. Click **Continue**.
   (On some screens: click **Advanced**, then **Go to PDF Helper (unsafe)**.)
3. Tick **Send email on your behalf** if it isn't ticked, then
   **Continue**.
4. The email sends. The app remembers the sign-in until it is closed, or for
   about an hour. After that, pressing Send opens the Google window again:
   one click on her account and it sends.

## Good to know

- The app can only **send** mail. It can't read, delete or see her inbox.
- Nothing is stored on a server. The sign-in lives in the app's memory only.
- Gmail's limit is 25 MB per attachment. Bigger PDFs get a plain message.
- In Testing mode Google may ask her to sign in again every 7 days. That is
  normal for test apps.
- If the Google window doesn't open, Chrome may be blocking pop-ups for the
  app. Click the blocked pop-up icon in the address bar and choose
  **Always allow**.
- If she sees "Access blocked" or "not a test user", add her address under
  **Test users** (step 3.5).
