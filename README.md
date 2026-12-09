# KothaKatha

Bengali storytelling and Gemini text-to-speech studio, built with React, Vite, Express, and Firebase.

## Development

Use Node.js 22 and npm. Run `npm ci`, then `npm run dev`. Users can connect their own Gemini key in the app. Optionally set `GEMINI_API_KEY` in a local `.env` for a shared app connection.

Run `npm run lint` for the TypeScript check and `npm run build` for the production frontend. To run the production server locally, set `NODE_ENV=production` and run `npm start`.

## Vercel deployment through GitHub

Import this repository into Vercel. The committed `vercel.json` builds the Vite frontend and routes `/api/*` to the Express function. Pushes to `main` deploy to production; other branches receive previews.

1. Users can supply their personal Gemini key through **Gemini key** in the app. A server key is optional. For a shared connection, add `GEMINI_API_KEY` as a sensitive server environment variable in Vercel for Production (and Preview if needed). Never give it a `VITE_` prefix or commit it. Redeploy after changing environment variables.
2. In Firebase Authentication settings for `project-ba5f60e1-0567-44e1-98f`, add the production hostname to Authorized domains. Ensure Google sign-in is enabled. The app uses the existing Firebase project and Firestore database in `firebase-applet-config.json`.
3. Visit `/api/health` to check that the API is running. Sign in with Google, choose **Gemini key**, and paste a key from your own project to test story and audio generation. The connection check lists models without generating content.

The API verifies Firebase ID-token signatures and Google sign-in claims before processing generation requests. Audio responses stream to support larger chapters. A function may run for up to 300 seconds; long scripts use the app's chapter workflow to generate and assemble audio in the browser.

## Personal Gemini connection

The personal key stays in the current tab's memory. It is cleared on refresh, disconnect, sign-out, or a change of Google account. The app does not write it to local storage, session storage, Firestore, saved stories, audio records, or logs. Requests carry the key in `X-Gemini-API-Key` over HTTPS to the backend, which forwards it to Google and keeps clients scoped to that request. Explicit personal credentials take precedence over the optional shared app key, including when rejected. API responses disable caching, and upstream errors are sanitized.

Google sign-in authenticates the user; quota comes from the Google project linked to the Gemini key. Free-tier access and model availability depend on that project. To stay on the free tier, use a project with billing disabled. Connecting a key does not check or change Google's billing configuration or provide access to all models. Google API documentation: https://aistudio.google.com/docs/rate-limits

The frontend and health endpoint work without a key. Full generation requires a valid personal or shared Gemini key with quota, working Firebase authentication, and the existing Firestore rules deployed in the Firebase project.
