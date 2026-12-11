# CE • After Hours

A mobile-first party hub for Human Bingo, live awards voting, participant profiles, and the host dashboard. Built with React, Vite, Tailwind CSS, Lucide, Firebase Authentication, and Cloud Firestore.

## Run locally

1. Install Node.js 20.19+ or 22.12+ and npm.
2. From this folder, install dependencies and start Vite:

   ```bash
   npm install
   npm run dev
   ```

3. Create `.env` from `.env.example`, fill in the Firebase web app values, and restart Vite.

The Firebase web config is public by design. Do not place service account keys, Admin SDK credentials, or other secrets in `VITE_*` values.

## Firebase project setup

1. In the [Firebase Console](https://console.firebase.google.com/), create a project. Keep it on the **Spark** no-cost plan for this client-only app. Email/password and Google sign-in are used; there are no Cloud Functions or phone authentication requirements.
2. In **Project settings → General → Your apps**, add a Web app and copy the config values into `.env`:

   ```dotenv
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your-project-id
   VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```

3. In **Authentication → Sign-in method**, enable **Email/Password** and **Google**. Set the Google support email. Under **Authentication → Settings → Authorized domains**, add `localhost` for development and the deployed Vercel or Firebase Hosting domain.
4. In **Firestore Database**, create the default database in a region near your participants. Choose production mode; the rules in this repository will define access. This app expects one Firestore database.
5. Deploy the rules before opening registration. Install the Firebase CLI, sign in, and select the project:

   ```bash
   npm install --global firebase-tools
   firebase login
   firebase use --add
   firebase deploy --only firestore:rules
   ```

6. Run the app locally and register an account. Sign in once so the profile setup screen creates your profile and Bingo card.
7. To make the first host, open **Firestore → Data → userProfiles → {your Auth UID}** and change `isAdmin` from `false` to `true`. The Auth UID is available in **Authentication → Users**. The client rules prevent participants from granting themselves admin access. Sign out and back in; the **Admin** tab will appear.
8. In Party HQ, add award categories, check the four mandatory prompts, edit the random prompt pool, and set the voting window. Default Bingo settings are used until an admin saves custom settings. New participants receive cards based on the current prompts; use **Reset all Bingo cards** to reissue new cards after prompt changes.

### What the rules protect

`firestore.rules` is part of the application, not a sample open policy. It requires an authenticated profile, reserves normalized Full Name and Alias claims atomically, keeps the `isAdmin` flag out of participant edits, couples each scan to a card update and unique participant claim, prevents self/duplicate scans, gates random prompts behind mandatory prompts, atomically locks the first blackout winner, and checks vote ownership, self-votes, category state, and closing time. Vote documents use `{categoryId}_{voterUid}` IDs so changing a nominee replaces the prior vote.

The rules use `getAfter()` to validate atomic multi-document transactions. Those rule lookups count as Firestore reads. The first-party Firestore free tier currently includes 50,000 document reads and 20,000 writes per day for the eligible database; quotas and product terms can change, so review Firebase’s [Spark plan details](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) and [Firestore pricing](https://firebase.google.com/docs/firestore/pricing) before a large event. Exceeding a Spark quota can pause that product until the quota resets.

## Deploy

### Vercel

1. Push this folder to a GitHub repository.
2. Import the repository in Vercel and set the six `VITE_FIREBASE_*` variables from `.env.example` in the project’s Environment Variables settings.
3. Use the defaults: build command `npm run build`, output directory `dist`. `vercel.json` routes app paths to the React entry point.
4. Add the Vercel domain to Firebase Authentication’s authorized domains, then redeploy.

### Firebase Hosting

1. Set `.env` for the build and run `npm run build`.
2. Run `firebase use --add` if you have not selected the project yet.
3. Deploy the static app and rules:

   ```bash
   firebase deploy --only hosting,firestore:rules
   ```

`firebase.json` publishes `dist` and rewrites browser routes to `index.html`. Add the Hosting domain to Authentication’s authorized domains.

## App behavior and data model

- **Profiles:** `userProfiles/{uid}`, `nameClaims/{normalizedName}`, and `aliasClaims/{normalizedAlias}`. Name and Alias claims are created/released in the same transaction as profile changes. Existing accounts without a profile are held at onboarding.
- **Bingo:** `bingoCards/{uid}` stores the shuffled 3×3 layout, its randomized free QR position, prompt maps, per-tile completion, and per-card scanned UID list. `scans/{scannerUid}_{tileId}` records each completed prompt; `cardPeople/{scannerUid}_{scannedUid}` prevents scanning a participant twice. `gameConfig/bingo` stores prompts and `gameState/bingo` stores the single winner/lock.
- **Voting:** `categories/{categoryId}`, `votingSettings/main`, and `votes/{categoryId}_{voterUid}`. Expired deadlines are checked against Firestore `request.time`, so changing the browser clock does not reopen voting.
- **Event defaults:** four mandatory prompts are `Head Turner (Male)`, `Head Turner (Female)`, `Life of the party`, and `Best Wrong event outfit`. A random pool of twenty icebreakers ships with the app.

Only the client SDK is needed to run this on Spark. Admin actions in the UI are permission-checked by Firestore rules; first-admin promotion is a one-time console action. The app deliberately stores no photos or uploaded media.

## Useful commands

```bash
npm run dev      # local development
npm run build    # production build
npm run preview  # preview dist locally
```
