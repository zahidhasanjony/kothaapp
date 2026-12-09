# KothaKatha

Bengali storytelling and Gemini text-to-speech studio, built with React, Vite, Express, and Firebase.

## Development

Use Node.js 22 and npm. Run `npm ci`, create `.env` with `GEMINI_API_KEY`, then run `npm run dev`.

Run `npm run lint` for the TypeScript check and `npm run build` for the production frontend. To run the production server locally, set `NODE_ENV=production` and run `npm start`.

## Vercel deployment through GitHub

Import this repository into Vercel. The committed `vercel.json` builds the Vite frontend and routes `/api/*` to the Express function. Pushes to `main` deploy to production; other branches receive previews.

1. Add `GEMINI_API_KEY` as a sensitive server environment variable in Vercel for Production (and Preview if needed). Never give it a `VITE_` prefix or commit it. Redeploy after changing environment variables.
2. In Firebase Authentication settings for `project-ba5f60e1-0567-44e1-98f`, add the production hostname to Authorized domains. Ensure Google sign-in is enabled. The app uses the existing Firebase project and Firestore database in `firebase-applet-config.json`.
3. Visit `/api/health` to check that the API is running. Sign in with Google to test story and audio generation after configuring the key and domain.

The API verifies Firebase ID-token signatures and Google sign-in claims before processing generation requests. Audio responses stream to support larger chapters. A function may run for up to 300 seconds; long scripts use the app's chapter workflow to generate and assemble audio in the browser.

The frontend can load and the health endpoint can pass before the Gemini key is configured. Full generation requires a valid Gemini key with quota, working Firebase authentication, and the existing Firestore rules deployed in the Firebase project.
