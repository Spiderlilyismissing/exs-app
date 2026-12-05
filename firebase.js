// Connects the app to your Firebase project: email sign-in and instant sync.
// It gives the app the same small data API it uses everywhere else.
const V = "10.14.1";
const CDN = `https://www.gstatic.com/firebasejs/${V}`;
const cfg = window.FIREBASE_CONFIG;
const $ = id => document.getElementById(id);

if (window.__host === "firebase") start().catch(e => {
  console.error(e);
  showAuth();
  msg("Couldn't reach the sync service. Check your connection, then reload.");
});

function showAuth() { const a = $("auth"); if (a) a.hidden = false; }
function hideAuth() { const a = $("auth"); if (a) a.hidden = true; }
function msg(t) { const m = $("aMsg"); if (m) m.textContent = t || ""; }

async function start() {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(`${CDN}/firebase-app.js`),
    import(`${CDN}/firebase-auth.js`),
    import(`${CDN}/firebase-firestore.js`),
  ]);
  const app = initializeApp(cfg);
  const auth = A.getAuth(app);
  if (window.__fbEmu) A.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  await A.setPersistence(auth, A.browserLocalPersistence);
  let fs;
  try {
    fs = F.initializeFirestore(app, {
      ignoreUndefinedProperties: true,
      localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }),
    });
  } catch {
    fs = F.initializeFirestore(app, { ignoreUndefinedProperties: true });
  }
  if (window.__fbEmu) F.connectFirestoreEmulator(fs, "127.0.0.1", 8080);

  // The app keeps private notes under data/users/{uid}/...; Firestore needs
  // paths that alternate collection/document, so those are stored under u/{uid}.
  const mapPath = (p, asDoc) => {
    const s = p.split("/").filter(Boolean);
    if (s[0] === "data" && s[1] === "users" && s[2]) {
      const rest = s.slice(3);
      if (asDoc && rest.length === 1) return ["u", s[2], "k", rest[0]].join("/");
      return ["u", s[2], ...rest].join("/");
    }
    return s.join("/");
  };
  const errCode = e => {
    const c = (e && e.code) || "";
    const out = new Error((e && e.message) || "error");
    out.code = c === "permission-denied" || c === "unauthenticated" ? "invalid_argument"
      : c === "resource-exhausted" ? "resource_exhausted"
      : /exceeds the maximum|too large/i.test(out.message) ? "quota_exceeded" : c;
    return out;
  };
  const wrapDoc = d => ({ id: d.id, exists: d.exists(), data: () => d.data() });
  const wrapSnap = s => ({
    docs: s.docs.map(wrapDoc),
    size: s.size, empty: s.empty,
    metadata: { fromCache: s.metadata.fromCache, hasPendingWrites: s.metadata.hasPendingWrites },
  });

  function collection(path, cons = []) {
    const ref = () => F.collection(fs, mapPath(path, false));
    return {
      orderBy: (f, dir) => collection(path, [...cons, F.orderBy(f, dir || "asc")]),
      limit: n => collection(path, [...cons, F.limit(n)]),
      where: (f, op, v) => collection(path, [...cons, F.where(f, op, v)]),
      onSnapshot(cb, err) {
        return F.onSnapshot(F.query(ref(), ...cons), { includeMetadataChanges: true },
          s => cb(wrapSnap(s)), e => err && err(errCode(e)));
      },
      async get() {
        try { return wrapSnap(await F.getDocs(F.query(ref(), ...cons))); } catch (e) { throw errCode(e); }
      },
      async add(rec) {
        const r = F.doc(ref());
        try { await F.setDoc(r, rec); } catch (e) { throw errCode(e); }
        return { id: r.id };
      },
    };
  }
  function doc(path) {
    const ref = () => F.doc(fs, mapPath(path, true));
    return {
      async get() { try { return wrapDoc(await F.getDoc(ref())); } catch (e) { throw errCode(e); } },
      async set(v, opts) { try { await F.setDoc(ref(), v, opts || {}); } catch (e) { throw errCode(e); } },
      async delete() { try { await F.deleteDoc(ref()); } catch (e) { throw errCode(e); } },
      onSnapshot(cb, err) {
        return F.onSnapshot(ref(), { includeMetadataChanges: true }, d => cb(wrapDoc(d)), e => err && err(errCode(e)));
      },
    };
  }

  let resolved = false;
  let allowed = true;
  const ready = u => {
    if (resolved) return;
    resolved = true;
    hideAuth();
    const db = { collection, doc };
    const user = { id: () => u.uid, email: () => u.email, can: () => allowed };
    const api = { use: async k => (k === "db" ? db : k === "user" ? user : null) };
    window.__fbResolve(api);
  };

  window.__signOut = async () => {
    try { await F.terminate(fs); await F.clearIndexedDbPersistence(fs); } catch {}
    try { await A.signOut(auth); } catch {}
    location.reload();
  };

  // ---- sign-in screen ----
  let mode = "in";
  const setMode = m => {
    mode = m;
    $("aGo").textContent = m === "up" ? "Create account" : "Sign in";
    $("aSwitch").textContent = m === "up" ? "Already have an account? Sign in" : "New here? Create an account";
    $("aPass").autocomplete = m === "up" ? "new-password" : "current-password";
    $("aSub").textContent = m === "up" ? "Make your account. Use the email that's on the app's list." : "Sign in to your private world.";
    msg("");
  };
  const verifyView = on => {
    $("aDone").hidden = false; $("aResend").hidden = false;
    $("aForm").hidden = on; $("aSwitch").hidden = on; $("aReset").hidden = on;
    $("aVerify").hidden = !on;
    if (on) $("aSub").textContent = `We sent a link to ${auth.currentUser?.email || "your email"}. Open it, then come back and tap the button.`;
  };
  const friendly = e => {
    const c = (e && e.code) || "";
    if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return "That email and password don't match.";
    if (c.includes("email-already-in-use")) return "That email already has an account. Sign in instead.";
    if (c.includes("weak-password")) return "Use a password with at least 6 characters.";
    if (c.includes("invalid-email")) return "That email doesn't look right.";
    if (c.includes("too-many-requests")) return "Too many tries. Wait a minute and try again.";
    if (c.includes("network")) return "No connection. Check your internet and try again.";
    if (c.includes("operation-not-allowed")) return "Email sign-in isn't switched on in Firebase yet (see the README).";
    return "Something went wrong. Try again.";
  };
  const busy = on => { $("aGo").disabled = on; };

  $("aSwitch").onclick = () => setMode(mode === "up" ? "in" : "up");
  $("aForm").onsubmit = async ev => {
    ev.preventDefault();
    const email = $("aEmail").value.trim(), pass = $("aPass").value;
    busy(true); msg("");
    try {
      if (mode === "up") {
        const c = await A.createUserWithEmailAndPassword(auth, email, pass);
        await A.sendEmailVerification(c.user);
      } else {
        await A.signInWithEmailAndPassword(auth, email, pass);
      }
    } catch (e) { msg(friendly(e)); }
    busy(false);
  };
  $("aReset").onclick = async () => {
    const email = $("aEmail").value.trim();
    if (!email) { msg("Type your email above first."); return; }
    try { await A.sendPasswordResetEmail(auth, email); msg("Check your email for a reset link."); }
    catch (e) { msg(friendly(e)); }
  };
  $("aResend").onclick = async () => {
    try { await A.sendEmailVerification(auth.currentUser); msg("Sent again. Check spam too."); }
    catch (e) { msg(friendly(e)); }
  };
  $("aDone").onclick = async () => {
    try { await auth.currentUser.reload(); await auth.currentUser.getIdToken(true); } catch {}
    if (auth.currentUser?.emailVerified) go(auth.currentUser);
    else msg("Not verified yet. Open the link in the email first.");
  };
  $("aOut").onclick = async () => { await A.signOut(auth); verifyView(false); setMode("in"); };

  async function go(u) {
    // Check this account is on the access list in the Firestore rules.
    try { await F.getDocFromServer(F.doc(fs, `u/${u.uid}/k/lock`)); }
    catch (e) {
      if (e && e.code === "permission-denied") allowed = false;
    }
    if (!allowed) {
      showAuth(); verifyView(true); $("aDone").hidden = true; $("aResend").hidden = true;
      $("aSub").textContent = `${u.email} isn't on this app's access list yet. Add it to the Firestore rules (see the README), then reload.`;
      return;
    }
    ready(u);
  }

  setMode("in");
  A.onAuthStateChanged(auth, u => {
    if (resolved) { if (!u) location.reload(); return; }
    if (!u) { verifyView(false); showAuth(); return; }
    if (!u.emailVerified) { showAuth(); verifyView(true); return; }
    go(u);
  });
}
