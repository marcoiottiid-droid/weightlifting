// @ts-nocheck
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';

const SUPABASE_URL = 'https://qtdoaaerhexiagghkjpt.supabase.co';
const SUPABASE_KEY = 'sb_publishable_bDsaRej3bVDQEpNDObQuhQ_CpiNnr1F';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

const qs = (selector, root = document) => root.querySelector(selector);
const qsa = (selector, root = document) => [...root.querySelectorAll(selector)];
const dateKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const today = () => dateKey(new Date());
const fmt = (value) => Number(value || 0).toLocaleString('it-IT');
const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value || 0)));
const esc = (value) => String(value ?? '').replace(/[&<>'"]/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
}[char]));
const APP_VERSION = 'V22.27';
const roles = { athlete: 'Atleta', coach: 'Allenatore', admin: 'Admin' };
const optionalNumber = (value) => {
  const text = String(value ?? '').trim();
  if (!text) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
};
const ageFromBirthDate = (value) => {
  if (!value) return null;
  const birth = new Date(`${value}T00:00:00`);
  if (!Number.isFinite(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const beforeBirthday = now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 ? age : null;
};
const validPassword = (value) => String(value || '').length >= 10 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value);
const validLoginName = (value) => /^[a-z0-9][a-z0-9._-]{2,39}$/.test(String(value || '').trim().toLowerCase());
const isStandaloneAccount = () => String(state.session?.user?.email || '').toLowerCase().endsWith('@weightlifting.local');
const sessionLoginName = () => String(state.session?.user?.email || '').split('@')[0].toLowerCase();
const isPersonalSession = (session) => {
  if (!session) return false;
  if (session.origin) return String(session.origin) === 'athlete_personal';
  const programDayId = session.program_day_id ?? session.programDayId ?? null;
  return !programDayId;
};

const state = {
  session: null,
  me: null,
  role: null,
  route: 'dashboard',
  athleteId: null,
  bootstrap: null,
  exercises: [],
  taxonomy: [],
  openSession: null,
  selectedAthlete: null,
  coachPeriod: 30,
  coachView: 'overview',
  coachProgramId: null,
  coachDayDate: null,
  coachExerciseFocus: null,
  coachData: null,
  coachAthleteStats: null,
  adminData: null,
  busy: false,
  installPrompt: null,
  programDraft: null,
  sessionDetail: null,
  sessionDetailEditing: false,
  savedSessionTraining: false,
  historyQuery: '',
  historySort: 'recent',
  calendarOffset: 0,
  calendarSelectedDate: today(),
  athleteScheduleView: 'calendar',
  athleteExpandedDays: {},
  prSeriesKey: '',
  programCalendarOffset: 0,
  programCalendarSelectedDate: null,
  programDayEditDate: null,
  routeHistory: [],
  pendingExerciseToAdd: null,
  pendingExerciseReplacement: null,
  focusQuickAddAfterReopen: false,
  frequentPersonalExercises: [],
  personalLoadDrafts: {},
  personalDraftSessionId: null,
  trainingExerciseFocus: null,
  collapsedExercises: {},
  athleteCoreLoaded: false,
  athleteReportLoaded: false,
  athletePrLoaded: false,
  athleteFrequentLoaded: false,
  athleteLoadPromises: {},
  feelingPeriod: 'month',
  feelingAnchor: today(),
  feelingReport: null,
  feelingReportKey: '',
  coachLoadPromise: null,
  adminLoadPromise: null,
};
const programDayExpanded = new WeakMap();

const root = qs('#app');

// V17 — preserve the active control inside long dialogs across iOS rotation.
let viewportFocusRetentionBound = false;
let viewportFocusRetentionTimer = null;
let athletePullRefreshBound = false;
let pullRefreshStartX = null;
let pullRefreshStartY = null;
let pullRefreshProgress = 0;
let pullRefreshMode = null;

function bindViewportFocusRetention() {
  if (viewportFocusRetentionBound) return;
  const restoreFocusedControl = () => {
    window.clearTimeout(viewportFocusRetentionTimer);
    viewportFocusRetentionTimer = window.setTimeout(() => {
      const active = document.activeElement;
      if (!(active instanceof HTMLElement) || !active.matches('input, select, textarea, button, [tabindex]')) return;
      const dialog = active.closest('dialog[open]');
      if (!dialog) return;
      const controlRect = active.getBoundingClientRect();
      const dialogRect = dialog.getBoundingClientRect();
      const topGuard = dialogRect.top + 18;
      const bottomGuard = dialogRect.bottom - 82;
      if (controlRect.top < topGuard || controlRect.bottom > bottomGuard) {
        active.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'auto' });
      }
    }, 180);
  };
  window.addEventListener('resize', restoreFocusedControl, { passive: true });
  window.addEventListener('orientationchange', restoreFocusedControl, { passive: true });
  window.visualViewport?.addEventListener('resize', restoreFocusedControl, { passive: true });
  viewportFocusRetentionBound = true;
}

function toast(message, isError = false) {
  const el = qs('#toast');
  if (!el) return;
  el.textContent = message;
  el.classList.toggle('error-toast', isError);
  el.classList.add('show');
  window.setTimeout(() => el.classList.remove('show'), 2600);
}

function updateConnectivityStatus() {
  const el = qs('#syncState');
  if (!el || state.busy) return;
  const online = navigator.onLine;
  el.textContent = online ? 'Online' : 'Offline';
  el.classList.toggle('offline', !online);
  el.classList.remove('syncing');
}

function setBusyInert(value) {
  if (value) {
    [qs('#login'), qs('#shell'), ...qsa('dialog[open]')].filter(Boolean).forEach((el) => {
      if (el.hasAttribute('inert')) return;
      el.setAttribute('inert', '');
      el.dataset.busyInert = '1';
    });
    return;
  }
  qsa('[data-busy-inert="1"]').forEach((el) => {
    el.removeAttribute('inert');
    delete el.dataset.busyInert;
  });
}

function setBusy(value, label = 'Sincronizzazione…') {
  state.busy = value;
  const status = qs('#syncState');
  const overlay = qs('#busyOverlay');
  const labelEl = qs('#busyOverlayLabel');
  const shell = qs('#shell');
  const login = qs('#login');

  if (value) {
    if (labelEl) labelEl.textContent = label;
    if (overlay) {
      overlay.classList.add('show');
      overlay.setAttribute('aria-hidden', 'false');
    }
    document.body.classList.add('app-busy');
    shell?.setAttribute('aria-busy', 'true');
    login?.setAttribute('aria-busy', 'true');
    setBusyInert(true);

    // Keep the top-right status neutral: operation feedback is shown centrally.
    if (status) {
      status.textContent = navigator.onLine ? 'Online' : 'Offline';
      status.classList.toggle('offline', !navigator.onLine);
      status.classList.remove('syncing');
    }
  } else {
    if (overlay) {
      overlay.classList.remove('show');
      overlay.setAttribute('aria-hidden', 'true');
    }
    document.body.classList.remove('app-busy');
    shell?.removeAttribute('aria-busy');
    login?.removeAttribute('aria-busy');
    setBusyInert(false);
    updateConnectivityStatus();
  }
}

async function rpc(name, args = {}) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return data;
}

async function adminApi(body) {
  const { data, error } = await supabase.functions.invoke('wl-admin-users', { body });
  if (error) {
    let message = error.message || 'Operazione Admin non riuscita';
    try {
      const context = error.context;
      if (context && typeof context.json === 'function') {
        const detail = await context.json();
        if (detail?.error) message = detail.error;
      }
    } catch {}
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

async function separateAccountApi(body) {
  const { data, error } = await supabase.functions.invoke('wl-account-separate', { body });
  if (error) {
    let message = error.message || 'Separazione account non riuscita';
    try {
      const context = error.context;
      if (context && typeof context.json === 'function') {
        const detail = await context.json();
        if (detail?.error) message = detail.error;
      }
    } catch {}
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

function resetState() {
  exerciseDeletionRefreshVersion += 1;
  state.session = null;
  state.me = null;
  state.role = null;
  state.route = 'dashboard';
  state.athleteId = null;
  state.bootstrap = null;
  state.exercises = [];
  state.taxonomy = [];
  state.openSession = null;
  state.selectedAthlete = null;
  state.coachPeriod = 30;
  state.coachView = 'overview';
  state.coachProgramId = null;
  state.coachDayDate = null;
  state.coachExerciseFocus = null;
  state.coachData = null;
  state.coachAthleteStats = null;
  state.adminData = null;
  state.programDraft = null;
  state.sessionDetail = null;
  state.sessionDetailEditing = false;
  state.savedSessionTraining = false;
  state.historyQuery = '';
  state.historySort = 'recent';
  state.calendarOffset = 0;
  state.calendarSelectedDate = today();
  state.athleteScheduleView = 'calendar';
  state.athleteExpandedDays = {};
  state.prSeriesKey = '';
  state.programCalendarOffset = 0;
  state.programCalendarSelectedDate = null;
  state.programDayEditDate = null;
  state.routeHistory = [];
  state.pendingExerciseToAdd = null;
  state.pendingExerciseReplacement = null;
  state.frequentPersonalExercises = [];
  state.personalLoadDrafts = {};
  state.personalDraftSessionId = null;
  state.trainingExerciseFocus = null;
  state.collapsedExercises = {};
  state.athleteCoreLoaded = false;
  state.athleteReportLoaded = false;
  state.athletePrLoaded = false;
  state.athleteFrequentLoaded = false;
  state.athleteLoadPromises = {};
  state.coachLoadPromise = null;
  state.adminLoadPromise = null;
}

function buildBaseUi() {
  root.innerHTML = `
    <div id="toast" class="toast" role="status" aria-live="polite"></div>
    <div id="busyOverlay" class="busy-overlay" role="status" aria-live="assertive" aria-hidden="true">
      <div class="busy-card">
        <div class="busy-spinner" aria-hidden="true"></div>
        <div class="busy-copy"><strong id="busyOverlayLabel">Operazione in corso…</strong><small>Attendi il completamento. I comandi sono temporaneamente bloccati.</small></div>
        <div class="busy-progress" aria-hidden="true"><i></i></div>
      </div>
    </div>
    <section id="login" class="login-shell">
      <div class="login-visual">
        <div class="brand"><span>W</span><div><b>WEIGHTLIFTING</b><small>TECNICA · FORZA · PROGRESSO</small></div></div>
        <div class="hero-copy"><p class="eyebrow">PESISTICA OLIMPICA</p><h1>Ogni alzata conta.</h1><p>Programmazione, allenamenti, PR e sensazioni in un'unica app.</p></div>
        <div class="barbell"></div>
      </div>
      <div class="login-panel">
        <form id="loginForm" class="login-card">
          <p class="eyebrow">ACCESSO STANDALONE</p>
          <h2>Bentornato</h2>
          <p class="muted">Accedi con il tuo account Weightlifting.</p>
          <label>Utente Weightlifting<input id="loginEmail" type="text" autocomplete="username" placeholder="es. alle.deba" autocapitalize="none" spellcheck="false" required></label>
          <label>Password<input id="loginPassword" type="password" autocomplete="current-password" required></label>
          <button class="btn primary wide" type="submit">Accedi</button>
          <button id="forgotPassword" class="link login-help" type="button">Password dimenticata?</button>
          <div id="loginError" class="error"></div>
        </form>
      </div>
    </section>
    <div id="shell" class="shell hidden">
      <button id="sidebarScrim" class="sidebar-scrim" type="button" aria-label="Chiudi menu"></button>
      <aside id="sidebar" class="sidebar">
        <div class="brand compact"><span>W</span><div><b>WEIGHTLIFTING</b><small>STANDALONE</small></div></div>
        <nav id="nav"></nav>
        <div class="profile">
          <div class="avatar" id="avatar">WL</div>
          <div><b id="profileName">—</b><small id="profileRole">—</small></div>
          <button id="logout" class="btn danger mini sidebar-logout" aria-label="Esci">Esci</button>
        </div>
        <div class="sidebar-version" aria-label="Versione applicazione">${APP_VERSION}</div>
      </aside>
      <main class="main">
        <header class="topbar">
          <div class="topbar-leading"><button id="menu" class="icon-btn mobile-only" aria-label="Menu">☰</button><button id="backScreen" class="back-screen" type="button" aria-label="Torna indietro"><span aria-hidden="true">←</span><small>Torna indietro</small></button></div>
          <div class="topbar-title"><p class="eyebrow">WEIGHTLIFTING</p><h1 id="pageTitle">Dashboard</h1></div>
          <div class="top-actions"><span class="app-version-chip" aria-label="Versione ${APP_VERSION}">${APP_VERSION}</span><span id="syncState" class="sync-state">Online</span><span id="today" class="date-chip"></span><button id="install" class="btn ghost hidden">Installa app</button></div>
        </header>
        <div id="pullRefreshIndicator" class="pull-refresh-indicator" aria-hidden="true"><span class="pull-refresh-icon">↻</span><b id="pullRefreshLabel">Trascina per aggiornare</b></div>
        <div id="content"></div>
      </main>
      <nav id="mobileNav" class="mobile-nav"></nav>
    </div>
    <dialog id="finishDialog" class="modal">
      <form method="dialog" id="finishForm">
        <h3>Salva allenamento</h3>
        <p class="muted">Le modifiche non ancora salvate verranno registrate ora. I feedback già inseriti restano associati alle serie.</p>
        <label>Note<textarea id="finishNotes" placeholder="Facoltative"></textarea></label>
        <menu><button id="deleteSessionFromDialog" class="btn danger" type="button">Elimina sessione</button><button value="cancel" class="btn ghost">Annulla</button><button id="saveFinish" value="default" class="btn primary">Salva allenamento</button></menu>
      </form>
    </dialog>
    <dialog id="insertWorkoutDialog" class="modal personal-workout-modal">
      <form id="insertWorkoutForm">
        <div class="personal-workout-title">
          <span class="personal-workout-icon" aria-hidden="true">＋</span>
          <div><p class="eyebrow">ALLENAMENTO PERSONALE</p><h3>Nuovo allenamento</h3><p class="muted">Prima scegli la data. Subito dopo aggiungerai gli esercizi e inserirai Serie × Reps × Carico.</p></div>
        </div>
        <section class="personal-workout-step">
          <div class="personal-step-head"><span>1</span><div><b>Quando ti sei allenato?</b><small>Oggi, ieri oppure una data precedente.</small></div></div>
          <div class="personal-date-shortcuts" role="group" aria-label="Scelta rapida data">
            <button type="button" class="date-shortcut" data-workout-date-offset="0">Oggi</button>
            <button type="button" class="date-shortcut" data-workout-date-offset="-1">Ieri</button>
          </div>
          <label class="personal-date-field"><span>Data allenamento</span><input id="insertWorkoutDate" type="date" required></label>
          <div id="insertWorkoutMesocycle" class="mesocycle-auto-note" aria-live="polite"></div>
        </section>
        <section class="personal-workout-step compact">
          <div class="personal-step-head"><span>2</span><div><b>Nome della seduta</b><small>Puoi lasciare il nome proposto oppure personalizzarlo.</small></div></div>
          <label class="personal-title-field"><span>Titolo</span><input id="insertWorkoutTitle" type="text" value="Allenamento libero" maxlength="80"></label>
        </section>
        <div class="personal-next-note"><b>Passo successivo</b><span>Scegli gli esercizi → imposta Serie × Reps × Carico → salva.</span></div>
        <div id="insertWorkoutMessage" class="form-message"></div>
        <menu><button id="cancelInsertWorkout" type="button" class="btn ghost">Annulla</button><button class="btn primary personal-create-btn" type="submit">Crea e aggiungi esercizi →</button></menu>
      </form>
    </dialog>
    <dialog id="prDialog" class="modal">
      <form method="dialog" id="prForm">
        <h3>Nuovo Personal Record</h3>
        <label>Esercizio<input id="prExercise" list="exerciseOptions" required><datalist id="exerciseOptions"></datalist></label>
        <label>KG<input id="prKg" type="number" min="1" step="0.5" required></label>
        <label>Ripetizioni<input id="prReps" type="number" min="1" value="1" required></label>
        <label>Data record<input id="prDate" type="date" required><small class="muted">Puoi selezionare una data precedente per inserire PR storici.</small></label>
        <label>Contesto<select id="prContext"><option value="allenamento">Allenamento</option><option value="test">Test</option><option value="gara">Gara</option></select></label>
        <label>Nota<input id="prNote"></label>
        <menu><button id="cancelPr" type="button" class="btn ghost">Annulla</button><button id="savePr" value="default" class="btn primary">Salva PR</button></menu>
      </form>
    </dialog>
    <dialog id="forgotDialog" class="modal"><form id="forgotForm"><h3>Recupera password</h3><p class="muted">Inserisci l’email del tuo account. Riceverai un link per scegliere una nuova password.</p><label>Email<input id="forgotEmail" type="email" autocomplete="email" required></label><div id="forgotMessage" class="form-message"></div><menu><button id="cancelForgot" class="btn ghost" type="button">Annulla</button><button class="btn primary" type="submit">Invia link</button></menu></form></dialog>
    <dialog id="recoveryDialog" class="modal"><form id="recoveryForm"><h3>Imposta nuova password</h3><p class="muted">La password deve contenere almeno 10 caratteri, una maiuscola, una minuscola e un numero.</p><label>Nuova password<input id="recoveryPassword" type="password" autocomplete="new-password" minlength="10" required></label><label>Conferma password<input id="recoveryPasswordConfirm" type="password" autocomplete="new-password" minlength="10" required></label><div id="recoveryMessage" class="form-message"></div><menu><button class="btn primary" type="submit">Salva nuova password</button></menu></form></dialog>
    <dialog id="editUserDialog" class="modal wide"><form id="editUserForm"><div id="editUserBody"></div><menu><button id="cancelEditUser" class="btn ghost" type="button">Annulla</button><button class="btn primary" type="submit">Salva modifiche</button></menu></form></dialog>
    <dialog id="renameWorkoutDialog" class="modal">
      <form id="renameWorkoutForm">
        <h3>Modifica nome allenamento</h3>
        <label>Nome allenamento<input id="renameWorkoutTitle" type="text" required maxlength="120" autocomplete="off"></label>
        <div id="renameWorkoutMessage" class="form-message" role="status"></div>
        <menu><button id="cancelRenameWorkout" type="button" class="btn ghost">Annulla</button><button type="submit" class="btn primary">Salva nome</button></menu>
      </form>
    </dialog>
    <dialog id="sessionDetailDialog" class="modal wide"><div id="sessionDetailBody"></div></dialog>
    <dialog id="replaceExerciseDialog" class="modal">
      <form id="replaceExerciseForm">
        <h3>Modifica esercizio</h3>
        <p class="muted">Viene cambiato solo l’esercizio. Serie, ripetizioni, carichi, stato e feedback restano invariati.</p>
        <div class="exercise-replace-current"><small>Esercizio attuale</small><b id="replaceExerciseCurrent">—</b></div>
        <label class="replace-exercise-search-label"><span>Cerca nuovo esercizio</span><input id="replaceExerciseSearch" type="search" placeholder="Scrivi il nome dell’esercizio..." autocomplete="off" autocapitalize="none" spellcheck="false" required></label>
        <input id="replaceExerciseSelectedId" type="hidden">
        <div id="replaceExerciseResults" class="replace-exercise-results" role="listbox" aria-label="Risultati esercizi"></div>
        <div id="replaceExerciseMessage" class="form-message"></div>
        <menu><button id="cancelReplaceExercise" class="btn ghost" type="button">Annulla</button><button class="btn primary" type="submit">Salva esercizio</button></menu>
      </form>
    </dialog>
    <dialog id="installDialog" class="modal"><form method="dialog"><h3>Installa Weightlifting</h3><p>Su iPhone/iPad: Condividi → Aggiungi alla schermata Home. Su Android/desktop usa il comando Installa del browser.</p><menu><button class="btn primary" value="cancel">Chiudi</button></menu></form></dialog>
  `;

  qs('#loginForm').addEventListener('submit', handleLogin);
  qs('#logout').addEventListener('click', handleLogout);
  const setMobileMenu = (open) => {
    qs('#sidebar').classList.toggle('open', open);
    qs('#sidebarScrim').classList.toggle('open', open);
    qs('#menu').setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.classList.toggle('nav-open', open);
  };
  qs('#menu').setAttribute('aria-expanded', 'false');
  qs('#menu').addEventListener('click', () => setMobileMenu(!qs('#sidebar').classList.contains('open')));
  qs('#backScreen').addEventListener('click', goBackInApp);
  qs('#sidebarScrim').addEventListener('click', () => setMobileMenu(false));
  qs('#today').textContent = new Date().toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
  qs('#finishForm').addEventListener('submit', handleFinishSession);
  qs('#insertWorkoutForm').addEventListener('submit', handleInsertWorkout);
  qs('#cancelRenameWorkout').addEventListener('click', () => qs('#renameWorkoutDialog').close());
  qs('#renameWorkoutForm').addEventListener('submit', handleRenameWorkout);
  qs('#cancelInsertWorkout').addEventListener('click', () => { state.pendingExerciseToAdd = null; qs('#insertWorkoutDialog').close(); });
  qs('#insertWorkoutDialog').addEventListener('cancel', () => { state.pendingExerciseToAdd = null; });
  qsa('[data-workout-date-offset]').forEach((button) => button.addEventListener('click', () => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + Number(button.dataset.workoutDateOffset || 0));
    const input = qs('#insertWorkoutDate');
    if (input) input.value = dateKey(date);
    updatePersonalWorkoutDateUi();
  }));
  qs('#insertWorkoutDate')?.addEventListener('change', updatePersonalWorkoutDateUi);
  qs('#deleteSessionFromDialog').addEventListener('click', deleteCurrentSession);
  qs('#prForm').addEventListener('submit', handleSavePr);
  qs('#cancelPr').addEventListener('click', () => {
    qs('#prForm').reset();
    qs('#prDialog').close();
  });
  qs('#forgotPassword').addEventListener('click', () => {
    qs('#loginError').textContent = 'Il reset password Weightlifting viene gestito separatamente dall’Admin Weightlifting.';
  });
  qs('#cancelForgot').addEventListener('click', () => qs('#forgotDialog').close());
  qs('#forgotForm').addEventListener('submit', handleForgotPassword);
  qs('#recoveryForm').addEventListener('submit', handleRecoveryPassword);
  qs('#cancelEditUser').addEventListener('click', () => qs('#editUserDialog').close());
  qs('#editUserForm').addEventListener('submit', saveEditedUser);
  qs('#cancelReplaceExercise').addEventListener('click', () => { state.pendingExerciseReplacement = null; qs('#replaceExerciseDialog').close(); });
  qs('#replaceExerciseDialog').addEventListener('cancel', () => { state.pendingExerciseReplacement = null; });
  qs('#replaceExerciseForm').addEventListener('submit', handleReplaceExercise);
  qs('#replaceExerciseSearch').addEventListener('input', (event) => { const selected = qs('#replaceExerciseSelectedId'); if (selected) selected.value = ''; renderReplaceExerciseResults(event.target.value); });
  bindPwa();
  bindViewportFocusRetention();
}

async function handleLogin(event) {
  event.preventDefault();
  const identifier = qs('#loginEmail').value.trim().toLowerCase();
  const email = identifier.includes('@') ? identifier : `${identifier}@weightlifting.local`;
  const password = qs('#loginPassword').value;
  const errorEl = qs('#loginError');
  errorEl.textContent = '';
  setBusy(true, 'Accesso…');
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    state.session = data.session;
    await loadAuthenticatedApp();
  } catch (error) {
    errorEl.textContent = 'Accesso non riuscito. Verifica utente Weightlifting, password e abilitazione account.';
    await supabase.auth.signOut().catch(() => {});
    resetState();
  } finally {
    setBusy(false);
  }
}

async function handleForgotPassword(event) {
  event.preventDefault();
  const email = qs('#forgotEmail').value.trim().toLowerCase();
  const message = qs('#forgotMessage');
  message.textContent = '';
  setBusy(true, 'Invio recupero…');
  try {
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw error;
    message.textContent = 'Se l’account esiste, riceverai a breve l’email per reimpostare la password.';
  } catch (error) {
    message.textContent = error?.message || 'Impossibile inviare il recupero password.';
  } finally {
    setBusy(false);
  }
}

async function handleRecoveryPassword(event) {
  event.preventDefault();
  const password = qs('#recoveryPassword').value;
  const confirmPassword = qs('#recoveryPasswordConfirm').value;
  const message = qs('#recoveryMessage');
  message.textContent = '';
  if (!validPassword(password)) {
    message.textContent = 'Servono almeno 10 caratteri, una maiuscola, una minuscola e un numero.';
    return;
  }
  if (password !== confirmPassword) {
    message.textContent = 'Le due password non coincidono.';
    return;
  }
  setBusy(true, 'Aggiornamento password…');
  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    qs('#recoveryDialog').close();
    await supabase.auth.signOut();
    resetState();
    showLogin();
    qs('#loginError').textContent = 'Password aggiornata. Ora puoi accedere con la nuova password.';
  } catch (error) {
    message.textContent = error?.message || 'Password non aggiornata.';
  } finally {
    setBusy(false);
  }
}

async function handleLogout() {
  await supabase.auth.signOut();
  resetState();
  showLogin();
}

function showLogin() {
  qs('#login').classList.remove('hidden');
  qs('#shell').classList.add('hidden');
  qs('#loginPassword').value = '';
}

async function loadAuthenticatedApp() {
  try {
    const me = await rpc('wl_me');
    if (!me || !me.active || !me.preview_access || !['athlete', 'coach', 'admin'].includes(me.role)) {
      throw new Error('Account non abilitato a Weightlifting');
    }
    state.me = me;
    state.role = me.role;
    state.athleteId = me.athlete?.id || null;

    if (state.role === 'athlete') {
      if (!state.athleteId) throw new Error('Profilo atleta non collegato');
      await loadAthleteData();
      state.route = 'dashboard';
    } else if (state.role === 'coach') {
      state.route = 'coach';
    } else {
      state.adminData = { users: [], athletes: [], assignments: [] };
      state.coachData = null;
      state.route = 'dashboard';
    }

    qs('#login').classList.add('hidden');
    qs('#shell').classList.remove('hidden');
    qs('#profileName').textContent = me.display_name;
    qs('#profileRole').textContent = roles[me.role];
    qs('#avatar').textContent = me.display_name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
    renderNav();
    route(state.route);
    bindAthletePullToRefresh();

    if (state.role === 'coach') ensureCoachDataBackground();
    if (state.role === 'admin') ensureAdminDataBackground();
  } catch (error) {
    await supabase.auth.signOut().catch(() => {});
    resetState();
    showLogin();
    qs('#loginError').textContent = error?.message || 'Account non abilitato.';
  }
}

async function refreshAthleteDataFromGesture() {
  if (state.role !== 'athlete' || state.busy) return;
  const activeRoute = state.route;
  try {
    await refreshAthleteRouteData(activeRoute, { force: true });
    if (state.route === activeRoute) render();
    toast('Dati aggiornati');
  } catch (error) {
    toast(error?.message || 'Aggiornamento non riuscito', true);
  }
}

function resetPullRefreshIndicator() {
  pullRefreshProgress = 0;
  pullRefreshMode = null;
  const indicator = qs('#pullRefreshIndicator');
  const label = qs('#pullRefreshLabel');
  if (!indicator) return;
  indicator.style.setProperty('--pull-progress', '0');
  indicator.classList.remove('visible', 'ready', 'from-bottom');
  indicator.setAttribute('aria-hidden', 'true');
  if (label) label.textContent = 'Trascina per aggiornare';
}

function bindAthletePullToRefresh() {
  if (athletePullRefreshBound) return;
  athletePullRefreshBound = true;
  document.addEventListener('touchstart', (event) => {
    if (state.role !== 'athlete' || state.busy || qs('dialog[open]')) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('input, textarea, select, button, [contenteditable="true"]')) return;
    const touch = event.touches?.[0];
    if (!touch) return;
    const scrollTop = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
    if (scrollTop > 4) return;
    pullRefreshStartX = touch.clientX;
    pullRefreshStartY = touch.clientY;
    pullRefreshProgress = 0;
    pullRefreshMode = 'top';
  }, { passive: true });
  document.addEventListener('touchmove', (event) => {
    if (pullRefreshStartY == null || pullRefreshStartX == null || pullRefreshMode !== 'top' || state.role !== 'athlete' || state.busy) return;
    const touch = event.touches?.[0];
    if (!touch) return;
    const dy = touch.clientY - pullRefreshStartY;
    const dx = touch.clientX - pullRefreshStartX;
    if (Math.abs(dx) > Math.abs(dy) * 0.75 || dy <= 0) return;
    const indicator = qs('#pullRefreshIndicator');
    const label = qs('#pullRefreshLabel');
    if (!indicator) return;
    pullRefreshProgress = Math.min(1.25, dy / 92);
    indicator.style.setProperty('--pull-progress', String(Math.min(1, pullRefreshProgress)));
    indicator.classList.add('visible');
    indicator.classList.toggle('ready', pullRefreshProgress >= 1);
    indicator.classList.remove('from-bottom');
    indicator.setAttribute('aria-hidden', 'false');
    if (label) label.textContent = pullRefreshProgress >= 1 ? 'Rilascia per aggiornare' : 'Trascina verso il basso per aggiornare';
  }, { passive: true });
  document.addEventListener('touchend', () => {
    if (pullRefreshStartY == null) return;
    const shouldRefresh = pullRefreshProgress >= 1 && state.role === 'athlete' && !state.busy;
    pullRefreshStartX = null;
    pullRefreshStartY = null;
    resetPullRefreshIndicator();
    if (shouldRefresh) refreshAthleteDataFromGesture();
  }, { passive: true });
  document.addEventListener('touchcancel', () => {
    pullRefreshStartX = null;
    pullRefreshStartY = null;
    resetPullRefreshIndicator();
  }, { passive: true });
}

async function loadReferenceData() {
  const [exerciseResult, taxonomyResult] = await Promise.all([
    supabase.from('wl_exercises').select('id,display_name,movement,variant,start_position,height,technique,reception,reference_lift,active').eq('active', true).order('display_name'),
    supabase.from('wl_taxonomy').select('category,code,label,sort_order').eq('active', true).order('category').order('sort_order'),
  ]);
  if (exerciseResult.error) throw exerciseResult.error;
  if (taxonomyResult.error) throw taxonomyResult.error;
  state.exercises = exerciseResult.data || [];
  state.taxonomy = taxonomyResult.data || [];
}

function mergeAthleteBootstrap(patch = {}) {
  state.bootstrap = { ...(state.bootstrap || {}), ...patch };
}

async function athleteSingleFlight(key, loader) {
  if (state.athleteLoadPromises[key]) return state.athleteLoadPromises[key];
  const promise = Promise.resolve().then(loader).finally(() => {
    if (state.athleteLoadPromises[key] === promise) delete state.athleteLoadPromises[key];
  });
  state.athleteLoadPromises[key] = promise;
  return promise;
}

async function loadAthleteBootstrapData() {
  const bootstrap = await rpc('wl_training_bootstrap', { p_athlete_id: state.athleteId });
  mergeAthleteBootstrap(bootstrap || {});
  return bootstrap;
}

async function loadAthleteScheduleData() {
  const schedule = await rpc('wl_athlete_program_schedule', { p_athlete_id: state.athleteId });
  mergeAthleteBootstrap({ program_schedule: schedule || [] });
  return schedule;
}

async function fetchAthleteRecentSessions() {
  const recent = await rpc('wl_athlete_recent_sessions', { p_athlete_id: state.athleteId, p_limit: 100 });
  if (Array.isArray(recent) && recent.length) return recent;
  // Verify an empty RPC against saved sessions using the same authenticated client.
  const result = await supabase.from('wl_sessions')
    .select('id,session_date,title,session_type,origin,final_notes')
    .eq('athlete_id', state.athleteId).eq('status', 'completed')
    .order('session_date', { ascending: false }).limit(100);
  if (result.error) throw result.error;
  const sessions = result.data || [];
  const rows = new Array(sessions.length);
  let cursor = 0;
  // Bounded concurrency; the detail RPC already provides completed sets and volume.
  await Promise.all(Array.from({ length: Math.min(4, sessions.length) }, async () => {
    while (cursor < sessions.length) {
      const index = cursor++;
      const session = sessions[index];
      const detail = await rpc('wl_athlete_session_detail', { p_session_id: session.id });
      if (!detail) throw new Error('Dettaglio allenamento non disponibile');
      rows[index] = {
        ...session, session_id: session.id,
        volume_kg: detail.volume_kg ?? 0,
        completed_set_count: detail.completed_sets ?? 0,
        exercise_count: (detail.exercises || []).length,
      };
    }
  }));
  return rows;
}

async function loadAthleteRecentData() {
  const recentSessions = await fetchAthleteRecentSessions();
  mergeAthleteBootstrap({ recent_sessions: recentSessions });
  return recentSessions;
}

async function loadAthleteReportData({ force = false } = {}) {
  if (state.athleteReportLoaded && !force) return state.bootstrap?.feeling_stats || {};
  return athleteSingleFlight('report', async () => {
    const [feelingStats, recentSessions] = await Promise.all([
      rpc('wl_athlete_feeling_stats', { p_athlete_id: state.athleteId, p_days: 180 }),
      fetchAthleteRecentSessions(),
    ]);
    mergeAthleteBootstrap({ recent_sessions: recentSessions });
    mergeAthleteBootstrap({ feeling_stats: feelingStats || {} });
    state.athleteReportLoaded = true;
    return feelingStats;
  });
}

async function loadAthleteFeelingReport({ force = false } = {}) {
  const period = state.feelingPeriod; const anchor = state.feelingAnchor;
  const key = `${period}|${anchor}`;
  if (!force && state.feelingReport && state.feelingReportKey === key) return state.feelingReport;
  return athleteSingleFlight(`feelings:${key}`, async () => {
    const report = await rpc('wl_athlete_feeling_report', {
      p_athlete_id: state.athleteId,
      p_period: period,
      p_anchor: anchor,
    });
    const sessions = report?.sessions || [];
    const metrics = new Array(sessions.length);
    let cursor = 0;
    await Promise.all(Array.from({ length: Math.min(4, sessions.length) }, async () => {
      while (cursor < sessions.length) {
        const index = cursor++;
        const row = sessions[index];
        const detail = await rpc('wl_athlete_session_detail', { p_session_id: row.session_id });
        if (!detail) throw new Error('Statistiche della seduta non disponibili');
        metrics[index] = { ...row, volume_kg: detail.volume_kg ?? 0, completed_set_count: detail.completed_sets ?? 0, exercise_count: (detail.exercises || []).length };
      }
    }));
    if (key !== `${state.feelingPeriod}|${state.feelingAnchor}`) return report;
    if (report) report.report_sessions = metrics;
    state.feelingReport = report || null;
    state.feelingReportKey = key;
    return report;
  });
}

async function loadAthletePrData({ force = false } = {}) {
  if (state.athletePrLoaded && !force) return state.bootstrap?.pr_history || [];
  return athleteSingleFlight('prs', async () => {
    const [bootstrap, prHistory] = await Promise.all([
      rpc('wl_training_bootstrap', { p_athlete_id: state.athleteId }),
      rpc('wl_athlete_pr_history', { p_athlete_id: state.athleteId }),
    ]);
    // PR loading must never overwrite independently loaded sessions/statistics.
    mergeAthleteBootstrap({ current_pr: bootstrap?.current_pr || [], pr_history: prHistory || [] });
    state.athletePrLoaded = true;
    return prHistory;
  });
}

async function loadAthleteFrequentData({ force = false } = {}) {
  if (state.athleteFrequentLoaded && !force) return state.frequentPersonalExercises || [];
  return athleteSingleFlight('frequent', async () => {
    const frequent = await rpc('wl_athlete_frequent_personal_exercises', { p_athlete_id: state.athleteId, p_limit: 8 });
    state.frequentPersonalExercises = frequent || [];
    mergeAthleteBootstrap({ frequent_personal_exercises: frequent || [] });
    state.athleteFrequentLoaded = true;
    return frequent;
  });
}

function invalidateAthleteDerivedData({ report = true, prs = true, frequent = true } = {}) {
  if (report) {
    state.athleteReportLoaded = false;
    state.feelingReport = null;
    state.feelingReportKey = '';
  }
  if (prs) state.athletePrLoaded = false;
  if (frequent) state.athleteFrequentLoaded = false;
}

async function loadAthleteData({ force = false } = {}) {
  if (state.athleteCoreLoaded && !force) return;
  return athleteSingleFlight('core', async () => {
    const referencePromise = state.exercises.length ? Promise.resolve() : loadReferenceData();
    const [bootstrap, schedule, recentSessions] = await Promise.all([
      rpc('wl_training_bootstrap', { p_athlete_id: state.athleteId }),
      rpc('wl_athlete_program_schedule', { p_athlete_id: state.athleteId }),
      fetchAthleteRecentSessions(),
      referencePromise,
    ]);
    mergeAthleteBootstrap({
      ...(bootstrap || {}),
      recent_sessions: recentSessions || [],
      program_schedule: schedule || [],
      feeling_stats: state.bootstrap?.feeling_stats || {},
      pr_history: state.bootstrap?.pr_history || [],
      frequent_personal_exercises: state.frequentPersonalExercises || [],
    });
    state.athleteCoreLoaded = true;
    await loadOpenSession();
  });
}

async function refreshAthleteCoreData({ includeOpenSession = true } = {}) {
  return athleteSingleFlight('core-refresh', async () => {
    const [bootstrap, schedule, recentSessions] = await Promise.all([
      rpc('wl_training_bootstrap', { p_athlete_id: state.athleteId }),
      rpc('wl_athlete_program_schedule', { p_athlete_id: state.athleteId }),
      fetchAthleteRecentSessions(),
    ]);
    mergeAthleteBootstrap({
      ...(bootstrap || {}),
      recent_sessions: recentSessions || [],
      program_schedule: schedule || [],
      feeling_stats: state.bootstrap?.feeling_stats || {},
      pr_history: state.bootstrap?.pr_history || [],
      frequent_personal_exercises: state.frequentPersonalExercises || [],
    });
    state.athleteCoreLoaded = true;
    if (includeOpenSession) await loadOpenSession();
  });
}

async function refreshAthleteRouteData(routeName, { force = false } = {}) {
  if (!state.athleteCoreLoaded || force) await refreshAthleteCoreData({ includeOpenSession: true });
  if (routeName === 'report') await Promise.all([loadAthleteReportData({ force }), loadAthleteFeelingReport({ force }), loadAthletePrData({ force })]);
  if (routeName === 'feelings') await loadAthleteFeelingReport({ force });
  if (routeName === 'prs') await loadAthletePrData({ force });
  if (routeName === 'exercises' || routeName === 'training') await loadAthleteFrequentData({ force });
}

function primeAthleteRouteData(routeName) {
  if (state.role !== 'athlete') return;
  let needsLoad = false;
  if (!state.athleteCoreLoaded) needsLoad = true;
  if (routeName === 'report' && !state.athleteReportLoaded) needsLoad = true;
  if (routeName === 'feelings' || routeName === 'report') {
    const key = `${state.feelingPeriod}|${state.feelingAnchor}`;
    if (!state.feelingReport || state.feelingReportKey !== key) needsLoad = true;
  }
  if (['prs', 'report'].includes(routeName) && !state.athletePrLoaded) needsLoad = true;
  if ((routeName === 'exercises' || routeName === 'training') && !state.athleteFrequentLoaded) needsLoad = true;
  if (!needsLoad) return;
  refreshAthleteRouteData(routeName).then(() => {
    if (state.route === routeName) render();
  }).catch((error) => toast(error?.message || 'Aggiornamento sezione non riuscito', true));
}

function ensureCoachDataBackground() {
  if (state.coachData || state.coachLoadPromise) return state.coachLoadPromise;
  state.coachLoadPromise = Promise.all([
    state.exercises.length ? Promise.resolve() : loadReferenceData(),
    loadCoachData(),
  ]).then(() => {
    if (state.route === 'coach') renderCoach();
  }).catch((error) => {
    toast(error?.message || 'Area Allenatore non disponibile', true);
  }).finally(() => {
    state.coachLoadPromise = null;
  });
  return state.coachLoadPromise;
}

function ensureAdminDataBackground() {
  if ((state.adminData?.users || []).length || state.adminLoadPromise) return state.adminLoadPromise;
  state.adminLoadPromise = Promise.all([
    state.exercises.length ? Promise.resolve() : loadReferenceData(),
    loadAdminData(),
  ]).then(() => {
    if (state.route === 'admin' || state.route === 'dashboard') render();
  }).catch((error) => {
    toast(error?.message || 'Area Admin non disponibile', true);
  }).finally(() => {
    state.adminLoadPromise = null;
  });
  return state.adminLoadPromise;
}

async function loadOpenSession(preserveDrafts = true) {
  if (!state.athleteId) return;
  const { data: session, error } = await supabase
    .from('wl_sessions')
    .select('id,athlete_id,session_date,title,session_type,status,program_day_id,origin,final_notes')
    .eq('athlete_id', state.athleteId)
    .eq('status', 'open')
    .maybeSingle();
  if (error) throw error;
  if (!session) {
    state.openSession = null;
    state.personalLoadDrafts = {};
    state.personalDraftSessionId = null;
    return;
  }

  const { data: exerciseRows, error: exerciseError } = await supabase
    .from('wl_session_exercises')
    .select('id,exercise_id,sort_order,notes,physical_feeling,technique_quality,rpe,pain,completed')
    .eq('session_id', session.id)
    .order('sort_order');
  if (exerciseError) throw exerciseError;

  const ids = (exerciseRows || []).map((row) => row.id);
  let setRows = [];
  if (ids.length) {
    const setResult = await supabase
      .from('wl_session_sets')
      .select('id,session_exercise_id,set_order,reps,weight_kg,rpe,feeling_score,completed,is_warmup,notes')
      .in('session_exercise_id', ids)
      .order('set_order');
    if (setResult.error) throw setResult.error;
    setRows = setResult.data || [];
  }

  const grouped = new Map();
  for (const row of exerciseRows || []) {
    const exercise = state.exercises.find((item) => item.id === row.exercise_id);
    const key = row.exercise_id;
    if (!grouped.has(key)) {
      grouped.set(key, {
        exerciseId: row.exercise_id,
        name: exercise?.display_name || 'Esercizio',
        physical: row.physical_feeling ?? 7,
        technique: row.technique_quality ?? 7,
        rpe: Number(row.rpe ?? 7),
        pain: row.pain ?? 0,
        note: /^(Blocco|Carico) \d+/.test(row.notes || '') ? '' : (row.notes || ''),
        blocks: [],
      });
    }
    const group = grouped.get(key);
    const blockSets = setRows.filter((set) => set.session_exercise_id === row.id).map((set) => ({
      id: set.id,
      order: set.set_order,
      reps: set.reps ?? 0,
      kg: Number(set.weight_kg ?? 0),
      rpe: Number(set.rpe ?? 0),
      feeling: set.feeling_score == null ? null : Number(set.feeling_score),
      done: Boolean(set.completed),
      warmup: Boolean(set.is_warmup),
      notes: set.notes || '',
    }));
    group.blocks.push({
      sessionExerciseId: row.id,
      name: isPersonalSession(session) ? `Carico ${group.blocks.length + 1}` : (row.notes?.startsWith('Blocco ') ? row.notes : `Blocco ${group.blocks.length + 1}`), 
      sets: blockSets,
    });
  }

  state.openSession = {
    id: session.id,
    title: session.title || 'Sessione libera',
    programDayId: session.program_day_id || null,
    origin: session.origin || (session.program_day_id ? 'coach_program' : 'athlete_personal'),
    sessionDate: session.session_date || null,
    finalNotes: session.final_notes || '',
    exercises: [...grouped.values()],
  };
  hydratePersonalLoadDrafts({ preserve: preserveDrafts });
}
function sanitizeCoachData(data) {
  return data || {};
}

async function loadCoachData() {
  const allowedPeriods = [7, 30, 90];
  state.coachPeriod = allowedPeriods.includes(Number(state.coachPeriod)) ? Number(state.coachPeriod) : 30;
  const snapshot = await rpc('wl_coach_redesign_snapshot', {
    p_athlete_id: state.selectedAthlete || null,
    p_days: state.coachPeriod,
  });
  state.coachData = sanitizeCoachData(snapshot);
  const workspace = state.coachData?.workspace || [];
  const snapshotAthlete = state.coachData?.selected_athlete_id || null;
  if (!state.selectedAthlete || !workspace.some((item) => item.athlete_id === state.selectedAthlete)) state.selectedAthlete = snapshotAthlete || workspace[0]?.athlete_id || null;
  if (state.role === 'coach' && !workspace.length) state.selectedAthlete = null;
  state.coachExerciseFocus = null;
  state.coachAthleteStats = null;
  resetProgramDraft();
  state.programDayEditDate = null;
}

async function loadAdminData() {
  state.adminData = await adminApi({ action: 'list' });
}

function navItems() {
  if (state.role === 'athlete') {
    return [
      ['dashboard', '⌂', 'Dashboard'], ['training', '≡', 'Allenamento'], ['exercises', '＋', 'Esercizi'],
      ['report', '▥', 'Report'], ['history', '↺', 'Storico'], ['profile', '◎', 'Profilo'],
    ];
  }
  if (state.role === 'coach') return [['coach', '◇', 'Allenatore'], ['profile', '◎', 'Profilo']];
  return [['dashboard', '⌂', 'Dashboard'], ['coach', '◇', 'Allenatore'], ['admin', '⚙', 'Admin'], ['profile', '◎', 'Profilo']];
}

function mobileNavIcon(routeName) {
  const paths = {
    dashboard: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    training: '<path d="M6 6h15M6 12h15M6 18h15"/><path d="M3 6h.01M3 12h.01M3 18h.01"/>',
    exercises: '<path d="M12 4v16M4 12h16"/>',
    report: '<path d="M4 20V10M12 20V4M20 20v-7"/>',
    history: '<path d="M3 11a9 9 0 1 1 2.7 7M3 4v7h7M12 7v5l3 2"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    coach: '<path d="m12 3 9 9-9 9-9-9z"/>',
    admin: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><circle cx="12" cy="12" r="6"/>',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths[routeName] || paths.dashboard}</svg>`;
}

function updateMobileNavIndicator(routeName) {
  const nav = qs('#mobileNav');
  if (!nav) return;
  const buttons = qsa('.mobile-nav-item', nav);
  const index = buttons.findIndex((button) => button.dataset.route === routeName);
  nav.style.setProperty('--nav-count', Math.max(1, buttons.length));
  nav.style.setProperty('--active-nav-index', Math.max(0, index));
  nav.classList.toggle('has-active', index >= 0);
  buttons.forEach((button) => {
    const active = button.dataset.route === routeName;
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
}

function renderNav() {
  const items = navItems();
  qs('#nav').innerHTML = items.map(([routeName, icon, label]) => `<button class="nav-item" data-route="${routeName}"><span>${icon}</span>${label}</button>`).join('');
  qs('#mobileNav').innerHTML = items.slice(0, 5).map(([routeName, icon, label]) => `<button type="button" class="mobile-nav-item" data-route="${routeName}" aria-label="${esc(label)}"><span>${mobileNavIcon(routeName)}</span><small>${label.replace('Personal Record', 'PR')}</small></button>`).join('');
  qsa('[data-route]').forEach((button) => button.addEventListener('click', () => route(button.dataset.route)));
  updateMobileNavIndicator(state.route);
}

function rootRouteForRole() {
  return state.role === 'coach' ? 'coach' : 'dashboard';
}

function updateBackButton() {
  const button = qs('#backScreen');
  if (!button) return;
  const nestedCoach = state.route === 'coach' && ['program', 'day', 'editor'].includes(state.coachView);
  const nestedTraining = state.route === 'training' && Boolean(state.savedSessionTraining);
  const hasHistory = Array.isArray(state.routeHistory) && state.routeHistory.length > 0;
  const atRoot = state.route === rootRouteForRole() && !nestedCoach && !nestedTraining;
  button.classList.toggle('is-disabled', atRoot && !hasHistory);
  button.disabled = atRoot && !hasHistory;
}

function goBackInApp() {
  if (state.route === 'coach') {
    if (state.coachView === 'day') {
      state.coachView = 'program';
      state.coachDayDate = null;
      renderCoach();
      updateBackButton();
      return;
    }
    if (state.coachView === 'program') {
      state.coachView = 'mesocycles';
      state.coachProgramId = null;
      renderCoach();
      updateBackButton();
      return;
    }
    if (state.coachView === 'editor') {
      const editingExisting = Boolean(state.programDraft?.programId || state.coachProgramId);
      state.coachView = editingExisting && state.coachProgramId ? 'program' : 'mesocycles';
      state.coachDayDate = null;
      renderCoach();
      updateBackButton();
      return;
    }
  }
  if (state.route === 'training' && state.savedSessionTraining) {
    state.savedSessionTraining = false;
    state.sessionDetail = null;
    state.sessionDetailEditing = false;
    renderTraining();
    updateBackButton();
    return;
  }
  const previous = state.routeHistory.pop();
  if (previous && previous !== state.route) {
    route(previous, { recordHistory: false });
    return;
  }
  const rootRoute = rootRouteForRole();
  if (state.route !== rootRoute) route(rootRoute, { recordHistory: false });
  else updateBackButton();
}

async function route(routeName, { recordHistory = true } = {}) {
  if (state.role === 'athlete' && ['prs', 'feelings'].includes(routeName)) routeName = 'report';
  const allowed = new Set(navItems().map((item) => item[0]));
  if (!allowed.has(routeName)) routeName = navItems()[0][0];
  if (recordHistory && state.route && state.route !== routeName) state.routeHistory.push(state.route);
  state.route = routeName;
  if (routeName !== 'training') state.savedSessionTraining = false;
  qs('#sidebar').classList.remove('open');
  qs('#sidebarScrim')?.classList.remove('open');
  qs('#menu')?.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('nav-open');
  qsa('.nav-item,.mobile-nav-item').forEach((button) => button.classList.toggle('active', button.dataset.route === routeName));
  updateMobileNavIndicator(routeName);
  const titles = { dashboard: 'Dashboard', training: 'Allenamento', exercises: 'Esercizi', report: 'Report', prs: 'Personal Record', history: 'Storico', feelings: 'Sensazioni', coach: 'Allenatore', admin: 'Amministrazione', profile: 'Profilo' };
  qs('#pageTitle').textContent = titles[routeName] || 'Weightlifting';
  if (routeName === 'coach' && !state.coachData) ensureCoachDataBackground();
  if (routeName === 'admin' && !(state.adminData?.users || []).length) ensureAdminDataBackground();
  render();
  primeAthleteRouteData(routeName);
  updateBackButton();
}

function render() {
  if (state.route === 'dashboard') renderDashboard();
  if (state.route === 'training') renderTraining();
  if (state.route === 'exercises') renderExercises();
  if (state.route === 'report') renderReport();
  if (state.route === 'prs') renderPrs();
  if (state.route === 'history') renderHistory();
  if (state.route === 'feelings') renderFeelings();
  if (state.route === 'coach') renderCoach();
  if (state.route === 'admin') renderAdmin();
  if (state.route === 'profile') renderProfile();
}

function renderDashboard() {
  if (state.role === 'admin') {
    const users = state.adminData?.users || [];
    const athletes = state.adminData?.athletes || [];
    qs('#content').innerHTML = `
      <section class="hero"><div><span class="badge">ADMIN</span><h2>Ciao, ${esc(state.me.display_name)}</h2><p>Gestisci utenti, atleti, programmi e attività Weightlifting.</p></div><button class="btn primary" id="openAdmin">Gestisci utenti →</button></section>
      <div class="kpis">
        <article class="card good"><small>Stato</small><strong>OPERATIVO</strong><span>Dati reali abilitati</span></article>
        <article class="card"><small>Account</small><strong>${users.length}</strong><span>${users.filter((user) => user.active).length} attivi</span></article>
        <article class="card"><small>Atleti</small><strong>${athletes.length}</strong><span>profili disponibili</span></article>
        <article class="card"><small>Ruoli</small><strong>3</strong><span>Atleta · Allenatore · Admin</span></article>
      </div>`;
    qs('#openAdmin').addEventListener('click', () => route('admin'));
    return;
  }

  const sessions = state.bootstrap?.recent_sessions || [];
  const schedule = sortedAthleteSchedule();
  const scheduledToday = schedule.find((item) => item.workout_date === today()) || null;
  const openScheduleItem = state.openSession?.programDayId && !isPersonalSession(state.openSession)
    ? schedule.find((item) => String(item.day_id || '') === String(state.openSession.programDayId)) || schedule.find((item) => item.session_status === 'open') || null
    : null;
  const currentItem = state.openSession ? (openScheduleItem || scheduledToday) : scheduledToday;
  const currentTitle = state.openSession?.title || currentItem?.focus || currentItem?.day_title || currentItem?.program_title || 'Allenamento personale';
  const currentMeta = state.openSession
    ? `Sessione in corso · ${new Date(`${state.openSession.sessionDate || today()}T00:00:00`).toLocaleDateString('it-IT')}`
    : currentItem
      ? `${new Date(`${currentItem.workout_date}T00:00:00`).toLocaleDateString('it-IT')} · ${currentItem.program_title || 'Mesociclo'}`
      : 'Crea una nuova seduta e inserisci gli esercizi in pochi passaggi.';

  let primaryAction = '<button class="btn primary wide" id="insertWorkout">Nuovo allenamento personale</button>';
  let secondaryAction = '';
  if (state.openSession) {
    primaryAction = '<button class="btn primary wide" id="goTraining">Riprendi allenamento</button>';
    secondaryAction = '<button class="btn ghost wide" id="insertWorkout">Nuovo allenamento personale</button>';
  } else if (currentItem?.session_status === 'completed') {
    primaryAction = '<button class="btn primary wide" id="insertWorkout">Nuovo allenamento personale</button>';
    secondaryAction = currentItem.session_id ? `<button class="btn ghost wide" data-open-saved-session="${currentItem.session_id}">Apri allenamento di oggi</button>` : '';
  } else if (currentItem) {
    primaryAction = `<button class="btn primary wide" data-start-program-day="${currentItem.day_id}">Inizia allenamento programmato</button>`;
    secondaryAction = '<button class="btn ghost wide" id="insertWorkout">Allenamento personale</button>';
  }

  qs('#content').innerHTML = `
    <section class="card home-new-workout">
      <div class="home-new-workout-copy"><p class="eyebrow">NUOVO ALLENAMENTO</p><h2>${esc(currentTitle)}</h2><p class="muted">${esc(currentMeta)}</p></div>
      <div class="home-new-workout-actions">${primaryAction}${secondaryAction}</div>
    </section>
    <section class="card home-calendar-card">
      <div class="card-head"><div><p class="eyebrow">CALENDARIO</p><h2>Mesociclo</h2><p class="muted">Programmati, completati e allenamenti personali in un’unica vista.</p></div></div>
      <div class="inline-schedule-calendar">${renderAthleteCalendar()}<div id="calendarWorkoutDetail">${renderSelectedCalendarWorkout()}</div></div>
    </section>
    <section class="card recent-sessions-card home-recent-sessions">
      <div class="card-head"><div><p class="eyebrow">ULTIME SEDUTE</p><h2>Allenamenti recenti</h2><p class="muted">Le ultime sedute completate, dalla più recente.</p></div><button class="link" id="goHistory">Vedi tutto →</button></div>
      ${sessions.length ? sessions.slice(0, 5).map(sessionRow).join('') : '<p class="muted">Nessuna seduta ancora registrata.</p>'}
    </section>`;

  qs('#goTraining')?.addEventListener('click', () => route('training'));
  qs('#insertWorkout')?.addEventListener('click', () => openInsertWorkoutDialog());
  qs('#goHistory')?.addEventListener('click', () => route('history'));
  bindAthleteDashboard();
  bindAthleteSchedule();
}

function reportPeriodBounds() {
  const d = new Date(`${state.feelingAnchor}T12:00:00`);
  const start = new Date(d); const end = new Date(d);
  if (state.feelingPeriod === 'week') { start.setDate(d.getDate() - (d.getDay() + 6) % 7); end.setTime(start.getTime()); end.setDate(start.getDate() + 6); }
  if (state.feelingPeriod === 'month') { start.setDate(1); end.setMonth(d.getMonth() + 1, 0); }
  if (state.feelingPeriod === 'quarter') { start.setMonth(Math.floor(d.getMonth() / 3) * 3, 1); end.setMonth(start.getMonth() + 3, 0); }
  if (state.feelingPeriod === 'year') { start.setMonth(0, 1); end.setMonth(11, 31); }
  return { start: dateKey(start), end: dateKey(end) };
}

function reportDateMatches(date) {
  const { start, end } = reportPeriodBounds();
  const value = String(date || '').slice(0, 10);
  return value >= start && value <= end;
}

function renderReportPeriodControls(report) {
  const periods = [['day','Giorno'],['week','Settimana'],['month','Mese'],['quarter','Trimestre'],['year','Anno']];
  const bounds = reportPeriodBounds();
  report = report || { period: state.feelingPeriod, anchor: state.feelingAnchor, current_start: bounds.start, current_period_end: bounds.end };
  const previousTitle = feelingPreviousTitle(report);
  return `    <div class="feeling-period-tabs" role="tablist" aria-label="Periodo report">
      ${periods.map(([key,label]) => `<button type="button" data-feeling-period="${key}" class="${state.feelingPeriod === key ? 'active' : ''}">${label}</button>`).join('')}
    </div>

    <div class="feeling-period-nav card">
      <button type="button" id="feelingPrevPeriod" class="icon-btn" aria-label="Periodo precedente">←</button>
      <div><small>PERIODO</small><strong>${esc(feelingPeriodTitle(report))}</strong><span>confronto: ${esc(previousTitle)}</span></div>
      <button type="button" id="feelingToday" class="btn ghost mini">Oggi</button>
      <button type="button" id="feelingNextPeriod" class="icon-btn" aria-label="Periodo successivo">→</button>
    </div>

`;
}

function renderActiveReport() {
  if (state.route === 'report') renderReport();
  else if (state.route === 'feelings') renderFeelings();
}

function renderReport() {
  if (state.role !== 'athlete') return renderDashboard();
  qs('#content').innerHTML = `
    <div class="section-head report-head"><div><p class="eyebrow">REPORT · ${APP_VERSION}</p><h2>Andamento e statistiche</h2><p class="muted">Tutti i grafici dell’area Atleta sono raccolti qui.</p></div></div>
    ${renderReportPeriodControls(state.feelingReportKey === `${state.feelingPeriod}|${state.feelingAnchor}` ? state.feelingReport : null)}
    ${state.athleteCoreLoaded && state.feelingReportKey === `${state.feelingPeriod}|${state.feelingAnchor}` && state.feelingReport ? renderAthleteStatistics({ showHeader: false, periodFiltered: true }) : '<article class="card feeling-loading-card"><div class="inline-loader"></div><b>Carico le statistiche degli allenamenti…</b></article>'}
    <section id="reportFeelings" class="unified-report-section" aria-label="Sensazioni"></section>
    <section id="reportPrs" class="unified-report-section" aria-label="Personal Record"></section>`;
  renderFeelings();
  renderPrs();
  bindReportPeriodControls();
}

function sessionFeelingMeta(value) {
  if (value == null || value === '') return { emoji: '—', label: 'Nessun feedback' };
  const score = Number(value);
  if (score >= 10) return { emoji: '💣', label: 'A bombazza' };
  if (score >= 8) return { emoji: '🔥', label: 'Sessione ottima' };
  if (score >= 5) return { emoji: '😏', label: 'Sessione normale' };
  return { emoji: '😩', label: 'Sessione male' };
}

function sessionRow(session) {
  const feeling = sessionFeelingMeta(session.overall_feeling);
  const content = `<div><b>${esc(session.title || 'Allenamento')}</b><small>${esc(session.session_date || '')}</small></div><span>${fmt(session.volume_kg)} kg</span><span>${feeling.emoji} ${esc(feeling.label)}</span>`;
  if (!session.session_id) return `<div class="row">${content}</div>`;
  return `<button type="button" class="row recent-session-row" data-session-detail="${session.session_id}">${content}<span class="recent-session-open">Apri ›</span></button>`;
}

function prRow(pr) {
  return `<div class="row"><div><b>${esc(pr.exercise_name || 'Esercizio')}</b><small>${esc(pr.record_date || '')} · ${pr.reps || 1} rep</small></div><span class="accent">${Number(pr.weight_kg || 0)} kg</span></div>`;
}

function sortedAthleteSchedule() {
  return [...(state.bootstrap?.program_schedule || [])].sort((a, b) => String(a.workout_date || '').localeCompare(String(b.workout_date || '')) || Number(a.day_order || 0) - Number(b.day_order || 0));
}

function compactExerciseBlocks(exercise) {
  const blocks = Array.isArray(exercise.blocks) ? exercise.blocks : [{ sets: exercise.sets, reps: exercise.reps, load_summary: exercise.load_summary }];
  return blocks.map((block) => `${block.sets ?? 0}×${block.reps ?? '—'}${block.load_summary ? ` · ${block.load_summary}` : ''}`);
}

function renderScheduleExercises(item) {
  return (item?.exercises || []).map((exercise) => `<div class="schedule-exercise"><b>${esc(exercise.exercise_name || 'Esercizio')}</b><div>${compactExerciseBlocks(exercise).map((text) => `<span>${esc(text)}</span>`).join('')}</div></div>`).join('') || '<p class="muted">Nessun esercizio.</p>';
}

function renderWorkoutText(item) {
  if (!item) return '<p>Nessun allenamento programmato.</p>';
  return `<div class="workout-text-list">${(item.exercises || []).map((exercise) => `<p><b>${esc(exercise.exercise_name || 'Esercizio')}</b> — ${esc(compactExerciseBlocks(exercise).join(' · '))}</p>`).join('')}</div>`;
}

function renderOpenSessionWorkoutText(session) {
  const exercises = session?.exercises || [];
  if (!exercises.length) return '<p>Sessione aperta senza esercizi inseriti.</p>';
  return `<div class="workout-text-list">${exercises.map((exercise) => {
    const blocks = (exercise.blocks || []).map((block) => {
      const sets = block.sets || [];
      const first = sets[0] || {};
      const completed = sets.filter((set) => set.done).length;
      const load = Number(first.kg || 0) > 0 ? ` · ${first.kg} kg` : '';
      return `${sets.length}×${first.reps ?? '—'}${load} · ${completed}/${sets.length} fatte`;
    });
    return `<p><b>${esc(exercise.name || 'Esercizio')}</b> — ${esc(blocks.join(' · '))}</p>`;
  }).join('')}</div>`;
}

function renderAthleteSchedule(limit = null) {
  const schedule = sortedAthleteSchedule();
  if (!schedule.length) return '<p class="muted">Nessun allenamento pubblicato dall’Allenatore.</p>';
  const future = schedule.filter((item) => String(item.workout_date || '') >= today() || item.session_status === 'open');
  const completedNewestFirst = schedule
    .filter((item) => item.session_status === 'completed')
    .sort((a, b) => String(b.workout_date || '').localeCompare(String(a.workout_date || '')) || Number(b.day_order || 0) - Number(a.day_order || 0));
  const notCompleted = schedule.filter((item) => item.session_status !== 'completed');
  // Accesso Atleta: le sedute completate sono sempre mostrate dalla più recente alla più vecchia.
  // Le giornate ancora da fare/in corso restano invece nell'ordine cronologico del programma.
  const source = limit
    ? (future.length ? future : (completedNewestFirst.length ? completedNewestFirst : [...schedule].reverse()))
    : [...notCompleted, ...completedNewestFirst];
  const visible = limit ? source.slice(0, limit) : source;
  return `<div class="schedule-list compact">${visible.map((item) => {
    let action = `<button class="btn primary mini" data-start-program-day="${item.day_id}">Avvia</button>`;
    if (item.session_status === 'completed') action = item.session_id ? `<div class="schedule-completed-actions"><span class="schedule-status done">✅ Completato</span><button class="btn ghost mini" data-open-saved-session="${item.session_id}">Apri sessione</button></div>` : '<span class="schedule-status done">✅ Completato</span>';
    else if (item.session_status === 'open') action = '<button class="btn primary mini" data-resume-session>Riprendi</button>';
    else if (state.openSession) action = '<button class="btn ghost mini" data-resume-session>Riprendi sessione aperta</button>';
    const date = item.workout_date ? new Date(`${item.workout_date}T00:00:00`).toLocaleDateString('it-IT') : '—';
    const key = String(item.day_id || item.workout_date || 'day');
    const hasPreference = Object.prototype.hasOwnProperty.call(state.athleteExpandedDays, key);
    const expanded = hasPreference ? Boolean(state.athleteExpandedDays[key]) : item.session_status === 'open' || item.workout_date === today();
    const personalBadge = item.session_origin === 'athlete_personal' ? '<span class="personal-workout-badge">Inserito dall’atleta</span>' : '';
    return `<section class="schedule-day ${expanded ? 'expanded' : 'collapsed'}"><div class="schedule-day-head"><button type="button" class="schedule-day-toggle" data-toggle-schedule-day="${esc(key)}" aria-expanded="${expanded}" aria-controls="schedule-day-body-${esc(key)}"><div><p class="schedule-date">${esc(date)}</p><h4>${esc(item.focus || item.day_title || item.program_title || 'Allenamento')}</h4><small>${esc(item.program_title || '')}</small>${personalBadge}</div><span class="schedule-chevron" aria-hidden="true">${expanded ? '⌃' : '⌄'}</span></button><div class="schedule-day-actions">${action}</div></div><div id="schedule-day-body-${esc(key)}" class="schedule-day-body ${expanded ? '' : 'hidden'}"><div class="schedule-exercises grouped">${renderScheduleExercises(item)}</div></div></section>`;
  }).join('')}</div>`;
}

function athleteCalendarProgram() {
  const schedule = sortedAthleteSchedule();
  if (!schedule.length) return null;
  const selected = schedule.find((row) => row.workout_date === state.calendarSelectedDate);
  const todayRow = schedule.find((row) => row.workout_date === today());
  const reference = selected || todayRow || schedule[0];
  return {
    id: reference.program_id,
    title: reference.program_title || 'Mesociclo',
    start: reference.start_date || schedule.find((row) => row.program_id === reference.program_id)?.workout_date || today(),
    end: reference.end_date || schedule.filter((row) => row.program_id === reference.program_id).slice(-1)[0]?.workout_date || today(),
  };
}

function athleteCalendarAnchor(program) {
  const start = new Date(`${program?.start || today()}T12:00:00`);
  const end = new Date(`${program?.end || program?.start || today()}T12:00:00`);
  const now = new Date(`${today()}T12:00:00`);
  const reference = now >= start && now <= end ? now : start;
  reference.setDate(1);
  reference.setMonth(reference.getMonth() + Number(state.calendarOffset || 0));
  return reference;
}

function renderAthleteCalendar() {
  const schedule = sortedAthleteSchedule();
  const program = athleteCalendarProgram();
  if (!program) return '<p class="muted">Nessun mesociclo pubblicato.</p>';
  const programItems = schedule.filter((row) => row.program_id === program.id);
  const completedCount = programItems.filter((row) => row.session_status === 'completed').length;
  const totalCount = programItems.length;
  const progress = totalCount ? Math.round(completedCount / totalCount * 100) : 0;
  const month = athleteCalendarAnchor(program);
  const monthStart = new Date(month);
  const startWeekday = (monthStart.getDay() + 6) % 7;
  const gridStart = new Date(monthStart);
  gridStart.setDate(monthStart.getDate() - startWeekday);
  const monthLabel = month.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  const period = `${new Date(`${program.start}T00:00:00`).toLocaleDateString('it-IT')} – ${new Date(`${program.end}T00:00:00`).toLocaleDateString('it-IT')}`;
  const weekdays = ['L','M','M','G','V','S','D'].map((day) => `<span>${day}</span>`).join('');
  const cells = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    const key = dateKey(date);
    const item = programItems.find((row) => row.workout_date === key);
    const outside = date.getMonth() !== month.getMonth();
    const personal = item?.session_origin === 'athlete_personal';
    const cls = [
      outside ? 'outside' : '',
      key === state.calendarSelectedDate ? 'active' : '',
      key === today() ? 'today' : '',
      item ? 'scheduled' : '',
      item?.session_status === 'completed' ? 'completed' : '',
      item?.session_status === 'open' ? 'open' : '',
      personal ? 'personal' : '',
    ].filter(Boolean).join(' ');
    const statusMarker = item?.session_status === 'completed' ? '✓' : item?.session_status === 'open' ? '↻' : item ? '•' : '';
    const personalMarker = personal ? '<em aria-label="Allenamento personale">A</em>' : '';
    return `<button type="button" class="mesocycle-calendar-day ${cls}" data-calendar-date="${key}" ${outside ? 'tabindex="-1"' : ''}><strong>${date.getDate()}</strong>${statusMarker ? `<i>${statusMarker}</i>` : ''}${personalMarker}</button>`;
  }).join('');
  return `<section class="mesocycle-calendar">
    <div class="mesocycle-calendar-hero">
      <div><p class="eyebrow">MESOCICLO</p><h3>${esc(program.title)}</h3><small>${esc(period)}</small></div>
      <div class="mesocycle-calendar-progress"><b>${progress}%</b><div><i style="width:${progress}%"></i></div><small>${completedCount}/${totalCount} giornate completate</small></div>
    </div>
    <div class="calendar-head mesocycle-calendar-head"><div><p class="eyebrow">CALENDARIO</p><h3>${esc(monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1))}</h3></div><div class="calendar-arrows"><button id="calendarToday" class="btn ghost mini" type="button">Oggi</button><button id="calendarPrev" class="icon-btn" aria-label="Mese precedente">←</button><button id="calendarNext" class="icon-btn" aria-label="Mese successivo">→</button></div></div>
    <div class="mesocycle-calendar-weekdays">${weekdays}</div>
    <div class="mesocycle-calendar-grid calendar-swipe-surface" id="athleteCalendarSwipe">${cells}</div>
    <div class="mesocycle-calendar-legend"><span><i class="done"></i>Completato</span><span><i class="today"></i>Oggi</span><span><i class="planned"></i>Programmato</span><span><i class="personal">A</i>Allenamento personale</span></div>
  </section>`;
}

function renderSelectedCalendarWorkout() {
  const item = sortedAthleteSchedule().find((row) => row.workout_date === state.calendarSelectedDate);
  const date = new Date(`${state.calendarSelectedDate || today()}T00:00:00`).toLocaleDateString('it-IT');
  if (!item) return `<div class="calendar-detail"><p class="schedule-date">${esc(date)}</p><p class="muted">Nessun allenamento programmato.</p></div>`;
  const status = item.session_status === 'completed' ? `<div class="schedule-completed-actions"><span class="schedule-status done">✅ ALLENAMENTO COMPLETATO</span>${item.session_id ? `<button class="btn ghost mini" data-open-saved-session="${item.session_id}">Apri sessione</button>` : ''}</div>` : item.session_status === 'open' ? '<button class="btn primary mini" data-resume-session>Riprendi</button>' : state.openSession ? '<button class="btn ghost mini" data-resume-session>Riprendi sessione aperta</button>' : `<button class="btn primary mini" data-start-program-day="${item.day_id}">Avvia</button>`;
  const personalBadge = item.session_origin === 'athlete_personal' ? '<span class="personal-workout-badge">Allenamento personale · inserito dall’atleta</span>' : '';
  return `<div class="calendar-detail"><div class="card-head"><div><p class="schedule-date">${esc(date)}</p><h3>${esc(item.focus || item.day_title || item.program_title || 'Allenamento')}</h3><small>${esc(item.program_title || '')}</small>${personalBadge}</div>${status}</div><div class="schedule-exercises grouped">${renderScheduleExercises(item)}</div></div>`;
}

function bindHorizontalSwipe(element, onPrevious, onNext) {
  if (!element) return;
  let startX = null;
  let startY = null;
  element.addEventListener('touchstart', (event) => {
    const touch = event.changedTouches?.[0];
    if (!touch) return;
    startX = touch.clientX;
    startY = touch.clientY;
  }, { passive: true });
  element.addEventListener('touchend', (event) => {
    if (startX == null || startY == null) return;
    const touch = event.changedTouches?.[0];
    if (!touch) return;
    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;
    startX = null;
    startY = null;
    if (Math.abs(dx) < 44 || Math.abs(dx) <= Math.abs(dy) * 1.2) return;
    if (dx < 0) onNext?.();
    else onPrevious?.();
  }, { passive: true });
}

function bindAthleteDashboard() {
  qsa('[data-schedule-view]').forEach((button) => button.addEventListener('click', () => { state.athleteScheduleView = button.dataset.scheduleView; renderDashboard(); }));
  qs('#calendarToday')?.addEventListener('click', () => {
    const program = athleteCalendarProgram();
    const start = program ? new Date(`${program.start}T12:00:00`) : new Date(`${today()}T12:00:00`);
    const end = program ? new Date(`${program.end}T12:00:00`) : start;
    const now = new Date(`${today()}T12:00:00`);
    state.calendarOffset = 0;
    state.calendarSelectedDate = now >= start && now <= end ? today() : (program?.start || today());
    renderDashboard();
  });
  qs('#calendarPrev')?.addEventListener('click', () => { state.calendarOffset -= 1; renderDashboard(); });
  qs('#calendarNext')?.addEventListener('click', () => { state.calendarOffset += 1; renderDashboard(); });
  qsa('[data-calendar-date]').forEach((button) => button.addEventListener('click', () => { state.calendarSelectedDate = button.dataset.calendarDate; renderDashboard(); }));
  bindHorizontalSwipe(qs('#athleteCalendarSwipe'), () => qs('#calendarPrev')?.click(), () => qs('#calendarNext')?.click());
}

function renderAthleteStatistics({ showHeader = true, periodFiltered = false } = {}) {
  const sessions = periodFiltered ? (state.feelingReport?.report_sessions || []) : (state.bootstrap?.recent_sessions || []);
  const totalVolume = sessions.reduce((sum, row) => sum + Number(row.volume_kg || 0), 0);
  const totalSets = sessions.reduce((sum, row) => sum + Number(row.completed_set_count ?? row.completed_sets ?? 0), 0);
  const totalExercises = sessions.reduce((sum, row) => sum + Number(row.exercise_count || 0), 0);
  const chartRows = (periodFiltered ? [...sessions] : sessions.slice(0, 8)).reverse();
  const maxVolume = Math.max(1, ...chartRows.map((row) => Number(row.volume_kg || 0)));
  const maxSets = Math.max(1, ...chartRows.map((row) => Number(row.completed_set_count ?? row.completed_sets ?? 0)));
  const feelingStats = periodFiltered ? { ...state.feelingReport.current, average_score: state.feelingReport.current?.average_score, distribution: state.feelingReport.distribution_current || [] } : (state.bootstrap?.feeling_stats || {});
  const averageFeeling = feelingStats.average_score == null ? { emoji: '—', label: 'Nessun feedback' } : sessionFeelingMeta(feelingStats.average_score);
  const distribution = new Map((feelingStats.distribution || []).map((row) => [Number(row.score), Number(row.count)]));
  const feelingScore = feelingStats.average_score == null ? null : clamp(feelingStats.average_score, 0, 10);
  const feelingPct = feelingScore == null ? 0 : Math.round(feelingScore * 10);
  const header = showHeader ? `<div class="section-head"><div><p class="eyebrow">STATISTICHE</p><h2>Andamento allenamenti</h2><p class="muted">Lettura rapida di volume, serie e sensazioni delle ${periodFiltered ? 'periodo selezionato' : 'ultime sedute'}.</p></div></div>` : "";
  return `<section class="athlete-stats">${header}<div class="athlete-stat-kpis"><article class="card athlete-glass"><small>Allenamenti</small><strong>${sessions.length}</strong><span>${periodFiltered ? 'periodo selezionato' : 'ultime sedute'}</span></article><article class="card athlete-glass"><small>Volume</small><strong>${fmt(totalVolume)} kg</strong><span>${periodFiltered ? 'periodo selezionato' : 'totale recente'}</span></article><article class="card athlete-glass"><small>Serie completate</small><strong>${totalSets}</strong><span>${periodFiltered ? 'periodo selezionato' : 'totale recente'}</span></article><article class="card athlete-glass"><small>Esercizi</small><strong>${totalExercises}</strong><span>${periodFiltered ? 'registrati nel periodo' : 'registrati nelle ultime sedute'}</span></article></div><div class="athlete-kinetica-grid"><article class="card athlete-glass athlete-trend-card"><div class="card-head"><div><p class="eyebrow">VOLUME</p><h3>Volume per seduta</h3></div><span class="trend-chip">kg</span></div><div class="athlete-trend-scroll">${chartRows.map((row) => `<div class="athlete-trend-day"><b>${fmt(row.volume_kg)}</b><div class="athlete-pillow-column"><i style="height:${Math.max(8, Math.round(Number(row.volume_kg || 0) / maxVolume * 100))}%"></i></div><small>${esc(String(row.session_date || '').slice(5))}</small></div>`).join('') || '<p class="muted">Nessun dato.</p>'}</div></article><article class="card athlete-glass athlete-trend-card"><div class="card-head"><div><p class="eyebrow">ADERENZA OPERATIVA</p><h3>Serie completate</h3></div><span class="trend-chip">serie</span></div><div class="athlete-trend-scroll">${chartRows.map((row) => `<div class="athlete-trend-day"><b>${Number(row.completed_set_count ?? row.completed_sets ?? 0)}</b><div class="athlete-pillow-column violet"><i style="height:${Math.max(8, Math.round(Number(row.completed_set_count ?? row.completed_sets ?? 0) / maxSets * 100))}%"></i></div><small>${esc(String(row.session_date || '').slice(5))}</small></div>`).join('') || '<p class="muted">Nessun dato.</p>'}</div></article><article class="card athlete-glass athlete-feeling-card"><div class="card-head"><div><p class="eyebrow">SENSAZIONI</p><h3>Feedback sulle alzate</h3></div></div><div class="athlete-feeling-wrap"><div class="athlete-feeling-ring" style="--athlete-ring:${feelingPct * 3.6}deg"><div><strong>${averageFeeling.emoji}</strong><b>${feelingScore == null ? '—' : feelingScore.toFixed(1)}</b><small>/ 10</small></div></div><div class="athlete-feeling-copy"><b>${esc(averageFeeling.label)}</b><small>${feelingStats.feedback_count ?? 0} feedback su ${feelingStats.completed_sets ?? 0} serie completate</small></div></div><div class="athlete-feeling-pills"><span>😩 <b>${distribution.get(3) || 0}</b></span><span>😏 <b>${distribution.get(6) || 0}</b></span><span>🔥 <b>${distribution.get(8) || 0}</b></span><span>💣 <b>${distribution.get(10) || 0}</b></span></div></article></div></section>`;
}

function bindAthleteSchedule() {
  qsa('[data-toggle-schedule-day]').forEach((button) => button.addEventListener('click', () => {
    const key = button.dataset.toggleScheduleDay;
    state.athleteExpandedDays[key] = button.getAttribute('aria-expanded') !== 'true';
    renderDashboard();
  }));
  qsa('[data-start-program-day]').forEach((button) => button.addEventListener('click', () => startSession(button.dataset.startProgramDay)));
  qsa('[data-resume-session]').forEach((button) => button.addEventListener('click', () => route('training')));
  qsa('[data-open-saved-session]').forEach((button) => button.addEventListener('click', () => openSavedSessionInTraining(button.dataset.openSavedSession)));
  qsa('[data-session-detail]').forEach((button) => button.addEventListener('click', () => openSessionDetail(button.dataset.sessionDetail)));
}

function coveringProgramForDate(value) {
  if (!value) return null;
  return (state.bootstrap?.published_programs || []).find((program) => {
    const start = String(program.start_date || '');
    const end = String(program.end_date || program.start_date || '');
    return start && value >= start && value <= end;
  }) || null;
}

function updatePersonalWorkoutDateUi() {
  const input = qs('#insertWorkoutDate');
  const note = qs('#insertWorkoutMesocycle');
  const value = input?.value || '';
  qsa('[data-workout-date-offset]').forEach((button) => {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + Number(button.dataset.workoutDateOffset || 0));
    button.classList.toggle('active', value === dateKey(d));
  });
  if (!note) return;
  const program = coveringProgramForDate(value);
  if (program) {
    note.className = 'mesocycle-auto-note linked';
    note.innerHTML = `<span aria-hidden="true">✓</span><div><b>${esc(program.title || 'Mesociclo')}</b><small>Questa seduta entrerà automaticamente in questo mesociclo perché la data è nel suo intervallo.</small></div>`;
  } else {
    note.className = 'mesocycle-auto-note neutral';
    note.innerHTML = '<span aria-hidden="true">i</span><div><b>Nessun mesociclo per questa data</b><small>La seduta verrà comunque salvata nello storico personale.</small></div>';
  }
}

function openInsertWorkoutDialog(prefillDate = today(), pendingExercise = null) {
  if (state.openSession) {
    toast('Hai già una sessione aperta. Concludila o eliminala prima di inserirne un’altra.', true);
    route('training');
    return;
  }
  state.pendingExerciseToAdd = pendingExercise || null;
  const dialog = qs('#insertWorkoutDialog');
  const dateInput = qs('#insertWorkoutDate');
  const titleInput = qs('#insertWorkoutTitle');
  const message = qs('#insertWorkoutMessage');
  if (!dialog || !dateInput || !titleInput) return;
  dateInput.max = today();
  dateInput.value = prefillDate && prefillDate <= today() ? prefillDate : today();
  titleInput.value = 'Allenamento libero';
  if (message) {
    message.textContent = pendingExercise?.display_name ? `Dopo la creazione aggiungerò automaticamente: ${pendingExercise.display_name}` : '';
    message.classList.toggle('context', Boolean(pendingExercise?.display_name));
  }
  updatePersonalWorkoutDateUi();
  dialog.showModal();
}

async function handleInsertWorkout(event) {
  event.preventDefault();
  if (state.openSession) {
    qs('#insertWorkoutDialog')?.close();
    route('training');
    return;
  }

  const sessionDate = qs('#insertWorkoutDate')?.value || '';
  const title = qs('#insertWorkoutTitle')?.value.trim() || 'Allenamento libero';
  const message = qs('#insertWorkoutMessage');

  if (!sessionDate) {
    if (message) message.textContent = 'Seleziona la data dell’allenamento.';
    return;
  }
  if (sessionDate > today()) {
    if (message) message.textContent = 'Non puoi inserire un allenamento in una data futura.';
    return;
  }

  setBusy(true, 'Creazione allenamento…');
  try {
    const pendingExercise = state.pendingExerciseToAdd;
    await rpc('wl_start_free_session', {
      p_athlete_id: state.athleteId,
      p_session_date: sessionDate,
      p_title: title,
      p_session_type: 'allenamento',
    });
    state.pendingExerciseToAdd = null;
    qs('#insertWorkoutDialog')?.close();
    state.focusQuickAddAfterReopen = !pendingExercise;
    await loadOpenSession(false);
    state.athleteFrequentLoaded = false;
    await route('training');
    if (pendingExercise && state.openSession) {
      await addExerciseByRow(pendingExercise);
    }
    toast(`Allenamento creato per ${new Date(`${sessionDate}T00:00:00`).toLocaleDateString('it-IT')}. Ora aggiungi gli esercizi.`);
  } catch (error) {
    if (message) message.textContent = error.message || 'Impossibile creare l’allenamento.';
    toast(error.message || 'Impossibile creare l’allenamento', true);
  } finally {
    setBusy(false);
  }
}

async function startSession(programDayId = null) {
  if (state.openSession) {
    route('training');
    return;
  }

  if (!programDayId) {
    openInsertWorkoutDialog();
    return;
  }

  setBusy(true, 'Apertura allenamento programmato…');
  try {
    await rpc('wl_start_session', {
      p_athlete_id: state.athleteId,
      p_program_day_id: programDayId,
      p_title: null,
      p_session_type: 'allenamento',
    });
    await loadOpenSession(false);
    route('training');
    toast('Allenamento programmato avviato');
  } catch (error) {
    toast(error.message || 'Impossibile aprire la sessione', true);
  } finally {
    setBusy(false);
  }
}

async function deleteCurrentSession() {
  if (!state.openSession) return;
  if (!window.confirm('Vuoi davvero eliminare questa sessione? Tutte le serie e i dati inseriti verranno cancellati definitivamente.')) return;
  const sessionId = state.openSession.id;
  setBusy(true, 'Eliminazione sessione…');
  try {
    await rpc('wl_delete_session', { p_session_id: sessionId });
    qs('#finishDialog')?.close();
    state.openSession = null;
    state.personalLoadDrafts = {};
    state.personalDraftSessionId = null;
    route('training');
    toast('Sessione eliminata');
  } catch (error) {
    toast(error.message || 'Sessione non eliminata', true);
  } finally {
    setBusy(false);
  }
}

async function reopenCompletedFreeSession(sessionId, { focusAddExercise = false } = {}) {
  if (!sessionId) return;
  if (state.openSession && String(state.openSession.id) !== String(sessionId)) {
    toast('Hai già una sessione aperta. Concludila o eliminala prima di riaprire questo allenamento.', true);
    await route('training');
    return;
  }
  setBusy(true, focusAddExercise ? 'Apertura aggiunta esercizi…' : 'Riapertura allenamento…');
  try {
    await rpc('wl_athlete_reopen_free_session', { p_session_id: sessionId });
    qs('#sessionDetailDialog')?.close();
    state.savedSessionTraining = false;
    state.sessionDetail = null;
    state.sessionDetailEditing = false;
    state.focusQuickAddAfterReopen = Boolean(focusAddExercise);
    await loadOpenSession(false);
    state.athleteFrequentLoaded = false;
    await route('training');
    toast(focusAddExercise ? 'Allenamento riaperto: aggiungi il nuovo esercizio' : 'Allenamento riaperto: puoi modificarlo e salvarlo di nuovo');
  } catch (error) {
    state.focusQuickAddAfterReopen = false;
    toast(error.message || 'Impossibile riaprire l’allenamento', true);
  } finally {
    setBusy(false);
  }
}

function renderReplaceExerciseResults(query = '') {
  const results = qs('#replaceExerciseResults');
  const search = qs('#replaceExerciseSearch');
  const selectedInput = qs('#replaceExerciseSelectedId');
  const pending = state.pendingExerciseReplacement;
  if (!results || !search || !selectedInput || !pending) return;
  const needle = String(query || '').trim().toLocaleLowerCase('it-IT');
  const frequentIds = new Set((state.frequentPersonalExercises || []).map((row) => String(row.exercise_id)));
  const matches = state.exercises
    .filter((exercise) => String(exercise.id) !== String(pending.oldExerciseId))
    .filter((exercise) => !needle || String(exercise.display_name || '').toLocaleLowerCase('it-IT').includes(needle))
    .sort((a, b) => {
      const af = frequentIds.has(String(a.id)) ? 0 : 1;
      const bf = frequentIds.has(String(b.id)) ? 0 : 1;
      return af - bf || String(a.display_name || '').localeCompare(String(b.display_name || ''), 'it');
    })
    .slice(0, 12);
  if (!matches.length) {
    results.innerHTML = `<div class="replace-exercise-empty">Nessun esercizio trovato per “${esc(query)}”.</div>`;
    return;
  }
  results.innerHTML = matches.map((exercise) => {
    const frequent = frequentIds.has(String(exercise.id));
    const selected = String(selectedInput.value || '') === String(exercise.id);
    return `<button type="button" class="replace-exercise-result ${selected ? 'selected' : ''}" data-replace-choice="${exercise.id}" role="option" aria-selected="${selected ? 'true' : 'false'}"><span><b>${esc(exercise.display_name)}</b>${frequent ? '<small>Usato di recente</small>' : '<small>Libreria esercizi</small>'}</span><i>${selected ? '✓' : '›'}</i></button>`;
  }).join('');
  qsa('[data-replace-choice]', results).forEach((button) => button.addEventListener('click', () => {
    const exercise = state.exercises.find((item) => String(item.id) === String(button.dataset.replaceChoice));
    selectedInput.value = button.dataset.replaceChoice || '';
    search.value = exercise?.display_name || '';
    renderReplaceExerciseResults(search.value);
  }));
}

function openReplaceExerciseDialog(sessionId, oldExerciseId, oldName) {
  if (!sessionId || !oldExerciseId) return;
  state.pendingExerciseReplacement = { sessionId, oldExerciseId, oldName: oldName || 'Esercizio' };
  const search = qs('#replaceExerciseSearch');
  const selectedInput = qs('#replaceExerciseSelectedId');
  const current = qs('#replaceExerciseCurrent');
  const message = qs('#replaceExerciseMessage');
  if (!search || !selectedInput || !current) return;
  current.textContent = oldName || 'Esercizio';
  search.value = '';
  selectedInput.value = '';
  if (message) message.textContent = '';
  renderReplaceExerciseResults('');
  qs('#replaceExerciseDialog').showModal();
  window.setTimeout(() => search.focus(), 80);
}

async function handleReplaceExercise(event) {
  event.preventDefault();
  const pending = state.pendingExerciseReplacement;
  const message = qs('#replaceExerciseMessage');
  if (!pending) return;
  const newExerciseId = qs('#replaceExerciseSelectedId')?.value || '';
  if (!newExerciseId) {
    if (message) message.textContent = 'Cerca e seleziona il nuovo esercizio dai risultati.';
    return;
  }
  if (newExerciseId === pending.oldExerciseId) {
    qs('#replaceExerciseDialog').close();
    state.pendingExerciseReplacement = null;
    return;
  }
  const newExercise = state.exercises.find((exercise) => exercise.id === newExerciseId);
  setBusy(true, 'Modifica esercizio…');
  try {
    const result = await rpc('wl_athlete_replace_session_exercise', {
      p_session_id: pending.sessionId,
      p_old_exercise_id: pending.oldExerciseId,
      p_new_exercise_id: newExerciseId,
    });
    const editingOpen = state.openSession?.id === pending.sessionId;
    const updatedDetail = editingOpen ? null : (result?.session || await rpc('wl_athlete_session_detail', { p_session_id: pending.sessionId }));
    qs('#replaceExerciseDialog').close();
    state.pendingExerciseReplacement = null;
    if (editingOpen) {
      await loadOpenSession(true);
      if (state.trainingExerciseFocus?.sessionId === pending.sessionId && state.trainingExerciseFocus.exerciseId === pending.oldExerciseId) state.trainingExerciseFocus.exerciseId = newExerciseId;
      delete state.collapsedExercises[`${pending.sessionId}|${newExerciseId}`];
    }
    invalidateAthleteDerivedData({ report: true, prs: true, frequent: true });
    if (state.savedSessionTraining && state.sessionDetail?.session_id === pending.sessionId) {
      state.sessionDetail = updatedDetail;
      renderSavedSessionTraining();
    } else if (state.sessionDetail?.session_id === pending.sessionId && qs('#sessionDetailDialog')?.open) {
      state.sessionDetail = updatedDetail;
      renderSessionDetailDialog();
    } else if (state.openSession?.id === pending.sessionId) {
      renderTraining();
    } else {
      render();
    }
    toast(`Esercizio modificato in ${newExercise?.display_name || 'nuovo esercizio'} senza cambiare serie e ripetizioni`);
  } catch (error) {
    if (message) message.textContent = error.message || 'Esercizio non modificato';
    toast(error.message || 'Esercizio non modificato', true);
  } finally {
    setBusy(false);
  }
}

const pendingExerciseAdds = new Set();

function sessionBlockFromResult(result, name) {
  return {
    sessionExerciseId: result.row.id, name,
    sets: result.sets.map((set) => ({
      id: set.id, order: set.set_order, reps: set.reps ?? 0,
      kg: Number(set.weight_kg ?? 0), rpe: Number(set.rpe ?? 0),
      feeling: set.feeling_score == null ? null : Number(set.feeling_score),
      done: Boolean(set.completed), warmup: Boolean(set.is_warmup), notes: set.notes || '',
    })),
  };
}

async function addExerciseByRow(exercise) {
  const session = state.openSession;
  if (!session) {
    openInsertWorkoutDialog(today(), exercise);
    return;
  }
  const key = `${session.id}|${exercise.id}`;
  if (pendingExerciseAdds.has(key)) return;
  pendingExerciseAdds.add(key);
  setBusy(true, 'Aggiunta esercizio…');
  try {
    let group = session.exercises.find((item) => item.exerciseId === exercise.id);
    const name = `${isPersonalSession(session) ? 'Carico' : 'Blocco'} ${(group?.blocks.length || 0) + 1}`;
    const result = await rpc('wl_session_add_load_row', {
      p_session_id: session.id, p_exercise_id: exercise.id, p_notes: name,
    });
    if (state.openSession !== session) return;
    if (!group) {
      group = { exerciseId: exercise.id, name: exercise.display_name, physical: 7, technique: 7, rpe: 7, pain: 0, note: '', blocks: [] };
      session.exercises.push(group);
    }
    group.blocks.push(sessionBlockFromResult(result, name));
    hydratePersonalLoadDrafts({ preserve: true });
    state.trainingExerciseFocus = { sessionId: session.id, exerciseId: exercise.id, scroll: true };
    delete state.collapsedExercises[`${session.id}|${exercise.id}`];
    if (state.route === 'training') renderTraining();
    toast('Esercizio aggiunto');
    return true;
  } catch (error) {
    toast(error.message || 'Errore aggiunta esercizio', true);
    return false;
  } finally {
    pendingExerciseAdds.delete(key);
    setBusy(false);
  }
}

function trainingExercisesForDisplay() {
  const exercises = state.openSession?.exercises || [];
  const focus = state.trainingExerciseFocus;
  if (focus?.sessionId !== state.openSession?.id) return exercises;
  return [...exercises.filter((e) => e.exerciseId === focus.exerciseId), ...exercises.filter((e) => e.exerciseId !== focus.exerciseId)];
}

function exercisePanelKey(sessionId, exerciseId) { return `${sessionId}|${exerciseId}`; }
function exerciseCollapseButton(key) {
  const collapsed = Boolean(state.collapsedExercises[key]);
  return `<button type="button" class="btn ghost mini exercise-collapse" data-collapse-exercise="${key}" aria-expanded="${!collapsed}" aria-controls="exercise-panel-${key.replaceAll('|', '-')}">${collapsed ? 'Espandi ▾' : 'Contrai ▴'}</button>`;
}
function exercisePanelAttributes(key) {
  return `data-exercise-panel id="exercise-panel-${key.replaceAll('|', '-')}" ${state.collapsedExercises[key] ? 'hidden' : ''}`;
}
function bindExercisePanels(root = document) {
  qsa('[data-collapse-exercise]', root).forEach((button) => button.addEventListener('click', () => {
    const key = button.dataset.collapseExercise;
    const panel = button.closest('[data-exercise-panel-key]')?.querySelector('[data-exercise-panel]');
    if (!panel) return;
    const collapsed = !panel.hidden;
    state.collapsedExercises[key] = collapsed;
    panel.hidden = collapsed;
    button.setAttribute('aria-expanded', String(!collapsed));
    button.textContent = collapsed ? 'Espandi ▾' : 'Contrai ▴';
  }));
}

let exerciseDeletionRefreshVersion = 0;

function updateDeletedExerciseSummary(detail) {
  if (!detail || !state.bootstrap?.recent_sessions) return;
  state.bootstrap.recent_sessions = state.bootstrap.recent_sessions.map((session) =>
    session.session_id !== detail.session_id ? session : {
      ...session,
      volume_kg: detail.volume_kg ?? 0,
      completed_set_count: detail.completed_sets ?? 0,
      exercise_count: (detail.exercises || []).length,
    });
}

async function refreshAfterExerciseDeletion(athleteId, version) {
  if (!athleteId) return;
  const [recentSessions, schedule] = await Promise.all([
    fetchAthleteRecentSessions(),
    rpc('wl_athlete_program_schedule', { p_athlete_id: athleteId }),
  ]);
  // Ignore a snapshot overtaken by another deletion or an account change.
  if (state.athleteId !== athleteId || version !== exerciseDeletionRefreshVersion) return;
  mergeAthleteBootstrap({ recent_sessions: recentSessions, program_schedule: schedule || [] });
  if (['history', 'dashboard'].includes(state.route) && !state.busy) render();
}

async function removeSessionExercise(sessionId, exerciseId, name) {
  if (state.busy || !sessionId || !exerciseId) return;
  if (!window.confirm(`Eliminare “${name || 'Esercizio'}” da questo allenamento? Verranno rimossi tutti i suoi blocchi, serie e feedback, anche se già salvati.`)) return;
  setBusy(true, 'Eliminazione esercizio…');
  let removed = false;
  try {
    const result = await rpc('wl_session_remove_exercise', { p_session_id: sessionId, p_exercise_id: exerciseId });
    removed = true;
    const refreshVersion = ++exerciseDeletionRefreshVersion;
    const athleteId = state.athleteId;
    updateDeletedExerciseSummary(result.session);
    if (state.openSession?.id === sessionId) {
      const group = state.openSession.exercises.find((e) => e.exerciseId === exerciseId);
      group?.blocks.forEach((block) => { delete state.personalLoadDrafts[block.sessionExerciseId]; });
      state.openSession.exercises = state.openSession.exercises.filter((e) => e.exerciseId !== exerciseId);
      if (state.trainingExerciseFocus?.exerciseId === exerciseId) state.trainingExerciseFocus = null;
    }
    if (state.sessionDetail?.session_id === sessionId) {
      state.sessionDetail = result.session;
      state.sessionDetailEditing = false;
    }
    invalidateAthleteDerivedData({ report: true, prs: true, frequent: true });
    if (state.savedSessionTraining && state.sessionDetail?.session_id === sessionId) renderSavedSessionTraining();
    else if (qs('#sessionDetailDialog')?.open && state.sessionDetail?.session_id === sessionId) renderSessionDetailDialog();
    else render();
    toast('Esercizio eliminato');
    // This refresh must never hold the deletion overlay or reset training inputs.
    refreshAfterExerciseDeletion(athleteId, refreshVersion).catch(() => {});
  } catch (error) {
    toast(removed ? 'Esercizio eliminato. Ricarica per aggiornare il riepilogo.' : (error.message || 'Esercizio non eliminato'), true);
  } finally { setBusy(false); }
}
function bindRemoveSessionExercises(root, sessionId) {
  qsa('[data-remove-session-exercise]', root).forEach((button) => button.addEventListener('click', () => removeSessionExercise(sessionId, button.dataset.removeSessionExercise, button.dataset.exerciseName)));
}

const pendingLoadRows = new Set();

async function addBlock(exerciseId) {
  const session = state.openSession;
  const group = session?.exercises.find((item) => item.exerciseId === exerciseId);
  const key = `${session?.id}|${exerciseId}`;
  if (!group || pendingLoadRows.has(key)) return;
  pendingLoadRows.add(key);
  setBusy(true, 'Aggiunta carico…');
  try {
    const name = `${isPersonalSession(session) ? 'Carico' : 'Blocco'} ${group.blocks.length + 1}`;
    const result = await rpc('wl_session_add_load_row', {
      p_session_id: session.id,
      p_exercise_id: exerciseId,
      p_notes: name,
    });
    // Use committed server IDs; never recreate the session or overwrite unsaved drafts.
    if (state.openSession !== session) return;
    group.blocks.push({
      sessionExerciseId: result.row.id,
      name,
      sets: result.sets.map((set) => ({
        id: set.id, order: set.set_order, reps: set.reps ?? 0,
        kg: Number(set.weight_kg ?? 0), rpe: Number(set.rpe ?? 0),
        feeling: set.feeling_score == null ? null : Number(set.feeling_score),
        done: Boolean(set.completed), warmup: Boolean(set.is_warmup), notes: set.notes || '',
      })),
    });
    hydratePersonalLoadDrafts({ preserve: true });
    if (state.route === 'training') rerenderTrainingPreserveScroll();
  } catch (error) {
    toast(error.message || 'Carico non aggiunto. Riprova.', true);
  } finally {
    pendingLoadRows.delete(key);
    setBusy(false);
  }
}

async function addSet(sessionExerciseId) {
  const block = state.openSession.exercises.flatMap((item) => item.blocks).find((item) => item.sessionExerciseId === sessionExerciseId);
  if (!block) return;
  const order = Math.max(0, ...block.sets.map((set) => set.order)) + 1;
  setBusy(true, 'Aggiunta serie…');
  try {
    await rpc('wl_session_upsert_set', {
      p_session_exercise_id: sessionExerciseId,
      p_set_order: order,
      p_reps: 3,
      p_weight_kg: 0,
      p_rpe: 7,
      p_completed: false,
      p_is_warmup: false,
      p_notes: null,
    });
    await loadOpenSession();
    renderTraining();
  } catch (error) {
    toast(error.message || 'Errore aggiunta serie', true);
  } finally {
    setBusy(false);
  }
}


function personalBlockIsLegacy(block) {
  return new Set((block?.sets || []).map((set) => `${Number(set.reps ?? 0)}`)).size > 1;
}

function draftFromBlock(block) {
  const first = block?.sets?.[0] || { reps: 3, kg: 0 };
  const count = Math.max(1, block?.sets?.length || 3);
  return {
    sessionExerciseId: block.sessionExerciseId,
    seriesCount: count,
    reps: Math.max(1, Number(first.reps || 3)),
    kg: Math.max(0, Number(first.kg || 0)),
    sets: Array.from({ length: count }, (_, index) => {
      const original = block.sets?.find((set) => Number(set.order) === index + 1);
      return {
        order: index + 1,
        kg: Number(original?.kg ?? first.kg ?? 0),
        done: Boolean(original?.done),
        feeling: original?.feeling == null ? null : Number(original.feeling),
      };
    }),
    dirty: false,
    savedAt: null,
  };
}

function hydratePersonalLoadDrafts({ preserve = true } = {}) {
  if (!isPersonalSession(state.openSession)) {
    state.personalLoadDrafts = {};
    state.personalDraftSessionId = null;
    return;
  }
  const sameSession = preserve && state.personalDraftSessionId === state.openSession.id;
  const previous = sameSession ? state.personalLoadDrafts : {};
  const next = {};
  state.openSession.exercises.forEach((exercise) => exercise.blocks.forEach((block) => {
    if (personalBlockIsLegacy(block)) return;
    next[block.sessionExerciseId] = previous[block.sessionExerciseId] || draftFromBlock(block);
  }));
  state.personalLoadDrafts = next;
  state.personalDraftSessionId = state.openSession.id;
}

function getPersonalLoadDraft(block) {
  if (!block || personalBlockIsLegacy(block)) return null;
  if (!state.personalLoadDrafts[block.sessionExerciseId]) state.personalLoadDrafts[block.sessionExerciseId] = draftFromBlock(block);
  return state.personalLoadDrafts[block.sessionExerciseId];
}

function normalizeDraftSets(draft) {
  const count = Math.max(1, Math.min(20, Math.round(Number(draft.seriesCount || 1))));
  draft.seriesCount = count;
  draft.reps = Math.max(1, Math.min(100, Math.round(Number(draft.reps || 1))));
  draft.kg = Math.max(0, Math.min(1000, Number(draft.kg || 0)));
  const byOrder = new Map((draft.sets || []).map((set) => [Number(set.order), set]));
  draft.sets = Array.from({ length: count }, (_, index) => {
    const existing = byOrder.get(index + 1);
    return {
      order: index + 1,
      kg: Math.max(0, Math.min(1000, Number(existing?.kg ?? draft.kg ?? 0))),
      done: Boolean(existing?.done),
      feeling: existing?.feeling == null ? null : Number(existing.feeling),
    };
  });
  return draft;
}

function markPersonalDraftDirty(sessionExerciseId) {
  const draft = state.personalLoadDrafts[sessionExerciseId];
  if (!draft) return;
  draft.dirty = true;
  draft.savedAt = null;
  const badge = qs(`[data-load-draft-status="${sessionExerciseId}"]`);
  if (badge) {
    badge.className = 'load-draft-status dirty';
    badge.textContent = 'Da salvare';
  }
}

function exerciseForSessionExerciseId(sessionExerciseId) {
  return state.openSession?.exercises?.find((exercise) => exercise.blocks.some((block) => String(block.sessionExerciseId) === String(sessionExerciseId))) || null;
}

function personalExerciseDraftRows(exercise) {
  return (exercise?.blocks || []).filter((block) => !personalBlockIsLegacy(block)).map((block) => {
    const draft = normalizeDraftSets(getPersonalLoadDraft(block));
    return {
      session_exercise_id: block.sessionExerciseId,
      series_count: draft.seriesCount,
      reps: draft.reps,
      weight_kg: draft.kg,
      sets: draft.sets.map((set) => ({
        set_order: set.order,
        weight_kg: set.kg,
        completed: Boolean(set.done),
        feeling_score: set.done && [3,6,8,10].includes(Number(set.feeling)) ? Number(set.feeling) : null,
      })),
    };
  });
}

async function persistPersonalExercise(exercise, { showToast = false } = {}) {
  if (!exercise || !state.openSession || !isPersonalSession(state.openSession)) return;
  const rows = personalExerciseDraftRows(exercise);
  if (!rows.length) return;
  await rpc('wl_personal_exercise_save_draft', {
    p_session_id: state.openSession.id,
    p_exercise_id: exercise.exerciseId,
    p_rows: rows,
  });
  rows.forEach((row) => {
    const draft = state.personalLoadDrafts[row.session_exercise_id];
    if (draft) {
      draft.dirty = false;
      draft.savedAt = Date.now();
    }
  });
  if (showToast) toast(`${exercise.name} salvato`);
}

async function persistAllPersonalDrafts() {
  if (!state.openSession || !isPersonalSession(state.openSession)) return;
  for (const exercise of state.openSession.exercises) {
    const hasDraftRows = exercise.blocks.some((block) => !personalBlockIsLegacy(block));
    if (hasDraftRows) await persistPersonalExercise(exercise);
  }
}

function personalSessionVirtualSets() {
  if (!state.openSession || !isPersonalSession(state.openSession)) return [];
  return state.openSession.exercises.flatMap((exercise) => exercise.blocks.flatMap((block) => {
    if (personalBlockIsLegacy(block)) return block.sets || [];
    const draft = normalizeDraftSets(getPersonalLoadDraft(block));
    return draft.sets.map((set) => ({
      ...set,
      reps: draft.reps,
      kg: set.kg,
    }));
  }));
}

function rerenderTrainingPreserveScroll() {
  const y = window.scrollY;
  renderTraining();
  requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'auto' }));
}

function sessionStats() {
  const exercises = state.openSession?.exercises || [];
  const sets = isPersonalSession(state.openSession)
    ? personalSessionVirtualSets()
    : exercises.flatMap((exercise) => exercise.blocks.flatMap((block) => block.sets));
  const done = sets.filter((set) => set.done);
  return {
    exercises: exercises.length,
    sets: done.length,
    totalSets: sets.length,
    progress: sets.length ? Math.round((done.length / sets.length) * 100) : 0,
    volume: done.reduce((sum, set) => sum + Number(set.reps || 0) * Number(set.kg || 0), 0),
  };
}

function renameWorkoutButton(sessionId, title) {
  return `<button type="button" class="btn ghost mini" data-rename-workout="${esc(sessionId)}" data-workout-title="${esc(title || 'Allenamento libero')}">Modifica nome</button>`;
}
function bindRenameWorkoutButtons(root = document) {
  qsa('[data-rename-workout]', root).forEach((button) => button.addEventListener('click', () => {
    const dialog = qs('#renameWorkoutDialog');
    dialog.dataset.sessionId = button.dataset.renameWorkout;
    qs('#renameWorkoutTitle').value = button.dataset.workoutTitle || '';
    qs('#renameWorkoutMessage').textContent = '';
    dialog.showModal();
    qs('#renameWorkoutTitle').focus();
    qs('#renameWorkoutTitle').select();
  }));
}
function updateWorkoutNameCaches(sessionId, title) {
  if (state.openSession?.id === sessionId) state.openSession.title = title;
  if (state.sessionDetail?.session_id === sessionId) state.sessionDetail.title = title;
  if (state.bootstrap?.recent_sessions) {
    state.bootstrap.recent_sessions = state.bootstrap.recent_sessions.map((session) => session.session_id === sessionId ? { ...session, title } : session);
  }
  invalidateAthleteDerivedData({ report: true, prs: false, frequent: false });
}
async function handleRenameWorkout(event) {
  event.preventDefault();
  if (state.busy) return;
  const dialog = qs('#renameWorkoutDialog');
  const sessionId = dialog.dataset.sessionId;
  const title = qs('#renameWorkoutTitle').value.trim();
  const message = qs('#renameWorkoutMessage');
  if (!sessionId || !title || title.length > 120) {
    message.textContent = 'Inserisci un nome da 1 a 120 caratteri.';
    return;
  }
  message.textContent = '';
  setBusy(true, 'Salvataggio nome…');
  try {
    const result = await rpc('wl_athlete_rename_session', { p_session_id: sessionId, p_title: title });
    updateWorkoutNameCaches(result.session_id, result.title);
    dialog.close();
    if (state.savedSessionTraining && state.sessionDetail?.session_id === sessionId) renderSavedSessionTraining();
    else if (qs('#sessionDetailDialog')?.open && state.sessionDetail?.session_id === sessionId) renderSessionDetailDialog();
    else render();
    toast('Nome allenamento aggiornato');
  } catch (error) {
    message.textContent = error.message || 'Nome non aggiornato. Riprova.';
  } finally { setBusy(false); }
}

function renderCompletedTrainingSessions() {
  const sessions = [...(state.bootstrap?.recent_sessions || [])]
    .filter((session) => session.status === 'completed')
    .sort((a, b) => String(b.session_date || '').localeCompare(String(a.session_date || '')) || String(b.session_id || '').localeCompare(String(a.session_id || '')));
  if (!sessions.length) return '<p class="muted">Nessun allenamento salvato.</p>';
  return `<div class="training-saved-list">${sessions.map((session) => {
    const date = session.session_date ? new Date(`${session.session_date}T00:00:00`).toLocaleDateString('it-IT') : '—';
    const free = isPersonalSession(session);
    const editAction = free ? `<button class="btn primary mini" data-reopen-training-session="${session.session_id}">Modifica</button>` : '';
    return `<section class="training-saved-row"><div class="training-saved-copy"><p class="schedule-date">${esc(date)}</p><h4>${esc(session.title || 'Allenamento')}</h4><div class="training-saved-meta"><span>${free ? 'ALLENAMENTO LIBERO' : 'PROGRAMMATO'}</span><span>${Number(session.completed_set_count || 0)} serie</span><span>${fmt(session.volume_kg || 0)} kg</span></div></div><div class="training-saved-actions"><span class="schedule-status done">✅ Completato</span>${editAction}${renameWorkoutButton(session.session_id, session.title)}<button class="btn ghost mini" data-open-training-session="${session.session_id}">Apri</button></div></section>`;
  }).join('')}</div>`;
}

function bindCompletedTrainingSessions() {
  bindRenameWorkoutButtons(qs('#content'));
  qsa('[data-open-training-session]').forEach((button) => button.addEventListener('click', () => openSavedSessionInTraining(button.dataset.openTrainingSession)));
  qsa('[data-reopen-training-session]').forEach((button) => button.addEventListener('click', () => reopenCompletedFreeSession(button.dataset.reopenTrainingSession)));
}

function renderTraining() {
  if (state.savedSessionTraining && state.sessionDetail) {
    renderSavedSessionTraining();
    return;
  }
  if (!state.openSession) {
    qs('#content').innerHTML = `<div class="empty card training-empty-state"><span class="empty-workout-icon" aria-hidden="true">＋</span><h2>Nessuna sessione aperta</h2><p>Puoi aprire una giornata del mesociclo oppure creare in pochi secondi un allenamento personale.</p><button id="insertWorkoutTraining" class="btn primary">＋ Nuovo allenamento personale</button><small class="pull-refresh-hint">Su smartphone trascina verso il basso dall’inizio della pagina per aggiornare.</small></div><article class="card saved-training-card"><div class="card-head"><div><h3>Allenamenti salvati</h3><p class="muted">Sessioni completate dalla più recente alla più vecchia.</p></div></div>${renderCompletedTrainingSessions()}</article><article class="card schedule-card"><div class="card-head"><div><h3>Allenamenti programmati</h3><p class="muted">Programmi pubblicati dal tuo Allenatore.</p></div></div>${renderAthleteSchedule()}</article>`;
    qs('#insertWorkoutTraining').addEventListener('click', () => openInsertWorkoutDialog());
    bindCompletedTrainingSessions();
    bindAthleteSchedule();
    return;
  }

  const stats = sessionStats();
  const fallbackQuickNames = ['Strappo completo', 'Slancio completo', 'Girata completa', 'Accosciata frontale'];
  const programmedQuickNames = ['Strappo completo', 'Girata completa', 'Slancio completo', 'Accosciata frontale'];
  const personalWorkout = isPersonalSession(state.openSession);
  const frequentRows = personalWorkout ? (state.frequentPersonalExercises || []) : [];
  const quickAddCopy = personalWorkout ? 'Parti dagli esercizi che usi davvero più spesso oppure cerca nella libreria completa.' : 'Aggiungi un esercizio extra rispetto alla programmazione.';
  const firstPersonalExercise = personalWorkout && !state.openSession.exercises.length;
  const frequentButtons = frequentRows.length
    ? frequentRows.map((row) => `<button class="chip frequent-exercise-chip" data-quick-id="${row.exercise_id}"><span>+ ${esc(row.exercise_name)}</span><small>${Number(row.session_count || 0)} sedut${Number(row.session_count || 0) === 1 ? 'a' : 'e'} · ${row.last_used_date ? new Date(`${row.last_used_date}T00:00:00`).toLocaleDateString('it-IT', { day:'2-digit', month:'2-digit' }) : '—'}</small></button>`).join('')
    : (personalWorkout ? fallbackQuickNames : programmedQuickNames).map((name) => `<button class="chip" data-quick="${esc(name)}">+ ${esc(name)}</button>`).join('');
  const quickAddHtml = `<article class="card quick extra-exercise-card personal-add-card"><div class="personal-add-head"><span class="personal-add-step" aria-hidden="true">${firstPersonalExercise ? '1' : '+'}</span><div><p class="eyebrow">${firstPersonalExercise ? 'PRIMO PASSO' : 'ALLENAMENTO PERSONALE'}</p><h3>${firstPersonalExercise ? 'Aggiungi il primo esercizio' : 'Aggiungi un altro esercizio'}</h3><p class="muted">${quickAddCopy}</p></div></div><button class="btn primary wide personal-search-exercise" id="openGenerator">⌕ Cerca esercizio</button><div class="personal-quick-label">${frequentRows.length ? 'Più usati di recente' : (personalWorkout ? 'Suggeriti' : 'Più usati')}</div><div class="personal-quick-grid">${frequentButtons}</div></article>`;
  qs('#content').innerHTML = `
    <div class="section-head training-session-head"><div><p class="eyebrow">SESSIONE APERTA · ${esc(state.openSession.sessionDate ? new Date(`${state.openSession.sessionDate}T00:00:00`).toLocaleDateString('it-IT') : 'DATA NON DISPONIBILE')}</p><h2>${esc(state.openSession.title)}</h2><div class="session-status"><span>Serie <b>${stats.sets}/${stats.totalSets}</b></span><span>Avanzamento <b>${stats.progress}%</b></span></div><div class="progress-track" aria-label="Avanzamento sessione"><i style="width:${stats.progress}%"></i></div></div><div class="session-actions"><button id="deleteSession" class="btn danger">Elimina sessione</button><button id="finish" class="btn primary">${personalWorkout ? 'Salva allenamento' : 'Termina e salva'}</button></div></div>
    <div class="training-grid">
      <div>
        ${personalWorkout ? quickAddHtml : ''}
        <div id="exerciseList">${trainingExercisesForDisplay().map((exercise) => renderExerciseCard(exercise, state.openSession.exercises.indexOf(exercise))).join('') || '<article class="card empty-inline"><p>Aggiungi il primo esercizio.</p></article>'}</div>
        ${personalWorkout ? '' : quickAddHtml}
        <div class="bottom-session-actions"><button id="finishBottom" class="btn primary">${personalWorkout ? 'Salva allenamento' : 'Termina e salva'}</button></div>
      </div>
      <aside class="card summary"><h3>Riepilogo</h3><div><small>Esercizi</small><strong>${stats.exercises}</strong></div><div><small>Serie completate</small><strong>${stats.sets}</strong></div><div><small>Volume</small><strong>${fmt(stats.volume)} kg</strong></div></aside>
    </div>`;

  qsa('[data-quick]').forEach((button) => button.addEventListener('click', () => {
    const exercise = state.exercises.find((item) => item.display_name === button.dataset.quick);
    if (exercise) addExerciseByRow(exercise);
    else toast('Esercizio non disponibile', true);
  }));
  qsa('[data-quick-id]').forEach((button) => button.addEventListener('click', () => {
    const exercise = state.exercises.find((item) => item.id === button.dataset.quickId);
    if (exercise) addExerciseByRow(exercise);
    else toast('Esercizio non disponibile', true);
  }));
  qs('#openGenerator').addEventListener('click', () => route('exercises'));
  qs('#deleteSession').addEventListener('click', deleteCurrentSession);
  const openFinishDialog = () => {
    const notes = qs('#finishNotes');
    if (notes) notes.value = state.openSession?.finalNotes || '';
    qs('#finishDialog').showModal();
  };
  qs('#finish').addEventListener('click', openFinishDialog);
  qs('#finishBottom')?.addEventListener('click', openFinishDialog);
  bindTrainingInputs();
  bindExercisePanels(qs('#exerciseList'));
  bindRemoveSessionExercises(qs('#exerciseList'), state.openSession.id);
  const exerciseFocus = state.trainingExerciseFocus;
  if (exerciseFocus?.sessionId === state.openSession.id && exerciseFocus.scroll) {
    exerciseFocus.scroll = false;
    requestAnimationFrame(() => {
      const card = qs(`[data-training-exercise="${exerciseFocus.exerciseId}"]`);
      card?.scrollIntoView({ behavior: 'auto', block: 'start' });
    });
  }
  if (state.focusQuickAddAfterReopen) {
    state.focusQuickAddAfterReopen = false;
    requestAnimationFrame(() => {
      const quickAdd = qs('.extra-exercise-card');
      if (!quickAdd) return;
      quickAdd.scrollIntoView({ behavior: 'smooth', block: 'center' });
      quickAdd.classList.add('focus-pulse');
      window.setTimeout(() => quickAdd.classList.remove('focus-pulse'), 1400);
    });
  }
}

function renderSetFeelingButtons(sessionExerciseId, set) {
  if (!set.done) return '<div class="set-feedback-cell collapsed"></div>';
  const options = [
    { score: 3, emoji: '😩', label: 'Male' },
    { score: 6, emoji: '😏', label: 'Normale' },
    { score: 8, emoji: '🔥', label: 'Ottima' },
    { score: 10, emoji: '💣', label: 'A bombazza' },
  ];
  return `<div class="set-feedback-cell enabled">${options.map((option) => `<button type="button" class="set-feeling-btn ${Number(set.feeling) === option.score ? 'active' : ''}" data-set-feeling="${sessionExerciseId}|${set.order}|${option.score}" title="${esc(option.label)}" aria-label="${esc(option.label)}">${option.emoji}</button>`).join('')}</div>`;
}

function renderFreeLoadRow(block, blockIndex, loadRowCount) {
  const signatures = new Set(block.sets.map((set) => `${Number(set.reps ?? 0)}`));
  if (signatures.size > 1) {
    return `<div class="block legacy-load-row"><div class="block-head"><div><b>CARICO ${blockIndex + 1} · struttura precedente</b><small>Queste serie avevano già carichi/ripetizioni differenti: le mantengo separate per non alterare i dati salvati.</small></div>${loadRowCount > 1 ? `<button type="button" class="btn danger mini" data-delete-load-row="${block.sessionExerciseId}">Elimina carico</button>` : ''}</div><div class="set-head"><span>#</span><span>Reps</span><span>Kg</span><span>✓</span><span class="set-feedback-label">Sensazione</span></div>${block.sets.map((set) => `<div class="set-row"><span>${set.order}</span><input data-set="${block.sessionExerciseId}|${set.order}|reps" aria-label="Ripetizioni serie ${set.order}" type="number" min="0" inputmode="numeric" value="${set.reps}"><input data-set="${block.sessionExerciseId}|${set.order}|kg" aria-label="Carico in kg serie ${set.order}" type="number" min="0" step="0.5" inputmode="decimal" value="${set.kg}"><label class="done-toggle" title="Segna serie fatta"><input data-set="${block.sessionExerciseId}|${set.order}|done" type="checkbox" ${set.done ? 'checked' : ''}><span>✅</span></label>${renderSetFeelingButtons(block.sessionExerciseId, set)}</div>`).join('')}</div>`;
  }
  const draft = normalizeDraftSets(getPersonalLoadDraft(block));
  const doneCount = draft.sets.filter((set) => set.done).length;
  const statusClass = draft.dirty ? 'dirty' : 'saved';
  const statusText = draft.dirty ? 'Da salvare' : 'Salvato';
  return `<div class="block load-entry-row" data-load-row-card="${block.sessionExerciseId}">
    <div class="load-entry-head"><div><b>CARICO ${blockIndex + 1}</b><small>${doneCount}/${draft.seriesCount} serie completate</small></div><div class="load-entry-tools"><span class="load-rule-badge">SERIE × REPS × CARICO</span><span class="load-draft-status ${statusClass}" data-load-draft-status="${block.sessionExerciseId}">${statusText}</span>${loadRowCount > 1 ? `<button type="button" class="btn danger mini" data-delete-load-row="${block.sessionExerciseId}">Elimina carico</button>` : ''}</div></div>
    <div class="load-entry-grid no-apply" role="group" aria-label="Serie per ripetizioni per carico ${blockIndex + 1}">
      <label><span>Serie</span><input data-load-row="${block.sessionExerciseId}|count" type="number" min="1" max="20" inputmode="numeric" value="${draft.seriesCount}"></label>
      <span class="load-multiply" aria-hidden="true">×</span>
      <label><span>Reps</span><input data-load-row="${block.sessionExerciseId}|reps" type="number" min="1" max="100" inputmode="numeric" value="${draft.reps}"></label>
      <span class="load-multiply" aria-hidden="true">×</span>
      <label><span>Kg di base</span><input data-load-row="${block.sessionExerciseId}|kg" type="number" min="0" max="1000" step="0.5" inputmode="decimal" value="${draft.kg}"></label>
    </div>
    <button type="button" class="btn ghost mini" data-copy-set-weight="${block.sessionExerciseId}">Usa kg di base per tutte le serie</button><p class="load-row-note">Modifica i kg di ogni serie qui sotto. Le modifiche restano pronte e vengono salvate quando scegli il feedback di una serie oppure con <b>Salva allenamento</b>.</p>
    <div class="load-series-strip" aria-label="Serie del carico ${blockIndex + 1}">${draft.sets.map((set) => `<div class="load-series-item"><label class="series-done-pill" title="Sensazioni · Serie ${set.order}"><input data-set="${block.sessionExerciseId}|${set.order}|done" type="checkbox" aria-label="Serie ${set.order}: completata e sensazioni disponibili" ${set.done ? 'checked' : ''}><span>${mobileNavIcon('report')}${set.done ? '<i class="series-feedback-check" aria-hidden="true">✓</i>' : ''}</span></label><label class="series-weight"><span>Kg · S${set.order}</span><input data-series-weight="${block.sessionExerciseId}|${set.order}" aria-label="Kg serie ${set.order}" type="number" min="0" max="1000" step="0.5" inputmode="decimal" value="${set.kg}"></label>${renderSetFeelingButtons(block.sessionExerciseId, set)}</div>`).join('')}</div>
  </div>`;
}

function renderProgramExerciseCard(exercise, exerciseIndex) {
  const panelKey = exercisePanelKey(state.openSession.id, exercise.exerciseId);
  return `<article class="exercise card" data-training-exercise="${exercise.exerciseId}" data-exercise-panel-key="${panelKey}">
    <div class="card-head"><div><p class="eyebrow">ESERCIZIO ${exerciseIndex + 1}</p><h3>${esc(exercise.name)}</h3></div><div class="card-head-actions"><button class="btn ghost mini" data-replace-open-exercise="${exercise.exerciseId}" data-exercise-name="${esc(exercise.name)}">Modifica esercizio</button><button type="button" class="btn danger mini" data-remove-session-exercise="${exercise.exerciseId}" data-exercise-name="${esc(exercise.name)}">Elimina esercizio</button><button class="btn ghost mini" data-add-block="${exercise.exerciseId}">+ Blocco</button>${exerciseCollapseButton(panelKey)}</div></div>
    <div ${exercisePanelAttributes(panelKey)}>${exercise.blocks.map((block) => { const first = block.sets[0] || {}; const summary = block.sets.length ? `${block.sets.length} serie × ${first.reps ?? '—'} rep${Number(first.kg) > 0 ? ` · ${first.kg} kg` : ''}` : ''; return `<div class="block"><div class="block-head"><div><b>${esc(block.name)}</b><small>${esc(summary)}</small></div><button class="link" data-add-set="${block.sessionExerciseId}">+ Serie</button></div><div class="set-head"><span>#</span><span>Reps</span><span>Kg</span><span>✓</span><span class="set-feedback-label">Sensazione</span></div>${block.sets.map((set) => `<div class="set-row"><span>${set.order}</span><input data-set="${block.sessionExerciseId}|${set.order}|reps" aria-label="Ripetizioni serie ${set.order}" type="number" min="0" inputmode="numeric" value="${set.reps}"><input data-set="${block.sessionExerciseId}|${set.order}|kg" aria-label="Carico in kg serie ${set.order}" type="number" min="0" step="0.5" inputmode="decimal" value="${set.kg}"><label class="done-toggle" title="Segna serie fatta"><input data-set="${block.sessionExerciseId}|${set.order}|done" type="checkbox" ${set.done ? 'checked' : ''}><span>✅</span></label>${renderSetFeelingButtons(block.sessionExerciseId, set)}</div>`).join('')}</div>`; }).join('')}</div>
  </article>`;
}

function renderExerciseCard(exercise, exerciseIndex) {
  if (!isPersonalSession(state.openSession)) return renderProgramExerciseCard(exercise, exerciseIndex);
  const panelKey = exercisePanelKey(state.openSession.id, exercise.exerciseId);
  return `<article class="exercise card free-load-exercise" data-training-exercise="${exercise.exerciseId}" data-exercise-panel-key="${panelKey}">
    <div class="card-head"><div><p class="eyebrow">ESERCIZIO ${exerciseIndex + 1}</p><h3>${esc(exercise.name)}</h3><p class="muted load-entry-help">Imposta serie e ripetizioni una volta, poi scegli i kg di ogni serie.</p></div><div class="card-head-actions"><button class="btn ghost mini" data-replace-open-exercise="${exercise.exerciseId}" data-exercise-name="${esc(exercise.name)}">Modifica esercizio</button><button type="button" class="btn danger mini" data-remove-session-exercise="${exercise.exerciseId}" data-exercise-name="${esc(exercise.name)}">Elimina esercizio</button>${exerciseCollapseButton(panelKey)}</div></div>
    <div ${exercisePanelAttributes(panelKey)}>${exercise.blocks.map((block, blockIndex) => renderFreeLoadRow(block, blockIndex, exercise.blocks.length)).join('')}</div>
  </article>`;
}

function bindTrainingInputs() {
  qsa('[data-series-weight]').forEach((input) => input.addEventListener('input', () => {
    const [id, order] = input.dataset.seriesWeight.split('|');
    const draft = state.personalLoadDrafts[id];
    const set = draft?.sets.find((item) => item.order === Number(order));
    if (!set) return;
    set.kg = Math.max(0, Math.min(1000, Number(input.value || 0)));
    markPersonalDraftDirty(id);
  }));
  qsa('[data-copy-set-weight]').forEach((button) => button.addEventListener('click', () => {
    const id = button.dataset.copySetWeight;
    const draft = state.personalLoadDrafts[id];
    if (!draft) return;
    if (draft.sets.some((set) => set.done && set.kg !== draft.kg) &&
        !window.confirm('Applicare i kg di base anche alle serie già completate?')) return;
    normalizeDraftSets(draft).sets.forEach((set) => { set.kg = draft.kg; });
    markPersonalDraftDirty(id);
    rerenderTrainingPreserveScroll();
  }));
  qsa('[data-replace-open-exercise]').forEach((button) => button.addEventListener('click', () => openReplaceExerciseDialog(state.openSession?.id, button.dataset.replaceOpenExercise, button.dataset.exerciseName || 'Esercizio')));
  qsa('[data-add-block]').forEach((button) => button.addEventListener('click', () => addBlock(button.dataset.addBlock)));
  qsa('[data-add-set]').forEach((button) => button.addEventListener('click', () => addSet(button.dataset.addSet)));
  qsa('[data-delete-load-row]').forEach((button) => button.addEventListener('click', async () => {
    const sessionExerciseId = button.dataset.deleteLoadRow;
    const block = state.openSession.exercises.flatMap((exercise) => exercise.blocks).find((item) => item.sessionExerciseId === sessionExerciseId);
    if (!block) return;
    const draft = getPersonalLoadDraft(block);
    const hasCompleted = draft ? draft.sets.some((set) => set.done) : block.sets.some((set) => set.done);
    if (hasCompleted && !window.confirm('Questo carico contiene serie completate. Vuoi eliminarlo comunque?')) return;
    setBusy(true, 'Eliminazione carico…');
    try {
      await rpc('wl_session_remove_load_row', { p_session_exercise_id: sessionExerciseId });
      delete state.personalLoadDrafts[sessionExerciseId];
      await loadOpenSession(true);
      renderTraining();
      toast('Carico eliminato');
    } catch (error) {
      toast(error.message || 'Carico non eliminato', true);
      await loadOpenSession(true);
      renderTraining();
    } finally {
      setBusy(false);
    }
  }));

  qsa('[data-load-row]').forEach((input) => {
    input.addEventListener('input', () => {
      const [sessionExerciseId, field] = input.dataset.loadRow.split('|');
      const draft = state.personalLoadDrafts[sessionExerciseId];
      if (!draft) return;
      if (field === 'count') draft.seriesCount = Math.max(1, Math.min(20, Math.round(Number(input.value || 1))));
      if (field === 'reps') draft.reps = Math.max(1, Math.min(100, Math.round(Number(input.value || 1))));
      if (field === 'kg') draft.kg = Math.max(0, Math.min(1000, Number(input.value || 0)));
      markPersonalDraftDirty(sessionExerciseId);
    });
    input.addEventListener('change', () => {
      const [sessionExerciseId, field] = input.dataset.loadRow.split('|');
      if (field !== 'count') return;
      const draft = state.personalLoadDrafts[sessionExerciseId];
      if (!draft) return;
      const oldSets = [...(draft.sets || [])];
      const nextCount = Math.max(1, Math.min(20, Math.round(Number(input.value || 1))));
      if (nextCount < oldSets.length && oldSets.slice(nextCount).some((set) => set.done)) {
        if (!window.confirm('Riducendo il numero di serie eliminerai serie già segnate come completate. Continuare?')) {
          draft.seriesCount = oldSets.length;
          input.value = String(oldSets.length);
          return;
        }
      }
      draft.seriesCount = nextCount;
      normalizeDraftSets(draft);
      draft.dirty = true;
      rerenderTrainingPreserveScroll();
    });
  });

  qsa('[data-set]').forEach((input) => input.addEventListener('change', async () => {
    const [sessionExerciseId, orderText, field] = input.dataset.set.split('|');
    const order = Number(orderText);
    const block = state.openSession.exercises.flatMap((exercise) => exercise.blocks).find((item) => item.sessionExerciseId === sessionExerciseId);
    if (!block) return;

    if (isPersonalSession(state.openSession) && !personalBlockIsLegacy(block)) {
      const draft = normalizeDraftSets(getPersonalLoadDraft(block));
      const set = draft.sets.find((item) => item.order === order);
      if (!set) return;
      if (field === 'done') {
        set.done = input.checked;
        if (!set.done) set.feeling = null;
        draft.dirty = true;
        rerenderTrainingPreserveScroll();
      }
      return;
    }

    const set = block.sets.find((item) => item.order === order);
    if (!set) return;
    if (field === 'done') set.done = input.checked;
    else if (field === 'reps') set.reps = Number(input.value);
    else if (field === 'kg') set.kg = Number(input.value);
    if (set.done && (!Number.isFinite(set.reps) || set.reps <= 0 || !Number.isFinite(set.kg) || set.kg < 0)) {
      set.done = false;
      input.checked = false;
      toast('Per completare la serie inserisci reps valide e un carico non negativo', true);
      return;
    }
    setBusy(true, 'Salvataggio serie…');
    try {
      await rpc('wl_session_upsert_set', {
        p_session_exercise_id: sessionExerciseId,
        p_set_order: order,
        p_reps: set.reps,
        p_weight_kg: set.kg,
        p_rpe: null,
        p_completed: set.done,
        p_is_warmup: set.warmup,
        p_notes: set.notes || null,
      });
      if (!set.done && set.feeling != null) {
        await rpc('wl_session_set_feeling', {
          p_session_exercise_id: sessionExerciseId,
          p_set_order: order,
          p_feeling_score: null,
        });
        set.feeling = null;
      }
      renderTraining();
    } catch (error) {
      toast(error.message || 'Serie non salvata', true);
      await loadOpenSession();
      renderTraining();
    } finally {
      setBusy(false);
    }
  }));

  qsa('[data-set-feeling]').forEach((button) => button.addEventListener('click', async () => {
    const [sessionExerciseId, orderText, scoreText] = button.dataset.setFeeling.split('|');
    const order = Number(orderText);
    const score = Number(scoreText);
    const block = state.openSession.exercises.flatMap((exercise) => exercise.blocks).find((item) => item.sessionExerciseId === sessionExerciseId);
    if (!block) return;

    if (isPersonalSession(state.openSession) && !personalBlockIsLegacy(block)) {
      const draft = normalizeDraftSets(getPersonalLoadDraft(block));
      const set = draft.sets.find((item) => item.order === order);
      if (!set?.done) return;
      const previous = set.feeling;
      set.feeling = score;
      draft.dirty = true;
      rerenderTrainingPreserveScroll();
      const exercise = exerciseForSessionExerciseId(sessionExerciseId);
      setBusy(true, 'Salvataggio esercizio…');
      try {
        await persistPersonalExercise(exercise);
        rerenderTrainingPreserveScroll();
        toast(`${exercise?.name || 'Esercizio'} salvato con il feedback`);
      } catch (error) {
        set.feeling = previous;
        draft.dirty = true;
        rerenderTrainingPreserveScroll();
        toast(error.message || 'Esercizio non salvato', true);
      } finally {
        setBusy(false);
      }
      return;
    }

    const set = block.sets.find((item) => item.order === order);
    if (!set?.done) return;
    const previous = set.feeling;
    set.feeling = score;
    renderTraining();
    try {
      await rpc('wl_session_set_feeling', {
        p_session_exercise_id: sessionExerciseId,
        p_set_order: order,
        p_feeling_score: score,
      });
    } catch (error) {
      set.feeling = previous;
      await loadOpenSession();
      renderTraining();
      toast(error.message || 'Feedback serie non salvato', true);
    }
  }));
}

async function handleFinishSession(event) {
  if (event.submitter?.id !== 'saveFinish') return;
  event.preventDefault();
  const stats = sessionStats();
  if (!stats.sets) {
    toast('Nessuna serie completata. Spunta ✅ FATTO su almeno una serie oppure elimina la sessione.', true);
    return;
  }
  const completedSets = isPersonalSession(state.openSession)
    ? personalSessionVirtualSets().filter((set) => set.done)
    : state.openSession.exercises.flatMap((exercise) => exercise.blocks.flatMap((block) => block.sets)).filter((set) => set.done);
  const feedbackScores = completedSets.map((set) => Number(set.feeling)).filter((score) => [3, 6, 8, 10].includes(score));
  const overallFeeling = feedbackScores.length ? Math.round(feedbackScores.reduce((sum, score) => sum + score, 0) / feedbackScores.length) : null;
  setBusy(true, isPersonalSession(state.openSession) ? 'Salvataggio allenamento…' : 'Salvataggio seduta…');
  try {
    if (isPersonalSession(state.openSession)) await persistAllPersonalDrafts();
    await rpc('wl_complete_session', {
      p_session_id: state.openSession.id,
      p_overall_feeling: overallFeeling,
      p_energy: null,
      p_fatigue: null,
      p_motivation: null,
      p_recovery: null,
      p_technique_quality: null,
      p_pain: null,
      p_session_rpe: null,
      p_final_notes: qs('#finishNotes').value.trim() || null,
    });
    qs('#finishDialog').close();
    qs('#finishNotes').value = '';
    state.openSession = null;
    state.personalLoadDrafts = {};
    state.personalDraftSessionId = null;
    invalidateAthleteDerivedData({ report: true, prs: true, frequent: true });
    route('training');
    Promise.all([loadAthleteScheduleData(), loadAthleteRecentData()]).then(() => {
      if (state.route === 'training' || state.route === 'dashboard' || state.route === 'history') render();
    }).catch(() => {});
    toast('Seduta salvata e aggiornata negli allenamenti');
  } catch (error) {
    toast(error.message || 'Impossibile salvare la seduta', true);
  } finally {
    setBusy(false);
  }
}

function taxonomyOptions(category) {
  return state.taxonomy.filter((item) => item.category === category).map((item) => `<option value="${esc(item.code)}">${esc(item.label)}</option>`).join('');
}

function taxonomyLabel(category, code) {
  return state.taxonomy.find((item) => item.category === category && item.code === code)?.label || code || '';
}

function generatedPreview() {
  const movement = taxonomyLabel('movement', qs('#gMovement')?.value);
  const variant = taxonomyLabel('variant', qs('#gVariant')?.value);
  const start = taxonomyLabel('start_position', qs('#gStart')?.value);
  const height = taxonomyLabel('height', qs('#gHeight')?.value);
  const technique = taxonomyLabel('technique', qs('#gTechnique')?.value);
  const reception = taxonomyLabel('reception', qs('#gReception')?.value);
  return [movement, variant !== 'Completo' ? variant : '', start ? `da ${start.toLowerCase()}` : '', height && height !== 'Alta' ? height.toLowerCase() : '', technique && technique !== 'Normale' ? `con ${technique.toLowerCase()}` : '', reception ? `ricezione ${reception.toLowerCase()}` : ''].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

function renderExercises() {
  const personal = isPersonalSession(state.openSession);
  const frequent = personal ? (state.frequentPersonalExercises || []) : [];
  const frequentHtml = personal && frequent.length ? `<article class="card frequent-picker-card"><div class="card-head"><div><p class="eyebrow">PIÙ USATI DI RECENTE</p><h3>I tuoi esercizi frequenti</h3><p class="muted">Ordinati per frequenza; a parità viene prima quello usato più di recente.</p></div></div><div class="frequent-picker-grid">${frequent.map((row) => `<button type="button" class="frequent-picker-item" data-add-frequent-exercise="${row.exercise_id}"><span><b>${esc(row.exercise_name)}</b><small>${Number(row.session_count || 0)} sedut${Number(row.session_count || 0) === 1 ? 'a' : 'e'} · ultimo ${row.last_used_date ? new Date(`${row.last_used_date}T00:00:00`).toLocaleDateString('it-IT') : '—'}</small></span><i>＋</i></button>`).join('')}</div></article>` : '';
  qs('#content').innerHTML = `<div class="section-head"><div><p class="eyebrow">LIBRERIA ESERCIZI</p><h2>Cerca esercizio</h2><p>${personal ? 'Scegli prima tra i più usati oppure cerca nella libreria completa.' : 'Scrivi direttamente il nome: niente menu a tendina.'}</p></div></div>${frequentHtml}<article class="card exercise-search-card"><label>Cerca nella libreria<input id="exerciseSearch" type="search" placeholder="Es. strappo, trazioni, stacco..." autocomplete="off"></label><div id="exerciseSearchResults" class="exercise-search-results"></div></article>`;
  const addAndReturn = async (exerciseId) => {
    const exercise = state.exercises.find((item) => item.id === exerciseId);
    if (!exercise) return;
    const added = await addExerciseByRow(exercise);
    if (added) route('training');
  };
  qsa('[data-add-frequent-exercise]').forEach((button) => button.addEventListener('click', () => addAndReturn(button.dataset.addFrequentExercise)));
  const renderResults = () => {
    const query = String(qs('#exerciseSearch')?.value || '').trim().toLowerCase();
    const rows = state.exercises.filter((item) => !query || String(item.display_name || '').toLowerCase().includes(query)).slice(0, 30);
    qs('#exerciseSearchResults').innerHTML = rows.length ? rows.map((item) => `<button type="button" class="exercise-search-result" data-add-library-exercise="${item.id}"><b>${esc(item.display_name)}</b><span>Aggiungi alla sessione →</span></button>`).join('') : '<p class="muted">Nessun esercizio trovato.</p>';
    qsa('[data-add-library-exercise]').forEach((button) => button.addEventListener('click', () => addAndReturn(button.dataset.addLibraryExercise)));
  };
  qs('#exerciseSearch').addEventListener('input', renderResults);
  renderResults();
}

function prSeriesKey(row) {
  return `${row.exercise_id || ''}|${Number(row.reps || 1)}`;
}

function prSigned(value, suffix = '') {
  const numeric = Number(value || 0);
  return `${numeric > 0 ? '+' : ''}${numeric.toFixed(1)}${suffix}`;
}

function renderPrTrendChart(rows) {
  const ordered = [...rows].sort((a, b) => String(a.record_date || '').localeCompare(String(b.record_date || '')) || String(a.created_at || '').localeCompare(String(b.created_at || '')));
  if (!ordered.length) return '<p class="muted">Nessun dato storico.</p>';
  const width = 720;
  const height = 300;
  const padX = 58;
  const padY = 34;
  const weights = ordered.map((row) => Number(row.weight_kg || 0));
  const rawMin = Math.min(...weights);
  const rawMax = Math.max(...weights);
  const spread = rawMax - rawMin || Math.max(2, rawMax * .05);
  const minWeight = Math.max(0, rawMin - spread * .16);
  const maxWeight = rawMax + spread * .16;
  const times = ordered.map((row) => new Date(`${row.record_date}T00:00:00`).getTime());
  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);
  const xFor = (time, index) => maxTime === minTime ? padX + (ordered.length === 1 ? (width - padX * 2) / 2 : index / Math.max(1, ordered.length - 1) * (width - padX * 2)) : padX + (time - minTime) / (maxTime - minTime) * (width - padX * 2);
  const yFor = (weight) => padY + (maxWeight - weight) / Math.max(.1, maxWeight - minWeight) * (height - padY * 2);
  const points = ordered.map((row, index) => `${xFor(times[index], index).toFixed(1)},${yFor(Number(row.weight_kg || 0)).toFixed(1)}`).join(' ');
  const dots = ordered.map((row, index) => `<circle class="pr-trend-dot ${row.is_current ? 'current' : ''}" cx="${xFor(times[index], index).toFixed(1)}" cy="${yFor(Number(row.weight_kg || 0)).toFixed(1)}" r="${row.is_current ? 6 : 4}" tabindex="0" aria-label="${esc(row.record_date)} ${Number(row.weight_kg || 0)} kg"><title>${esc(row.record_date)} · ${Number(row.weight_kg || 0)} kg</title></circle>`).join('');
  const grid = Array.from({ length: 5 }, (_, index) => {
    const fraction = index / 4;
    const value = maxWeight - fraction * (maxWeight - minWeight);
    const y = padY + fraction * (height - padY * 2);
    return `<line class="pr-grid-line" x1="${padX}" y1="${y.toFixed(1)}" x2="${width - padX}" y2="${y.toFixed(1)}"></line><text class="pr-axis-label" x="${padX - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end">${value.toFixed(value >= 100 ? 0 : 1)} kg</text>`;
  }).join('');
  const latest = ordered[ordered.length - 1];
  const latestX = xFor(times[times.length - 1], ordered.length - 1);
  const latestY = yFor(Number(latest.weight_kg || 0));
  const latestLabel = `<text class="pr-latest-label" x="${Math.min(width - padX - 4, latestX + 10).toFixed(1)}" y="${Math.max(padY + 14, latestY - 12).toFixed(1)}" text-anchor="${latestX > width - 150 ? 'end' : 'start'}">${Number(latest.weight_kg || 0)} kg</text>`;
  const firstDate = new Date(`${ordered[0].record_date}T00:00:00`).toLocaleDateString('it-IT');
  const lastDate = new Date(`${ordered[ordered.length - 1].record_date}T00:00:00`).toLocaleDateString('it-IT');
  return `<div class="pr-trend-chart"><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Andamento Personal Record nel tempo">${grid}<polyline class="pr-trend-line" points="${points}"></polyline>${dots}${latestLabel}</svg><div class="pr-chart-scale"><span>${esc(firstDate)}</span><b>${ordered.length} rilevazioni</b><span>${esc(lastDate)}</span></div></div>`;
}

function renderPrs() {
  const history = (state.bootstrap?.pr_history || []).filter((row) => state.route !== 'report' || reportDateMatches(row.record_date));
  const current = state.bootstrap?.current_pr || [];
  const groups = new Map();
  history.forEach((row) => {
    const key = prSeriesKey(row);
    if (!groups.has(key)) groups.set(key, { key, label: `${row.exercise_name || 'Esercizio'} · ${row.reps || 1} rep`, rows: [] });
    groups.get(key).rows.push(row);
  });
  const series = [...groups.values()].sort((a, b) => a.label.localeCompare(b.label, 'it'));
  const preferred = current[0] ? prSeriesKey(current[0]) : series[0]?.key || '';
  if (!series.some((item) => item.key === state.prSeriesKey)) state.prSeriesKey = preferred;
  const selected = groups.get(state.prSeriesKey) || series[0] || null;
  const ordered = selected ? [...selected.rows].sort((a, b) => String(a.record_date || '').localeCompare(String(b.record_date || '')) || String(a.created_at || '').localeCompare(String(b.created_at || ''))) : [];
  const first = ordered[0] || null;
  const latest = ordered[ordered.length - 1] || null;
  const best = ordered.length ? ordered.reduce((winner, row) => Number(row.weight_kg || 0) > Number(winner.weight_kg || 0) ? row : winner, ordered[0]) : null;
  const improvementKg = first && latest ? Number(latest.weight_kg || 0) - Number(first.weight_kg || 0) : 0;
  const improvementPct = first && latest && Number(first.weight_kg || 0) ? improvementKg / Number(first.weight_kg) * 100 : 0;
  const deltaTimeline = ordered.slice(1).map((row, index) => { const previous = ordered[index]; const delta = Number(row.weight_kg || 0) - Number(previous.weight_kg || 0); const pct = Number(previous.weight_kg || 0) ? delta / Number(previous.weight_kg) * 100 : 0; return `<div class="pr-delta-item"><span>${esc(new Date(`${row.record_date}T00:00:00`).toLocaleDateString('it-IT'))}</span><b class="${delta >= 0 ? 'positive' : 'negative'}">${prSigned(delta, ' kg')}</b><small>${prSigned(pct, '%')}</small></div>`; }).join('');
  const historyRows = history.map((pr) => `<tr><td><b>${esc(pr.exercise_name || 'Esercizio')}</b>${pr.is_current ? '<span class="pr-current-badge">Riferimento attuale</span>' : ''}</td><td><b>${Number(pr.weight_kg || 0)} kg</b></td><td>${pr.reps || 1}</td><td>${esc(pr.record_date || '')}</td><td>${pr.delta_kg == null ? '—' : `<span class="${Number(pr.delta_kg) >= 0 ? 'pr-positive' : 'pr-negative'}">${prSigned(pr.delta_kg, ' kg')}</span>`}</td><td>${esc(pr.context || '—')}</td><td><button class="btn danger mini" data-delete-pr="${pr.id}">Elimina</button></td></tr>`).join('');
  (state.route === 'report' ? qs('#reportPrs') : qs('#content')).innerHTML = `<div class="section-head"><div><p class="eyebrow">PROGRESSO</p><h2>Personal Record</h2><p class="muted">${state.route === 'report' ? 'Grafici, progressione e storico dei PR nel periodo selezionato.' : 'Ogni inserimento resta nello storico. Il riferimento attuale è sempre il valore con la data più recente.'}</p></div><button id="newPr" class="btn primary">+ Aggiungi PR</button></div>${series.length ? `<section class="pr-analytics"><article class="card pr-trend-card"><div class="card-head"><div><p class="eyebrow">ANDAMENTO NEL TEMPO</p><h3>${esc(selected?.label || 'Personal Record')}</h3></div><label class="pr-series-filter">Serie<select id="prSeriesSelect">${series.map((item) => `<option value="${esc(item.key)}" ${item.key === state.prSeriesKey ? 'selected' : ''}>${esc(item.label)}</option>`).join('')}</select></label></div><div class="pr-kpis"><div><small>${state.route === 'report' ? 'Ultimo PR del periodo' : 'Riferimento attuale'}</small><strong>${latest ? `${Number(latest.weight_kg)} kg` : '—'}</strong><span>${latest ? esc(latest.record_date) : ''}</span></div><div><small>Primo valore</small><strong>${first ? `${Number(first.weight_kg)} kg` : '—'}</strong><span>${first ? esc(first.record_date) : ''}</span></div><div><small>Miglioramento</small><strong class="${improvementKg >= 0 ? 'pr-positive' : 'pr-negative'}">${first && latest ? prSigned(improvementKg, ' kg') : '—'}</strong><span>${first && latest ? prSigned(improvementPct, '%') : ''}</span></div><div><small>Migliore storico</small><strong>${best ? `${Number(best.weight_kg)} kg` : '—'}</strong><span>${best ? esc(best.record_date) : ''}</span></div><div><small>Rilevazioni</small><strong>${ordered.length}</strong><span>storico completo</span></div></div>${renderPrTrendChart(ordered)}</article><article class="card pr-delta-card"><div class="card-head"><div><p class="eyebrow">VARIAZIONI</p><h3>Progressione tra rilevazioni</h3></div></div><div class="pr-delta-list">${deltaTimeline || '<p class="muted">Servono almeno due rilevazioni per calcolare il miglioramento.</p>'}</div></article></section>` : '<article class="card"><p class="muted">Nessun PR registrato.</p></article>'}<article class="card table-wrap pr-history-card"><div class="card-head"><div><p class="eyebrow">STORICO</p><h3>${state.route === 'report' ? 'Rilevazioni del periodo' : 'Tutte le rilevazioni'}</h3><p class="muted">I valori precedenti non vengono sostituiti quando aggiungi un nuovo PR.</p></div></div><table><thead><tr><th>Esercizio</th><th>KG</th><th>Reps</th><th>Data</th><th>Δ precedente</th><th>Contesto</th><th></th></tr></thead><tbody>${historyRows || '<tr><td colspan="7" class="muted">Nessun PR registrato.</td></tr>'}</tbody></table></article>`;
  qs('#newPr').addEventListener('click', () => {
    qs('#exerciseOptions').innerHTML = state.exercises.map((exercise) => `<option value="${esc(exercise.display_name)}"></option>`).join('');
    qs('#prDate').value = today();
    qs('#prDate').max = today();
    qs('#prDialog').showModal();
  });
  qs('#prSeriesSelect')?.addEventListener('change', (event) => { state.prSeriesKey = event.target.value; renderPrs(); });
  qsa('[data-delete-pr]').forEach((button) => button.addEventListener('click', () => deletePr(button.dataset.deletePr)));
}

async function handleSavePr(event) {
  if (event.submitter?.id !== 'savePr') return;
  event.preventDefault();
  const name = qs('#prExercise').value.trim();
  const exercise = state.exercises.find((item) => item.display_name.toLowerCase() === name.toLowerCase());
  if (!exercise) {
    toast('Seleziona un esercizio esistente dal generatore', true);
    return;
  }
  const recordDate = qs('#prDate').value;
  if (!recordDate) {
    toast('Seleziona la data del Personal Record', true);
    return;
  }
  if (recordDate > today()) {
    toast('La data del Personal Record non può essere nel futuro', true);
    return;
  }
  setBusy(true, 'Salvataggio PR…');
  try {
    await rpc('wl_create_pr', {
      p_athlete_id: state.athleteId,
      p_exercise_id: exercise.id,
      p_record_date: recordDate,
      p_weight_kg: Number(qs('#prKg').value),
      p_reps: Number(qs('#prReps').value),
      p_context: qs('#prContext').value,
      p_notes: qs('#prNote').value.trim() || null,
      p_source_set_id: null,
    });
    qs('#prDialog').close();
    state.athletePrLoaded = false;
    loadAthletePrData({ force: true }).then(() => {
      if (['prs', 'report'].includes(state.route)) renderPrs();
    }).catch(() => {});
    toast('PR salvato');
  } catch (error) {
    toast(error.message || 'PR non salvato', true);
  } finally {
    setBusy(false);
  }
}

async function deletePr(prId) {
  if (!window.confirm('Eliminare questo Personal Record?')) return;
  setBusy(true, 'Eliminazione PR…');
  try {
    await rpc('wl_delete_pr', { p_pr_id: prId });
    state.athletePrLoaded = false;
    const history = state.bootstrap?.pr_history || [];
    mergeAthleteBootstrap({ pr_history: history.filter((row) => String(row.id) !== String(prId)) });
    renderPrs();
    loadAthletePrData({ force: true }).then(() => {
      if (['prs', 'report'].includes(state.route)) renderPrs();
    }).catch(() => {});
    toast('PR eliminato');
  } catch (error) {
    toast(error.message || 'PR non eliminato', true);
  } finally {
    setBusy(false);
  }
}

async function deleteRecordedSession(sessionId) {
  if (!window.confirm('Vuoi davvero eliminare definitivamente questo allenamento completato? Serie, feedback e dati della seduta verranno cancellati.')) return;
  setBusy(true, 'Eliminazione seduta…');
  try {
    await rpc('wl_delete_session', { p_session_id: sessionId });
    qs('#sessionDetailDialog')?.close();
    state.sessionDetail = null;
    state.sessionDetailEditing = false;
    state.savedSessionTraining = false;
    mergeAthleteBootstrap({
      recent_sessions: (state.bootstrap?.recent_sessions || []).filter((row) => String(row.session_id) !== String(sessionId)),
    });
    invalidateAthleteDerivedData({ report: true, prs: true, frequent: true });
    render();
    Promise.all([loadAthleteScheduleData(), loadAthleteRecentData()]).then(() => {
      if (['dashboard','history','training'].includes(state.route)) render();
    }).catch(() => {});
    toast('Allenamento eliminato');
  } catch (error) {
    toast(error.message || 'Seduta non eliminata', true);
  } finally {
    setBusy(false);
  }
}

async function openSavedSessionInTraining(sessionId) {
  if (!sessionId) return;
  try {
    state.sessionDetail = await rpc('wl_athlete_session_detail', { p_session_id: sessionId });
    state.sessionDetailEditing = false;
    state.savedSessionTraining = true;
    qs('#sessionDetailDialog')?.close();
    if (qs('#sessionDetailBody')) qs('#sessionDetailBody').innerHTML = '';
    await route('training');
  } catch (error) {
    toast(error.message || 'Sessione salvata non disponibile', true);
  }
}

function renderSavedSessionTraining() {
  const detail = state.sessionDetail;
  if (!detail) return;
  const editing = state.sessionDetailEditing;
  const date = detail.session_date ? new Date(`${detail.session_date}T00:00:00`).toLocaleDateString('it-IT') : '—';
  const feelingEmoji = (value) => value == null ? '—' : sessionFeelingMeta(value).emoji;
  const exercises = detail.exercises || [];
  const canReopenFree = detail.status === 'completed' && isPersonalSession(detail);
  const savedSessionViewActions = canReopenFree && !editing ? `<div class="saved-session-actions-primary"><button id="reopenFreeSession" class="btn primary session-action" type="button">Modifica allenamento</button></div><div class="saved-session-actions-secondary"><button id="addExercisesSavedSession" class="btn ghost session-action" type="button">Aggiungi esercizi</button><button id="editSavedSession" class="btn ghost session-action" type="button">Modifica serie</button><button id="closeSavedSession" class="btn ghost session-action" type="button">Chiudi</button><button id="deleteCompletedSession" class="btn danger session-action" type="button">Elimina</button></div>` : `<div class="saved-session-actions-secondary"><button id="editSavedSession" class="btn ghost session-action" type="button">Modifica serie</button><button id="closeSavedSession" class="btn ghost session-action" type="button">Chiudi</button><button id="deleteCompletedSession" class="btn danger session-action" type="button">Elimina</button></div>`;
  qs('#content').innerHTML = `<div class="section-head"><div><p class="eyebrow">SESSIONE SALVATA · ${esc(date)}</p><h2>${esc(detail.title || 'Allenamento')}</h2>${editing ? '' : renameWorkoutButton(detail.session_id, detail.title)}<p class="muted">${exercises.length} esercizi · ${detail.completed_sets || 0} serie completate · ${fmt(detail.volume_kg || 0)} kg. Tutti gli esercizi salvati restano visibili.</p></div><button id="backSavedSession" class="btn ghost">← Allenamenti</button></div><article class="card wide-card"><div class="card-head"><div><h3>Allenamento completo</h3><p class="muted">Puoi consultare o modificare anche esercizi e serie già salvati.</p></div><span class="schedule-status done">Salvata</span></div><div class="session-detail-exercises">${exercises.map((exercise) => `<section class="session-detail-exercise" data-exercise-panel-key="${exercisePanelKey(detail.session_id, exercise.session_exercise_id)}"><div class="session-detail-exercise-head"><div><h3>${esc(exercise.exercise_name || 'Esercizio')}</h3>${exercise.block_name ? `<small>${esc(exercise.block_name)}</small>` : ''}</div><div class="exercise-management-actions">${editing ? '' : `<button type="button" class="btn ghost mini" data-replace-session-exercise="${exercise.exercise_id}" data-exercise-name="${esc(exercise.exercise_name || 'Esercizio')}">Modifica esercizio</button><button type="button" class="btn danger mini" data-remove-session-exercise="${exercise.exercise_id}" data-exercise-name="${esc(exercise.exercise_name || 'Esercizio')}">Elimina esercizio</button>`}${exerciseCollapseButton(exercisePanelKey(detail.session_id, exercise.session_exercise_id))}</div></div><div ${exercisePanelAttributes(exercisePanelKey(detail.session_id, exercise.session_exercise_id))}><div class="detail-set-head"><span>#</span><span>Reps</span><span>Kg</span><span>Fatto</span><span>Feedback</span></div>${(exercise.sets || []).map((set) => `<div class="detail-set-row"><span>${set.set_order}</span>${editing ? `<input data-detail-set="${set.set_id}|reps" type="number" min="0" value="${set.reps ?? 0}"><input data-detail-set="${set.set_id}|weight" type="number" min="0" step="0.5" value="${set.weight_kg ?? 0}"><label class="detail-completed-toggle"><input data-detail-set="${set.set_id}|completed" type="checkbox" aria-label="Serie ${set.set_order} completata" ${set.completed ? 'checked' : ''}></label><div class="detail-feelings" data-detail-feeling-wrap="${set.set_id}">${[3,6,8,10].map((score) => `<button type="button" class="set-feeling-btn ${Number(set.feeling_score) === score ? 'active' : ''}" data-detail-feeling="${set.set_id}|${score}">${({3:'😩',6:'😏',8:'🔥',10:'💣'})[score]}</button>`).join('')}</div>` : `<b>${set.reps ?? '—'}</b><b>${set.weight_kg ?? 0} kg</b><span>${set.completed ? '✅' : '—'}</span><span>${feelingEmoji(set.feeling_score)}</span>`}</div>`).join('')}</div></section>`).join('')}</div><label>Note finali<textarea id="sessionDetailNotes" ${editing ? '' : 'disabled'}>${esc(detail.final_notes || '')}</textarea></label><div class="session-detail-actions ${editing ? 'editing' : 'viewing'}">${editing ? '<div class="saved-session-actions-secondary"><button id="cancelSavedSessionEdit" class="btn ghost session-action" type="button">Annulla</button><button id="saveSessionEdit" class="btn primary session-action" type="button">Salva modifiche</button></div>' : savedSessionViewActions}</div></article>`;
  bindRenameWorkoutButtons(qs('#content'));
  bindExercisePanels(qs('#content'));
  bindRemoveSessionExercises(qs('#content'), detail.session_id);
  qs('#backSavedSession')?.addEventListener('click', () => { state.savedSessionTraining = false; state.sessionDetail = null; state.sessionDetailEditing = false; renderTraining(); });
  qs('#deleteCompletedSession')?.addEventListener('click', () => deleteRecordedSession(detail.session_id));
  qs('#editSavedSession')?.addEventListener('click', () => { state.sessionDetailEditing = true; renderSavedSessionTraining(); });
  qs('#reopenFreeSession')?.addEventListener('click', () => reopenCompletedFreeSession(detail.session_id));
  qs('#addExercisesSavedSession')?.addEventListener('click', () => reopenCompletedFreeSession(detail.session_id, { focusAddExercise: true }));
  qs('#closeSavedSession')?.addEventListener('click', () => { state.savedSessionTraining = false; state.sessionDetail = null; state.sessionDetailEditing = false; renderTraining(); });
  qsa('[data-replace-session-exercise]', qs('#content')).forEach((button) => button.addEventListener('click', () => openReplaceExerciseDialog(detail.session_id, button.dataset.replaceSessionExercise, button.dataset.exerciseName || 'Esercizio')));
  qs('#cancelSavedSessionEdit')?.addEventListener('click', async () => {
    state.sessionDetailEditing = false;
    state.sessionDetail = await rpc('wl_athlete_session_detail', { p_session_id: detail.session_id });
    renderSavedSessionTraining();
    toast('Modifiche annullate');
  });
  qsa('[data-detail-feeling]').forEach((button) => button.addEventListener('click', () => {
    const [setId, scoreText] = button.dataset.detailFeeling.split('|');
    const set = detail.exercises.flatMap((exercise) => exercise.sets || []).find((item) => item.set_id === setId);
    if (!set) return;
    const score = Number(scoreText);
    set.feeling_score = Number(set.feeling_score) === score ? null : score;
    const wrap = qs(`[data-detail-feeling-wrap="${setId}"]`);
    qsa('[data-detail-feeling]', wrap || document).forEach((item) => item.classList.toggle('active', item.dataset.detailFeeling === `${setId}|${set.feeling_score}`));
  }));
  qs('#saveSessionEdit')?.addEventListener('click', saveCompletedSessionEdit);
}

async function openSessionDetail(sessionId) {
  if (!sessionId) return;
  try {
    state.sessionDetail = await rpc('wl_athlete_session_detail', { p_session_id: sessionId });
    state.sessionDetailEditing = false;
    renderSessionDetailDialog();
    qs('#sessionDetailDialog').showModal();
  } catch (error) {
    toast(error.message || 'Dettaglio sessione non disponibile', true);
  }
}

function renderSessionDetailDialog() {
  const detail = state.sessionDetail;
  if (!detail) return;
  const editing = state.sessionDetailEditing;
  const body = qs('#sessionDetailBody');
  if (!body) return;
  const date = detail.session_date ? new Date(`${detail.session_date}T00:00:00`).toLocaleDateString('it-IT') : '—';
  const feelingEmoji = (value) => value == null ? '—' : sessionFeelingMeta(value).emoji;
  const canReopenFree = detail.status === 'completed' && isPersonalSession(detail);
  const dialogViewActions = canReopenFree && !editing ? `<div class="saved-session-actions-primary"><button id="reopenFreeSessionDialog" class="btn primary session-action" type="button">Modifica allenamento</button></div><div class="saved-session-actions-secondary"><button id="addExercisesSessionDialog" class="btn ghost session-action" type="button">Aggiungi esercizi</button><button id="editCompletedSession" class="btn ghost session-action" type="button">Modifica serie</button><button id="closeSessionDetail" class="btn ghost session-action" type="button">Chiudi</button><button id="deleteCompletedSession" class="btn danger session-action" type="button">Elimina</button></div>` : `<div class="saved-session-actions-secondary"><button id="editCompletedSession" class="btn ghost session-action" type="button">Modifica serie</button><button id="closeSessionDetail" class="btn ghost session-action" type="button">Chiudi</button><button id="deleteCompletedSession" class="btn danger session-action" type="button">Elimina</button></div>`;
  body.innerHTML = `<div class="card-head session-detail-summary-head"><div><p class="eyebrow">DETTAGLIO ALLENAMENTO · ${esc(date)}</p><h2>${esc(detail.title || 'Allenamento')}</h2>${editing ? '' : renameWorkoutButton(detail.session_id, detail.title)}<p class="muted">Consultazione completa: esercizi, serie, ripetizioni, carichi e feedback salvati.</p></div><span class="schedule-status done">Completata</span></div><div class="session-detail-summary-grid"><span><small>Esercizi</small><b>${(detail.exercises || []).length}</b></span><span><small>Serie completate</small><b>${detail.completed_sets || 0}</b></span><span><small>Volume</small><b>${fmt(detail.volume_kg || 0)} kg</b></span></div><div class="session-detail-exercises">${(detail.exercises || []).map((exercise) => `<section class="session-detail-exercise" data-exercise-panel-key="${exercisePanelKey(detail.session_id, 'dialog-' + exercise.session_exercise_id)}"><div class="session-detail-exercise-head"><div><h3>${esc(exercise.exercise_name || 'Esercizio')}</h3>${exercise.block_name ? `<small>${esc(exercise.block_name)}</small>` : ''}</div><div class="exercise-management-actions">${editing ? '' : `<button type="button" class="btn ghost mini" data-replace-session-exercise="${exercise.exercise_id}" data-exercise-name="${esc(exercise.exercise_name || 'Esercizio')}">Modifica esercizio</button><button type="button" class="btn danger mini" data-remove-session-exercise="${exercise.exercise_id}" data-exercise-name="${esc(exercise.exercise_name || 'Esercizio')}">Elimina esercizio</button>`}${exerciseCollapseButton(exercisePanelKey(detail.session_id, 'dialog-' + exercise.session_exercise_id))}</div></div><div ${exercisePanelAttributes(exercisePanelKey(detail.session_id, 'dialog-' + exercise.session_exercise_id))}><div class="detail-set-head"><span>#</span><span>Reps</span><span>Kg</span><span>Fatto</span><span>Feedback</span></div>${(exercise.sets || []).map((set) => `<div class="detail-set-row"><span>${set.set_order}</span>${editing ? `<input data-detail-set="${set.set_id}|reps" type="number" min="0" value="${set.reps ?? 0}"><input data-detail-set="${set.set_id}|weight" type="number" min="0" step="0.5" value="${set.weight_kg ?? 0}"><label class="detail-completed-toggle"><input data-detail-set="${set.set_id}|completed" type="checkbox" aria-label="Serie ${set.set_order} completata" ${set.completed ? 'checked' : ''}></label><div class="detail-feelings" data-detail-feeling-wrap="${set.set_id}">${[3,6,8,10].map((score) => `<button type="button" class="set-feeling-btn ${Number(set.feeling_score) === score ? 'active' : ''}" data-detail-feeling="${set.set_id}|${score}">${({3:'😩',6:'😏',8:'🔥',10:'💣'})[score]}</button>`).join('')}</div>` : `<b>${set.reps ?? '—'}</b><b>${set.weight_kg ?? 0} kg</b><span>${set.completed ? '✅' : '—'}</span><span>${feelingEmoji(set.feeling_score)}</span>`}</div>`).join('')}</div></section>`).join('')}</div>${detail.final_notes ? `<div class="session-detail-readonly-notes"><small>Note finali</small><p>${esc(detail.final_notes)}</p></div>` : ''}${editing ? `<label>Note finali<textarea id="sessionDetailNotes">${esc(detail.final_notes || '')}</textarea></label>` : ''}<menu class="session-detail-actions ${editing ? 'editing' : 'viewing'}">${editing ? '<div class="saved-session-actions-secondary"><button id="cancelSessionEdit" class="btn ghost session-action" type="button">Annulla</button><button id="saveSessionEdit" class="btn primary session-action" type="button">Salva</button></div>' : dialogViewActions}</menu>`;
  bindRenameWorkoutButtons(body);
  bindExercisePanels(body);
  bindRemoveSessionExercises(body, detail.session_id);
  qs('#closeSessionDetail')?.addEventListener('click', () => qs('#sessionDetailDialog').close());
  qs('#deleteCompletedSession')?.addEventListener('click', () => deleteRecordedSession(detail.session_id));
  qs('#editCompletedSession')?.addEventListener('click', () => { state.sessionDetailEditing = true; renderSessionDetailDialog(); });
  qs('#reopenFreeSessionDialog')?.addEventListener('click', () => reopenCompletedFreeSession(detail.session_id));
  qs('#addExercisesSessionDialog')?.addEventListener('click', () => reopenCompletedFreeSession(detail.session_id, { focusAddExercise: true }));
  qsa('[data-replace-session-exercise]', body).forEach((button) => button.addEventListener('click', () => openReplaceExerciseDialog(detail.session_id, button.dataset.replaceSessionExercise, button.dataset.exerciseName || 'Esercizio')));
  qs('#cancelSessionEdit')?.addEventListener('click', async () => {
    try {
      state.sessionDetail = await rpc('wl_athlete_session_detail', { p_session_id: detail.session_id });
      state.sessionDetailEditing = false;
      renderSessionDetailDialog();
      toast('Modifiche annullate');
    } catch (error) {
      toast(error.message || 'Impossibile ripristinare la sessione', true);
    }
  });
  qsa('[data-detail-feeling]').forEach((button) => button.addEventListener('click', () => {
    const [setId, scoreText] = button.dataset.detailFeeling.split('|');
    const set = detail.exercises.flatMap((exercise) => exercise.sets || []).find((item) => item.set_id === setId);
    if (!set) return;
    const score = Number(scoreText);
    set.feeling_score = Number(set.feeling_score) === score ? null : score;
    const wrap = qs(`[data-detail-feeling-wrap="${setId}"]`);
    qsa('[data-detail-feeling]', wrap || document).forEach((item) => item.classList.toggle('active', item.dataset.detailFeeling === `${setId}|${set.feeling_score}`));
  }));
  qs('#saveSessionEdit')?.addEventListener('click', saveCompletedSessionEdit);
}

async function saveCompletedSessionEdit() {
  const detail = state.sessionDetail;
  if (!detail) return;
  const sets = detail.exercises.flatMap((exercise) => exercise.sets || []).map((set) => ({
    set_id: set.set_id,
    reps: Number(qs(`[data-detail-set="${set.set_id}|reps"]`)?.value ?? set.reps ?? 0),
    weight_kg: Number(qs(`[data-detail-set="${set.set_id}|weight"]`)?.value ?? set.weight_kg ?? 0),
    completed: qs(`[data-detail-set="${set.set_id}|completed"]`)?.checked ?? Boolean(set.completed),
    feeling_score: set.feeling_score ?? null,
  }));
  setBusy(true, 'Salvataggio modifiche…');
  try {
    state.sessionDetail = await rpc('wl_athlete_update_completed_session', {
      p_session_id: detail.session_id,
      p_sets: sets,
      p_final_notes: qs('#sessionDetailNotes')?.value.trim() || null,
    });
    state.sessionDetailEditing = false;
    invalidateAthleteDerivedData({ report: true, prs: true, frequent: false });
    if (state.savedSessionTraining) {
      renderTraining();
    } else {
      render();
      renderSessionDetailDialog();
    }
    Promise.all([loadAthleteScheduleData(), loadAthleteRecentData()]).then(() => {
      if (['dashboard','history','training'].includes(state.route)) render();
    }).catch(() => {});
    toast('Allenamento salvato');
  } catch (error) {
    toast(error.message || 'Modifiche non salvate', true);
  } finally {
    setBusy(false);
  }
}

function renderHistory() {
  const sessions = [...(state.bootstrap?.recent_sessions || [])];
  const sorters = {
    recent: (a, b) => String(b.session_date || '').localeCompare(String(a.session_date || '')),
    volume: (a, b) => Number(b.volume_kg || 0) - Number(a.volume_kg || 0),
    best: (a, b) => (b.overall_feeling == null ? -1 : Number(b.overall_feeling)) - (a.overall_feeling == null ? -1 : Number(a.overall_feeling)),
    worst: (a, b) => (a.overall_feeling == null ? 99 : Number(a.overall_feeling)) - (b.overall_feeling == null ? 99 : Number(b.overall_feeling)),
  };
  sessions.sort(sorters[state.historySort] || sorters.recent);
  qs('#content').innerHTML = `<div class="section-head"><div><p class="eyebrow">STORICO</p><h2>Allenamenti</h2><p><span id="historyCount">${sessions.length}</span> sedute registrate.</p></div></div><div class="history-toolbar"><label>Cerca<input id="historySearch" type="search" placeholder="Titolo o data" value="${esc(state.historyQuery)}"></label><label>Ordina<select id="historySort"><option value="recent" ${state.historySort === 'recent' ? 'selected' : ''}>Più recenti</option><option value="volume" ${state.historySort === 'volume' ? 'selected' : ''}>Volume più alto</option><option value="best" ${state.historySort === 'best' ? 'selected' : ''}>Giornata media migliore (💣🔥)</option><option value="worst" ${state.historySort === 'worst' ? 'selected' : ''}>Giornata media peggiore (😩)</option></select></label></div><div class="history" id="historyGrid">${sessions.length ? sessions.map((session) => { const feeling = sessionFeelingMeta(session.overall_feeling); const personal = isPersonalSession(session); return `<article class="card history-card" data-history-key="${esc(`${session.title || 'Allenamento'} ${session.session_date || ''}`.toLowerCase())}"><div class="history-card-title"><p class="eyebrow">${esc(session.session_date || '')}</p><h3>${esc(session.title || 'Allenamento')}</h3>${personal ? '<small class="free-workout-label">ALLENAMENTO LIBERO</small>' : ''}</div><div class="history-meta history-meta-grid"><span><small>Volume</small><b>${fmt(session.volume_kg)} kg</b></span><span><small>Esercizi</small><b>${session.exercise_count ?? '—'}</b></span><span><small>Serie fatte</small><b>${session.completed_set_count ?? '—'}</b></span><span class="history-feeling"><small>Feedback</small><b>${feeling.emoji} ${esc(feeling.label)}</b></span></div>${session.final_notes ? `<p class="session-note">${esc(session.final_notes)}</p>` : ''}<div class="history-actions history-actions-mobile"><button class="btn primary history-open-btn" data-session-detail="${session.session_id}">Vedi allenamento</button><div class="history-secondary-actions"><button class="btn danger mini" data-delete-session="${session.session_id}">Elimina</button></div></div></article>`; }).join('') : '<article class="card"><p class="muted">Nessuna seduta conclusa.</p></article>'}</div><p id="historyEmpty" class="muted history-empty hidden">Nessuna seduta corrisponde alla ricerca.</p>`;
  qsa('[data-delete-session]').forEach((button) => button.addEventListener('click', () => deleteRecordedSession(button.dataset.deleteSession)));
  qsa('[data-session-detail]').forEach((button) => button.addEventListener('click', () => openSessionDetail(button.dataset.sessionDetail)));
  const applySearch = () => {
    const query = qs('#historySearch').value.trim().toLowerCase();
    state.historyQuery = query;
    let visible = 0;
    qsa('.history-card').forEach((card) => {
      const show = !query || card.dataset.historyKey.includes(query);
      card.classList.toggle('hidden', !show);
      if (show) visible += 1;
    });
    qs('#historyCount').textContent = String(visible);
    qs('#historyEmpty').classList.toggle('hidden', visible > 0 || sessions.length === 0);
  };
  qs('#historySearch')?.addEventListener('input', applySearch);
  qs('#historySort')?.addEventListener('change', (event) => {
    state.historySort = event.target.value;
    renderHistory();
  });
  applySearch();
}

function feelingPeriodShift(anchor, period, direction) {
  const date = new Date(`${anchor || today()}T12:00:00`);
  if (period === 'day') date.setDate(date.getDate() + direction);
  else if (period === 'week') date.setDate(date.getDate() + (7 * direction));
  else if (period === 'month') date.setMonth(date.getMonth() + direction);
  else if (period === 'quarter') date.setMonth(date.getMonth() + (3 * direction));
  else if (period === 'year') date.setFullYear(date.getFullYear() + direction);
  return dateKey(date);
}

function compactItalianDate(value, { year = false } = {}) {
  if (!value) return '—';
  const date = new Date(`${value}T12:00:00`);
  return date.toLocaleDateString('it-IT', year ? { day: '2-digit', month: 'short', year: 'numeric' } : { day: '2-digit', month: 'short' });
}

function feelingPeriodTitle(report) {
  if (!report) return 'Periodo';
  const anchor = new Date(`${report.anchor || today()}T12:00:00`);
  if (report.period === 'day') return anchor.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  if (report.period === 'week') return `${compactItalianDate(report.current_start)} – ${compactItalianDate(report.current_period_end, { year: true })}`;
  if (report.period === 'month') return anchor.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  if (report.period === 'quarter') return `Q${Math.floor(anchor.getMonth() / 3) + 1} ${anchor.getFullYear()}`;
  return String(anchor.getFullYear());
}

function feelingPreviousTitle(report) {
  if (!report?.previous_start) return 'periodo precedente';
  if (report.period === 'day') return compactItalianDate(report.previous_start, { year: true });
  if (report.period === 'week') return `${compactItalianDate(report.previous_start)} – ${compactItalianDate(report.previous_end, { year: true })}`;
  const anchor = new Date(`${report.previous_start}T12:00:00`);
  if (report.period === 'month') return anchor.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  if (report.period === 'quarter') return `Q${Math.floor(anchor.getMonth() / 3) + 1} ${anchor.getFullYear()}`;
  return String(anchor.getFullYear());
}

function feelingDelta(current, previous, { suffix = '', neutral = false, digits = 1 } = {}) {
  if (current == null || previous == null || current === '' || previous === '') return `<span class="feeling-delta neutral">— vs prec.</span>`;
  const a = Number(current);
  const b = Number(previous);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return `<span class="feeling-delta neutral">— vs prec.</span>`;
  const delta = a - b;
  const sign = delta > 0 ? '+' : '';
  const cls = neutral || Math.abs(delta) < 0.0001 ? 'neutral' : delta > 0 ? 'up' : 'down';
  const value = Number.isInteger(delta) ? delta.toFixed(0) : delta.toFixed(digits);
  return `<span class="feeling-delta ${cls}">${sign}${value}${suffix} vs prec.</span>`;
}

function feelingDistributionMap(rows = []) {
  return new Map((rows || []).map((row) => [Number(row.score), Number(row.count || 0)]));
}

function feelingChartSlots(period, report) {
  if (period === 'day') return 1;
  if (period === 'week') return 7;
  if (period === 'month') {
    const end = new Date(`${report?.current_period_end || report?.current_end || today()}T12:00:00`);
    return end.getDate();
  }
  if (period === 'quarter') {
    const start = new Date(`${report?.current_start || today()}T12:00:00`);
    const end = new Date(`${report?.current_period_end || report?.current_end || today()}T12:00:00`);
    return Math.max(1, Math.ceil(((end - start) / 86400000 + 1) / 7));
  }
  return 12;
}

function feelingChartSlotLabel(period, slot) {
  if (period === 'day') return 'Seduta';
  if (period === 'week') return ['L', 'M', 'M', 'G', 'V', 'S', 'D'][slot - 1] || '';
  if (period === 'month') return String(slot);
  if (period === 'quarter') return `S${slot}`;
  return ['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'][slot - 1] || '';
}

function renderFeelingLineChart(report) {
  const maxSlots = feelingChartSlots(report.period, report);
  const current = new Map((report.timeline_current || []).map((row) => [Number(row.slot), Number(row.average_score)]));
  const previous = new Map((report.timeline_previous || []).map((row) => [Number(row.slot), Number(row.average_score)]));
  const W = 860, H = 300, L = 46, R = 16, T = 16, B = 42;
  const plotW = W - L - R, plotH = H - T - B;
  const x = (slot) => maxSlots === 1 ? L + plotW / 2 : L + ((slot - 1) / (maxSlots - 1)) * plotW;
  const y = (score) => T + ((10 - clamp(score, 0, 10)) / 10) * plotH;
  const points = (map) => [...map.entries()].filter(([,score]) => Number.isFinite(score)).sort((a,b) => a[0] - b[0]).map(([slot,score]) => `${x(slot).toFixed(1)},${y(score).toFixed(1)}`).join(' ');
  const currentPoints = points(current);
  const previousPoints = points(previous);
  const labelEvery = maxSlots <= 12 ? 1 : Math.ceil(maxSlots / 7);
  const xLabels = Array.from({ length: maxSlots }, (_, index) => index + 1).filter((slot) => slot === 1 || slot === maxSlots || (slot - 1) % labelEvery === 0).map((slot) => `<text x="${x(slot)}" y="${H - 12}" text-anchor="middle" class="feeling-axis-label">${esc(feelingChartSlotLabel(report.period, slot))}</text>`).join('');
  const grid = [3,6,8,10].map((score) => `<line x1="${L}" x2="${W-R}" y1="${y(score)}" y2="${y(score)}" class="feeling-grid-line"/><text x="${L-9}" y="${y(score)+4}" text-anchor="end" class="feeling-axis-label">${score}</text>`).join('');
  const dots = (map, cls) => [...map.entries()].map(([slot,score]) => `<circle cx="${x(slot)}" cy="${y(score)}" r="5" class="${cls}"><title>${feelingChartSlotLabel(report.period, slot)} · ${Number(score).toFixed(1)}</title></circle>`).join('');
  const empty = !currentPoints && !previousPoints;
  return `<div class="feeling-line-chart">${empty ? '<p class="muted feeling-chart-empty">Nessun feedback nel periodo selezionato.</p>' : `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Andamento della media sensazioni">${grid}${previousPoints ? `<polyline points="${previousPoints}" class="feeling-line previous"/>${dots(previous,'feeling-dot previous')}` : ''}${currentPoints ? `<polyline points="${currentPoints}" class="feeling-line current"/>${dots(current,'feeling-dot current')}` : ''}${xLabels}</svg>`}<div class="feeling-chart-legend"><span><i class="current"></i>Periodo attuale</span><span><i class="previous"></i>Periodo precedente</span></div></div>`;
}

function renderFeelingDonut(report) {
  const buckets = [
    { score: 3, emoji: '😩', label: 'Male', cls: 'bad' },
    { score: 6, emoji: '😏', label: 'Normale', cls: 'normal' },
    { score: 8, emoji: '🔥', label: 'Ottima', cls: 'great' },
    { score: 10, emoji: '💣', label: 'A bombazza', cls: 'top' },
  ];
  const map = feelingDistributionMap(report.distribution_current);
  const total = buckets.reduce((sum, bucket) => sum + (map.get(bucket.score) || 0), 0);
  let cursor = 0;
  const segments = [];
  for (const bucket of buckets) {
    const count = map.get(bucket.score) || 0;
    const pct = total ? count / total * 100 : 0;
    const start = cursor;
    cursor += pct;
    segments.push(`var(--feel-${bucket.cls}) ${start.toFixed(2)}% ${cursor.toFixed(2)}%`);
  }
  const background = total ? `conic-gradient(${segments.join(',')})` : 'conic-gradient(#172434 0 100%)';
  return `<div class="feeling-donut-layout"><div class="feeling-donut" style="background:${background}"><div><strong>${total}</strong><small>feedback</small></div></div><div class="feeling-donut-legend">${buckets.map((bucket) => {
    const count = map.get(bucket.score) || 0;
    const pct = total ? Math.round(count / total * 100) : 0;
    return `<div><i class="${bucket.cls}"></i><span>${bucket.emoji} ${esc(bucket.label)}</span><b>${pct}%</b><small>${count}</small></div>`;
  }).join('')}</div></div>`;
}

function renderFeelingBars(report) {
  const buckets = [
    { score: 3, emoji: '😩', label: 'Male', cls: 'bad' },
    { score: 6, emoji: '😏', label: 'Normale', cls: 'normal' },
    { score: 8, emoji: '🔥', label: 'Ottima', cls: 'great' },
    { score: 10, emoji: '💣', label: 'A bombazza', cls: 'top' },
  ];
  const map = feelingDistributionMap(report.distribution_current);
  const total = buckets.reduce((sum, bucket) => sum + (map.get(bucket.score) || 0), 0);
  return `<div class="feeling-category-bars">${buckets.map((bucket) => {
    const count = map.get(bucket.score) || 0;
    const pct = total ? count / total * 100 : 0;
    return `<div class="feeling-category-row"><div><span>${bucket.emoji} ${esc(bucket.label)}</span><b>${count}</b></div><div class="feeling-category-track"><i class="${bucket.cls}" style="width:${pct}%"></i></div><small>${pct.toFixed(1)}%</small></div>`;
  }).join('')}</div>`;
}

function renderFeelings() {
  const report = state.feelingReport;
  if (!report || state.feelingReportKey !== `${state.feelingPeriod}|${state.feelingAnchor}`) {
    (state.route === 'report' ? qs('#reportFeelings') : qs('#content')).innerHTML = `<div class="section-head"><div><p class="eyebrow">MONITORAGGIO</p><h2>Sensazioni</h2><p class="muted">Confronti e andamento dei feedback.</p></div></div><article class="card feeling-loading-card"><div class="inline-loader"></div><div><b>Carico il report del periodo…</b><small>La navigazione resta disponibile.</small></div></article>`;
    return;
  }

  const current = report.current || {};
  const previous = report.previous || {};
  const periods = [
    ['day','Giorno'],['week','Settimana'],['month','Mese'],['quarter','Trimestre'],['year','Anno'],
  ];
  const averageMeta = current.average_score == null ? { emoji: '—', label: 'Nessun feedback' } : sessionFeelingMeta(current.average_score);
  const previousTitle = feelingPreviousTitle(report);
  const sessions = report.sessions || [];

  (state.route === 'report' ? qs('#reportFeelings') : qs('#content')).innerHTML = `
    <div class="section-head feelings-report-head">
      <div><p class="eyebrow">MONITORAGGIO</p><h2>Sensazioni</h2><p class="muted">Andamento, distribuzione e confronto con il periodo precedente.</p></div>
    </div>

    ${state.route === 'report' ? '' : renderReportPeriodControls(report)}

    <div class="feeling-kpis">
      <article class="card feeling-kpi"><small>Media sensazioni</small><strong>${averageMeta.emoji} ${current.average_score == null ? '—' : Number(current.average_score).toFixed(1)}</strong>${feelingDelta(current.average_score, previous.average_score)}</article>
      <article class="card feeling-kpi"><small>Feedback registrati</small><strong>${current.feedback_count ?? 0}</strong>${feelingDelta(current.feedback_count, previous.feedback_count, { neutral: true, digits: 0 })}</article>
      <article class="card feeling-kpi"><small>Copertura feedback</small><strong>${current.coverage_pct == null ? '—' : `${Number(current.coverage_pct).toFixed(1)}%`}</strong>${feelingDelta(current.coverage_pct, previous.coverage_pct, { suffix: ' pp' })}</article>
      <article class="card feeling-kpi"><small>💣 A bombazza</small><strong>${current.top_pct == null ? '—' : `${Number(current.top_pct).toFixed(1)}%`}</strong>${feelingDelta(current.top_pct, previous.top_pct, { suffix: ' pp' })}</article>
    </div>

    <div class="feelings-chart-grid">
      <article class="card feeling-chart-card feeling-line-card">
        <div class="card-head"><div><p class="eyebrow">ANDAMENTO</p><h3>Media sensazioni</h3></div><span class="trend-chip">0–10</span></div>
        ${renderFeelingLineChart(report)}
      </article>
      <article class="card feeling-chart-card">
        <div class="card-head"><div><p class="eyebrow">DISTRIBUZIONE</p><h3>Composizione feedback</h3></div></div>
        ${renderFeelingDonut(report)}
      </article>
      <article class="card feeling-chart-card">
        <div class="card-head"><div><p class="eyebrow">CATEGORIE</p><h3>Serie per sensazione</h3></div></div>
        ${renderFeelingBars(report)}
      </article>
      <article class="card feeling-chart-card feeling-compare-card">
        <div class="card-head"><div><p class="eyebrow">CONFRONTO</p><h3>Periodo precedente</h3></div></div>
        <div class="feeling-compare-grid">
          <div><small>Sedute</small><b>${current.session_count ?? 0}</b>${feelingDelta(current.session_count, previous.session_count, { neutral: true, digits: 0 })}</div>
          <div><small>Serie completate</small><b>${current.completed_sets ?? 0}</b>${feelingDelta(current.completed_sets, previous.completed_sets, { neutral: true, digits: 0 })}</div>
          <div><small>Media</small><b>${current.average_score == null ? '—' : Number(current.average_score).toFixed(2)}</b><span>prec. ${previous.average_score == null ? '—' : Number(previous.average_score).toFixed(2)}</span></div>
          <div><small>Copertura</small><b>${current.coverage_pct == null ? '—' : `${Number(current.coverage_pct).toFixed(1)}%`}</b><span>prec. ${previous.coverage_pct == null ? '—' : `${Number(previous.coverage_pct).toFixed(1)}%`}</span></div>
        </div>
        <p class="feeling-comparison-note">Per il periodo in corso il confronto usa lo stesso numero di giorni trascorsi del periodo precedente.</p>
      </article>
    </div>

    <article class="card feeling-sessions-card">
      <div class="card-head"><div><p class="eyebrow">SEDUTE DEL PERIODO</p><h3>${sessions.length} allenamenti</h3></div></div>
      <div class="feeling-session-list">${sessions.length ? sessions.map((session) => {
        const meta = session.average_score == null ? { emoji: '—', label: 'Senza feedback' } : sessionFeelingMeta(session.average_score);
        return `<button type="button" class="feeling-session-row" data-session-detail="${session.session_id}">
          <div><b>${esc(compactItalianDate(session.session_date, { year: true }))}</b><small>${esc(session.title || 'Allenamento')}</small></div>
          <span class="feeling-session-score">${meta.emoji} ${session.average_score == null ? '—' : Number(session.average_score).toFixed(1)}</span>
          <span class="feeling-session-coverage">${session.feedback_count || 0}/${session.completed_sets || 0}</span>
          <span class="feeling-session-mix">😩 ${session.score_3_count || 0} · 😏 ${session.score_6_count || 0} · 🔥 ${session.score_8_count || 0} · 💣 ${session.score_10_count || 0}</span>
          <strong aria-hidden="true">›</strong>
        </button>`;
      }).join('') : '<p class="muted">Nessuna seduta nel periodo selezionato.</p>'}</div>
    </article>`;

  if (state.route !== 'report') bindReportPeriodControls();
  qsa('[data-session-detail]').forEach((button) => button.addEventListener('click', () => openSessionDetail(button.dataset.sessionDetail)));
}

function bindReportPeriodControls() {
  qsa('[data-feeling-period]').forEach((button) => button.addEventListener('click', () => {
    state.feelingPeriod = button.dataset.feelingPeriod;
    state.feelingAnchor = today();
    state.feelingReport = null;
    state.feelingReportKey = '';
    renderActiveReport();
    loadAthleteFeelingReport({ force: true }).then(() => {
      if (['feelings', 'report'].includes(state.route)) renderActiveReport();
    }).catch((error) => toast(error?.message || 'Report Sensazioni non disponibile', true));
  }));
  qs('#feelingPrevPeriod')?.addEventListener('click', () => {
    state.feelingAnchor = feelingPeriodShift(state.feelingAnchor, state.feelingPeriod, -1);
    state.feelingReport = null;
    state.feelingReportKey = '';
    renderActiveReport();
    loadAthleteFeelingReport({ force: true }).then(() => ['feelings', 'report'].includes(state.route) && renderActiveReport()).catch((error) => toast(error?.message || 'Report Sensazioni non disponibile', true));
  });
  qs('#feelingNextPeriod')?.addEventListener('click', () => {
    state.feelingAnchor = feelingPeriodShift(state.feelingAnchor, state.feelingPeriod, 1);
    state.feelingReport = null;
    state.feelingReportKey = '';
    renderActiveReport();
    loadAthleteFeelingReport({ force: true }).then(() => ['feelings', 'report'].includes(state.route) && renderActiveReport()).catch((error) => toast(error?.message || 'Report Sensazioni non disponibile', true));
  });
  qs('#feelingToday')?.addEventListener('click', () => {
    state.feelingAnchor = today();
    state.feelingReport = null;
    state.feelingReportKey = '';
    renderActiveReport();
    loadAthleteFeelingReport({ force: true }).then(() => ['feelings', 'report'].includes(state.route) && renderActiveReport()).catch((error) => toast(error?.message || 'Report Sensazioni non disponibile', true));
  });
}

function coachWorkspace() {
  const workspace = state.coachData?.workspace || [];
  if (workspace.length) return workspace;
  if (state.role === 'admin') {
    return (state.adminData?.athletes || []).filter((athlete) => athlete.active !== false).map((athlete) => ({
      athlete_id: athlete.id,
      athlete_name: athlete.name,
      weight_class: athlete.weight_class,
      competition_level: athlete.competition_level,
      volume_28d_kg: 0,
      adherence_28d_pct: null,
      avg_session_rpe_28d: null,
    }));
  }
  return [];
}

function resetProgramDraft() {
  const firstExercise = state.exercises[0];
  const firstDay = { date: today(), focus: 'Forza + Tecnica', sets: [{ exerciseId: firstExercise?.id || '', series: 3, reps: 2, mode: 'kg', target: '' }] };
  state.programDraft = {
    programId: null,
    title: 'Nuovo programma',
    start: today(),
    end: today(),
    days: [firstDay],
  };
  state.programCalendarOffset = 0;
  state.programCalendarSelectedDate = firstDay.date;
  state.programDayEditDate = firstDay.date;
  programDayExpanded.set(firstDay, true);
}

function coachModeLabel(mode) {
  return ({ kg: 'kg', percentuale_pr: '%PR', rpe: 'RPE', intervallo_kg: 'intervallo kg', libero: 'libero' })[mode] || mode || '—';
}

function coachTargetText(row) {
  if (row.load_mode === 'kg') return `${row.prescribed_weight_kg ?? '—'} kg`;
  if (row.load_mode === 'percentuale_pr') return `${row.prescribed_percent_reference ?? '—'}% ${row.prescribed_reference_lift || ''}${row.prescribed_target_kg != null ? ` · ${row.prescribed_target_kg} kg` : ''}`;
  if (row.load_mode === 'rpe') return `RPE ${row.prescribed_rpe_target ?? '—'}`;
  if (row.load_mode === 'intervallo_kg') return `${row.prescribed_weight_min_kg ?? '—'}–${row.prescribed_weight_max_kg ?? '—'} kg`;
  return 'Libero';
}

function coachExecutionText(row) {
  if (!row.executed_set_id) return 'Non eseguita';
  const load = row.executed_weight_kg != null ? `${row.executed_weight_kg} kg` : 'carico —';
  const rpe = row.executed_rpe != null ? ` · RPE ${row.executed_rpe}` : '';
  return `${row.executed_reps ?? '—'} rep · ${load}${rpe}`;
}

function coachDateLabel(value, options = {}) {
  const raw = String(value || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw || '—';
  const date = new Date(`${raw}T00:00:00`);
  const format = options.long ? { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' } : options.short ? { day: '2-digit', month: 'short' } : { day: '2-digit', month: 'short', year: 'numeric' };
  if (options.weekday && !options.long) format.weekday = 'short';
  const label = date.toLocaleDateString('it-IT', format).replace(/\./g, '');
  return options.long ? label.charAt(0).toUpperCase() + label.slice(1) : label;
}

function coachSetSummary(rows, mode) {
  const groups = new Map();
  rows.forEach((row) => {
    if (mode === 'executed' && !row.executed_set_id) return;
    const reps = mode === 'executed' ? row.executed_reps : row.prescribed_reps;
    let target = coachTargetText(row);
    if (mode === 'executed') {
      if (row.executed_weight_kg != null) target = `${fmt(row.executed_weight_kg)} kg${row.executed_rpe != null ? ` · RPE ${row.executed_rpe}` : ''}`;
      else if (row.executed_rpe != null) target = `RPE ${row.executed_rpe}`;
      else target = 'Libero';
    }
    const key = `${reps ?? '—'}|${target}`;
    if (!groups.has(key)) groups.set(key, { count: 0, reps: reps ?? '—', target });
    groups.get(key).count += 1;
  });
  if (!groups.size) return mode === 'executed' ? 'Non eseguito' : 'Libero';
  return [...groups.values()].slice(0, 5).map((block) => `${block.count}×${block.reps} · ${block.target}`).join('  •  ');
}

function renderPrescriptionGroups(rows) {
  const groups = new Map();
  rows.forEach((row) => {
    const key = [row.program_id || row.program_title || '', row.prescribed_date || '', row.exercise_name || '', row.load_mode || ''].join('|');
    if (!groups.has(key)) groups.set(key, { programTitle: row.program_title || 'Programma', date: row.prescribed_date || '', exercise: row.exercise_name || 'Esercizio', mode: row.load_mode, rows: [] });
    groups.get(key).rows.push(row);
  });
  return [...groups.values()].slice(0, 16).map((group) => {
    const groupFeedback = group.rows.map((row) => Number(row.executed_feeling_score ?? row.feeling_score)).filter((score) => [3, 6, 8, 10].includes(score));
    const groupAverage = groupFeedback.length ? groupFeedback.reduce((sum, score) => sum + score, 0) / groupFeedback.length : null;
    const groupFeeling = groupAverage == null ? '—' : `${sessionFeelingMeta(groupAverage).emoji} ${groupAverage.toFixed(1)}`;
    const blocks = new Map();
    group.rows.forEach((row) => {
      const target = coachTargetText(row);
      const signature = `${row.prescribed_reps ?? '—'}|${target}`;
      if (!blocks.has(signature)) blocks.set(signature, { reps: row.prescribed_reps ?? '—', target, count: 0, executed: 0, actual: [] });
      const block = blocks.get(signature);
      block.count += 1;
      if (row.executed_set_id) {
        block.executed += 1;
        block.actual.push(coachExecutionText(row));
      }
    });
    const blockHtml = [...blocks.values()].map((block) => {
      const status = block.executed === 0 ? 'Non eseguite' : block.executed === block.count ? 'Eseguite' : `Eseguite ${block.executed}/${block.count}`;
      const actual = block.actual.length ? `<small>${esc([...new Set(block.actual)].join(' · '))}</small>` : `<small>${status}</small>`;
      return `<div class="prescription-chip"><b>${block.count} serie × ${block.reps} rep</b><span>${esc(block.target)}</span>${actual}</div>`;
    }).join('');
    return `<section class="prescription-group"><div class="prescription-head"><div><div class="prescription-title-line"><b>${esc(group.exercise)}</b><span class="exercise-feeling-inline" title="Media feedback esercizio">${groupFeeling}</span></div><small>${esc(group.programTitle)} · ${esc(group.date)}</small></div><span>${esc(coachModeLabel(group.mode))}</span></div><div class="prescription-chips">${blockHtml}</div></section>`;
  }).join('');
}

function renderCoachAnalyticsDetails(athleteId) {
  const data = state.coachData || {};
  const stats = state.coachAthleteStats || {};
  const programs = (data.program_summary || []).filter((item) => item.athlete_id === athleteId);
  const execution = (data.prescribed_vs_executed || []).filter((item) => item.athlete_id === athleteId);
  const prTrend = (data.pr_trend || []).filter((item) => item.athlete_id === athleteId).slice().sort((a, b) => String(b.record_date).localeCompare(String(a.record_date))).slice(0, 8);
  const exercises = stats.exercises || [];
  const sessions = stats.sessions || [];
  const distribution = new Map((stats.distribution || []).map((row) => [Number(row.score), Number(row.count)]));
  const summary = stats.summary || {};
  const averageFeeling = summary.average_feeling == null ? { emoji: '—', label: 'Nessun feedback' } : sessionFeelingMeta(summary.average_feeling);
  return `
    <article class="card wide-card"><div class="card-head"><div><h3>Aderenza e consegna programmi</h3><p class="muted">Le serie extra restano separate e non portano mai l’aderenza oltre il 100%.</p></div></div>${programs.length ? `<div class="table-wrap"><table><thead><tr><th>Programma</th><th>Consegna</th><th>Giorni</th><th>Serie dovute</th><th>Extra</th><th>Aderenza</th><th>Volume</th></tr></thead><tbody>${programs.map((p) => `<tr><td><b>${esc(p.title || 'Programma')}</b><small class="muted">${esc(p.start_date || '')}${p.end_date ? ` → ${esc(p.end_date)}` : ''}</small></td><td>${esc(p.delivery_state || p.status || '—')}</td><td>${p.completed_due_days ?? p.completed_days ?? 0}/${p.due_days ?? p.planned_days ?? 0}${p.missed_days ? ` · ${p.missed_days} saltati` : ''}${p.partial_days ? ` · ${p.partial_days} parziali` : ''}</td><td>${p.due_completed_sets ?? p.completed_sets ?? 0}/${p.due_prescribed_sets ?? p.prescribed_sets ?? 0}</td><td>${p.due_extra_sets ?? 0} · ${fmt(p.due_extra_volume_kg || 0)} kg</td><td><b>${p.adherence_to_date_pct ?? p.set_adherence_pct ?? '—'}${p.adherence_to_date_pct != null || p.set_adherence_pct != null ? '%' : ''}</b></td><td>${fmt(p.due_executed_volume_kg ?? p.executed_volume_kg ?? 0)} kg</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Nessun programma nel periodo.</p>'}</article>
    <article class="card wide-card"><div class="card-head"><div><h3>Prescritto vs eseguito</h3><p class="muted">Serie raggruppate per esercizio: ripetizioni e carichi senza duplicazioni.</p></div></div>${execution.length ? `<div class="prescription-groups">${renderPrescriptionGroups(execution)}</div>` : '<p class="muted">Nessuna serie prescritta nel periodo.</p>'}</article>
    <article class="card wide-card"><div class="card-head"><div><h3>Sensazioni atleta</h3><p class="muted">Media dei feedback facoltativi inseriti sulle singole serie completate.</p></div><span class="feeling-badge">${averageFeeling.emoji} ${summary.average_feeling ?? '—'}</span></div><div class="feeling-summary"><article class="card feeling-summary-card"><strong>😩</strong><span>Male</span><small>${distribution.get(3) || 0} serie</small></article><article class="card feeling-summary-card"><strong>😏</strong><span>Normale</span><small>${distribution.get(6) || 0} serie</small></article><article class="card feeling-summary-card"><strong>🔥</strong><span>Ottima</span><small>${distribution.get(8) || 0} serie</small></article><article class="card feeling-summary-card"><strong>💣</strong><span>A bombazza</span><small>${distribution.get(10) || 0} serie</small></article></div>${sessions.length ? `<div class="table-wrap"><table><thead><tr><th>Data</th><th>Allenamento</th><th>Serie</th><th>Volume</th><th>Feedback</th><th>Media</th></tr></thead><tbody>${sessions.slice(0, 12).map((row) => { const feeling = row.average_feeling == null ? '—' : sessionFeelingMeta(row.average_feeling).emoji; return `<tr><td>${esc(row.session_date || '')}</td><td><b>${esc(row.title || 'Allenamento')}</b></td><td>${row.completed_sets ?? 0}</td><td>${fmt(row.volume_kg || 0)} kg</td><td>${row.feedback_count ?? 0}</td><td>${feeling} ${row.average_feeling ?? '—'}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="muted">Nessuna seduta conclusa nel periodo.</p>'}</article>
    <article class="card wide-card"><div class="card-head"><div><h3>Analisi per esercizio</h3><p class="muted">KPI realmente eseguiti e sensazioni sulle serie. Rimossi i vecchi campi Tecnica, Fisico, RPE e Dolore.</p></div></div>${exercises.length ? `<div class="table-wrap"><table><thead><tr><th>Esercizio</th><th>Sedute</th><th>Serie</th><th>Reps</th><th>Volume</th><th>Max</th><th>Feedback</th><th>Sensazione media</th><th>Ultima</th></tr></thead><tbody>${exercises.map((x) => { const feeling = x.average_feeling == null ? '—' : sessionFeelingMeta(x.average_feeling).emoji; return `<tr><td><b>${esc(x.exercise_name || '—')}</b></td><td>${x.completed_sessions ?? 0}</td><td>${x.completed_sets ?? 0}</td><td>${x.total_reps ?? 0}</td><td>${fmt(x.volume_kg || 0)} kg</td><td>${x.max_weight_kg ?? '—'}${x.max_weight_kg != null ? ' kg' : ''}</td><td>${x.feedback_count ?? 0}</td><td>${feeling} ${x.average_feeling ?? '—'}</td><td>${esc(x.last_performed_date || '—')}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="muted">Nessun dato per esercizio nel periodo.</p>'}</article>
    <article class="card"><h3>Trend PR</h3>${prTrend.length ? prTrend.map((pr) => `<div class="compare"><div><b>${esc(pr.exercise_name || '—')}</b><small>${esc(pr.record_date || '')} · ${pr.reps || 1} rep</small></div><span>${pr.weight_kg ?? '—'} kg${pr.pr_delta_kg != null ? ` · ${Number(pr.pr_delta_kg) >= 0 ? '+' : ''}${pr.pr_delta_kg}` : ''}</span></div>`).join('') : '<p class="muted">Nessun PR nel periodo.</p>'}</article>`;
}

function coachExecutionRows(program = null, date = null) {
  const source = program
    ? (state.coachData?.mesocycle_prescribed_vs_executed || state.coachData?.prescribed_vs_executed || [])
    : (state.coachData?.prescribed_vs_executed || []);
  return source.filter((row) => {
    if (row.athlete_id !== state.selectedAthlete) return false;
    if (program) {
      const sameId = row.program_id != null && program.program_id != null && String(row.program_id) === String(program.program_id);
      const sameTitle = row.program_id == null && String(row.program_title || '') === String(program.title || '');
      if (!sameId && !sameTitle) return false;
    }
    if (date && String(row.prescribed_date || '') !== String(date)) return false;
    return true;
  });
}

function coachTargetKg(row) {
  if (row.prescribed_target_kg != null) return Number(row.prescribed_target_kg);
  if (row.prescribed_weight_kg != null) return Number(row.prescribed_weight_kg);
  if (row.prescribed_weight_min_kg != null && row.prescribed_weight_max_kg != null) return (Number(row.prescribed_weight_min_kg) + Number(row.prescribed_weight_max_kg)) / 2;
  return null;
}

function coachMetricsForRows(rows) {
  const prescribedSets = rows.length;
  const executedRows = rows.filter((row) => row.executed_set_id);
  const executedSets = executedRows.length;
  const prescribedVolume = rows.reduce((sum, row) => {
    const kg = coachTargetKg(row);
    return sum + (kg == null ? 0 : Number(row.prescribed_reps || 0) * kg);
  }, 0);
  const executedVolume = executedRows.reduce((sum, row) => sum + Number(row.executed_reps || 0) * Number(row.executed_weight_kg || 0), 0);
  const deltas = executedRows.map((row) => {
    const target = coachTargetKg(row);
    return target == null || row.executed_weight_kg == null ? null : Number(row.executed_weight_kg) - target;
  }).filter((value) => value != null && Number.isFinite(value));
  const feedback = executedRows.map((row) => Number(row.executed_feeling_score ?? row.feeling_score)).filter((score) => [3, 6, 8, 10].includes(score));
  const exerciseNames = new Set(rows.map((row) => row.exercise_name).filter(Boolean));
  return {
    prescribedSets,
    executedSets,
    adherence: prescribedSets ? Math.min(100, Math.round(executedSets / prescribedSets * 100)) : null,
    prescribedVolume,
    executedVolume,
    avgLoadDelta: deltas.length ? deltas.reduce((sum, value) => sum + value, 0) / deltas.length : null,
    averageFeeling: feedback.length ? feedback.reduce((sum, value) => sum + value, 0) / feedback.length : null,
    exerciseCount: exerciseNames.size,
  };
}

function coachProgramMetrics(program) {
  const rows = coachExecutionRows(program);
  const rowMetrics = coachMetricsForRows(rows);
  const plannedDays = Number(program.due_days ?? program.planned_days ?? 0);
  const completedDays = Number(program.completed_due_days ?? program.completed_days ?? 0);
  const prescribedSets = Number(program.due_prescribed_sets ?? program.prescribed_sets ?? rowMetrics.prescribedSets);
  const executedSets = Number(program.due_completed_sets ?? program.completed_sets ?? rowMetrics.executedSets);
  const prescribedVolume = Number(program.due_prescribed_volume_kg ?? program.prescribed_volume_kg ?? rowMetrics.prescribedVolume);
  const executedVolume = Number(program.due_executed_volume_kg ?? program.executed_volume_kg ?? rowMetrics.executedVolume);
  const adherence = program.adherence_to_date_pct ?? program.set_adherence_pct ?? (prescribedSets ? Math.min(100, Math.round(executedSets / prescribedSets * 100)) : null);
  return {
    ...rowMetrics,
    plannedDays,
    completedDays,
    prescribedSets,
    executedSets,
    prescribedVolume,
    executedVolume,
    adherence,
    missedDays: Number(program.missed_days || 0),
    partialDays: Number(program.partial_days || 0),
  };
}

function coachProgramState(program, metrics = coachProgramMetrics(program)) {
  const status = String(program.status || '').toLowerCase();
  if (['completed', 'closed', 'done'].includes(status) || (metrics.plannedDays > 0 && metrics.completedDays >= metrics.plannedDays)) return 'Completato';
  if (status === 'draft') return 'Bozza';
  return 'Attivo';
}

function renderCoachPillow(label, value, maxValue, suffix = '') {
  const numeric = Number(value || 0);
  const max = Math.max(1, Number(maxValue || 0));
  const pct = Math.max(0, Math.min(100, Math.round(numeric / max * 100)));
  return `<div class="coach-pillow-row"><div><span>${esc(label)}</span><b>${fmt(numeric)}${suffix}</b></div><div class="coach-pillow"><i style="width:${pct}%"></i></div></div>`;
}

function renderCoachTrendCharts() {
  const rows = coachExecutionRows().filter((row) => row.prescribed_date);
  const grouped = new Map();
  rows.forEach((row) => {
    const date = String(row.prescribed_date);
    if (!grouped.has(date)) grouped.set(date, []);
    grouped.get(date).push(row);
  });
  const days = [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, dayRows]) => ({ date, metrics: coachMetricsForRows(dayRows) }));
  if (!days.length) return `<div class="coach-trend-grid"><article class="card coach-glass coach-trend-card empty-trend"><p class="muted">Nessun dato giornaliero disponibile nel periodo selezionato.</p></article></div>`;
  const maxVolume = Math.max(1, ...days.flatMap((day) => [day.metrics.prescribedVolume, day.metrics.executedVolume]));
  const volumeBars = days.map((day) => {
    const label = new Date(`${day.date}T00:00:00`).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' });
    const prescribedPct = Math.max(4, Math.round(day.metrics.prescribedVolume / maxVolume * 100));
    const executedPct = day.metrics.executedVolume > 0 ? Math.max(4, Math.round(day.metrics.executedVolume / maxVolume * 100)) : 0;
    return `<div class="coach-trend-day" title="${esc(day.date)} · ${fmt(day.metrics.executedVolume)} / ${fmt(day.metrics.prescribedVolume)} kg"><div class="coach-trend-bars"><i class="prescribed" style="height:${prescribedPct}%"></i><i class="executed" style="height:${executedPct}%"></i></div><small>${esc(label)}</small></div>`;
  }).join('');
  const adherenceBars = days.map((day) => {
    const label = new Date(`${day.date}T00:00:00`).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' });
    const pct = day.metrics.adherence == null ? 0 : Math.max(3, Number(day.metrics.adherence));
    return `<div class="coach-trend-day adherence" title="${esc(day.date)} · aderenza ${day.metrics.adherence ?? '—'}${day.metrics.adherence == null ? '' : '%'}"><div class="coach-trend-bars single"><i style="height:${pct}%"></i></div><b>${day.metrics.adherence ?? '—'}${day.metrics.adherence == null ? '' : '%'}</b><small>${esc(label)}</small></div>`;
  }).join('');
  return `<div class="coach-trend-grid"><article class="card coach-glass coach-trend-card"><div class="card-head"><div><p class="eyebrow">ANDAMENTO VOLUME</p><h3>Prescritto vs eseguito</h3><p class="muted">Giorno per giorno · ${state.coachPeriod} giorni</p></div><div class="trend-legend"><span><i class="prescribed"></i>Prescritto</span><span><i class="executed"></i>Eseguito</span></div></div><div class="coach-trend-scroll">${volumeBars}</div></article><article class="card coach-glass coach-trend-card"><div class="card-head"><div><p class="eyebrow">ANDAMENTO ADERENZA</p><h3>Serie completate</h3><p class="muted">Percentuale giornaliera sul prescritto</p></div></div><div class="coach-trend-scroll">${adherenceBars}</div></article></div>`;
}

function renderCoachOverview(_programs, athlete) {
  const totals = state.coachData?.overview_totals || {};
  const totalPlannedDays = Number(totals.planned_days || 0);
  const totalCompletedDays = Number(totals.completed_days || 0);
  const totalPartialDays = Number(totals.partial_days || 0);
  const totalMissedDays = Number(totals.missed_days || 0);
  const totalPrescribedSets = Number(totals.prescribed_sets || 0);
  const totalExecutedSets = Number(totals.executed_sets || 0);
  const totalPrescribedVolume = Number(totals.prescribed_volume_kg || 0);
  const totalExecutedVolume = Number(totals.executed_volume_kg || 0);
  const adherence = totals.adherence_pct == null ? null : Number(totals.adherence_pct);
  const completedPrograms = Number(totals.completed_mesocycles || 0);
  const activePrograms = Number(totals.active_mesocycles || 0);
  const draftPrograms = Number(totals.draft_mesocycles || 0);
  const statusTotal = Math.max(1, totalCompletedDays + totalPartialDays + totalMissedDays);
  const completePct = Math.round(totalCompletedDays / statusTotal * 100);
  const partialPct = Math.round(totalPartialDays / statusTotal * 100);
  const missedPct = Math.max(0, 100 - completePct - partialPct);
  const ringPct = adherence == null ? 0 : adherence;
  const volumeMax = Math.max(totalPrescribedVolume, totalExecutedVolume, 1);
  const feelingSummary = state.coachData?.feeling_summary || {};
  const periodAverageFeeling = feelingSummary.average_feeling == null ? null : Number(feelingSummary.average_feeling);
  const periodFeedbackCount = Number(feelingSummary.feedback_count || 0);
  const periodFeeling = periodAverageFeeling == null ? { emoji: '—', label: 'Nessun feedback' } : sessionFeelingMeta(periodAverageFeeling);
  const feelingCounts = new Map([[3, Number(feelingSummary.score_3_count || 0)], [6, Number(feelingSummary.score_6_count || 0)], [8, Number(feelingSummary.score_8_count || 0)], [10, Number(feelingSummary.score_10_count || 0)]]);
  return `
    <div class="coach-context-strip"><span><small>Periodo</small><b>${state.coachPeriod} giorni</b></span><span><small>Categoria</small><b>${esc(athlete.weight_class || '—')}</b></span><span><small>Livello</small><b>${esc(athlete.competition_level || '—')}</b></span></div>
    <div class="coach-overview-kpis">
      <article class="card coach-glass"><small>Mesocicli</small><strong>${activePrograms}</strong><span>${completedPrograms} completati · ${draftPrograms} bozze</span></article>
      <article class="card coach-glass"><small>Sedute</small><strong>${totalCompletedDays}/${totalPlannedDays}</strong><span>${totalPartialDays} parziali · ${totalMissedDays} saltate</span></article>
      <article class="card coach-glass"><small>Aderenza</small><strong>${adherence ?? '—'}${adherence == null ? '' : '%'}</strong><span>${totalExecutedSets}/${totalPrescribedSets} serie</span></article>
      <article class="card coach-glass"><small>Volume eseguito</small><strong>${fmt(totalExecutedVolume)} kg</strong><span>vs ${fmt(totalPrescribedVolume)} kg prescritti</span></article>
      <article class="card coach-glass"><small>Sensazione media</small><strong>${periodFeeling.emoji} ${periodAverageFeeling == null ? '—' : periodAverageFeeling.toFixed(1)}</strong><span>${periodFeedbackCount} feedback</span></article>
      <article class="card coach-glass"><small>Serie completate</small><strong>${totalExecutedSets}/${totalPrescribedSets}</strong><span>nel periodo selezionato</span></article>
    </div>
    <div class="coach-visual-grid">
      <article class="card coach-glass coach-ring-card"><div class="card-head"><div><p class="eyebrow">COMPLIANCE</p><h3>Aderenza complessiva</h3></div></div><div class="coach-ring" style="background:conic-gradient(#49d79d 0 ${ringPct}%,#182d40 ${ringPct}% 100%)"><div><strong>${adherence ?? '—'}${adherence == null ? '' : '%'}</strong><span>serie eseguite</span></div></div></article>
      <article class="card coach-glass"><div class="card-head"><div><p class="eyebrow">VOLUME</p><h3>Prescritto vs eseguito</h3></div></div>${renderCoachPillow('Prescritto', totalPrescribedVolume, volumeMax, ' kg')}${renderCoachPillow('Eseguito', totalExecutedVolume, volumeMax, ' kg')}</article>
      <article class="card coach-glass"><div class="card-head"><div><p class="eyebrow">STATO SEDUTE</p><h3>Completamento</h3></div></div><div class="coach-status-bar"><i class="done" style="width:${completePct}%"></i><i class="partial" style="width:${partialPct}%"></i><i class="missed" style="width:${missedPct}%"></i></div><div class="coach-status-legend"><span><i class="done"></i>Completate <b>${totalCompletedDays}</b></span><span><i class="partial"></i>Parziali <b>${totalPartialDays}</b></span><span><i class="missed"></i>Saltate <b>${totalMissedDays}</b></span></div></article>
      <article class="card coach-glass coach-feeling-card"><div class="card-head"><div><p class="eyebrow">SENSAZIONI</p><h3>Media del periodo</h3><p class="muted">Tutte le serie completate, inclusi eventuali esercizi extra · ${state.coachPeriod} giorni</p></div></div><div class="average-feeling"><strong>${periodFeeling.emoji}</strong><div><b>${periodAverageFeeling == null ? '—' : periodAverageFeeling.toFixed(1)} / 10</b><small>${periodFeedbackCount} feedback registrati</small></div></div><div class="feeling-distribution"><span>😩 <b>${feelingCounts.get(3) || 0}</b></span><span>😏 <b>${feelingCounts.get(6) || 0}</b></span><span>🔥 <b>${feelingCounts.get(8) || 0}</b></span><span>💣 <b>${feelingCounts.get(10) || 0}</b></span></div></article>
    </div>
    ${renderCoachTrendCharts()}`;
}

function renderCoachMesocycles(programs) {
  const priority = { Attivo: 0, Bozza: 1, Completato: 2 };
  const orderedPrograms = [...programs].sort((a, b) => {
    const stateA = coachProgramState(a, coachProgramMetrics(a));
    const stateB = coachProgramState(b, coachProgramMetrics(b));
    const stateDelta = (priority[stateA] ?? 9) - (priority[stateB] ?? 9);
    if (stateDelta !== 0) return stateDelta;
    const updatedA = String(a.updated_at || a.end_date || a.start_date || '');
    const updatedB = String(b.updated_at || b.end_date || b.start_date || '');
    return updatedB.localeCompare(updatedA);
  });
  const cards = orderedPrograms.map((program) => {
    const metrics = coachProgramMetrics(program);
    const stateLabel = coachProgramState(program, metrics);
    const dayPct = metrics.plannedDays ? Math.min(100, Math.round(metrics.completedDays / metrics.plannedDays * 100)) : Number(metrics.adherence || 0);
    const updated = program.updated_at || program.end_date || program.start_date || '—';
    const periodLabel = `${coachDateLabel(program.start_date, { short: true })}${program.end_date ? ` → ${coachDateLabel(program.end_date, { short: true })}` : ''}`;
    const updatedLabel = coachDateLabel(updated);
    const completed = Math.max(0, Number(metrics.completedDays || 0));
    const partial = Math.max(0, Number(metrics.partialDays || 0));
    const missed = Math.max(0, Number(metrics.missedDays || 0));
    const planned = Math.max(0, Number(metrics.plannedDays || 0));
    const remaining = Math.max(0, planned - completed - partial - missed);
    const statusTotal = Math.max(1, planned, completed + partial + missed + remaining);
    const completePct = completed / statusTotal * 100;
    const partialPct = partial / statusTotal * 100;
    const missedPct = missed / statusTotal * 100;
    const remainingPct = Math.max(0, 100 - completePct - partialPct - missedPct);
    return `<article class="card coach-glass mesocycle-card"><div class="mesocycle-card-head"><div><span class="coach-state ${stateLabel.toLowerCase()}">${esc(stateLabel)}</span><h3>${esc(program.title || 'Mesociclo')}</h3><small class="mesocycle-period">${esc(periodLabel)}</small></div><div class="mesocycle-completion" style="--completion:${dayPct}%" aria-label="Completamento giornate ${dayPct}%"><span><strong>${dayPct}%</strong><small>giornate</small></span></div></div><div class="mesocycle-state-wrap"><div class="mesocycle-state-strip" aria-label="Stato giornate: ${completed} completate, ${partial} parziali, ${missed} saltate, ${remaining} da fare"><i class="done" style="width:${completePct}%"></i><i class="partial" style="width:${partialPct}%"></i><i class="missed" style="width:${missedPct}%"></i><i class="remaining" style="width:${remainingPct}%"></i></div><div class="mesocycle-state-legend"><span><i class="done"></i>Completate <b>${completed}</b></span><span><i class="partial"></i>Parziali <b>${partial}</b></span><span><i class="missed"></i>Saltate <b>${missed}</b></span><span><i class="remaining"></i>Da fare <b>${remaining}</b></span></div></div><div class="mesocycle-meta"><span>Giornate <b>${metrics.completedDays}/${metrics.plannedDays}</b></span><span>Aderenza <b>${metrics.adherence ?? '—'}${metrics.adherence == null ? '' : '%'}</b></span><span>Volume eseguito / prescritto <b>${fmt(metrics.executedVolume)} / ${fmt(metrics.prescribedVolume)} kg</b></span><span>Aggiornato <b>${esc(updatedLabel)}</b></span></div><div class="program-actions mesocycle-actions"><button class="btn primary mini mesocycle-open-btn" data-open-program="${program.program_id}">Apri dettaglio →</button><button class="btn ghost mini" data-edit-program="${program.program_id}">Modifica</button><button class="btn danger mini" data-delete-program="${program.program_id}" data-program-title="${esc(program.title || 'Mesociclo')}">Elimina</button></div></article>`;
  }).join('');
  return `<div class="coach-list-head"><div><p class="eyebrow">MESOCICLI</p><h2>Programmazione atleta</h2><p class="muted">Attivi prima, poi bozze e completati. Ogni card mostra stato giornate, aderenza e volume.</p></div><button class="btn primary" id="newMesocycle">+ Nuovo mesociclo</button></div><div class="mesocycle-list">${cards || '<article class="card"><p class="muted">Nessun mesociclo disponibile.</p></article>'}</div>`;
}

function renderCoachExerciseAnalysis(rows) {
  const groups = new Map();
  rows.forEach((row) => {
    const name = row.exercise_name || 'Esercizio';
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(row);
  });
  return [...groups.entries()].map(([name, exerciseRows]) => {
    const metrics = coachMetricsForRows(exerciseRows);
    const maxWeight = Math.max(0, ...exerciseRows.filter((row) => row.executed_set_id).map((row) => Number(row.executed_weight_kg || 0)));
    const feedbackCount = exerciseRows.filter((row) => [3, 6, 8, 10].includes(Number(row.executed_feeling_score ?? row.feeling_score))).length;
    const feeling = metrics.averageFeeling == null ? '—' : `${sessionFeelingMeta(metrics.averageFeeling).emoji} ${metrics.averageFeeling.toFixed(1)}`;
    return `<article class="exercise-analysis-card"><div><b>${esc(name)}</b><small>${metrics.executedSets}/${metrics.prescribedSets} serie · ${fmt(metrics.executedVolume)} kg</small></div><span>Max <b>${maxWeight || '—'}${maxWeight ? ' kg' : ''}</b></span><span>Feedback <b>${feeling}</b>${feedbackCount ? ` · ${feedbackCount}` : ''}</span></article>`;
  }).join('') || '<p class="muted">Nessun esercizio disponibile nel mesociclo.</p>';
}

function renderCoachDayExerciseComparison(rows) {
  const groups = new Map();
  rows.forEach((row) => {
    const name = row.exercise_name || 'Esercizio';
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(row);
  });
  return [...groups.entries()].map(([name, exerciseRows]) => {
    const metrics = coachMetricsForRows(exerciseRows);
    const stateKey = metrics.executedSets === 0 ? 'pending' : metrics.executedSets >= metrics.prescribedSets ? 'complete' : 'partial';
    const stateLabel = stateKey === 'complete' ? 'Completato' : stateKey === 'partial' ? 'Parziale' : 'Da fare';
    const progress = metrics.adherence == null ? 0 : Math.max(0, Math.min(100, Number(metrics.adherence)));
    const prescribed = coachSetSummary(exerciseRows, 'prescribed');
    const executed = coachSetSummary(exerciseRows, 'executed');
    const delta = metrics.avgLoadDelta == null ? '—' : `${metrics.avgLoadDelta >= 0 ? '+' : ''}${metrics.avgLoadDelta.toFixed(1)} kg`;
    const feeling = metrics.averageFeeling == null ? '—' : `${sessionFeelingMeta(metrics.averageFeeling).emoji} ${metrics.averageFeeling.toFixed(1)}`;
    return `<article class="coach-exercise-compare ${stateKey}"><div class="coach-exercise-compare-head"><div><b>${esc(name)}</b><small>${metrics.executedSets}/${metrics.prescribedSets} serie · ${progress}% completamento</small></div><span class="day-state ${stateKey}">${stateLabel}</span></div><div class="coach-exercise-progress"><i style="width:${progress}%"></i></div><div class="coach-prescribed-executed"><div class="coach-compare-panel prescribed"><small>PRESCRITTO</small><b>${esc(prescribed)}</b><span>${fmt(metrics.prescribedVolume)} kg volume</span></div><div class="coach-compare-panel executed"><small>ESEGUITO</small><b>${esc(executed)}</b><span>${fmt(metrics.executedVolume)} kg volume</span></div></div><div class="coach-exercise-compare-grid compact"><div><small>Δ vs prescritto</small><b>${delta}</b></div><div><small>Feedback</small><b>${feeling}</b></div></div></article>`;
  }).join('') || '<p class="muted">Nessun esercizio disponibile per questa giornata.</p>';
}

function renderCoachProgramDetail(programs) {
  const program = programs.find((item) => String(item.program_id) === String(state.coachProgramId));
  if (!program) return '<article class="card"><p class="muted">Mesociclo non disponibile.</p></article>'; 
  const rows = coachExecutionRows(program);
  const metrics = coachProgramMetrics(program);
  const days = new Map();
  rows.forEach((row) => {
    const date = row.prescribed_date || 'Senza data';
    if (!days.has(date)) days.set(date, []);
    days.get(date).push(row);
  });
  const feeling = metrics.averageFeeling == null ? '—' : sessionFeelingMeta(metrics.averageFeeling).emoji;
  const orderedDays = [...days.entries()].sort(([a], [b]) => String(b).localeCompare(String(a)));
  const dayStates = orderedDays.map(([, dayRows]) => coachMetricsForRows(dayRows));
  const completedDayCount = dayStates.filter((item) => item.prescribedSets > 0 && item.executedSets >= item.prescribedSets).length;
  const partialDayCount = dayStates.filter((item) => item.executedSets > 0 && item.executedSets < item.prescribedSets).length;
  const pendingDayCount = Math.max(0, orderedDays.length - completedDayCount - partialDayCount);
  const dayStateTotal = Math.max(1, orderedDays.length);
  const completedDayPct = Math.round(completedDayCount / dayStateTotal * 100);
  const partialDayPct = Math.round(partialDayCount / dayStateTotal * 100);
  const pendingDayPct = Math.max(0, 100 - completedDayPct - partialDayPct);
  const adherenceRingPct = metrics.adherence == null ? 0 : Math.max(0, Math.min(100, Number(metrics.adherence)));
  const mesocycleVolumeMax = Math.max(metrics.prescribedVolume, metrics.executedVolume, 1);
  const programPeriodLabel = `${coachDateLabel(program.start_date, { short: true })}${program.end_date ? ` → ${coachDateLabel(program.end_date, { short: true })}` : ''}`;
  const programUpdatedLabel = coachDateLabel(program.updated_at || program.end_date || program.start_date);
  return `<div class="coach-breadcrumb"><button class="link" data-coach-tab="mesocycles">Mesocicli</button><span>›</span><b>${esc(program.title || 'Mesociclo')}</b></div><div class="coach-program-hero card coach-glass"><div><span class="coach-state ${coachProgramState(program, metrics).toLowerCase()}">${esc(coachProgramState(program, metrics))}</span><h2>${esc(program.title || 'Mesociclo')}</h2><p class="coach-program-period">${esc(programPeriodLabel)}</p><small class="coach-program-updated">Aggiornato ${esc(programUpdatedLabel)}</small></div><div class="program-actions"><button class="btn ghost" data-edit-program="${program.program_id}">Modifica direttamente</button></div></div><div class="coach-overview-kpis compact"><article class="card coach-glass"><small>Volume prescritto</small><strong>${fmt(metrics.prescribedVolume)} kg</strong></article><article class="card coach-glass"><small>Volume eseguito</small><strong>${fmt(metrics.executedVolume)} kg</strong></article><article class="card coach-glass"><small>Aderenza</small><strong>${metrics.adherence ?? '—'}${metrics.adherence == null ? '' : '%'}</strong></article><article class="card coach-glass"><small>Giornate</small><strong>${metrics.completedDays}/${metrics.plannedDays}</strong></article><article class="card coach-glass"><small>Serie</small><strong>${metrics.executedSets}/${metrics.prescribedSets}</strong></article><article class="card coach-glass"><small>Scostamento medio carico</small><strong>${metrics.avgLoadDelta == null ? '—' : `${metrics.avgLoadDelta >= 0 ? '+' : ''}${metrics.avgLoadDelta.toFixed(1)} kg`}</strong></article><article class="card coach-glass"><small>Feedback medio</small><strong>${feeling}</strong><span>${metrics.averageFeeling == null ? 'nessun feedback' : metrics.averageFeeling.toFixed(1)}</span></article></div><div class="coach-mesocycle-visual-grid"><article class="card coach-glass coach-ring-card"><div class="card-head"><div><p class="eyebrow">ADERENZA MESOCICLO</p><h3>Serie completate</h3></div></div><div class="coach-ring" style="background:conic-gradient(#49d79d 0 ${adherenceRingPct}%,#182d40 ${adherenceRingPct}% 100%)"><div><strong>${metrics.adherence ?? '—'}${metrics.adherence == null ? '' : '%'}</strong><span>${metrics.executedSets}/${metrics.prescribedSets} serie</span></div></div></article><article class="card coach-glass"><div class="card-head"><div><p class="eyebrow">VOLUME MESOCICLO</p><h3>Prescritto vs eseguito</h3></div></div>${renderCoachPillow('Prescritto', metrics.prescribedVolume, mesocycleVolumeMax, ' kg')}${renderCoachPillow('Eseguito', metrics.executedVolume, mesocycleVolumeMax, ' kg')}</article><article class="card coach-glass"><div class="card-head"><div><p class="eyebrow">STATO GIORNATE</p><h3>Distribuzione</h3></div></div><div class="coach-status-bar"><i class="done" style="width:${completedDayPct}%"></i><i class="partial" style="width:${partialDayPct}%"></i><i class="pending" style="width:${pendingDayPct}%"></i></div><div class="coach-status-legend coach-mesocycle-status-legend"><span><i class="done"></i>Completate <b>${completedDayCount}</b></span><span><i class="partial"></i>Parziali <b>${partialDayCount}</b></span><span><i class="pending"></i>Da fare <b>${pendingDayCount}</b></span></div></article></div><div class="coach-detail-grid"><article class="card coach-glass"><div class="card-head"><div><p class="eyebrow">GIORNATE</p><h3>Prescritto vs eseguito</h3></div></div><div class="coach-day-list">${orderedDays.length ? orderedDays.map(([date, dayRows]) => {
    const dayMetrics = coachMetricsForRows(dayRows);
    const stateLabel = dayMetrics.executedSets === 0 ? 'Non iniziata' : dayMetrics.executedSets >= dayMetrics.prescribedSets ? 'Completata' : 'In corso';
    const stateKey = dayMetrics.executedSets === 0 ? 'pending' : dayMetrics.executedSets >= dayMetrics.prescribedSets ? 'complete' : 'partial';
    const progress = dayMetrics.adherence == null ? 0 : Math.max(0, Math.min(100, Number(dayMetrics.adherence)));
    const dayFeeling = dayMetrics.averageFeeling == null ? '—' : `${sessionFeelingMeta(dayMetrics.averageFeeling).emoji} ${dayMetrics.averageFeeling.toFixed(1)}`;
    return `<button class="coach-day-row ${stateKey}" data-open-day="${esc(date)}"><div class="coach-day-date"><span class="coach-day-kind">Allenamento</span><b class="coach-day-full-date">${esc(coachDateLabel(date, { long: true }))}</b><small>${esc(dayRows[0]?.focus || dayRows[0]?.day_title || 'Giornata')} · ${dayMetrics.exerciseCount} esercizi</small></div><span class="day-state ${stateKey}">${stateLabel}</span><div class="coach-day-progress"><div><i style="width:${progress}%"></i></div><small>${dayMetrics.executedSets}/${dayMetrics.prescribedSets} serie</small></div><span class="coach-day-volume"><small>Volume eseguito / prescritto</small><b>${fmt(dayMetrics.executedVolume)} / ${fmt(dayMetrics.prescribedVolume)} kg</b></span><span class="coach-day-feeling"><small>Feedback</small><b>${dayFeeling}</b></span><span class="coach-day-chevron" aria-hidden="true">›</span></button>`;
  }).join('') : '<p class="muted">Nessuna giornata disponibile nel periodo.</p>'}</div></article><article class="card coach-glass"><div class="card-head"><div><p class="eyebrow">ESERCIZI</p><h3>Analisi nel mesociclo</h3></div></div><div class="exercise-analysis-grid">${renderCoachExerciseAnalysis(rows)}</div></article></div>`;
}

function renderCoachDayDetail(programs) {
  const program = programs.find((item) => String(item.program_id) === String(state.coachProgramId));
  if (!program) return '<article class="card"><p class="muted">Mesociclo non disponibile.</p></article>';
  const rows = coachExecutionRows(program, state.coachDayDate);
  const metrics = coachMetricsForRows(rows);
  const status = metrics.executedSets === 0 ? 'Non iniziata' : metrics.executedSets >= metrics.prescribedSets ? 'Completata' : 'In corso';
  const statusKey = metrics.executedSets === 0 ? 'pending' : metrics.executedSets >= metrics.prescribedSets ? 'complete' : 'partial';
  const feeling = metrics.averageFeeling == null ? '—' : sessionFeelingMeta(metrics.averageFeeling).emoji;
  const ringPct = metrics.adherence == null ? 0 : Math.max(0, Math.min(100, Number(metrics.adherence)));
  const volumeMax = Math.max(metrics.prescribedVolume, metrics.executedVolume, 1);
  const programDates = [...new Set(coachExecutionRows(program).map((row) => String(row.prescribed_date || '')).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const currentDayIndex = Math.max(0, programDates.indexOf(String(state.coachDayDate || '')));
  const previousDate = currentDayIndex > 0 ? programDates[currentDayIndex - 1] : null;
  const nextDate = currentDayIndex >= 0 && currentDayIndex < programDates.length - 1 ? programDates[currentDayIndex + 1] : null;
  const dayPosition = programDates.length ? `${currentDayIndex + 1} di ${programDates.length}` : '—';
  return `<div class="coach-breadcrumb"><button class="link" data-coach-tab="mesocycles">Mesocicli</button><span>›</span><button class="link" data-back-program>${esc(program.title || 'Mesociclo')}</button><span>›</span><b>${esc(coachDateLabel(state.coachDayDate, { short: true }))}</b></div><div class="coach-program-hero card coach-glass"><div><span class="day-state ${statusKey} coach-hero-state">${status}</span><h2>${esc(rows[0]?.focus || rows[0]?.day_title || `Giornata ${state.coachDayDate || ''}`)}</h2><p>${esc(coachDateLabel(state.coachDayDate, { weekday: true }))} · ${metrics.exerciseCount} esercizi</p></div><div class="coach-day-nav" aria-label="Navigazione giornate del mesociclo"><button class="btn ghost mini" data-day-jump="${previousDate || ''}" ${previousDate ? '' : 'disabled'}>← Precedente</button><span><small>GIORNATA</small><b>${dayPosition}</b></span><button class="btn ghost mini" data-day-jump="${nextDate || ''}" ${nextDate ? '' : 'disabled'}>Successiva →</button></div></div><div class="coach-overview-kpis compact"><article class="card coach-glass"><small>Volume previsto</small><strong>${fmt(metrics.prescribedVolume)} kg</strong></article><article class="card coach-glass"><small>Volume eseguito</small><strong>${fmt(metrics.executedVolume)} kg</strong></article><article class="card coach-glass"><small>Serie</small><strong>${metrics.executedSets}/${metrics.prescribedSets}</strong></article><article class="card coach-glass"><small>Completamento</small><strong>${metrics.adherence ?? '—'}${metrics.adherence == null ? '' : '%'}</strong></article><article class="card coach-glass"><small>Feedback medio</small><strong>${feeling}</strong><span>${metrics.averageFeeling == null ? 'nessun feedback' : metrics.averageFeeling.toFixed(1)}</span></article></div><div class="coach-day-visual-grid"><article class="card coach-glass coach-day-ring-card"><div><p class="eyebrow">COMPLETAMENTO</p><h3>Serie eseguite</h3></div><div class="coach-ring coach-day-ring" style="background:conic-gradient(#49d79d 0 ${ringPct}%,#182d40 ${ringPct}% 100%)"><div><strong>${metrics.adherence ?? '—'}${metrics.adherence == null ? '' : '%'}</strong><span>${metrics.executedSets}/${metrics.prescribedSets} serie</span></div></div></article><article class="card coach-glass"><div class="card-head"><div><p class="eyebrow">VOLUME GIORNATA</p><h3>Prescritto vs eseguito</h3></div></div>${renderCoachPillow('Prescritto', metrics.prescribedVolume, volumeMax, ' kg')}${renderCoachPillow('Eseguito', metrics.executedVolume, volumeMax, ' kg')}</article></div><article class="card coach-glass"><div class="card-head"><div><p class="eyebrow">ESERCIZI</p><h3>Confronto per esercizio</h3><p class="muted">Stato, aderenza, carico, volume e feedback di ogni esercizio della giornata.</p></div></div>${rows.length ? `<div class="coach-exercise-compare-list">${renderCoachDayExerciseComparison(rows)}</div>` : '<p class="muted">Nessun dato disponibile per questa giornata.</p>'}</article><details class="card coach-glass coach-series-detail coach-series-disclosure"><summary><div><p class="eyebrow">DETTAGLIO SERIE</p><h3>Prescritto vs eseguito</h3><p class="muted">Apri solo quando serve il dettaglio completo delle singole serie.</p></div><span class="coach-series-toggle" aria-hidden="true"></span></summary><div class="coach-series-body">${rows.length ? `<div class="prescription-groups">${renderPrescriptionGroups(rows)}</div>` : '<p class="muted">Nessun dato disponibile per questa giornata.</p>'}</div></details>`;
}

function renderCoachEditor() {
  const editingProgram = Boolean(state.programDraft?.programId);
  return `<div class="coach-breadcrumb"><button class="link" data-coach-tab="mesocycles">Mesocicli</button><span>›</span><b>${editingProgram ? 'Modifica mesociclo' : 'Nuovo mesociclo'}</b></div><article id="programEditorCard" class="card coach-glass wide-card coach-editor-card"><div class="card-head coach-editor-head"><div><p class="eyebrow">PROGRAMMAZIONE</p><h3>${editingProgram ? 'Modifica programma / mesociclo' : 'Crea programma / mesociclo'}</h3><p>${editingProgram ? (state.programDraft?.status === 'published' ? 'Le modifiche vengono viste direttamente dall’atleta. Una giornata in corso resta bloccata; una giornata completata è modificabile e solo gli esercizi cambiati perdono lo storico e tornano da reinserire.' : 'Stai modificando una bozza già salvata.') : 'Per ogni giornata imposta esercizi, serie, ripetizioni e carico.'}</p></div><button id="addDay" class="btn ghost coach-add-day">+ Giornata di allenamento</button></div><div class="coach-editor-workspace">${renderProgramEditor()}</div><div class="actions coach-editor-actions">${editingProgram ? '<button id="cancelProgramEdit" class="btn ghost">Annulla modifica</button>' : '<button id="cancelProgramEdit" class="btn ghost">Annulla</button>'}${state.programDraft?.status === 'published' ? '<button id="publish" class="btn primary">Salva modifiche</button>' : `<button id="saveDraft" class="btn ghost">${editingProgram ? 'Aggiorna bozza' : 'Salva bozza'}</button><button id="publish" class="btn primary">Pubblica e consegna</button>`}</div></article>`;
}

function renderCoach() {
  const workspace = coachWorkspace();
  if (!workspace.length) {
    const loading = Boolean(state.coachLoadPromise);
    qs('#content').innerHTML = loading
      ? `<div class="empty card soft-loading-card"><div>◇</div><h2>Area Allenatore</h2><p>Aggiornamento dati in background…</p></div>`
      : `<div class="empty card"><div>◇</div><h2>Nessun atleta assegnato</h2><p>${state.role === 'coach' ? 'Un Admin deve assegnarti almeno un atleta.' : 'Crea o collega almeno un atleta dall’Amministrazione.'}</p></div>`;
    return;
  }
  if (!state.selectedAthlete || !workspace.some((athlete) => athlete.athlete_id === state.selectedAthlete)) state.selectedAthlete = workspace[0].athlete_id;
  const athlete = workspace.find((item) => item.athlete_id === state.selectedAthlete);
  const periodPrograms = (state.coachData?.program_summary || []).filter((item) => item.athlete_id === state.selectedAthlete);
  const mesocyclePrograms = (state.coachData?.mesocycle_program_summary || state.coachData?.program_summary || []).filter((item) => item.athlete_id === state.selectedAthlete);
  const activeTab = ['overview', 'mesocycles'].includes(state.coachView) ? state.coachView : 'mesocycles';
  const showPeriodSwitch = state.coachView === 'overview';
  let body = renderCoachOverview(periodPrograms, athlete);
  if (state.coachView === 'mesocycles') body = renderCoachMesocycles(mesocyclePrograms);
  if (state.coachView === 'program') body = renderCoachProgramDetail(mesocyclePrograms);
  if (state.coachView === 'day') body = renderCoachDayDetail(mesocyclePrograms);
  if (state.coachView === 'editor') body = renderCoachEditor();
  const periodSwitch = showPeriodSwitch ? `<div class="coach-period-switch">${[7, 30, 90].map((days) => `<button class="${state.coachPeriod === days ? 'active' : ''}" data-coach-period="${days}">${days}g</button>`).join('')}</div>` : '';
  qs('#content').innerHTML = `<section class="coach-shell ${state.coachView === 'overview' ? 'coach-shell-overview' : ''}" style="--athlete-hero-image:url('./resources/athlete-snatch.webp')"><div class="section-head coach-shell-head"><div><p class="eyebrow">AREA ALLENATORE</p><h2>${esc(athlete.athlete_name)}</h2><p class="muted">Overview essenziale e drill-down Mesociclo → Giornata → Esercizi.</p></div><div class="section-actions"><select id="athleteSelect">${workspace.map((item) => `<option value="${item.athlete_id}" ${item.athlete_id === state.selectedAthlete ? 'selected' : ''}>${esc(item.athlete_name)}</option>`).join('')}</select>${periodSwitch}</div></div><nav class="coach-view-tabs"><button class="${activeTab === 'overview' ? 'active' : ''}" data-coach-tab="overview">Overview</button><button class="${activeTab === 'mesocycles' ? 'active' : ''}" data-coach-tab="mesocycles">Mesocicli</button></nav>${body}</section>`;
  qs('#athleteSelect')?.addEventListener('change', async (event) => {
    state.selectedAthlete = event.target.value;
    state.coachView = 'overview';
    state.coachProgramId = null;
    state.coachDayDate = null;
    await refreshCoachForSelection(state.coachPeriod);
  });
  qsa('[data-coach-period]').forEach((button) => button.addEventListener('click', async () => {
    state.coachView = 'overview';
    state.coachProgramId = null;
    state.coachDayDate = null;
    await refreshCoachForSelection(Number(button.dataset.coachPeriod));
  }));
  qsa('[data-coach-tab]').forEach((button) => button.addEventListener('click', () => {
    state.coachView = button.dataset.coachTab;
    state.coachProgramId = null;
    state.coachDayDate = null;
    renderCoach();
  }));
  qsa('[data-open-program]').forEach((button) => button.addEventListener('click', () => {
    state.coachProgramId = button.dataset.openProgram;
    state.coachDayDate = null;
    state.coachView = 'program';
    renderCoach();
  }));
  qsa('[data-open-day]').forEach((button) => button.addEventListener('click', () => {
    state.coachDayDate = button.dataset.openDay;
    state.coachView = 'day';
    renderCoach();
  }));
  qsa('[data-day-jump]').forEach((button) => button.addEventListener('click', () => {
    const targetDate = button.dataset.dayJump;
    if (!targetDate) return;
    state.coachDayDate = targetDate;
    state.coachView = 'day';
    renderCoach();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
  qs('[data-back-program]')?.addEventListener('click', () => { state.coachView = 'program'; state.coachDayDate = null; renderCoach(); });
  qs('#newMesocycle')?.addEventListener('click', () => { resetProgramDraft(); state.coachView = 'editor'; renderCoach(); });
  qsa('[data-edit-program]').forEach((button) => button.addEventListener('click', () => editProgram(button.dataset.editProgram)));
  qsa('[data-delete-program]').forEach((button) => button.addEventListener('click', () => deleteProgram(button.dataset.deleteProgram, button.dataset.programTitle)));
  qs('#addDay')?.addEventListener('click', () => {
    const day = { date: state.programDraft.start || today(), focus: 'Forza + Tecnica', sets: [{ exerciseId: state.exercises[0]?.id || '', series: 3, reps: 2, mode: 'kg', target: '' }] };
    state.programDraft.days.unshift(day);
    sortProgramDraftDays();
    state.programCalendarSelectedDate = day.date;
    state.programDayEditDate = day.date;
    focusProgramCalendarDate(day.date);
    state.programDraft.days.forEach((item) => programDayExpanded.set(item, item === day));
    renderCoach();
    window.setTimeout(() => qs(`[data-program-day-date="${day.date}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  });
  if (state.coachView === 'editor') bindProgramEditor();
  updateBackButton();
  qs('#cancelProgramEdit')?.addEventListener('click', () => { resetProgramDraft(); state.programDayEditDate = null; state.coachView = 'mesocycles'; renderCoach(); });
  qs('#saveDraft')?.addEventListener('click', () => saveProgram(false));
  qs('#publish')?.addEventListener('click', () => saveProgram(true));
}

async function refreshCoachForSelection(days) {
  const allowedPeriods = [7, 30, 90];
  state.coachPeriod = allowedPeriods.includes(Number(days)) ? Number(days) : 30;
  const allowedAthletes = coachWorkspace();
  if (!state.selectedAthlete || !allowedAthletes.some((item) => item.athlete_id === state.selectedAthlete)) state.selectedAthlete = allowedAthletes[0]?.athlete_id || null;
  if (!state.selectedAthlete) {
    state.coachAthleteStats = null;
    renderCoach();
    return;
  }
  try {
    const analytics = await rpc('wl_coach_redesign_snapshot', { p_athlete_id: state.selectedAthlete, p_days: state.coachPeriod });
    state.coachData = sanitizeCoachData(analytics);
    state.coachAthleteStats = null;
    renderCoach();
  } catch (error) {
    toast(error.message || 'Analytics non disponibili', true);
  }
}

async function editProgram(programId) {
  try {
    const detail = await rpc('wl_coach_program_editor_bootstrap', { p_program_id: programId });
    if (!detail?.editable) throw new Error('Questo programma non è modificabile.');
    const days = [];
    const dayMap = new Map();
    const exerciseMap = new Map();
    (detail.rows || []).forEach((row) => {
      if (!dayMap.has(row.day_id)) {
        const day = { dayId: row.day_id, date: row.workout_date, focus: row.focus || (String(row.day_title || '').trim().toLowerCase() === 'allenamento' ? 'Forza + Tecnica' : (row.day_title || 'Forza + Tecnica')), locked: row.session_status === 'open', completed: row.session_status === 'completed', sessionStatus: row.session_status || null, sets: [] };
        dayMap.set(row.day_id, day);
        days.push(day);
      }
      if (!row.program_exercise_id) return;
      if (!exerciseMap.has(row.program_exercise_id)) {
        const mode = row.load_mode || 'kg';
        const target = mode === 'kg' ? (row.weight_kg ?? '') : mode === 'percentuale_pr' ? (row.percent_reference ?? '') : mode === 'rpe' ? (row.rpe_target ?? '') : mode === 'intervallo_kg' ? `${row.weight_min_kg ?? ''}-${row.weight_max_kg ?? ''}` : '';
        const item = { programExerciseId: row.program_exercise_id || null, exerciseId: row.exercise_id || '', series: 0, reps: row.reps ?? 1, mode, target: String(target) };
        exerciseMap.set(row.program_exercise_id, item);
        dayMap.get(row.day_id).sets.push(item);
      }
      if (row.program_set_id) exerciseMap.get(row.program_exercise_id).series += 1;
    });
    state.programDraft = { programId: detail.program_id, status: detail.status || 'draft', title: detail.title || 'Programma', start: detail.start_date, end: detail.end_date || detail.start_date, days };
    sortProgramDraftDays();
    state.programCalendarOffset = 0;
    state.programCalendarSelectedDate = state.programDraft.days[0]?.date || detail.start_date || null;
    state.programDayEditDate = null;
    state.programDraft.days.forEach((day) => programDayExpanded.set(day, false));
    focusProgramCalendarDate(state.programCalendarSelectedDate);
    state.coachProgramId = detail.program_id;
    state.coachView = 'editor';
    renderCoach();
    window.setTimeout(() => qs('#programEditorCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    toast('Mesociclo caricato in modifica');
  } catch (error) {
    toast(error.message || 'Impossibile modificare il programma', true);
  }
}

async function deleteProgram(programId, title = 'Programma') {
  if (!window.confirm(`Eliminare "${title}"? La voce sparirà dai programmi dell’atleta.`)) return;
  setBusy(true, 'Eliminazione programma…');
  try {
    await rpc('wl_delete_program', { p_program_id: programId });
    if (state.programDraft?.programId === programId) resetProgramDraft();
    await refreshCoachForSelection(state.coachPeriod);
    toast('Programma eliminato');
  } catch (error) {
    toast(error.message || 'Programma non eliminato', true);
  } finally {
    setBusy(false);
  }
}

function sortProgramDraftDays() {
  if (!state.programDraft?.days) return;
  state.programDraft.days.sort((a, b) => String(a.date || '9999-12-31').localeCompare(String(b.date || '9999-12-31')));
}

function focusProgramCalendarDate(dateValue) {
  const draft = state.programDraft;
  if (!draft || !dateValue) return;
  const start = new Date(`${draft.start || today()}T00:00:00`);
  const target = new Date(`${dateValue}T00:00:00`);
  const end = new Date(`${draft.end || draft.start || today()}T00:00:00`);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(target.getTime()) || target < start || target > end) return;
  const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
  const maxOffset = Math.max(0, totalDays - 14);
  const targetOffset = Math.max(0, Math.round((target.getTime() - start.getTime()) / 86400000) - 3);
  state.programCalendarOffset = Math.min(targetOffset, maxOffset);
}

function editorCalendarRange(draft) {
  const start = new Date(`${draft.start || today()}T00:00:00`);
  const end = new Date(`${draft.end || draft.start || today()}T00:00:00`);
  const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
  const maxOffset = Math.max(0, totalDays - 14);
  state.programCalendarOffset = Math.max(0, Math.min(Number(state.programCalendarOffset || 0), maxOffset));
  return { start, end, maxOffset };
}

function renderProgramEditorCalendar(draft) {
  const { start, end, maxOffset } = editorCalendarRange(draft);
  const base = new Date(start);
  base.setDate(base.getDate() + Number(state.programCalendarOffset || 0));
  const items = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(base);
    date.setDate(base.getDate() + index);
    const key = dateKey(date);
    const outside = date < start || date > end;
    const day = draft.days.find((item) => item.date === key);
    const selected = state.programCalendarSelectedDate === key;
    const cls = [day ? 'has-day' : '', key === today() ? 'today' : '', day?.locked ? 'locked' : '', day?.completed ? 'completed' : '', selected ? 'selected' : '', outside ? 'outside' : ''].filter(Boolean).join(' ');
    return `<button type="button" class="program-calendar-day ${cls}" data-program-calendar-date="${key}" ${outside ? 'disabled' : ''}><small>${date.toLocaleDateString('it-IT', { weekday: 'short' })}</small><strong>${String(date.getDate()).padStart(2, '0')}</strong><span>${date.toLocaleDateString('it-IT', { month: 'short' })}</span><i>${day ? (day.completed ? '✓' : '•') : '+'}</i></button>`;
  }).join('');
  const selectedDay = draft.days.find((item) => item.date === state.programCalendarSelectedDate);
  const selectedLabel = state.programCalendarSelectedDate ? coachDateLabel(state.programCalendarSelectedDate, { long: true }) : '';
  const selectedAction = state.programCalendarSelectedDate && !selectedDay
    ? `<div class="program-calendar-empty-state"><div><small>GIORNATA SELEZIONATA</small><b>${esc(selectedLabel)}</b><span>Nessun allenamento previsto.</span></div><button id="createSelectedProgramDay" class="btn primary mini" type="button">Crea giornata</button></div>`
    : selectedDay
      ? `<div class="program-calendar-day-preview"><div><small>ALLENAMENTO</small><b>${esc(selectedLabel)}</b><span>${esc(selectedDay.focus || 'Forza + Tecnica')} · ${selectedDay.sets.length} esercizi${selectedDay.completed ? ' · Completata' : selectedDay.locked ? ' · In corso' : ''}</span></div>${state.programDayEditDate === selectedDay.date ? '<button id="closeSelectedProgramDayEdit" class="btn ghost mini" type="button">Chiudi modifica</button>' : `<button id="editSelectedProgramDay" class="btn ghost mini" type="button" ${selectedDay.locked ? 'disabled' : ''}>Modifica giornata</button>`}</div>`
      : '';
  return `<section class="program-editor-calendar"><div class="calendar-head"><div><p class="eyebrow">CALENDARIO MESOCICLO</p><h3>Seleziona una giornata</h3><p class="muted">Toccare una data vuota non crea nulla: usa “Crea giornata” solo quando vuoi aggiungere davvero un allenamento. Scorri anche con swipe.</p></div><div class="calendar-arrows"><button id="programCalendarPrev" class="icon-btn" type="button" aria-label="Giornate precedenti" ${state.programCalendarOffset <= 0 ? 'disabled' : ''}>←</button><button id="programCalendarNext" class="icon-btn" type="button" aria-label="Giornate successive" ${state.programCalendarOffset >= maxOffset ? 'disabled' : ''}>→</button></div></div><div class="program-calendar-strip calendar-swipe-surface" id="programCalendarSwipe">${items}</div>${selectedAction}</section>`;
}


function programSetLoadLabel(set) {
  const target = String(set?.target ?? '').trim();
  if (set?.mode === 'kg') return target ? `${target} kg` : 'Carico libero';
  if (set?.mode === 'percentuale_pr') return target ? `${target.replace(/%/g,'')}% PR` : '% PR';
  if (set?.mode === 'rpe') return target ? `RPE ${target.replace(/^RPE\s*/i,'')}` : 'RPE';
  if (set?.mode === 'intervallo_kg') return target ? `${target} kg` : 'Intervallo kg';
  return 'Libero / corpo libero';
}

function renderProgramDayReadOnly(day) {
  const rows = (day.sets || []).map((set, index) => {
    const exerciseName = state.exercises.find((exercise) => exercise.id === set.exerciseId)?.display_name || `Esercizio ${index + 1}`;
    const series = Number(set.series || 0);
    const reps = Number(set.reps || 0);
    const prescription = `${series} ${series === 1 ? 'serie' : 'serie'} × ${reps} ${reps === 1 ? 'ripetizione' : 'ripetizioni'}`;
    return `<div class="program-day-readonly-row"><span class="program-day-readonly-index">${index + 1}</span><div><b>${esc(exerciseName)}</b><small>${esc(prescription)} · ${esc(programSetLoadLabel(set))}</small></div></div>`;
  }).join('');
  return `<div class="program-day-readonly"><div class="program-day-readonly-head"><div><small>FOCUS</small><b>${esc(day.focus || 'Forza + Tecnica')}</b></div><div><small>DATA</small><b>${esc(coachDateLabel(day.date, { long: true }))}</b></div></div><div class="program-day-readonly-list">${rows || '<p class="muted">Nessun esercizio inserito.</p>'}</div></div>`;
}

function renderProgramEditor() {
  const draft = state.programDraft || (resetProgramDraft(), state.programDraft);
  sortProgramDraftDays();
  const days = draft.days.map((day, dayIndex) => {
    const editingDay = state.programDayEditDate === day.date;
    const expanded = programDayExpanded.get(day) === true;
    const notice = day.locked
      ? '<div class="locked-day-note">🟡 Sessione in corso: concludila o eliminala prima di modificare questa giornata.</div>'
      : day.completed
        ? '<div class="locked-day-note">✅ Sessione completata: puoi modificarla. Gli esercizi che cambi o elimini perderanno il relativo storico eseguito e l’atleta dovrà reinserirli.</div>'
        : '';
    const sets = day.sets.map((set, setIndex) => `<div class="program-set"><span class="program-set-index" aria-label="Esercizio ${setIndex + 1}">${setIndex + 1}</span><label class="program-field exercise-field"><small>Esercizio</small><input data-program-exercise-search="${dayIndex}|${setIndex}" list="programExerciseLibrary-${dayIndex}-${setIndex}" value="${esc(state.exercises.find((exercise) => exercise.id === set.exerciseId)?.display_name || '')}" placeholder="Cerca esercizio..." autocomplete="off" ${day.locked ? 'disabled' : ''}><datalist id="programExerciseLibrary-${dayIndex}-${setIndex}">${state.exercises.map((exercise) => `<option value="${esc(exercise.display_name)}"></option>`).join('')}</datalist></label><label class="program-field"><small>Serie</small><input data-program-set="${dayIndex}|${setIndex}|series" type="number" min="1" max="20" value="${set.series ?? 1}" ${day.locked ? 'disabled' : ''}></label><label class="program-field"><small>Ripetizioni</small><input data-program-set="${dayIndex}|${setIndex}|reps" type="number" min="1" max="100" value="${set.reps}" ${day.locked ? 'disabled' : ''}></label><label class="program-field"><small>Carico</small><select data-program-set="${dayIndex}|${setIndex}|mode" ${day.locked ? 'disabled' : ''}><option value="kg" ${set.mode === 'kg' ? 'selected' : ''}>kg</option><option value="percentuale_pr" ${set.mode === 'percentuale_pr' ? 'selected' : ''}>%PR</option><option value="rpe" ${set.mode === 'rpe' ? 'selected' : ''}>RPE</option><option value="intervallo_kg" ${set.mode === 'intervallo_kg' ? 'selected' : ''}>intervallo kg</option><option value="libero" ${set.mode === 'libero' ? 'selected' : ''}>Libero / corpo libero</option></select></label><label class="program-field target-field"><small>Valore carico</small><input data-program-set="${dayIndex}|${setIndex}|target" value="${esc(set.target)}" placeholder="es. 95 / 80% / 8 / 70-80" ${day.locked ? 'disabled' : ''}></label><button class="link program-set-remove" type="button" aria-label="Rimuovi esercizio ${setIndex + 1}" data-remove-program-set="${dayIndex}|${setIndex}" ${day.locked ? 'disabled' : ''}>×</button></div>`).join('');
    const status = day.locked ? 'In corso' : day.completed ? 'Completata' : `${day.sets.length} esercizi`;
    const body = editingDay
      ? `${notice}<div class="program-day-head"><label class="program-day-field">Data<input data-day="${dayIndex}|date" type="date" value="${day.date}" ${day.locked ? 'disabled' : ''}></label><label class="program-day-field program-day-focus">Focus<input data-day="${dayIndex}|focus" autocomplete="off" value="${esc(day.focus)}" ${day.locked ? 'disabled' : ''}></label><button type="button" class="btn ghost mini day-delete" data-remove-program-day="${dayIndex}" ${draft.days.length <= 1 || day.locked || day.completed ? 'disabled' : ''}>Elimina giornata</button></div>${sets}<button class="link" data-add-program-set="${dayIndex}" ${day.locked ? 'disabled' : ''}>+ Esercizio</button>`
      : renderProgramDayReadOnly(day);
    return `<div class="program-day ${day.locked ? 'locked-day' : ''} ${expanded ? 'expanded' : 'collapsed'}" data-program-day-date="${esc(day.date || '')}"><div class="program-day-summary"><button type="button" class="program-day-toggle" data-select-program-day="${dayIndex}" aria-expanded="${expanded}"><div><p class="schedule-date">${esc(day.date || 'Senza data')}</p><h4>${esc(day.focus || 'Giornata senza focus')}</h4><small>${esc(status)}</small></div><span class="schedule-chevron">›</span></button><button type="button" class="btn ghost mini program-day-edit-button" data-edit-program-day="${dayIndex}" ${day.locked ? 'disabled' : ''}>${editingDay ? 'In modifica' : 'Modifica giornata'}</button></div><div class="program-day-body ${expanded ? '' : 'hidden'}">${body}</div></div>`;
  }).join('');
  return `<div class="program-meta"><label class="program-meta-field program-meta-title">Titolo<input id="programTitle" autocomplete="off" value="${esc(draft.title)}"></label><label class="program-meta-field">Inizio<input id="programStart" type="date" value="${draft.start}"></label><label class="program-meta-field">Fine<input id="programEnd" type="date" value="${draft.end}"></label></div>${renderProgramEditorCalendar(draft)}<div id="programDays">${days}</div>`;
}

function bindProgramEditor() {
  qs('#programTitle').addEventListener('change', (event) => { state.programDraft.title = event.target.value; });
  qs('#programStart').addEventListener('change', (event) => { state.programDraft.start = event.target.value; state.programCalendarOffset = 0; renderCoach(); });
  qs('#programEnd').addEventListener('change', (event) => { state.programDraft.end = event.target.value; state.programCalendarOffset = 0; renderCoach(); });
  qs('#programCalendarPrev')?.addEventListener('click', () => { state.programCalendarOffset = Math.max(0, Number(state.programCalendarOffset || 0) - 14); renderCoach(); });
  qs('#programCalendarNext')?.addEventListener('click', () => { state.programCalendarOffset = Number(state.programCalendarOffset || 0) + 14; renderCoach(); });
  qsa('[data-program-calendar-date]').forEach((button) => button.addEventListener('click', () => {
    const selectedDate = button.dataset.programCalendarDate;
    const selectedDay = state.programDraft.days.find((item) => item.date === selectedDate);
    state.programCalendarSelectedDate = selectedDate;
    state.programDayEditDate = null;
    state.programDraft.days.forEach((item) => programDayExpanded.set(item, item === selectedDay));
    focusProgramCalendarDate(selectedDate);
    renderCoach();
    if (selectedDay) window.setTimeout(() => qs(`[data-program-day-date="${selectedDate}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  }));
  qs('#createSelectedProgramDay')?.addEventListener('click', () => {
    const selectedDate = state.programCalendarSelectedDate;
    if (!selectedDate || state.programDraft.days.some((item) => item.date === selectedDate)) return;
    const day = { date: selectedDate, focus: 'Forza + Tecnica', sets: [{ exerciseId: state.exercises[0]?.id || '', series: 3, reps: 2, mode: 'kg', target: '' }] };
    state.programDraft.days.unshift(day);
    sortProgramDraftDays();
    state.programDayEditDate = selectedDate;
    state.programDraft.days.forEach((item) => programDayExpanded.set(item, item === day));
    renderCoach();
    window.setTimeout(() => qs(`[data-program-day-date="${selectedDate}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
    toast(`Giornata ${coachDateLabel(selectedDate, { long: true })} creata`);
  });
  bindHorizontalSwipe(qs('#programCalendarSwipe'), () => qs('#programCalendarPrev')?.click(), () => qs('#programCalendarNext')?.click());
  const openProgramDayEditor = (day) => {
    if (!day || day.locked) return;
    state.programCalendarSelectedDate = day.date;
    state.programDayEditDate = day.date;
    state.programDraft.days.forEach((item) => programDayExpanded.set(item, item === day));
    focusProgramCalendarDate(day.date);
    renderCoach();
    window.setTimeout(() => qs(`[data-program-day-date="${day.date}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  };
  qs('#editSelectedProgramDay')?.addEventListener('click', () => openProgramDayEditor(state.programDraft.days.find((item) => item.date === state.programCalendarSelectedDate)));
  qs('#closeSelectedProgramDayEdit')?.addEventListener('click', () => {
    const selectedDay = state.programDraft.days.find((item) => item.date === state.programCalendarSelectedDate);
    state.programDayEditDate = null;
    state.programDraft.days.forEach((item) => programDayExpanded.set(item, item === selectedDay));
    renderCoach();
  });
  qsa('[data-select-program-day]').forEach((button) => button.addEventListener('click', () => {
    const day = state.programDraft.days[Number(button.dataset.selectProgramDay)];
    if (!day) return;
    const shouldExpand = programDayExpanded.get(day) !== true || state.programDayEditDate === day.date;
    state.programCalendarSelectedDate = day.date;
    state.programDayEditDate = null;
    state.programDraft.days.forEach((item) => programDayExpanded.set(item, item === day ? shouldExpand : false));
    focusProgramCalendarDate(day.date);
    renderCoach();
  }));
  qsa('[data-edit-program-day]').forEach((button) => button.addEventListener('click', () => openProgramDayEditor(state.programDraft.days[Number(button.dataset.editProgramDay)])));
  qsa('[data-day]').forEach((input) => input.addEventListener('change', () => {
    const [dayIndex, field] = input.dataset.day.split('|');
    const day = state.programDraft.days[Number(dayIndex)];
    day[field] = input.value;
    if (field === 'date') {
      sortProgramDraftDays();
      state.programCalendarSelectedDate = day.date;
      state.programDayEditDate = day.date;
      focusProgramCalendarDate(day.date);
      state.programDraft.days.forEach((item) => programDayExpanded.set(item, item === day));
      renderCoach();
      window.setTimeout(() => qs(`[data-program-day-date="${day.date}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
    }
  }));
  qsa('[data-remove-program-day]').forEach((button) => button.addEventListener('click', () => {
    if (state.programDraft.days.length <= 1) {
      toast('Il programma deve contenere almeno una giornata', true);
      return;
    }
    const dayIndex = Number(button.dataset.removeProgramDay);
    const day = state.programDraft.days[dayIndex];
    if (!day) return;
    const label = day.date ? ` del ${day.date}` : '';
    if (!window.confirm(`Eliminare la giornata ${dayIndex + 1}${label} e tutti gli esercizi inseriti?`)) return;
    if (state.programDayEditDate === day.date) state.programDayEditDate = null;
    if (state.programCalendarSelectedDate === day.date) state.programCalendarSelectedDate = state.programDraft.days.find((item, idx) => idx !== dayIndex)?.date || null;
    state.programDraft.days.splice(dayIndex, 1);
    renderCoach();
    toast('Giornata eliminata');
  }));
  qsa('[data-program-exercise-search]').forEach((input) => {
    const syncExercise = () => {
      const [dayIndex, setIndex] = input.dataset.programExerciseSearch.split('|').map(Number);
      const set = state.programDraft.days[dayIndex]?.sets[setIndex];
      if (!set) return;
      const query = input.value.trim().toLowerCase();
      const match = state.exercises.find((exercise) => String(exercise.display_name || '').trim().toLowerCase() === query);
      set.exerciseId = match?.id || '';
    };
    input.addEventListener('input', syncExercise);
    input.addEventListener('change', syncExercise);
  });
  qsa('[data-program-set]').forEach((input) => input.addEventListener('change', () => {
    const [dayIndex, setIndex, field] = input.dataset.programSet.split('|');
    const set = state.programDraft.days[Number(dayIndex)].sets[Number(setIndex)];
    if (field === 'series' || field === 'reps') set[field] = Number(input.value);
    else set[field] = input.value;
  }));
  qsa('[data-add-program-set]').forEach((button) => button.addEventListener('click', () => {
    state.programDraft.days[Number(button.dataset.addProgramSet)].sets.push({ exerciseId: state.exercises[0]?.id || '', series: 3, reps: 2, mode: 'kg', target: '' });
    renderCoach();
  }));
  qsa('[data-remove-program-set]').forEach((button) => button.addEventListener('click', () => {
    const [dayIndex, setIndex] = button.dataset.removeProgramSet.split('|').map(Number);
    state.programDraft.days[dayIndex].sets.splice(setIndex, 1);
    renderCoach();
  }));
}

function loadArguments(set) {
  const args = {
    p_reps: Number(set.reps),
    p_load_mode: set.mode,
    p_weight_kg: null,
    p_percent_reference: null,
    p_reference_lift: null,
    p_rpe_target: null,
    p_weight_min_kg: null,
    p_weight_max_kg: null,
    p_notes: null,
  };
  if (set.mode === 'kg') args.p_weight_kg = Number(set.target);
  if (set.mode === 'percentuale_pr') {
    args.p_percent_reference = Number(String(set.target).replace(/[^0-9.]/g, ''));
    const exercise = state.exercises.find((item) => item.id === set.exerciseId);
    args.p_reference_lift = exercise?.reference_lift || 'strappo';
  }
  if (set.mode === 'rpe') args.p_rpe_target = Number(set.target);
  if (set.mode === 'intervallo_kg') {
    const [minValue, maxValue] = String(set.target).split('-').map(Number);
    args.p_weight_min_kg = minValue;
    args.p_weight_max_kg = maxValue;
  }
  return args;
}

function programSetValidationError(set) {
  if (!set.exerciseId) return 'L’esercizio è obbligatorio';
  if (!Number.isInteger(Number(set.series)) || Number(set.series) <= 0 || Number(set.series) > 20) return 'Le serie devono essere un numero intero tra 1 e 20';
  if (!Number.isInteger(Number(set.reps)) || Number(set.reps) <= 0 || Number(set.reps) > 100) return 'Le ripetizioni devono essere un numero intero tra 1 e 100';
  const value = String(set.target || '').trim();
  if (set.mode === 'kg' && !(Number(value) > 0)) return 'Il target in kg deve essere maggiore di zero';
  if (set.mode === 'percentuale_pr' && !(Number(value.replace(/[^0-9.]/g, '')) > 0 && Number(value.replace(/[^0-9.]/g, '')) <= 200)) return 'La %PR deve essere compresa tra 0 e 200';
  if (set.mode === 'rpe' && !(Number(value) >= 0 && Number(value) <= 10)) return 'Il target RPE deve essere compreso tra 0 e 10';
  if (set.mode === 'intervallo_kg') {
    const [minValue, maxValue] = value.split('-').map(Number);
    if (!(Number.isFinite(minValue) && Number.isFinite(maxValue) && minValue >= 0 && maxValue >= minValue)) return 'L’intervallo kg deve essere nel formato minimo-massimo';
  }
  return null;
}

async function saveProgram(publish) {
  const draft = state.programDraft;
  sortProgramDraftDays();
  if (!draft.title.trim() || !draft.days.length || draft.days.some((day) => !day.sets.length)) {
    toast('Titolo, giornate ed esercizi sono obbligatori', true);
    return;
  }
  if (draft.end && draft.end < draft.start) {
    toast('La data fine non può precedere la data inizio', true);
    return;
  }
  const invalidDay = draft.days.find((day) => day.date < draft.start || (draft.end && day.date > draft.end));
  if (invalidDay) {
    toast('Ogni giornata deve rientrare nell’intervallo del programma', true);
    return;
  }
  const invalidSet = draft.days.flatMap((day) => day.sets).map((set) => programSetValidationError(set)).find(Boolean);
  if (invalidSet) {
    toast(invalidSet, true);
    return;
  }
  const completedDays = draft.status === 'published' ? draft.days.filter((day) => day.completed) : [];
  if (completedDays.length && !window.confirm('Stai salvando modifiche su una o più giornate già completate. Solo gli esercizi realmente modificati perderanno il relativo storico eseguito e torneranno da reinserire all’atleta. Continuare?')) return;
  setBusy(true, publish ? 'Pubblicazione programma…' : 'Salvataggio bozza…');
  try {
    let programId = draft.programId || null;
    const wasEditing = Boolean(programId);
    if (programId) {
      for (const day of completedDays) {
        await rpc('wl_coach_update_completed_program_day', {
          p_day_id: day.dayId,
          p_workout_date: day.date,
          p_focus: day.focus || null,
          p_items: day.sets.map((set) => ({ programExerciseId: set.programExerciseId || null, exerciseId: set.exerciseId, series: set.series, reps: set.reps, mode: set.mode, target: set.target })),
        });
      }
      programId = await rpc('wl_coach_replace_draft_program', {
        p_program_id: programId,
        p_title: draft.title.trim(),
        p_start_date: draft.start,
        p_end_date: draft.end || null,
        p_days: draft.days,
      });
    } else {
      programId = await rpc('wl_coach_create_program', {
        p_athlete_id: state.selectedAthlete,
        p_title: draft.title.trim(),
        p_start_date: draft.start,
        p_end_date: draft.end || null,
        p_notes: null,
      });
      for (let dayIndex = 0; dayIndex < draft.days.length; dayIndex += 1) {
        const day = draft.days[dayIndex];
        const dayId = await rpc('wl_coach_add_program_day', {
          p_program_id: programId,
          p_workout_date: day.date,
          p_title: day.focus || `Giorno ${dayIndex + 1}`,
          p_focus: day.focus || null,
          p_sort_order: dayIndex + 1,
        });
        for (let setIndex = 0; setIndex < day.sets.length; setIndex += 1) {
          const set = day.sets[setIndex];
          const programExerciseId = await rpc('wl_coach_add_program_exercise', {
            p_day_id: dayId,
            p_exercise_id: set.exerciseId,
            p_sort_order: setIndex + 1,
            p_notes: null,
          });
          for (let seriesIndex = 1; seriesIndex <= Number(set.series); seriesIndex += 1) {
            await rpc('wl_coach_add_program_set', {
              p_program_exercise_id: programExerciseId,
              p_set_order: seriesIndex,
              ...loadArguments(set),
            });
          }
        }
      }
    }
    if (publish && draft.status !== 'published') await rpc('wl_coach_publish_program', { p_program_id: programId });
    const returnToProgramDetail = wasEditing && (draft.status === 'published' || publish);
    resetProgramDraft();
    state.programDayEditDate = null;
    await loadCoachData();
    state.coachView = returnToProgramDetail ? 'program' : 'mesocycles';
    state.coachProgramId = returnToProgramDetail ? programId : null;
    state.coachDayDate = null;
    renderCoach();
    toast(publish ? (wasEditing ? 'Mesociclo aggiornato e pubblicato' : 'Programma pubblicato e consegnato') : (wasEditing ? 'Bozza aggiornata' : 'Bozza salvata'));
  } catch (error) {
    toast(error.message || 'Programma non salvato', true);
  } finally {
    setBusy(false);
  }
}

function detailFieldValue(values, key) {
  const value = values?.[key];
  return value == null ? '' : esc(value);
}

function profileDetailFields(prefix, values = {}) {
  const gender = String(values?.gender || '');
  return `<div class="profile-section-title">Anagrafica e dati antropometrici</div><div class="profile-fields"><label>Sesso<select id="${prefix}Gender"><option value="" ${!gender ? 'selected' : ''}>Non specificato</option><option value="female" ${gender === 'female' ? 'selected' : ''}>Donna</option><option value="male" ${gender === 'male' ? 'selected' : ''}>Uomo</option><option value="other" ${gender === 'other' ? 'selected' : ''}>Altro</option></select></label><label>Data di nascita<input id="${prefix}BirthDate" type="date" value="${detailFieldValue(values, 'birth_date')}"></label><label>Altezza (cm)<input id="${prefix}Height" type="number" min="50" max="280" step="0.1" inputmode="decimal" value="${detailFieldValue(values, 'height_cm')}"></label><label>Peso attuale (kg)<input id="${prefix}Weight" type="number" min="20" max="400" step="0.1" inputmode="decimal" value="${detailFieldValue(values, 'weight_kg')}"></label></div><div class="profile-section-title">Misure corporee</div><div class="measurement-grid"><label>Vita all’ombelico (cm)<input id="${prefix}Waist" type="number" min="1" step="0.1" inputmode="decimal" value="${detailFieldValue(values, 'waist_cm')}"></label><label>Fianchi (cm)<input id="${prefix}Hips" type="number" min="1" step="0.1" inputmode="decimal" value="${detailFieldValue(values, 'hips_cm')}"></label><label>Collo (cm)<input id="${prefix}Neck" type="number" min="1" step="0.1" inputmode="decimal" value="${detailFieldValue(values, 'neck_cm')}"></label><label>Torace (cm)<input id="${prefix}Chest" type="number" min="1" step="0.1" inputmode="decimal" value="${detailFieldValue(values, 'chest_cm')}"></label><label>Braccio (cm)<input id="${prefix}Arm" type="number" min="1" step="0.1" inputmode="decimal" value="${detailFieldValue(values, 'arm_cm')}"></label><label>Coscia (cm)<input id="${prefix}Thigh" type="number" min="1" step="0.1" inputmode="decimal" value="${detailFieldValue(values, 'thigh_cm')}"></label></div>`;
}

function readDetailFields(prefix) {
  return {
    gender: qs(`#${prefix}Gender`)?.value || null,
    birth_date: qs(`#${prefix}BirthDate`)?.value || null,
    height_cm: optionalNumber(qs(`#${prefix}Height`)?.value),
    weight_kg: optionalNumber(qs(`#${prefix}Weight`)?.value),
    waist_cm: optionalNumber(qs(`#${prefix}Waist`)?.value),
    hips_cm: optionalNumber(qs(`#${prefix}Hips`)?.value),
    neck_cm: optionalNumber(qs(`#${prefix}Neck`)?.value),
    chest_cm: optionalNumber(qs(`#${prefix}Chest`)?.value),
    arm_cm: optionalNumber(qs(`#${prefix}Arm`)?.value),
    thigh_cm: optionalNumber(qs(`#${prefix}Thigh`)?.value),
  };
}

function refreshProfileIdentity() {
  if (!state.me) return;
  qs('#profileName').textContent = state.me.display_name;
  qs('#profileRole').textContent = roles[state.me.role];
  qs('#avatar').textContent = state.me.display_name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
}

function renderProfile() {
  const details = state.me?.details || {};
  const athlete = state.me?.athlete || {};
  const authEmail = String(state.session?.user?.email || '').toLowerCase();
  const standalone = isStandaloneAccount();
  const loginName = sessionLoginName();
  const age = ageFromBirthDate(details.birth_date || athlete.birth_date);
  const identityCard = standalone
    ? `<article class="card"><h3>Accesso Weightlifting</h3><div class="profile-summary"><div><small>Username</small><b>@${esc(loginName)}</b></div><div><small>Stato</small><b>Separato</b></div></div><p class="muted">Queste credenziali sono indipendenti da Marano Family.</p></article>`
    : `<form id="separateAccountForm" class="card"><p class="eyebrow">AZIONE RICHIESTA</p><h3>Separa account Weightlifting</h3><p class="muted">Questo accesso usa ancora la stessa identità di un’altra app. La separazione crea credenziali Weightlifting autonome e lascia intatto l’account originale.</p><label>Username Weightlifting<input id="separateLoginName" value="${esc(loginName)}" autocomplete="username" autocapitalize="none" spellcheck="false" required></label><label>Nuova password Weightlifting<input id="separatePassword" type="password" autocomplete="new-password" minlength="10" required></label><label>Conferma password<input id="separatePasswordConfirm" type="password" autocomplete="new-password" minlength="10" required></label><p class="password-rule">Minimo 10 caratteri, con maiuscola, minuscola e numero.</p><button class="btn primary wide" type="submit">Separa account Weightlifting</button></form>`;
  const passwordCard = standalone ? `<form id="passwordForm" class="card"><h3>Cambia password Weightlifting</h3><label>Password attuale<input id="currentPassword" type="password" autocomplete="current-password" required></label><label>Nuova password<input id="newPassword" type="password" autocomplete="new-password" minlength="10" required></label><label>Conferma nuova password<input id="newPasswordConfirm" type="password" autocomplete="new-password" minlength="10" required></label><p class="password-rule">Minimo 10 caratteri, con maiuscola, minuscola e numero.</p><button class="btn primary wide" type="submit">Aggiorna password</button></form>` : '';
  qs('#content').innerHTML = `<div class="section-head"><div><p class="eyebrow">ACCOUNT</p><h2>Profilo personale</h2><p class="muted">Profilo e credenziali Weightlifting sono gestiti separatamente dalle altre applicazioni.</p></div></div><div class="profile-layout"><form id="profileForm" class="card"><h3>Dati personali</h3><div class="profile-fields"><label>Nome e cognome<input id="profileNameInput" maxlength="80" value="${esc(state.me.display_name || '')}" required></label><label>Accesso<input value="${standalone ? `@${esc(loginName)}` : esc(authEmail)}" disabled></label></div>${profileDetailFields('profile', details)}${state.role === 'athlete' ? `<div class="profile-section-title">Dati Weightlifting</div><div class="profile-fields"><label>Categoria peso<input id="profileWeightClass" value="${esc(athlete.weight_class || '')}" placeholder="es. 81 kg"></label><label>Livello<input id="profileCompetitionLevel" value="${esc(athlete.competition_level || '')}" placeholder="es. Agonista"></label></div>` : ''}<div class="actions"><button class="btn primary" type="submit">Salva profilo</button></div></form><div>${identityCard}<article class="card"><h3>Riepilogo</h3><div class="profile-summary"><div><small>Ruolo</small><b>${esc(roles[state.role])}</b></div><div><small>Età</small><b id="profileAge">${age == null ? '—' : `${age} anni`}</b></div><div><small>Altezza</small><b>${details.height_cm ?? '—'}${details.height_cm != null ? ' cm' : ''}</b></div><div><small>Peso</small><b>${details.weight_kg ?? '—'}${details.weight_kg != null ? ' kg' : ''}</b></div></div></article>${passwordCard}</div></div>`;
  qs('#profileBirthDate')?.addEventListener('change', (event) => {
    const nextAge = ageFromBirthDate(event.target.value);
    qs('#profileAge').textContent = nextAge == null ? '—' : `${nextAge} anni`;
  });
  qs('#profileForm').addEventListener('submit', saveMyProfile);
  qs('#passwordForm')?.addEventListener('submit', changeMyPassword);
  qs('#separateAccountForm')?.addEventListener('submit', separateMyAccount);
}

async function saveMyProfile(event) {
  event.preventDefault();
  const displayName = qs('#profileNameInput').value.trim();
  if (!displayName) {
    toast('Inserisci nome e cognome.', true);
    return;
  }
  const details = readDetailFields('profile');
  setBusy(true, 'Salvataggio profilo…');
  try {
    state.me = await rpc('wl_update_my_profile', {
      p_display_name: displayName,
      p_gender: details.gender,
      p_birth_date: details.birth_date,
      p_height_cm: details.height_cm,
      p_weight_kg: details.weight_kg,
      p_waist_cm: details.waist_cm,
      p_hips_cm: details.hips_cm,
      p_neck_cm: details.neck_cm,
      p_chest_cm: details.chest_cm,
      p_arm_cm: details.arm_cm,
      p_thigh_cm: details.thigh_cm,
      p_weight_class: state.role === 'athlete' ? qs('#profileWeightClass').value.trim() || null : null,
      p_competition_level: state.role === 'athlete' ? qs('#profileCompetitionLevel').value.trim() || null : null,
    });
    toast('Profilo aggiornato');
    refreshProfileIdentity();
    renderProfile();
  } catch (error) {
    toast(error.message || 'Profilo non aggiornato', true);
  } finally {
    setBusy(false);
  }
}

async function separateMyAccount(event) {
  event.preventDefault();
  if (isStandaloneAccount()) return toast('Account Weightlifting già separato.');
  const loginName = qs('#separateLoginName').value.trim().toLowerCase();
  const password = qs('#separatePassword').value;
  const confirmPassword = qs('#separatePasswordConfirm').value;
  if (!validLoginName(loginName)) return toast('Username non valido: usa 3-40 caratteri tra lettere minuscole, numeri, punto, trattino o underscore.', true);
  if (!validPassword(password)) return toast('La nuova password non rispetta i requisiti.', true);
  if (password !== confirmPassword) return toast('Le due password non coincidono.', true);
  setBusy(true, 'Separazione account Weightlifting…');
  try {
    const result = await separateAccountApi({ login_name: loginName, password });
    await supabase.auth.signOut();
    const { data, error } = await supabase.auth.signInWithPassword({ email: result.auth_email, password });
    if (error || !data.session) throw error || new Error('Nuovo accesso Weightlifting non disponibile');
    resetState();
    state.session = data.session;
    await loadAuthenticatedApp();
    toast('Account Weightlifting separato da Marano Family');
  } catch (error) {
    toast(error.message || 'Separazione account non riuscita', true);
  } finally {
    setBusy(false);
  }
}

async function changeMyPassword(event) {
  event.preventDefault();
  if (!isStandaloneAccount()) return toast('Prima separa l’account Weightlifting dalle altre applicazioni.', true);
  const currentPassword = qs('#currentPassword').value;
  const newPassword = qs('#newPassword').value;
  const confirmPassword = qs('#newPasswordConfirm').value;
  if (!validPassword(newPassword)) {
    toast('La nuova password non rispetta i requisiti.', true);
    return;
  }
  if (newPassword !== confirmPassword) {
    toast('Le due nuove password non coincidono.', true);
    return;
  }
  const email = state.session?.user?.email;
  if (!email) return toast('Email account non disponibile.', true);
  setBusy(true, 'Cambio password…');
  try {
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password: currentPassword });
    if (authError) throw new Error('Password attuale non corretta.');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    qs('#passwordForm').reset();
    toast('Password aggiornata');
  } catch (error) {
    toast(error.message || 'Password non aggiornata', true);
  } finally {
    setBusy(false);
  }
}

function renderAdmin() {
  if (state.role !== 'admin') {
    route(navItems()[0][0]);
    return;
  }
  const users = state.adminData?.users || [];
  const athletes = state.adminData?.athletes || [];
  const unlinkedAthletes = athletes.filter((athlete) => !athlete.user_id);
  const assignments = (state.adminData?.assignments || []).filter((item) => users.some((user) => user.user_id === item.coach_user_id) && athletes.some((athlete) => athlete.id === item.athlete_id));
  qs('#content').innerHTML = `
    <section class="admin-shell"><div class="section-head admin-head"><div><p class="eyebrow">AMMINISTRAZIONE</p><h2>Account e ruoli</h2><p class="muted">Gestisci accessi, ruoli e collegamenti tra Allenatori e Atleti.</p></div><span class="admin-health-badge">Sistema attivo</span></div>
    <div class="kpis admin-kpis"><article class="card good"><small>Stato</small><strong>ATTIVO</strong></article><article class="card"><small>Account</small><strong>${users.length}</strong></article><article class="card"><small>Atleti</small><strong>${athletes.length}</strong></article><article class="card"><small>Allenatori</small><strong>${users.filter((user) => user.role === 'coach').length}</strong></article></div>
    <div class="admin-grid admin-grid-v7">
      <article class="card admin-create-card"><div class="admin-card-title"><p class="eyebrow">NUOVO ACCESSO</p><h3>Crea account</h3><p class="muted">Crea un profilo e assegna subito il ruolo corretto.</p></div><form id="createUserForm" class="account-form"><div class="profile-fields"><label>Nome e cognome<input id="newUserName" maxlength="80" placeholder="Nome e cognome" required></label><label>Username Weightlifting<input id="newUserLogin" type="text" autocomplete="off" placeholder="es. alle.deba" autocapitalize="none" spellcheck="false" required></label><label>Password iniziale<input id="newUserPassword" type="password" autocomplete="new-password" minlength="10" required></label><label>Ruolo<select id="newUserRole"><option value="athlete">Atleta</option><option value="coach">Allenatore</option><option value="admin">Admin</option></select></label></div>${profileDetailFields('new')}<div id="athleteFields"><div class="profile-section-title">Dati Weightlifting</div><div class="profile-fields"><label>Profilo atleta<select id="existingAthleteId"><option value="">Crea nuovo profilo atleta</option>${unlinkedAthletes.map((athlete) => `<option value="${athlete.id}">${esc(athlete.name)}${athlete.weight_class ? ` · ${esc(athlete.weight_class)}` : ''}</option>`).join('')}</select></label><label>Categoria peso<input id="newWeightClass" placeholder="es. 81 kg"></label><label>Livello<input id="newCompetitionLevel" placeholder="es. Agonista"></label></div></div><div id="coachAssignments" class="hidden"><p class="field-title">Atleti assegnati</p><div class="checkbox-grid">${athletes.map((athlete) => `<label class="check-card"><input type="checkbox" data-assign-athlete="${athlete.id}"> ${esc(athlete.name)}</label>`).join('') || '<span class="muted">Nessun atleta disponibile.</span>'}</div></div><p class="password-rule">Minimo 10 caratteri, con maiuscola, minuscola e numero.</p><button class="btn primary wide" type="submit">Crea account</button></form></article>
      <article class="card admin-users-card"><div class="card-head admin-users-head"><div><p class="eyebrow">UTENTI</p><h3>Account esistenti</h3></div><button id="refreshUsers" class="btn ghost">Aggiorna</button></div><div class="account-list">${users.map((user) => { const coachCount = assignments.filter((item) => item.coach_user_id === user.user_id).length; const d = user.details || {}; const anthropometric = [d.height_cm != null ? `${d.height_cm} cm` : '', d.weight_kg != null ? `${d.weight_kg} kg` : ''].filter(Boolean).join(' · '); return `<div class="account-row"><div class="account-identity"><b>${esc(user.display_name)}</b><small>@${esc(user.login_name || '—')} · ${user.standalone ? 'Separato' : 'Da separare'}</small>${anthropometric ? `<div class="admin-profile-summary">${esc(anthropometric)}</div>` : ''}</div><span class="role-pill account-role">${roles[user.role]}</span><span class="muted account-context">${user.role === 'coach' ? `${coachCount} atleti` : user.role === 'athlete' ? esc(user.athlete?.weight_class || 'Atleta') : 'Amministratore'}</span><div class="account-actions"><button class="btn ghost mini" data-edit-user="${user.user_id}">Modifica</button><button class="btn danger mini" data-delete-user="${user.user_id}">Elimina</button></div></div>`; }).join('')}</div></article>
    </div></section>`;

  const roleSelect = qs('#newUserRole');
  const updateRoleFields = () => {
    qs('#athleteFields').classList.toggle('hidden', roleSelect.value !== 'athlete');
    qs('#coachAssignments').classList.toggle('hidden', roleSelect.value !== 'coach');
  };
  roleSelect.addEventListener('change', updateRoleFields);
  updateRoleFields();
  qs('#existingAthleteId')?.addEventListener('change', (event) => {
    const athlete = athletes.find((item) => item.id === event.target.value);
    if (!athlete) return;
    qs('#newUserName').value = athlete.name || '';
    qs('#newWeightClass').value = athlete.weight_class || '';
    qs('#newCompetitionLevel').value = athlete.competition_level || '';
  });
  qs('#createUserForm').addEventListener('submit', createAccount);
  qs('#refreshUsers').addEventListener('click', async () => {
    await refreshAdmin();
  });
  qsa('[data-edit-user]').forEach((button) => button.addEventListener('click', () => openEditUser(button.dataset.editUser)));
  qsa('[data-delete-user]').forEach((button) => button.addEventListener('click', () => deleteUser(button.dataset.deleteUser)));
}

async function createAccount(event) {
  event.preventDefault();
  const role = qs('#newUserRole').value;
  const loginName = qs('#newUserLogin').value.trim().toLowerCase();
  const displayName = qs('#newUserName').value.trim();
  if (!validLoginName(loginName)) {
    toast('Username Weightlifting non valido.', true);
    return;
  }
  if (!displayName) {
    toast('Inserisci nome e cognome.', true);
    return;
  }
  const passwordValue = qs('#newUserPassword').value;
  if (passwordValue.length < 10 || !/[A-Z]/.test(passwordValue) || !/[a-z]/.test(passwordValue) || !/\d/.test(passwordValue)) {
    toast('Password non valida: servono almeno 10 caratteri, una maiuscola, una minuscola e un numero.', true);
    return;
  }
  const athleteIds = role === 'coach' ? qsa('[data-assign-athlete]:checked').map((input) => input.dataset.assignAthlete) : [];
  const details = readDetailFields('new');
  setBusy(true, 'Creazione account…');
  try {
    const result = await adminApi({
      action: 'create',
      display_name: displayName,
      login_name: loginName,
      password: passwordValue,
      role,
      weight_class: role === 'athlete' ? qs('#newWeightClass').value.trim() : null,
      competition_level: role === 'athlete' ? qs('#newCompetitionLevel').value.trim() : null,
      athlete_id: role === 'athlete' ? (qs('#existingAthleteId')?.value || null) : null,
      athlete_ids: athleteIds,
      ...details,
    });
    await loadAdminData();
    state.coachData = null;
    renderAdmin();
    toast(`Account ${result.display_name} creato`);
  } catch (error) {
    toast(error.message || 'Creazione account fallita', true);
  } finally {
    setBusy(false);
  }
}

function openEditUser(userId) {
  const user = (state.adminData?.users || []).find((item) => item.user_id === userId);
  if (!user) return;
  const details = user.details || {};
  const athlete = user.athlete || {};
  const athletes = state.adminData?.athletes || [];
  const assignments = state.adminData?.assignments || [];
  const assignedIds = new Set(assignments.filter((item) => item.coach_user_id === userId && item.active).map((item) => item.athlete_id));
  qs('#editUserForm').dataset.userId = userId;
  qs('#editUserBody').innerHTML = `<h3>Modifica utente</h3><p class="muted">Ruolo: <b>${esc(roles[user.role])}</b> · ${user.standalone ? 'Credenziali Weightlifting separate' : 'Account legacy condiviso: separazione richiesta'}</p><div class="profile-fields"><label>Nome e cognome<input id="editDisplayName" maxlength="80" value="${esc(user.display_name)}" required></label><label>Username Weightlifting<input id="editLoginName" type="text" value="${esc(user.login_name || '')}" ${user.standalone ? '' : 'readonly'} required></label><label class="toggle"><input id="editActive" type="checkbox" ${user.active ? 'checked' : ''}> Account attivo</label><label>Nuova password amministrativa<input id="editPassword" type="password" autocomplete="new-password" placeholder="${user.standalone ? 'Lascia vuoto per non cambiarla' : 'Prima separa l’account'}" ${user.standalone ? '' : 'disabled'}></label></div>${profileDetailFields('edit', details)}${user.role === 'athlete' ? `<div class="profile-section-title">Dati Weightlifting</div><div class="profile-fields"><label>Categoria peso<input id="editWeightClass" value="${esc(athlete.weight_class || '')}"></label><label>Livello<input id="editCompetitionLevel" value="${esc(athlete.competition_level || '')}"></label></div>` : ''}${user.role === 'coach' ? `<div class="profile-section-title">Atleti assegnati</div><div class="checkbox-grid">${athletes.map((item) => `<label class="check-card"><input type="checkbox" data-edit-assign-athlete="${item.id}" ${assignedIds.has(item.id) ? 'checked' : ''}> ${esc(item.name)}</label>`).join('') || '<span class="muted">Nessun atleta disponibile.</span>'}</div>` : ''}`;
  qs('#editUserDialog').showModal();
}

async function saveEditedUser(event) {
  event.preventDefault();
  const userId = qs('#editUserForm').dataset.userId;
  const user = (state.adminData?.users || []).find((item) => item.user_id === userId);
  if (!user) return;
  const displayName = qs('#editDisplayName').value.trim();
  const loginName = qs('#editLoginName').value.trim().toLowerCase();
  const password = qs('#editPassword').value;
  if (!displayName || !validLoginName(loginName)) return toast('Nome e username Weightlifting devono essere validi.', true);
  if (password && !validPassword(password)) return toast('La nuova password non rispetta i requisiti.', true);
  const athleteIds = user.role === 'coach' ? qsa('[data-edit-assign-athlete]:checked').map((input) => input.dataset.editAssignAthlete) : undefined;
  setBusy(true, 'Aggiornamento utente…');
  try {
    await adminApi({
      action: 'update',
      user_id: userId,
      display_name: displayName,
      login_name: loginName,
      active: qs('#editActive').checked,
      weight_class: user.role === 'athlete' ? qs('#editWeightClass').value.trim() || null : null,
      competition_level: user.role === 'athlete' ? qs('#editCompetitionLevel').value.trim() || null : null,
      athlete_ids: athleteIds,
      ...readDetailFields('edit'),
    });
    if (password) await adminApi({ action: 'reset_password', user_id: userId, password });
    qs('#editUserDialog').close();
    await loadAdminData();
    state.coachData = null;
    renderAdmin();
    toast('Utente aggiornato');
  } catch (error) {
    toast(error.message || 'Utente non aggiornato', true);
  } finally {
    setBusy(false);
  }
}

async function deleteUser(userId) {
  const user = (state.adminData?.users || []).find((item) => item.user_id === userId);
  if (!user) return;
  const extra = user.role === 'athlete' ? '\n\nPer un Atleta saranno eliminati anche allenamenti, programmi, PR e dati collegati.' : '';
  if (!window.confirm(`Eliminare definitivamente ${user.display_name}?${extra}`)) return;
  setBusy(true, 'Eliminazione utente…');
  try {
    await adminApi({ action: 'delete', user_id: userId });
    await loadAdminData();
    state.coachData = null;
    renderAdmin();
    toast('Utente eliminato');
  } catch (error) {
    toast(error.message || 'Utente non eliminato', true);
  } finally {
    setBusy(false);
  }
}

async function refreshAdmin() {
  try {
    await loadAdminData();
    state.coachData = null;
    renderAdmin();
  } catch (error) {
    toast(error.message || 'Aggiornamento non riuscito', true);
  }
}

function bindPwa() {
  const refreshConnectivity = () => updateConnectivityStatus();
  window.addEventListener('online', refreshConnectivity);
  window.addEventListener('offline', refreshConnectivity);
  window.addEventListener('appinstalled', () => {
    state.installPrompt = null;
    qs('#install').classList.add('hidden');
    toast('Weightlifting installata');
  });
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    state.installPrompt = event;
    qs('#install').classList.remove('hidden');
  });
  qs('#install').addEventListener('click', async () => {
    if (state.installPrompt) {
      state.installPrompt.prompt();
      await state.installPrompt.userChoice;
      state.installPrompt = null;
      qs('#install').classList.add('hidden');
    } else {
      qs('#installDialog').showModal();
    }
  });
  if (/iphone|ipad|ipod/i.test(navigator.userAgent) && !window.matchMedia('(display-mode: standalone)').matches) qs('#install').classList.remove('hidden');
  if (window.matchMedia('(display-mode: standalone)').matches) qs('#install').classList.add('hidden');
  updateConnectivityStatus();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}

async function initialise() {
  buildBaseUi();
  const { data } = await supabase.auth.getSession();
  if (!data.session) {
    showLogin();
    return;
  }
  state.session = data.session;
  setBusy(true, 'Accesso…');
  try {
    await loadAuthenticatedApp();
  } finally {
    setBusy(false);
  }
}

supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') {
    state.session = session;
    if (qs('#recoveryMessage')) qs('#recoveryMessage').textContent = '';
    window.setTimeout(() => qs('#recoveryDialog')?.showModal(), 0);
    return;
  }
  if (event === 'SIGNED_OUT') {
    resetState();
    if (qs('#login')) showLogin();
  }
});

initialise().catch((error) => {
  buildBaseUi();
  showLogin();
  qs('#loginError').textContent = error?.message || 'Errore di inizializzazione.';
});
