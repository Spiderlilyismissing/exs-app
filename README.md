# Exs Who Can't Stay Exs

A private app for two people. It has flashcard questions, live play-together cards, a quiz, a spin wheel, voice notes, a shared playlist, letters, date ideas, a shared story, weekly contracts and a training guide. Answers sync instantly between both phones. You can install it on a phone or laptop like a normal app.

It runs for free on two services:
- **GitHub Pages** hosts the app.
- **Firebase** (by Google) handles sign-in and instant sync.

Only the two emails you list in the rules can get in.

---

## 1. Set up Firebase (about 10 minutes)

1. Go to <https://console.firebase.google.com> and sign in with a Google account.
2. Click **Create a project** and name it, for example `exs-app`. You can turn Google Analytics off. Wait for it to finish.
3. **Turn on email sign-in.**
   - In the left menu, open **Build → Authentication** and click **Get started**.
   - On **Sign-in method**, pick **Email/Password**, switch the first toggle on, and click **Save**.
4. **Allow your GitHub address.** In **Authentication → Settings → Authorized domains**, click **Add domain** and enter `YOUR-GITHUB-USERNAME.github.io`.
5. **Create the database.**
   - In the left menu, open **Build → Firestore Database** and click **Create database**.
   - Pick a location near you, choose **Start in production mode**, and click **Create**.
6. **Set who can get in.**
   - In Firestore, open the **Rules** tab.
   - Delete what's there and paste everything from [`firestore.rules`](firestore.rules).
   - Replace `YOUR_EMAIL@example.com` and `HIS_EMAIL@example.com` with your two real emails, in lowercase.
   - Click **Publish**.
7. **Get the app's settings.**
   - Click the gear icon, then **Project settings**.
   - Under **Your apps**, click the **</>** (web) icon, give it a nickname, and click **Register app**. Leave Hosting unticked.
   - Copy the `firebaseConfig = { ... }` block it shows.
8. Open [`config.js`](config.js). Replace `null` with that block, so it reads `window.FIREBASE_CONFIG = { apiKey: "...", ... };`.

These settings aren't a password, so it's fine that they're public. The rules from step 6 decide who can read or write.

## 2. Put it on GitHub Pages

1. Push these files to a **public** repository. GitHub Pages is free for public repos, and your data stays private because it lives in Firebase.
2. In the repo, open **Settings → Pages**.
3. Under **Build and deployment**, set the source to **Deploy from a branch**. Choose branch `main` and folder `/ (root)`, then click **Save**.
4. After a minute the app is live at `https://YOUR-GITHUB-USERNAME.github.io/REPO-NAME/`.

## 3. Start using it (both of you)

1. Open the link and tap **New here? Create an account**. Use the email that's in the rules.
2. Open the verification email (check spam), tap the link, then go back and tap **I've verified my email**.
3. Pick a 4-digit PIN and your name.
4. **Install it.**
   - **iPhone:** in Safari, tap **Share → Add to Home Screen**.
   - **Android or laptop (Chrome or Edge):** tap **Install app** in the menu or address bar, or use **Me → This device → Install app**.

You stay signed in. The PIN keeps the app private if someone picks up your phone.

## Good to know

- **Free limits:** Firebase's free plan allows 50,000 reads and 20,000 writes a day. Two people won't get near that.
- **Offline:** the app still opens with no connection and syncs when you're back online.
- **Updates:** push a change to the repo and it shows up the next time the app opens while online.
- **Privacy:**
  - Closure letters, your PIN and your guide progress can only be read by you. The database rules enforce this.
  - Time capsule letters and "Where are we?" picks are hidden by the app until it's time. Someone who can read code could still find them in the database.
- **Notifications:** turn them on in **Profile → Settings**. They arrive while the app is open or running in the background. Notifications when the app is fully closed would need Firebase's paid Blaze plan and a server function, so this app doesn't use them. Anything you missed shows in **Closer → What's new**.
- **Voice notes and location:** voice notes are stored in the database (up to a minute each). Location is only shared if you tap **Share rough location**, and it's rounded to about 10 km.
- **Forgot password:** tap **Forgot password?** on the sign-in screen.
- **Someone else signs up:** they'll see a message that they're not on the list, and they can't read or save anything.

## Files

| File | What it does |
|---|---|
| `index.html` | The whole app |
| `config.js` | Your Firebase settings |
| `firebase.js` | Sign-in screen and sync |
| `firestore.rules` | Who can read and write (paste into Firebase) |
| `sw.js` | Offline support and fast loading |
| `manifest.webmanifest`, `*.png` | Makes it installable with its own icon |
