(function () {
  "use strict";

  /*
    Replace this with your Firebase project config before deploying.
    Firestore is used for realtime multiplayer room sync and Anonymous Auth is
    used to give every browser session a stable identity without a login flow.
  */
  const firebaseConfig = {
    apiKey: "AIzaSyBGMeWi0lonsCER9KA5qr0kiIuQoJK2w9k",
    authDomain: "roasting-game.firebaseapp.com",
    projectId: "roasting-game",
    storageBucket: "roasting-game.firebasestorage.app",
    messagingSenderId: "260719235983",
    appId: "1:260719235983:web:12a90d834a85d77320f1fa"
  };

  const hasRealConfig = Object.values(firebaseConfig).every((value) => value && !String(value).startsWith("YOUR_"));

  let app = null;
  let auth = null;
  let db = null;
  let enabled = false;

  async function initFirebase() {
    if (!window.firebase || !hasRealConfig) {
      console.warn("Firebase config missing. Multiplayer will stay in preview mode until config is added.");
      return { enabled: false, app: null, auth: null, db: null };
    }

    if (!firebase.apps.length) {
      app = firebase.initializeApp(firebaseConfig);
    } else {
      app = firebase.app();
    }

    auth = firebase.auth();
    db = firebase.firestore();
    db.settings({ ignoreUndefinedProperties: true });

    await auth.signInAnonymously();
    enabled = true;

    return { enabled, app, auth, db };
  }

  function serverTimestamp() {
    if (!enabled || !firebase.firestore) {
      return Date.now();
    }
    return firebase.firestore.FieldValue.serverTimestamp();
  }

  function increment(value) {
    if (!enabled || !firebase.firestore) {
      return value;
    }
    return firebase.firestore.FieldValue.increment(value);
  }

  function arrayUnion(...items) {
    if (!enabled || !firebase.firestore) {
      return items;
    }
    return firebase.firestore.FieldValue.arrayUnion(...items);
  }

  window.FirebaseService = {
    initFirebase,
    get enabled() {
      return enabled;
    },
    get app() {
      return app;
    },
    get auth() {
      return auth;
    },
    get db() {
      return db;
    },
    serverTimestamp,
    increment,
    arrayUnion
  };
})();
