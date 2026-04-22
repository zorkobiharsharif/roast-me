(function () {
  "use strict";

  const STORAGE_KEYS = {
    settings: "roast-settings",
    playerId: "roast-player-id",
    activeRoom: "roast-active-room"
  };

  const BAD_WORDS = [
    "idiot", "stupid", "loser", "hate", "ugly", "dumb", "moron", "fool", "trash",
    "hell", "crap", "wtf", "shut up", "jerk"
  ];

  const STRICT_BAD_WORDS = [
    "idiot", "stupid", "loser", "hate", "ugly", "dumb", "moron", "fool", "trash",
    "hell", "crap", "wtf", "shut up", "jerk", "kill", "violent"
  ];

  const ANSWER_SECONDS = 30;
  const VOTE_SECONDS = 15;
  const REVEAL_SECONDS = 3;
  const RESULTS_SECONDS = 8;
  const HEARTBEAT_MS = 8000;
  const STALE_MS = 22000;
  const MAX_PLAYERS = 10;
  const TARGET_NAME_ALIASES = [
    "Rahul", "Aditi", "Priya", "Kabir", "Arjun", "Meera", "Rohan", "Sanya", "Tanya", "Dev",
    "Nisha", "Aryan", "Kunal", "Simran", "Neha", "Aarav", "Yash", "Riya", "Ananya", "Vihaan",
    "Ishita", "Zoya", "Manav", "Pihu", "Kavya", "Aman", "Rhea", "Varun", "Ankit", "Karan",
    "Nidhi", "Mohit", "Sana", "Siddharth", "Kriti", "Harsh", "Aditya", "Devansh", "Rutuja",
    "Rishabh", "Palak", "Yuvraj", "Muskaan", "Ayaan", "Sakshi", "Pranav", "Tanvi", "Rehan",
    "Adi", "Naina", "Krish", "Tia", "Myra", "Ved", "Kiara", "Reyansh", "Shanaya", "Yuvaan",
    "Riddhi", "Advik", "Ira", "Laksh", "Siya", "Ruhi", "Neil", "Pari", "Ishaan", "Samaira"
  ];
  const CUSTOM_TARGETS = [
    { name: "Saiyam", type: "male" },
    { name: "Shivi", type: "female" },
    { name: "Shreya", type: "female" },
    { name: "Shubh", type: "male" },
    { name: "Woofy", type: "dog" }
  ];

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));

  /*
    Realtime model:
    - One Firestore room document stores lobby state, players, and the current round.
    - The host advances timers; everyone else stays read-only except for their own actions.
    - Rejoin works because the local player id is persisted in localStorage.
  */
  const app = {
    settings: loadSettings(),
    firebaseEnabled: false,
    playerId: getOrCreatePlayerId(),
    authUid: "",
    roomCode: "",
    room: null,
    unsubscribeRoom: null,
    tickHandle: null,
    heartbeatHandle: null,
    soundContext: null,
    pendingJoinCode: "",
    lastRevealIndex: -1
  };

  const PROMPTS = [
    ...makePrompts("family", "easy", [
      "Describe Rahul's fashion sense using only snack names.",
      "If Aditi opened a school, what useless subject would she teach?",
      "What would make Priya late even to her own surprise party?",
      "If Kabir became a weather report, what would he warn us about?",
      "What is the one app Arjun would definitely misuse in five minutes?",
      "If Meera was a pillow quote, what weird wisdom would it say?",
      "What job would Rohan turn into accidental comedy on day one?",
      "If Sanya was a kitchen gadget, which one would be the most accurate?",
      "What would Tanya bring to a camping trip that helps nobody?",
      "If Dev had a signature dance move, what would it be called?",
      "What would Nisha's autobiography be titled after one family trip?",
      "If Aryan was a school announcement, what would it say every morning?",
      "What fruit best matches Kunal's decision-making style?",
      "If Simran became a motivational speaker, what terrible advice would she give?",
      "What would happen if Neha tried to become a detective for one day?",
      "If Aarav was a festival snack, what would his vibe be?",
      "What superhero power would Yash somehow waste immediately?",
      "If Riya started a podcast, what nonsense topic would go viral first?",
      "What board game feels exactly like hanging out with Ananya?",
      "If Vihaan became a ringtone, what would everyone call it?",
      "What kind of dramatic text would Ishita send after losing her charger?",
      "If Zoya was a life hack video, what hack would absolutely fail?",
      "What would happen if Manav tried to host a fancy dinner?",
      "If Pihu were a classroom excuse, which one would fit best?",
      "What animal would secretly judge everyone like Kavya does?"
    ]),
    ...makePrompts("savage", "hard", [
      "Describe Aman's fashion sense like a brutally honest Myntra review.",
      "If Rhea was a college startup pitch, why would even Shark Tank say no?",
      "What would Varun's own barber whisper after seeing this haircut choice?",
      "If Ankit became a life coach, what would expose him in the first 8 minutes?",
      "What's the one Olympic event Karan could lose while giving attitude?",
      "If Nidhi came with a warning label, what would be written in bold caps?",
      "What would happen if Mohit tried to become a LinkedIn motivation bro?",
      "If Sana was a group project, what fake contribution would she keep repeating?",
      "What job would Siddharth fail so fast even HR would start roasting?",
      "If Kriti was a brand slogan, what line would accidentally reveal too much?",
      "Describe Harsh's confidence like it's a scam app with 2-star ratings.",
      "What petty thing would start Tanya's villain origin story in college?",
      "If Aditya opened a cafe near campus, what savage review goes viral first?",
      "What tiny inconvenience makes Isha act like the universe is targeting her?",
      "If Devansh was a bug in a phone update, what useless feature would break?",
      "What headline appears when Rutuja tries too hard to look mysterious?",
      "If Rishabh ran for class rep, what fake promise would fool exactly nobody?",
      "What would happen if Palak became strict monitor for just one lecture?",
      "If Yuvraj were campus Wi-Fi, why would nobody depend on him?",
      "What fake talent would Muskaan proudly put on her resume anyway?",
      "Describe Ayaan's vibe as if it were expired canteen mayonnaise.",
      "If Sakshi was a plot twist, why would everyone say 'be serious yaar'?",
      "What would happen if Pranav flirted using startup and finance words only?",
      "If Tanvi became a reality show judge, what would she roast in episode one?",
      "What job would expose Rehan's overconfidence before lunch break?",
      "If Rahul gave a TED Talk, what topic would prove he should've stayed silent?",
      "What would Neha's enemies call her after one dramatic class presentation?",
      "If Kabir became a podcast host, what would make listeners close the app instantly?",
      "What line would Meera say right before making the worst decision available?",
      "If Arjun was an exam question, why would everyone skip him on purpose?"
    ]),
    ...makePrompts("cousins", "morefunny", [
      "Which cousin would get roasted first in a shaadi dance battle, and why?",
      "Who is the family complaint box, and what do they complain about most?",
      "Which cousin has the most irritating talent in the whole group?",
      "Who is the official family feku, and what lie do they tell with full confidence?",
      "Which cousin acts like the beauty queen of every family function?",
      "Which family function job is one cousin guaranteed to mess up every time?",
      "If one cousin hid all the snacks, what dramatic punishment should the family give?",
      "Which cousin borrows your charger, your hoodie, and your peace together?",
      "If one cousin became dadi's favorite for one day, what suspicious miracle happened?",
      "Who should never be put in charge of family selfies?",
      "If one cousin got a microphone at dinner, what chaos would start first?",
      "Which cousin would ruin a dish even with full instructions from nani?",
      "If one cousin became captain of the cousins group, what useless rule would come first?",
      "Which cousin tries hardest to act mature in front of elders and fails immediately?",
      "If the cousins made a reality show, who would be the main character and why?",
      "Which cousin would get exposed first during antakshari?",
      "If one cousin got caught gossiping, what excuse would flop instantly?",
      "Who should never be allowed to guard the dessert table for the whole family?",
      "If one cousin started family drama using only emojis, which emojis would appear first?",
      "Which cousin gives side-eye like they personally pay everyone's bills?",
      "If one cousin had a complaint box, what would be written in it every day?",
      "Who is the most feku cousin, and what fake story would they repeat forever?",
      "Which cousin acts beautiful first, helpful never?",
      "If one cousin had to keep a family secret, how fast would it leak?",
      "Which cousin would turn an old baby photo into blackmail first?",
      "Who acts rich after buying one iced coffee?",
      "Which cousin would try hardest to become the mature one and still fail?",
      "If one cousin hosted cousins game night, what rule would start the first fight?",
      "Which cousin treats a simple grocery run like a Bollywood mission scene?",
      "Who would try hardest to impress all the aunties and still mess it up?"
    ]),
    ...makePrompts("cousins", "hard", [
      "Which cousin acts like the family complaint box but creates the most problems?",
      "Which cousin gets irritated fastest over the tiniest thing?",
      "If one cousin became head of family discipline, what unfair rule would they invent?",
      "Who is pure feku energy, and what fake flex would they say next?",
      "Which cousin tries to act innocent after gossiping and still gets exposed?",
      "Which cousin behaves like the beauty queen of the house with zero reason?",
      "If one cousin got a one-star customer review from the family, what would it say?",
      "Who should never get control of the wedding playlist for even five minutes?",
      "Which cousin acts busiest while doing absolutely nothing useful?",
      "If one cousin became the family spokesperson, what embarrassing line would they say first?",
      "Which cousin starts drama and then watches it like a Netflix series?",
      "Who should never be trusted to guard the gift table?",
      "Which cousin gives advice like a life coach but lives like total chaos?",
      "If one cousin made a grand entry at a family function, what would ruin it in ten seconds?",
      "Which cousin acts the most sanskari in front of elders and the most unhinged in the cousins chat?",
      "If one cousin wrote their own intro, what fake achievement would be included?",
      "Which cousin gets irritated when life does not follow their personal script?",
      "If one cousin became head of family gossip, what breaking news would they push first?",
      "Which cousin acts like the main character every time someone opens a camera?",
      "If one cousin had a complaint box, what petty issue would fill page one?"
    ]),
    ...makePrompts("cousins", "easy", [
      "Which cousin gets irritated over the smallest things?",
      "If one cousin had a complaint box, what would always be inside?",
      "Which cousin is the cutest drama machine in the family?",
      "If one cousin tried to look extra beautiful for a normal dinner, what happens?",
      "Who is the sweetest feku in the cousins group?",
      "If one cousin had to organize all the cousins, what funny mistake happens first?",
      "Which cousin gives the funniest reactions at family functions?",
      "If one cousin tried to stay serious for one full hour, what ruins it?",
      "Who is most likely to start laughing at the wrong time?",
      "If one cousin became in charge of dessert, what would the family worry about?",
      "Which cousin acts the most innocent after clearly doing the mischief?",
      "If one cousin had a personal fan club in the family, what would it be called?",
      "Which cousin treats every small issue like breaking news?",
      "If one cousin had a beauty pageant speech, what line would they say?",
      "Which cousin could turn simple chai time into a full event?"
    ]),
    ...makePrompts("hinglish", "morefunny", [
      "Agar Rahul ek vegetable hota, toh uski vibe kaunsi flop sabzi jaisi hoti?",
      "Neha ka fashion itna confusing hai ki uska weather app bhi resign kar de, kyun?",
      "Agar Aman internship join kare, pehle din ka sabse embarrassing disaster kya hoga?",
      "Priya ko motivational speaker bana do, uski sabse fake line kya hogi?",
      "Kabir ka attitude kis 3 percent battery wale phone jaisa lagta hai?",
      "Agar Meera ek WhatsApp forward hoti, kis type ka cringe message hoti?",
      "Rohan ko cooking reel bana do, sabse pehle kya jalta aur kaun ro deta?",
      "Agar Sanya ek tuition teacher hoti, students attendance kyun chhod dete?",
      "Tanya ka secret talent kya hai jo sirf problems create karta hai?",
      "Agar Dev fest ka DJ hota, dance floor pe kaunsa public apology moment hota?",
      "Aarav ko detective bana do, woh sabse bekar cheez ko clue kyun samjhega?",
      "Riya agar ek app hoti, uski most annoying notification kya hoti?",
      "Ananya ka laziness level kis OTT account sharing scheme jaisa hai?",
      "Vihaan startup pitch mein sabse fake English line kya bolega?",
      "Ishita agar exam excuse hoti, teachers seedha hasna kyun start kar dete?",
      "Zoya ka drama level kis daily soap ko bhi bol de 'thoda chill kar'?",
      "Manav ko gym trainer bana do, pehla advice kitna useless hoga?",
      "Pihu agar airport announcement hoti, pura crowd kis baat pe confuse hota?",
      "Kavya ko politician bana do, sabse random promise kya nikal ke aayega?",
      "Yash agar meme template hota, uska caption kitna beizzati bhara hota?",
      "Sakshi ka confidence kis shopping app ke fake 90 percent off jaisa hai?",
      "Aditya ko chef bana do, plate pe kaunsa cursed combo serve karega?",
      "Muskaan judge hoti toh sabko kis cheez pe bina reason roast karti?",
      "Ayaan ko alien samjha jaaye toh sabse pakka evidence kya milega?",
      "Tanvi ka excuse generator kitna dangerous national asset hai?",
      "Agar Neha viva dene baithe, pehli line mein hi teacher ka trust kaise tod degi?",
      "Rahul agar campus influencer bane, kaunsa reel dekh ke sab block kar denge?",
      "Kabir ka confidence aur marks ka rishta itna toxic kyun hai?",
      "Agar Meera placement prep reel banaye, sabse zyada fake part kya hoga?",
      "Priya agar hostel warden hoti, kaunsa rule sabko hasa deta?"
    ]),
    ...makePrompts("family", "morefunny", [
      "If Rahul was a family group notification, what would everyone mute instantly?",
      "What would happen if Priya ran the remote control dictatorship at home?",
      "If Aman had to explain Wi-Fi to nani, where does the story go wrong?",
      "What snack would disappear mysteriously whenever Rhea enters the room?",
      "If Arjun became the official wedding coordinator, what collapses first?",
      "What would happen if Neha tried to whisper but in full dramatic mode?",
      "If Kabir made a tutorial on being lazy efficiently, what's lesson one?",
      "What excuse would Meera use after forgetting the same thing three times?",
      "If Rohan had to babysit everyone's secrets, what leaks in ten minutes?",
      "What would happen if Sanya pretended to know directions on a road trip?",
      "If Tanya's mood swings were a playlist, what genre wins?",
      "Which harmless task would Dev somehow turn into a family legend?",
      "If Nisha got one chance to impress the whole family, what tiny thing ruins it?",
      "What would happen if Aryan claimed he can fix anything in the house?",
      "If Simran was a family tradition, what chaotic tradition would it be?",
      "What line does Yash say before making the worst possible choice?",
      "If Ishita became queen of excuses, what would her crown say?",
      "What would happen if Pihu tried to act mysterious during dinner?",
      "If Kavya was a shopping cart, what unnecessary item always appears?",
      "What would happen if Manav made a serious speech but forgot the point?",
      "If Aarav were a doorbell, what vibe would he have at 7 AM?",
      "What is Zoya's hidden superpower that helps in absolutely no situation?",
      "If Riya started family gossip news, what segment goes most viral?",
      "What would happen if Ananya was made in charge of being responsible?",
      "If Vihaan became head chef for breakfast, what suspicious dish appears?"
    ]),
    ...makePrompts("savage", "morefunny", [
      "If Rahul's aura was a software bug, what would users rage about first?",
      "What line would a brutally honest mirror say to Aman before class?",
      "If Priya launched a masterclass, what skill would prove she is wildly unqualified?",
      "What would Rohan's villain monologue reveal about his hilariously tiny priorities?",
      "If Nisha was a loading bar, why would nobody believe the percentage?",
      "What product would Meera endorse that perfectly matches bad decisions and louder confidence?",
      "If Kabir became an app update, what random new issue would he unlock?",
      "What would Tanya's fan club be called, and why does it sound made up on the spot?",
      "If Dev got a documentary, what embarrassing Netflix title fits too perfectly?",
      "What would happen if Arjun tried acting unbothered for a full day on campus?",
      "If Sanya was a customer support reply, why would everyone want a real human?",
      "What would Neha's fake luxury brand be called if it was all attitude no quality?",
      "If Aditya was a group chat rule, which one would everybody ignore instantly?",
      "What would happen if Muskaan tried to win an argument using only confidence and zero facts?",
      "If Ayaan became a social media trend, how many days before it turns cringe?",
      "What would Yash get cancelled for in the softest, dumbest scandal ever?",
      "If Sakshi ran a kingdom, what ridiculous law starts the rebellion by lunch?",
      "What would happen if Tanvi tried to act mature with absolutely no audience?",
      "If Rishabh was a browser tab, why is he still open with no real purpose?",
      "What headline would expose Palak's fake productivity routine in one sentence?",
      "If Siddharth were a shortcut, what important step would he definitely skip?",
      "What would happen if Kriti tried to rebrand chaos as elegance and everyone saw through it?",
      "If Varun sold confidence in bottles, what weird side effect would buyers get?",
      "What would happen if Harsh joined a silent retreat with his ego still active?",
      "If Sana was a dramatic pause, why would it feel extra unnecessary?",
      "If Rahul started a podcast called 'Real Talk', what fake wisdom would fill episode one?",
      "What would Neha be like as a campus rumor that somehow gets worse every hour?",
      "If Kabir's personality was a Canva template, what overused aesthetic would it be?",
      "What would happen if Meera tried to act low-key after doing the absolute most?",
      "If Arjun became a motivational reel, what line would instantly become a cringe meme?"
    ])
  ];

  const screenIds = [
    "screen-splash",
    "screen-home",
    "screen-create",
    "screen-join",
    "screen-lobby",
    "screen-gameplay",
    "screen-reveal",
    "screen-voting",
    "screen-results",
    "screen-final",
    "screen-settings"
  ];

  document.addEventListener("DOMContentLoaded", init);

  async function init() {
    bindEvents();
    applySettings();
    fillSavedNameInputs();
    renderDailyPrompt();
    updateCreatePreview();
    setTimeout(() => setScreen("screen-home"), 1100);

    try {
      const result = await window.FirebaseService.initFirebase();
      app.firebaseEnabled = result.enabled;
      app.authUid = result.auth?.currentUser?.uid || "";
      if (app.firebaseEnabled) {
        showToast("Firebase connected. Realtime multiplayer is ready.");
        await resumeLastRoom();
      } else {
        showToast("Add Firebase config in firebase-config.js to enable online rooms.");
      }
    } catch (error) {
      console.error(error);
      showToast("Firebase setup failed. Check your config and Firestore rules.");
    }
  }

  function bindEvents() {
    document.body.addEventListener("click", handleActionClicks);
    $("#createRoomForm").addEventListener("submit", onCreateRoom);
    $("#joinRoomForm").addEventListener("submit", onJoinRoom);
    $("#quickJoinForm").addEventListener("submit", onQuickJoin);
    $("#readyBtn").addEventListener("click", toggleReady);
    $("#startGameBtn").addEventListener("click", startGame);
    $("#continueBtn").addEventListener("click", continueFromResults);
    $("#answerForm").addEventListener("submit", submitAnswer);
    $("#answerInput").addEventListener("input", () => {
      $("#answerCount").textContent = `${$("#answerInput").value.length} / 160`;
    });
    $("#customQuestionForm").addEventListener("submit", submitCustomQuestion);
    $("#customQuestionInput").addEventListener("input", () => {
      $("#customQuestionCount").textContent = `${$("#customQuestionInput").value.length} / 140`;
    });
    $("#shareRoomBtn").addEventListener("click", shareRoomCode);
    $("#copyRoomBtn").addEventListener("click", copyRoomCode);
    $("#shareResultsBtn").addEventListener("click", shareResults);
    $("#screenshotBtn").addEventListener("click", downloadResultsCard);
    $("#soundToggle").addEventListener("click", toggleSound);
    $("#themeToggle").addEventListener("click", toggleTheme);
    $("#saveSettingsBtn").addEventListener("click", saveProfileSettings);
    $("#roomModeSelect").addEventListener("change", updateCreatePreview);
    $("#difficultySelect").addEventListener("change", updateCreatePreview);
    $("#roundCountSelect").addEventListener("change", updateCreatePreview);
    $$(".emoji-btn").forEach((button) => {
      button.addEventListener("click", () => addLocalReaction(button.dataset.reaction));
    });
    window.addEventListener("beforeunload", markPlayerDisconnected);
  }

  function handleActionClicks(event) {
    const actionEl = event.target.closest("[data-action]");
    if (!actionEl) {
      const kickBtn = event.target.closest("[data-kick-id]");
      if (kickBtn) {
        kickPlayer(kickBtn.dataset.kickId);
      }
      const voteBtn = event.target.closest("[data-vote-id]");
      if (voteBtn) {
        voteForAnswer(voteBtn.dataset.voteId);
      }
      const reportBtn = event.target.closest("[data-report-id]");
      if (reportBtn) {
        reportAnswer(reportBtn.dataset.reportId);
      }
      return;
    }

    const action = actionEl.dataset.action;
    if (action === "go-home") {
      leaveRoomViewOnly();
      setScreen("screen-home");
    } else if (action === "open-create") {
      setScreen("screen-create");
    } else if (action === "open-join") {
      setScreen("screen-join");
    } else if (action === "open-settings") {
      fillSavedNameInputs();
      setScreen("screen-settings");
    }
  }

  function makePrompts(mode, difficulty, texts) {
    return texts.map((text, index) => ({
      id: `${mode}-${difficulty}-${index + 1}`,
      mode,
      difficulty,
      text
    }));
  }

  function loadSettings() {
    const fallback = { theme: "dark", sound: "on", name: "" };
    try {
      return { ...fallback, ...JSON.parse(localStorage.getItem(STORAGE_KEYS.settings) || "{}") };
    } catch {
      return fallback;
    }
  }

  function persistSettings() {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(app.settings));
  }

  function getOrCreatePlayerId() {
    let id = localStorage.getItem(STORAGE_KEYS.playerId);
    if (!id) {
      id = `p_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(STORAGE_KEYS.playerId, id);
    }
    return id;
  }

  function fillSavedNameInputs() {
    $("#hostNameInput").value = app.settings.name || "";
    $("#nicknameInput").value = app.settings.name || "";
    $("#savedNameInput").value = app.settings.name || "";
    $("#themeSelect").value = app.settings.theme;
    $("#soundSelect").value = app.settings.sound;
  }

  function applySettings() {
    document.body.dataset.theme = app.settings.theme;
    $("#themeToggle .icon-pill__emoji").textContent = app.settings.theme === "dark" ? "🌙" : "☀️";
    $("#themeToggle .icon-pill__text").textContent = app.settings.theme === "dark" ? "Dark" : "Light";
    $("#soundToggle .icon-pill__emoji").textContent = app.settings.sound === "on" ? "🔊" : "🔇";
    $("#soundToggle .icon-pill__text").textContent = app.settings.sound === "on" ? "Sound" : "Muted";
  }

  function renderDailyPrompt() {
    const todayIndex = Math.abs(hashCode(new Date().toISOString().slice(0, 10))) % PROMPTS.length;
    $("#dailyPromptText").textContent = PROMPTS[todayIndex].text;
  }

  function updateCreatePreview() {
    const mode = $("#roomModeSelect")?.value || "family";
    const difficulty = $("#difficultySelect")?.value || "morefunny";
    const rounds = $("#roundCountSelect")?.value || "5";
    const title = `${humanize(mode)} • ${humanize(difficulty)}`;
    const textMap = {
      "family:easy": "Softer jokes, cleaner energy, and easy laughs for mixed groups.",
      "family:hard": "Still clean, but sharper and more college-style roast prompts.",
      "family:morefunny": "Clean-ish chaos with louder setups and bigger punchlines.",
      "savage:easy": "Savage flavor, but still warm enough for casual rooms.",
      "savage:hard": "Sharper roasts, stronger punchlines, and a more competitive vibe.",
      "savage:morefunny": "Maximum meme-chaos with savage twists and viral-style absurdity.",
      "cousins:easy": "Light family teasing and cousin energy without going too far.",
      "cousins:hard": "More personal cousin chaos with sharper family-function jokes.",
      "cousins:morefunny": "Wedding-level drama, group-chat energy, and pure cousin nonsense.",
      "hinglish:easy": "Easy Hinglish jokes that feel playful and easy to answer.",
      "hinglish:hard": "Sharper Hinglish roasts with college-banter energy.",
      "hinglish:morefunny": "Chaotic English + Hinglish meme lines with maximum replay value."
    };
    $("#createPreviewTitle").textContent = `${title} • ${rounds} Rounds`;
    $("#createPreviewText").textContent = textMap[`${mode}:${difficulty}`] || "Fast, funny rounds with anonymous roasting and live voting.";
  }

  function hashCode(value) {
    let hash = 0;
    for (let i = 0; i < value.length; i += 1) {
      hash = (hash << 5) - hash + value.charCodeAt(i);
      hash |= 0;
    }
    return hash;
  }

  function setScreen(screenId) {
    screenIds.forEach((id) => {
      document.getElementById(id).classList.toggle("screen--active", id === screenId);
    });
    updateNav(screenId);
  }

  function updateNav(screenId) {
    const mapping = {
      "screen-home": "go-home",
      "screen-create": "open-create",
      "screen-join": "open-join",
      "screen-settings": "open-settings"
    };
    $$(".nav-btn").forEach((button) => {
      button.classList.toggle("nav-btn--active", button.dataset.action === mapping[screenId]);
    });
  }

  function showToast(message) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    $("#toastStack").appendChild(toast);
    setTimeout(() => toast.remove(), 2800);
  }

  function normalizeName(value) {
    return (value || "").replace(/\s+/g, " ").trim().slice(0, 18);
  }

  function normalizeRoomCode(value) {
    return String(value || "").replace(/\D/g, "").slice(0, 6);
  }

  async function onCreateRoom(event) {
    event.preventDefault();
    const hostName = normalizeName($("#hostNameInput").value || app.settings.name || "Host");
    if (!hostName) {
      showToast("Add a host name first.");
      return;
    }
    if (!app.firebaseEnabled) {
      showToast("Add your Firebase config first. Static UI is ready, multiplayer needs Firestore.");
      return;
    }

    app.settings.name = hostName;
    persistSettings();
    fillSavedNameInputs();

    const roomCode = await createUniqueRoomCode();
    const now = Date.now();
    const room = {
      code: roomCode,
      createdAt: now,
      updatedAt: now,
      hostId: app.playerId,
      status: "lobby",
      phase: "lobby",
      roundNumber: 0,
      promptHistory: [],
      lastWinnerId: "",
      settings: {
        rounds: Number($("#roundCountSelect").value),
        mode: $("#roomModeSelect").value,
        difficulty: $("#difficultySelect").value,
        answerSeconds: ANSWER_SECONDS,
        voteSeconds: VOTE_SECONDS,
        revealSeconds: REVEAL_SECONDS
      },
      players: {
        [app.playerId]: createPlayerState(hostName, true)
      },
      currentRound: null,
      roundHistory: [],
      reports: {}
    };

    await getRoomRef(roomCode).set(room);
    localStorage.setItem(STORAGE_KEYS.activeRoom, roomCode);
    app.roomCode = roomCode;
    subscribeToRoom(roomCode);
    showToast(`Room ${roomCode} is live.`);
    playSound("success");
  }

  async function onJoinRoom(event) {
    event.preventDefault();
    const code = normalizeRoomCode($("#roomCodeInput").value);
    const nickname = normalizeName($("#nicknameInput").value || app.settings.name || "Player");
    if (!code || code.length !== 6) {
      showToast("Enter a valid 6-digit room code.");
      return;
    }
    if (!nickname) {
      showToast("Enter your nickname.");
      return;
    }
    await joinRoom(code, nickname);
  }

  async function onQuickJoin(event) {
    event.preventDefault();
    $("#roomCodeInput").value = normalizeRoomCode($("#quickJoinCode").value);
    $("#nicknameInput").value = app.settings.name || "";
    setScreen("screen-join");
  }

  function createPlayerState(name, isHost) {
    return {
      id: app.playerId,
      authUid: app.authUid || "",
      name,
      score: 0,
      streak: 0,
      badges: [],
      ready: isHost,
      kicked: false,
      connected: true,
      joinedAt: Date.now(),
      lastSeen: Date.now(),
      isHost
    };
  }

  async function joinRoom(code, nickname) {
    if (!app.firebaseEnabled) {
      showToast("Firebase config is required for online joining.");
      return;
    }

    const roomRef = getRoomRef(code);
    const snapshot = await roomRef.get();
    if (!snapshot.exists) {
      showToast("Room not found.");
      return;
    }

    const room = snapshot.data();
    const players = getPlayers(room);
    const existingSelf = room.players?.[app.playerId];
    const activeCount = players.filter((player) => !player.kicked).length;
    const locked = room.phase !== "lobby" && !existingSelf;

    if (locked) {
      showToast("Game already started. Rejoin only works for players already in the room.");
      return;
    }
    if (!existingSelf && activeCount >= MAX_PLAYERS) {
      showToast("Room is full.");
      return;
    }

    app.settings.name = nickname;
    persistSettings();

    await roomRef.update({
      [`players.${app.playerId}`]: {
        ...(existingSelf || {}),
        id: app.playerId,
        authUid: app.authUid || "",
        name: nickname,
        score: existingSelf?.score || 0,
        streak: existingSelf?.streak || 0,
        badges: existingSelf?.badges || [],
        ready: existingSelf?.ready || false,
        kicked: false,
        connected: true,
        joinedAt: existingSelf?.joinedAt || Date.now(),
        lastSeen: Date.now(),
        isHost: room.hostId === app.playerId
      },
      updatedAt: Date.now()
    });

    localStorage.setItem(STORAGE_KEYS.activeRoom, code);
    app.roomCode = code;
    subscribeToRoom(code);
    playSound("join");
  }

  async function resumeLastRoom() {
    const code = localStorage.getItem(STORAGE_KEYS.activeRoom);
    if (!code) {
      return;
    }

    const snapshot = await getRoomRef(code).get();
    if (!snapshot.exists) {
      localStorage.removeItem(STORAGE_KEYS.activeRoom);
      return;
    }

    const room = snapshot.data();
    const existingSelf = room.players?.[app.playerId];
    if (!existingSelf || existingSelf.kicked) {
      localStorage.removeItem(STORAGE_KEYS.activeRoom);
      return;
    }

    await getRoomRef(code).update({
      [`players.${app.playerId}.connected`]: true,
      [`players.${app.playerId}.lastSeen`]: Date.now(),
      updatedAt: Date.now()
    });

    app.roomCode = code;
    subscribeToRoom(code);
    showToast(`Rejoined room ${code}.`);
  }

  function getRoomRef(code) {
    return window.FirebaseService.db.collection("rooms").doc(code);
  }

  async function createUniqueRoomCode() {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      const snapshot = await getRoomRef(code).get();
      if (!snapshot.exists) {
        return code;
      }
    }
    throw new Error("Could not generate a unique room code.");
  }

  function subscribeToRoom(code) {
    stopRoomListeners();
    app.unsubscribeRoom = getRoomRef(code).onSnapshot(async (snapshot) => {
      if (!snapshot.exists) {
        showToast("Room closed.");
        leaveRoomViewOnly();
        setScreen("screen-home");
        return;
      }

      const previousRevealIndex = app.room?.currentRound?.revealIndex ?? -1;
      const room = snapshot.data();
      app.room = room;
      app.roomCode = room.code;
      localStorage.setItem(STORAGE_KEYS.activeRoom, room.code);

      const me = room.players?.[app.playerId];
      if (!me || me.kicked) {
        showToast("You were removed from the room.");
        leaveRoomViewOnly();
        setScreen("screen-home");
        return;
      }

      if (room.phase !== "reveal") {
        app.lastRevealIndex = -1;
      } else {
        app.lastRevealIndex = previousRevealIndex;
      }
      syncRoomUI();
      ensureHeartbeat();
      await maybeRepairPresence(room);
    }, (error) => {
      console.error(error);
      showToast("Realtime sync lost. Check your connection.");
    });
  }

  function stopRoomListeners() {
    if (app.unsubscribeRoom) {
      app.unsubscribeRoom();
      app.unsubscribeRoom = null;
    }
    clearInterval(app.tickHandle);
    clearInterval(app.heartbeatHandle);
    app.tickHandle = null;
    app.heartbeatHandle = null;
  }

  function leaveRoomViewOnly() {
    stopRoomListeners();
    app.room = null;
    app.roomCode = "";
    app.lastRevealIndex = -1;
    localStorage.removeItem(STORAGE_KEYS.activeRoom);
  }

  function getPlayers(room = app.room) {
    return Object.values(room?.players || {}).filter((player) => !player.kicked);
  }

  function getMe(room = app.room) {
    return room?.players?.[app.playerId] || null;
  }

  function isHost(room = app.room) {
    return room?.hostId === app.playerId;
  }

  function syncRoomUI() {
    if (!app.room) {
      return;
    }

    renderLobbyMeta();
    renderPlayers();
    renderPhase();
    ensureTicking();
  }

  function renderLobbyMeta() {
    const room = app.room;
    $("#roomCodeLabel").textContent = room.code;
    $("#hostNameLabel").textContent = room.players?.[room.hostId]?.name || "Unknown";
    $("#roundsLabel").textContent = `${room.settings.rounds}`;
    $("#modeLabel").textContent = humanize(room.settings.mode);
    $("#difficultyLabel").textContent = humanize(room.settings.difficulty);
  }

  function renderPlayers() {
    const room = app.room;
    const wrapper = $("#lobbyPlayers");
    wrapper.innerHTML = "";
    const players = getPlayers(room).sort((a, b) => a.joinedAt - b.joinedAt);
    const template = $("#playerCardTemplate");

    players.forEach((player) => {
      const node = template.content.firstElementChild.cloneNode(true);
      node.querySelector(".player-card__name").textContent = player.name;
      node.querySelector(".player-card__ready").textContent = player.connected
        ? (player.ready ? "Ready" : "Waiting")
        : "Reconnecting...";
      node.classList.toggle("is-host", room.hostId === player.id);
      node.classList.toggle("is-ready", player.ready);
      const kickButton = node.querySelector(".player-card__kick");
      if (isHost() && player.id !== app.playerId && room.phase === "lobby") {
        node.classList.add("can-kick");
        kickButton.dataset.kickId = player.id;
      }
      wrapper.appendChild(node);
    });

    const allReady = players.length > 1 && players.every((player) => player.ready || !player.connected);
    $("#startGameBtn").disabled = !isHost(room) || players.length < 2;
    $("#startGameBtn").classList.toggle("is-hidden", room.phase !== "lobby");
    $("#readyBtn").classList.toggle("is-hidden", room.phase !== "lobby");
    $("#readyBtn").textContent = getMe(room)?.ready ? "Ready ✓" : "Ready";
    $("#lobbyHint").textContent = allReady
      ? "The squad is locked in. Host can start anytime."
      : `Players online: ${players.length}/${MAX_PLAYERS}`;
  }

  function renderPhase() {
    const room = app.room;
    const phase = room.phase;

    if (phase === "lobby") {
      setScreen("screen-lobby");
      return;
    }
    if (phase === "answer") {
      renderAnswerPhase();
      setScreen("screen-gameplay");
      return;
    }
    if (phase === "reveal") {
      renderRevealPhase();
      setScreen("screen-reveal");
      return;
    }
    if (phase === "vote") {
      renderVotePhase();
      setScreen("screen-voting");
      return;
    }
    if (phase === "results") {
      renderResultsPhase();
      setScreen("screen-results");
      return;
    }
    if (phase === "final") {
      renderFinalPhase();
      setScreen("screen-final");
    }
  }

  function renderAnswerPhase() {
    const room = app.room;
    const round = room.currentRound;
    const targetName = room.players?.[round.targetId]?.name || "Mystery Target";
    const existingAnswer = round.answers?.[app.playerId]?.text || "";
    const mySubmittedAnswer = Boolean(round.answers?.[app.playerId]);
    const hasAnyAnswers = Object.keys(round.answers || {}).length > 0;
    const canAskCustomQuestion = round.targetId === app.playerId && !round.customPromptLocked && !hasAnyAnswers;
    $("#roundNumberLabel").textContent = room.roundNumber;
    $("#roundTotalLabel").textContent = room.settings.rounds;
    $("#targetNameLabel").textContent = targetName;
    $("#promptText").textContent = personalizePrompt(round.prompt, targetName);
    $("#answerInput").value = existingAnswer;
    $("#answerCount").textContent = `${existingAnswer.length} / 160`;
    $("#answerInput").disabled = mySubmittedAnswer;
    $("#submitAnswerBtn").disabled = mySubmittedAnswer;
    $("#submitAnswerBtn").textContent = mySubmittedAnswer ? "Answer Locked" : "Submit Roast";
    $("#answerForm").classList.toggle("is-locked", mySubmittedAnswer);
    $("#customQuestionForm").classList.toggle("is-hidden", !canAskCustomQuestion);
    $("#customQuestionInput").disabled = !canAskCustomQuestion;
    if (canAskCustomQuestion) {
      $("#customQuestionInput").value = "";
      $("#customQuestionCount").textContent = "0 / 140";
    }
  }

  function renderRevealPhase() {
    const room = app.room;
    const round = room.currentRound || {};
    const answers = getRoundAnswers(round);
    const revealIndex = Math.min(round.revealIndex || 0, Math.max(answers.length - 1, 0));
    const currentAnswer = answers[revealIndex];
    $("#revealAnswerText").textContent = currentAnswer?.safeText || "The room is warming up...";
    if (revealIndex !== app.lastRevealIndex) {
      addLocalReaction("😂");
      app.lastRevealIndex = revealIndex;
    }
  }

  function renderVotePhase() {
    const room = app.room;
    const round = room.currentRound || {};
    const answers = getRoundAnswers(round);
    const selectedVote = round.votes?.[app.playerId] || "";
    const template = $("#voteCardTemplate");
    const wrapper = $("#voteList");
    wrapper.innerHTML = "";

    answers.forEach((answer) => {
      const card = template.content.firstElementChild.cloneNode(true);
      card.querySelector(".vote-card__text").textContent = answer.safeText;
      const voteButton = card.querySelector(".vote-card__vote");
      const reportButton = card.querySelector(".vote-card__report");
      voteButton.dataset.voteId = answer.authorId;
      reportButton.dataset.reportId = answer.authorId;
      card.classList.toggle("vote-card--selected", selectedVote === answer.authorId);
      if (answer.authorId === app.playerId) {
        card.classList.add("vote-card--disabled");
        voteButton.textContent = "Your answer";
      }
      wrapper.appendChild(card);
    });
  }

  function renderResultsPhase() {
    const players = getSortedPlayersByScore();
    $("#roundLeaderboard").innerHTML = players.map(renderLeaderboardRow).join("");
    const lastWinner = app.room.players?.[app.room.lastWinnerId];
    $("#streakBadge").textContent = lastWinner
      ? `${lastWinner.name} is on a ${Math.max(1, lastWinner.streak)}x roast streak`
      : "No streak yet";
    $("#continueBtn").classList.toggle("is-hidden", !isHost());
  }

  function renderFinalPhase() {
    const players = getSortedPlayersByScore();
    const winner = players[0];
    if (!winner) {
      return;
    }
    $("#winnerLabel").textContent = winner.name;
    $("#winnerSummary").textContent = `${winner.score} points. Crowned funniest in the room.`;
    $("#finalLeaderboard").innerHTML = players.map(renderLeaderboardRow).join("");
    if (window.confetti) {
      confetti({ particleCount: 110, spread: 72, origin: { y: 0.62 } });
    }
  }

  function renderLeaderboardRow(player, index) {
    const crown = index === 0 ? " 👑" : "";
    const streak = player.streak > 1 ? ` • ${player.streak}x streak` : "";
    return `
      <article class="leaderboard__item">
        <div class="leaderboard__rank">${index + 1}</div>
        <div>
          <strong>${escapeHtml(player.name)}${crown}</strong>
          <div class="helper-text">${player.connected ? "Online" : "Away"}${streak}</div>
        </div>
        <div class="leaderboard__score">${player.score}</div>
      </article>
    `;
  }

  function getSortedPlayersByScore() {
    return getPlayers(app.room).sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return a.joinedAt - b.joinedAt;
    });
  }

  function getRoundAnswers(round) {
    return Object.values(round?.answers || {}).sort((a, b) => a.createdAt - b.createdAt);
  }

  function ensureTicking() {
    if (app.tickHandle) {
      return;
    }
    app.tickHandle = setInterval(onTick, 1000);
  }

  async function onTick() {
    if (!app.room) {
      return;
    }

    updateVisibleTimer();
    if (!isHost(app.room)) {
      return;
    }

    const now = Date.now();
    if (app.room.phase === "answer" && now >= app.room.timerEndsAt) {
      await closeAnswerPhase();
    } else if (app.room.phase === "reveal" && now >= app.room.timerEndsAt) {
      await advanceRevealPhase();
    } else if (app.room.phase === "vote" && now >= app.room.timerEndsAt) {
      await closeVotePhase();
    } else if (app.room.phase === "results" && now >= app.room.timerEndsAt) {
      await continueFromResults();
    }
  }

  function updateVisibleTimer() {
    const remaining = Math.max(0, Math.ceil(((app.room?.timerEndsAt || 0) - Date.now()) / 1000));
    if (app.room.phase === "answer") {
      $("#mainTimer").textContent = `${remaining}s`;
    } else if (app.room.phase === "reveal") {
      $("#revealTimer").textContent = `${remaining}s`;
    } else if (app.room.phase === "vote") {
      $("#voteTimer").textContent = `${remaining}s`;
    }
  }

  function ensureHeartbeat() {
    if (app.heartbeatHandle) {
      return;
    }
    app.heartbeatHandle = setInterval(() => {
      touchPresence().catch((error) => console.error(error));
    }, HEARTBEAT_MS);
  }

  async function touchPresence() {
    if (!app.roomCode || !app.firebaseEnabled || !app.room?.players?.[app.playerId]) {
      return;
    }
    await getRoomRef(app.roomCode).update({
      [`players.${app.playerId}.lastSeen`]: Date.now(),
      [`players.${app.playerId}.connected`]: true,
      updatedAt: Date.now()
    });
  }

  async function maybeRepairPresence(room) {
    const players = getPlayers(room);
    const staleHost = room.players?.[room.hostId] && Date.now() - room.players[room.hostId].lastSeen > STALE_MS;

    if (staleHost) {
      const nextHost = players
        .filter((player) => Date.now() - player.lastSeen <= STALE_MS)
        .sort((a, b) => a.joinedAt - b.joinedAt)[0];
      if (nextHost && nextHost.id === app.playerId) {
        const updates = {
          hostId: app.playerId,
          [`players.${room.hostId}.isHost`]: false,
          [`players.${app.playerId}.isHost`]: true,
          updatedAt: Date.now()
        };
        await getRoomRef(room.code).update(updates);
        showToast("Host disconnected. Host powers transferred to you.");
      }
    }

    const staleUpdates = {};
    let dirty = false;
    players.forEach((player) => {
      if (player.connected && Date.now() - player.lastSeen > STALE_MS) {
        staleUpdates[`players.${player.id}.connected`] = false;
        dirty = true;
      }
    });

    if (dirty && isHost(room)) {
      staleUpdates.updatedAt = Date.now();
      await getRoomRef(room.code).update(staleUpdates);
    }
  }

  async function toggleReady() {
    if (!app.roomCode) {
      return;
    }
    const me = getMe();
    await getRoomRef(app.roomCode).update({
      [`players.${app.playerId}.ready`]: !me.ready,
      [`players.${app.playerId}.lastSeen`]: Date.now(),
      updatedAt: Date.now()
    });
    playSound("tap");
  }

  async function kickPlayer(playerId) {
    if (!isHost() || playerId === app.playerId) {
      return;
    }
    await getRoomRef(app.roomCode).update({
      [`players.${playerId}.kicked`]: true,
      [`players.${playerId}.connected`]: false,
      updatedAt: Date.now()
    });
    showToast("Player kicked.");
  }

  async function startGame() {
    if (!isHost()) {
      return;
    }
    const players = getPlayers().filter((player) => !player.kicked);
    if (players.length < 2) {
      showToast("At least 2 players are needed.");
      return;
    }
    await launchRound(1);
    playSound("start");
  }

  async function launchRound(roundNumber) {
    const players = getPlayers().filter((player) => !player.kicked);
    const target = pickTarget(players, app.room);
    const prompt = pickPrompt(app.room.settings.mode, app.room.settings.difficulty, app.room.promptHistory || []);
    const roundId = `round-${roundNumber}`;
    const currentRound = {
      id: roundId,
      targetId: target.id,
      prompt: prompt.text,
      promptId: prompt.id,
      customPromptLocked: false,
      customPromptAuthorId: "",
      revealIndex: 0,
      answers: {},
      votes: {},
      reactions: []
    };

    await getRoomRef(app.roomCode).update({
      status: "playing",
      phase: "answer",
      roundNumber,
      timerEndsAt: Date.now() + ANSWER_SECONDS * 1000,
      currentRound,
      promptHistory: [...(app.room.promptHistory || []), prompt.id],
      updatedAt: Date.now()
    });
  }

  function pickTarget(players, room) {
    const previousTarget = room.currentRound?.targetId;
    const pool = players.filter((player) => player.id !== previousTarget);
    return randomFrom(pool.length ? pool : players);
  }

  function pickPrompt(mode, difficulty, history) {
    const exactPool = PROMPTS.filter((prompt) => prompt.mode === mode && prompt.difficulty === difficulty && !history.includes(prompt.id));
    const modePool = PROMPTS.filter((prompt) => prompt.mode === mode && !history.includes(prompt.id));
    const difficultyPool = PROMPTS.filter((prompt) => prompt.difficulty === difficulty && !history.includes(prompt.id));
    const fallbackPool = PROMPTS.filter((prompt) => !history.includes(prompt.id));
    return randomFrom(exactPool.length ? exactPool : modePool.length ? modePool : difficultyPool.length ? difficultyPool : fallbackPool);
  }

  function personalizePrompt(text, targetName) {
    if (!text) {
      return "";
    }

    let nextText = text.replace(/\{targetName\}/g, targetName);
    const escapedNames = TARGET_NAME_ALIASES.map(escapeRegex).join("|");
    const nameRegex = new RegExp(`\\b(${escapedNames})\\b`, "g");
    nextText = nextText.replace(nameRegex, targetName);

    const fallbackProfile = CUSTOM_TARGETS.find((entry) => entry.name.toLowerCase() === String(targetName).toLowerCase());
    const type = fallbackProfile?.type || "person";
    if (type === "dog") {
      nextText = nextText
        .replace(/\bhe or she\b/gi, "Woofy")
        .replace(/\bhe'd\b/gi, "Woofy's")
        .replace(/\bshe'd\b/gi, "Woofy's")
        .replace(/\bhe\b/gi, "Woofy")
        .replace(/\bshe\b/gi, "Woofy")
        .replace(/\bhis\b/gi, "Woofy's")
        .replace(/\bher\b/gi, "Woofy's");
    }

    return nextText;
  }

  function randomFrom(items) {
    return items[Math.floor(Math.random() * items.length)];
  }

  async function submitAnswer(event) {
    event.preventDefault();
    if (!app.room || app.room.phase !== "answer") {
      return;
    }
    if (app.room.currentRound?.answers?.[app.playerId]) {
      showToast("You already locked your answer this round.");
      return;
    }

    const rawText = $("#answerInput").value.trim().slice(0, 160);
    const safeText = sanitizeAnswer(rawText, app.room.settings.mode);
    const answerText = safeText || "No roast, just vibes.";

    await getRoomRef(app.roomCode).update({
      [`currentRound.answers.${app.playerId}`]: {
        authorId: app.playerId,
        text: rawText,
        safeText: answerText,
        createdAt: Date.now()
      },
      [`players.${app.playerId}.lastSeen`]: Date.now(),
      updatedAt: Date.now()
    });
    await maybeFastForwardAnswerPhase();
    showToast("Roast submitted.");
    playSound("submit");
  }

  async function submitCustomQuestion(event) {
    event.preventDefault();
    if (!app.room || app.room.phase !== "answer") {
      return;
    }
    const round = app.room.currentRound || {};
    if (round.targetId !== app.playerId || round.customPromptLocked || Object.keys(round.answers || {}).length > 0) {
      showToast("Only the current target can set one custom question.");
      return;
    }

    const rawQuestion = $("#customQuestionInput").value.trim().slice(0, 140);
    if (!rawQuestion) {
      showToast("Type your question first.");
      return;
    }

    await getRoomRef(app.roomCode).update({
      [`currentRound.prompt`]: sanitizeAnswer(rawQuestion, app.room.settings.mode),
      [`currentRound.customPromptLocked`]: true,
      [`currentRound.customPromptAuthorId`]: app.playerId,
      updatedAt: Date.now()
    });
    showToast("Your custom question is now live.");
    playSound("tap");
  }

  function sanitizeAnswer(value, mode) {
    const source = mode === "family" ? STRICT_BAD_WORDS : BAD_WORDS;
    let sanitized = value;
    source.forEach((word) => {
      const regex = new RegExp(`\\b${escapeRegex(word)}\\b`, "gi");
      sanitized = sanitized.replace(regex, "*".repeat(word.length));
    });
    return sanitized;
  }

  function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  async function closeAnswerPhase() {
    const room = app.room;
    if (!room || room.phase !== "answer") {
      return;
    }

    // Missing answers become playful placeholders so the round can always continue.
    const answers = { ...(room.currentRound?.answers || {}) };
    getPlayers(room).forEach((player) => {
      if (!answers[player.id]) {
        answers[player.id] = {
          authorId: player.id,
          text: "",
          safeText: "No roast, just vibes.",
          createdAt: Date.now()
        };
      }
    });

    const revealDuration = getRevealDuration(answers);
    await getRoomRef(app.roomCode).update({
      phase: "reveal",
      timerEndsAt: Date.now() + revealDuration * 1000,
      currentRound: {
        ...room.currentRound,
        answers,
        revealIndex: 0
      },
      updatedAt: Date.now()
    });
  }

  async function advanceRevealPhase() {
    const room = app.room;
    const answers = getRoundAnswers(room.currentRound);
    const nextIndex = (room.currentRound?.revealIndex || 0) + 1;
    const revealDuration = getRevealDuration(answers);

    if (nextIndex >= answers.length) {
      await getRoomRef(app.roomCode).update({
        phase: "vote",
        timerEndsAt: Date.now() + VOTE_SECONDS * 1000,
        currentRound: {
          ...room.currentRound,
          revealIndex: Math.max(0, answers.length - 1)
        },
        updatedAt: Date.now()
      });
      return;
    }

    await getRoomRef(app.roomCode).update({
      phase: "reveal",
      timerEndsAt: Date.now() + revealDuration * 1000,
      [`currentRound.revealIndex`]: nextIndex,
      updatedAt: Date.now()
    });
  }

  function getRevealDuration(answers) {
    const count = Object.keys(answers || {}).length;
    if (count <= 2) {
      return 2;
    }
    return REVEAL_SECONDS;
  }

  async function voteForAnswer(answerOwnerId) {
    const round = app.room.currentRound || {};
    if (answerOwnerId === app.playerId || app.room.phase !== "vote") {
      return;
    }
    await getRoomRef(app.roomCode).update({
      [`currentRound.votes.${app.playerId}`]: answerOwnerId,
      [`players.${app.playerId}.lastSeen`]: Date.now(),
      updatedAt: Date.now()
    });
    await maybeFastForwardVotePhase();
    playSound("tap");
  }

  async function maybeFastForwardAnswerPhase() {
    if (!isHost() || !app.room || app.room.phase !== "answer") {
      return;
    }
    const players = getPlayers(app.room).filter((player) => player.connected);
    const answerCount = Object.keys(app.room.currentRound?.answers || {}).length;
    if (players.length > 0 && answerCount >= players.length) {
      await closeAnswerPhase();
    }
  }

  async function maybeFastForwardVotePhase() {
    if (!isHost() || !app.room || app.room.phase !== "vote") {
      return;
    }
    const eligibleVoters = getPlayers(app.room).filter((player) => player.connected).length;
    const voteCount = Object.keys(app.room.currentRound?.votes || {}).length;
    const requiredVotes = Math.max(0, eligibleVoters - 1);
    if (requiredVotes > 0 && voteCount >= requiredVotes) {
      await closeVotePhase();
    }
  }

  async function reportAnswer(answerOwnerId) {
    if (!app.roomCode) {
      return;
    }
    const reports = app.room.reports || {};
    const roundReports = reports[app.room.currentRound.id] || [];
    const alreadyReported = roundReports.some((item) => item.answerOwnerId === answerOwnerId && item.reporterId === app.playerId);
    if (alreadyReported) {
      showToast("Already reported.");
      return;
    }

    const nextReports = [
      ...roundReports,
      {
        answerOwnerId,
        reporterId: app.playerId,
        createdAt: Date.now()
      }
    ];

    await getRoomRef(app.roomCode).update({
      [`reports.${app.room.currentRound.id}`]: nextReports,
      updatedAt: Date.now()
    });
    showToast("Answer reported.");
  }

  async function closeVotePhase() {
    const room = app.room;
    const round = room.currentRound || {};
    const voteCounts = {};

    Object.values(round.votes || {}).forEach((answerOwnerId) => {
      voteCounts[answerOwnerId] = (voteCounts[answerOwnerId] || 0) + 1;
    });

    const nextPlayers = { ...(room.players || {}) };
    let lastWinnerId = "";
    let highestVotes = -1;

    // Points come from votes, and repeat winners get a streak bonus to keep momentum high.
    getPlayers(room).forEach((player) => {
      const votes = voteCounts[player.id] || 0;
      if (votes > highestVotes) {
        highestVotes = votes;
        lastWinnerId = player.id;
      }
    });

    getPlayers(room).forEach((player) => {
      const votes = voteCounts[player.id] || 0;
      const wonRound = player.id === lastWinnerId && votes > 0;
      const currentStreak = wonRound ? (nextPlayers[player.id].streak || 0) + 1 : 0;
      const bonus = wonRound ? currentStreak * 25 : 0;
      nextPlayers[player.id] = {
        ...nextPlayers[player.id],
        score: (nextPlayers[player.id].score || 0) + votes * 100 + bonus,
        streak: currentStreak,
        badges: wonRound && currentStreak >= 2
          ? Array.from(new Set([...(nextPlayers[player.id].badges || []), `${currentStreak}x streak`]))
          : nextPlayers[player.id].badges || []
      };
    });

    const roundSummary = {
      id: round.id,
      targetId: round.targetId,
      prompt: round.prompt,
      winnerId: lastWinnerId,
      votes: voteCounts,
      answers: getRoundAnswers(round).map((answer) => ({
        authorId: answer.authorId,
        safeText: answer.safeText
      }))
    };

    await getRoomRef(app.roomCode).update({
      players: nextPlayers,
      phase: "results",
      timerEndsAt: Date.now() + RESULTS_SECONDS * 1000,
      lastWinnerId,
      roundHistory: [...(room.roundHistory || []), roundSummary],
      updatedAt: Date.now()
    });
  }

  async function continueFromResults() {
    if (!isHost()) {
      return;
    }
    const nextRound = (app.room.roundNumber || 0) + 1;
    if (nextRound > app.room.settings.rounds) {
      await getRoomRef(app.roomCode).update({
        phase: "final",
        status: "finished",
        timerEndsAt: null,
        updatedAt: Date.now()
      });
      return;
    }
    await launchRound(nextRound);
  }

  async function shareRoomCode() {
    if (!app.roomCode) {
      return;
    }
    const message = `Join my Roast Me If You Can room: ${app.roomCode}`;
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Roast Me If You Can", text: message });
        return;
      } catch {
        /* Fall back to WhatsApp URL. */
      }
    }
    window.open(whatsappUrl, "_blank");
  }

  async function copyRoomCode() {
    if (!app.roomCode) {
      return;
    }
    try {
      await navigator.clipboard.writeText(app.roomCode);
      showToast(`Room code ${app.roomCode} copied.`);
    } catch {
      showToast(`Room code: ${app.roomCode}`);
    }
  }

  async function shareResults() {
    const winner = getSortedPlayersByScore()[0];
    const text = winner
      ? `${winner.name} won Roast Me If You Can with ${winner.score} points.`
      : "We just finished a Roast Me If You Can match.";
    if (navigator.share) {
      try {
        await navigator.share({ title: "Roast Me If You Can", text });
        return;
      } catch {
        /* Fall through to toast. */
      }
    }
    showToast(text);
  }

  async function downloadResultsCard() {
    if (!window.html2canvas) {
      showToast("Screenshot helper not loaded.");
      return;
    }
    const canvas = await html2canvas($("#resultsCard"), { backgroundColor: null, scale: 2 });
    const link = document.createElement("a");
    link.download = `roast-room-${app.roomCode || "winner"}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("Results card downloaded.");
  }

  function toggleSound() {
    app.settings.sound = app.settings.sound === "on" ? "off" : "on";
    persistSettings();
    applySettings();
  }

  function toggleTheme() {
    app.settings.theme = app.settings.theme === "dark" ? "light" : "dark";
    persistSettings();
    applySettings();
  }

  function saveProfileSettings() {
    app.settings.name = normalizeName($("#savedNameInput").value);
    app.settings.theme = $("#themeSelect").value;
    app.settings.sound = $("#soundSelect").value;
    persistSettings();
    fillSavedNameInputs();
    applySettings();
    showToast("Settings saved.");
  }

  function addLocalReaction(emoji) {
    const chip = document.createElement("span");
    chip.textContent = emoji;
    $("#reactionBurst").appendChild(chip);
    setTimeout(() => chip.remove(), 1600);
    playSound("reaction");
  }

  async function markPlayerDisconnected() {
    if (!app.firebaseEnabled || !app.roomCode || !app.room?.players?.[app.playerId]) {
      return;
    }
    try {
      await getRoomRef(app.roomCode).update({
        [`players.${app.playerId}.connected`]: false,
        [`players.${app.playerId}.lastSeen`]: Date.now(),
        updatedAt: Date.now()
      });
    } catch (error) {
      console.error(error);
    }
  }

  function humanize(value) {
    return {
      family: "Family Safe",
      savage: "Savage",
      cousins: "Cousins Mode",
      hinglish: "Hindi / Hinglish",
      easy: "Easy",
      hard: "Hard",
      morefunny: "More Funny"
    }[value] || value;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function playSound(type) {
    if (app.settings.sound !== "on") {
      return;
    }

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      return;
    }
    if (!app.soundContext) {
      app.soundContext = new AudioContextClass();
    }

    const audio = app.soundContext;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.connect(gain);
    gain.connect(audio.destination);

    const now = audio.currentTime;
    const tones = {
      tap: [420, 0.05],
      join: [520, 0.12],
      submit: [620, 0.12],
      success: [700, 0.18],
      reaction: [780, 0.06],
      start: [360, 0.2]
    };
    const [frequency, duration] = tones[type] || [500, 0.08];
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }
})();
