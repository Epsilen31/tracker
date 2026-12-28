/* =============================================================================
   PERSONAL LEARNING TRACKER — app.js
   Vanilla JavaScript + Supabase JS v2
   =============================================================================
   STRUCTURE:
     1.  Initialisation (Supabase client, state)
     2.  Utility helpers (toast, loading, badge, date)
     3.  Offline detection
     4.  Auth (login, signup, logout, session)
     5.  Navigation
     6.  Dashboard
     7.  Daily Tracker
     8.  DSA Tracker
     9.  System Design Tracker
    10.  Backend & AI Tracker
    11.  Monthly Roadmap
    12.  Backup & Restore (export / import)
    13.  Modal management
    14.  PWA service-worker registration
    15.  Boot
   ============================================================================= */

"use strict"

/* =============================================================================
   1. INITIALISATION
   ============================================================================= */

// Guard: make sure the user created config.js
if (typeof APP_CONFIG === "undefined") {
  document.body.innerHTML =
    '<div style="color:#ef4444;font-family:sans-serif;padding:40px;max-width:600px;margin:auto;">' +
    "<h2>⚠️ Missing config.js</h2>" +
    "<p>Please copy <code>config.example.js</code> to <code>config.js</code> and fill in your Supabase URL and anon key.</p>" +
    "<p>See <code>README.md</code> for step-by-step instructions.</p>" +
    "</div>"
  throw new Error(
    "APP_CONFIG is not defined. Create config.js from config.example.js."
  )
}

// Create the Supabase client using only the anon key (never the service_role key)
const { createClient } = supabase
const db = createClient(APP_CONFIG.SUPABASE_URL, APP_CONFIG.SUPABASE_ANON_KEY)

// Application state — single source of truth for the current session
const state = {
  user: null,
  currentPage: "dashboard",
  // Cached data (arrays mirroring what is in Supabase)
  dailyTasks: [],
  dsaProblems: [],
  sdTopics: [],
  beTopics: [],
  roadmap: [],
  // Pending delete callback
  pendingDeleteFn: null,
  // Import staging
  importData: null
}

/* =============================================================================
   2. UTILITY HELPERS
   ============================================================================= */

// --- Toast notifications -----------------------------------------------------
function toast(message, type = "info", duration = 4000) {
  const container = document.getElementById("toast-container")
  const el = document.createElement("div")
  el.className = `toast ${type}`
  const icon = type === "success" ? "✓" : type === "error" ? "✕" : "ℹ"
  el.innerHTML = `<span>${icon}</span><span>${escHtml(message)}</span>`
  container.appendChild(el)
  setTimeout(() => el.remove(), duration)
}

// --- Global loading overlay --------------------------------------------------
function showLoading(text = "Loading…") {
  document.getElementById("loading-text").textContent = text
  document.getElementById("loading-overlay").classList.add("visible")
}

function hideLoading() {
  document.getElementById("loading-overlay").classList.remove("visible")
}

// --- Escape HTML to prevent XSS ----------------------------------------------
function escHtml(str) {
  if (str == null) return ""
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

// --- Format a date string (YYYY-MM-DD) to a readable form --------------------
function fmtDate(str) {
  if (!str) return "—"
  const [y, m, d] = str.split("-")
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec"
  ]
  return `${parseInt(d)} ${months[parseInt(m) - 1]} ${y}`
}

// --- Today as YYYY-MM-DD (UTC) -----------------------------------------------
function today() {
  return new Date().toISOString().slice(0, 10)
}

// --- Today as YYYY-MM-DD in the user's LOCAL timezone ------------------------
function localDateString() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

// --- Inline field validation helpers -----------------------------------------
function showFieldError(fieldId, message) {
  const el = document.getElementById(fieldId)
  if (!el) return
  el.classList.add("input-error")
  let hint = el.parentElement.querySelector(".field-error")
  if (!hint) {
    hint = document.createElement("p")
    hint.className = "field-error"
    el.parentElement.appendChild(hint)
  }
  hint.textContent = message
  el.addEventListener("input", () => clearFieldError(fieldId), { once: true })
}

function clearFieldError(fieldId) {
  const el = document.getElementById(fieldId)
  if (!el) return
  el.classList.remove("input-error")
  const hint = el.parentElement.querySelector(".field-error")
  if (hint) hint.remove()
}

// --- Badge HTML for status values --------------------------------------------
function statusBadge(status) {
  const map = {
    Pending: "badge-pending",
    "In Progress": "badge-in-progress",
    Completed: "badge-completed",
    "Not Started": "badge-not-started",
    Learning: "badge-learning",
    Practiced: "badge-practiced",
    Attempted: "badge-attempted",
    Solved: "badge-solved"
  }
  const cls = map[status] || "badge-not-started"
  return `<span class="badge ${cls}">${escHtml(status)}</span>`
}

function difficultyBadge(d) {
  const map = { Easy: "badge-easy", Medium: "badge-medium", Hard: "badge-hard" }
  return `<span class="badge ${map[d] || ""}">${escHtml(d)}</span>`
}

function typeBadge(t) {
  const map = { LLD: "badge-lld", HLD: "badge-hld" }
  return `<span class="badge ${map[t] || "badge-category"}">${escHtml(t)}</span>`
}

function categoryBadge(c) {
  return `<span class="badge badge-category">${escHtml(c)}</span>`
}

// --- Action buttons for tables -----------------------------------------------
function actionBtns(editFn, deleteFn) {
  return `
    <div class="actions-cell">
      <button class="btn btn-icon" onclick="${editFn}" title="Edit">✏️</button>
      <button class="btn btn-icon btn-danger" onclick="${deleteFn}" title="Delete">🗑️</button>
    </div>`
}

// --- Render an empty-state row ------------------------------------------------
function emptyRow(colspan, message = "No records found.") {
  return `<tr><td colspan="${colspan}">
    <div class="empty-state">
      <div class="empty-icon">📭</div>
      <p>${escHtml(message)}</p>
    </div>
  </td></tr>`
}

/* =============================================================================
   3. OFFLINE DETECTION
   ============================================================================= */

function updateOnlineStatus() {
  const banner = document.getElementById("offline-banner")
  if (navigator.onLine) {
    banner.classList.remove("visible")
  } else {
    banner.classList.add("visible")
  }
}

window.addEventListener("online", updateOnlineStatus)
window.addEventListener("offline", updateOnlineStatus)
updateOnlineStatus()

/* =============================================================================
   4. AUTHENTICATION
   ============================================================================= */

// --- Auth tab switching -------------------------------------------------------
document.querySelectorAll(".auth-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    const target = tab.dataset.tab
    document.querySelectorAll(".auth-tab").forEach((t) => {
      t.classList.toggle("active", t.dataset.tab === target)
      t.setAttribute("aria-selected", t.dataset.tab === target)
    })
    document.querySelectorAll(".auth-form-panel").forEach((p) => {
      p.classList.toggle("active", p.id === `panel-${target}`)
    })
    clearAuthMessages()
  })
})

function clearAuthMessages() {
  ;["login-message", "signup-message"].forEach((id) => {
    const el = document.getElementById(id)
    el.className = "auth-message"
    el.textContent = ""
  })
}

function showAuthMessage(id, message, type) {
  const el = document.getElementById(id)
  el.className = `auth-message ${type}`
  el.textContent = message
}

// --- Login -------------------------------------------------------------------
document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault()
  const email = document.getElementById("login-email").value.trim()
  const password = document.getElementById("login-password").value

  if (!email || !password) {
    showAuthMessage(
      "login-message",
      "Please enter your email and password.",
      "error"
    )
    return
  }

  const btn = document.getElementById("login-btn")
  btn.disabled = true
  btn.textContent = "Logging in…"

  const { error } = await db.auth.signInWithPassword({ email, password })

  btn.disabled = false
  btn.textContent = "Log In"

  if (error) {
    showAuthMessage("login-message", error.message, "error")
  }
  // On success, the onAuthStateChange listener below will show the app
})

// --- Signup ------------------------------------------------------------------
document.getElementById("signup-form").addEventListener("submit", async (e) => {
  e.preventDefault()
  const email = document.getElementById("signup-email").value.trim()
  const password = document.getElementById("signup-password").value
  const confirm = document.getElementById("signup-confirm").value

  if (!email || !password || !confirm) {
    showAuthMessage("signup-message", "Please fill in all fields.", "error")
    return
  }
  if (password.length < 6) {
    showAuthMessage(
      "signup-message",
      "Password must be at least 6 characters.",
      "error"
    )
    return
  }
  if (password !== confirm) {
    showAuthMessage("signup-message", "Passwords do not match.", "error")
    return
  }

  const btn = document.getElementById("signup-btn")
  btn.disabled = true
  btn.textContent = "Creating account…"

  const { error } = await db.auth.signUp({ email, password })

  btn.disabled = false
  btn.textContent = "Create Account"

  if (error) {
    showAuthMessage("signup-message", error.message, "error")
  } else {
    showAuthMessage(
      "signup-message",
      "Account created! Check your email to confirm, then log in.",
      "success"
    )
  }
})

// --- Logout ------------------------------------------------------------------
document.getElementById("logout-btn").addEventListener("click", async () => {
  await db.auth.signOut()
})

// --- Auth state listener (single source of truth for showing/hiding app) -----
db.auth.onAuthStateChange(async (event, session) => {
  if (session && session.user) {
    state.user = session.user
    await bootApp()
  } else {
    state.user = null
    showAuthScreen()
  }
})

function showAuthScreen() {
  document.getElementById("auth-screen").style.display = "flex"
  document.getElementById("app").style.display = "none"
  // Clear sensitive form fields
  document.getElementById("login-password").value = ""
  document.getElementById("signup-password").value = ""
  document.getElementById("signup-confirm").value = ""
  clearAuthMessages()
}

async function bootApp() {
  document.getElementById("auth-screen").style.display = "none"
  document.getElementById("app").style.display = "flex"

  // Show user info in sidebar
  const email = state.user.email || ""
  document.getElementById("user-email").textContent = email
  document.getElementById("user-avatar").textContent = email
    .charAt(0)
    .toUpperCase()

  // Load all data for the first page
  showLoading("Loading your data…")
  try {
    await Promise.all([
      loadDailyTasks(),
      loadDsaProblems(),
      loadSdTopics(),
      loadBeTopics(),
      loadRoadmap()
    ])
  } finally {
    hideLoading()
  }

  navigateTo("dashboard")
}

/* =============================================================================
   5. NAVIGATION
   ============================================================================= */

const PAGE_TITLES = {
  dashboard: "Dashboard",
  daily: "Daily Tracker",
  dsa: "DSA Problems",
  sysdesign: "System Design",
  backend: "Backend & AI",
  roadmap: "Monthly Roadmap",
  backup: "Backup & Restore"
}

function navigateTo(pageId) {
  state.currentPage = pageId

  // Update sidebar active state
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.classList.toggle("active", item.dataset.page === pageId)
  })

  // Show correct page section
  document.querySelectorAll(".page").forEach((p) => {
    p.classList.toggle("active", p.id === `page-${pageId}`)
  })

  // Update mobile title
  document.getElementById("mobile-page-title").textContent =
    PAGE_TITLES[pageId] || pageId

  // Close mobile sidebar if open
  closeMobileSidebar()

  // Render the page
  if (pageId === "dashboard") renderDashboard()
  if (pageId === "daily") renderDailyTable()
  if (pageId === "dsa") renderDsaPage()
  if (pageId === "sysdesign") renderSdTable()
  if (pageId === "backend") renderBeTable()
  if (pageId === "roadmap") renderRoadmap()
}

// Sidebar nav clicks
document.querySelectorAll(".nav-item").forEach((item) => {
  item.addEventListener("click", () => navigateTo(item.dataset.page))
})

// Mobile sidebar
const sidebar = document.getElementById("sidebar")
const overlay = document.getElementById("sidebar-overlay")

document.getElementById("mobile-menu-btn").addEventListener("click", () => {
  sidebar.classList.add("open")
  overlay.classList.add("visible")
})

function closeMobileSidebar() {
  sidebar.classList.remove("open")
  overlay.classList.remove("visible")
}

overlay.addEventListener("click", closeMobileSidebar)

/* =============================================================================
   6. DASHBOARD
   ============================================================================= */

// "Add Task" on dashboard routes to daily tracker form
document.getElementById("dash-add-task-btn").addEventListener("click", () => {
  navigateTo("daily")
  openDailyModal(null)
})

function renderDashboard() {
  // Date heading
  const now = new Date()
  const opts = {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric"
  }
  document.getElementById("dashboard-date").textContent =
    "Today is " + now.toLocaleDateString("en-US", opts)

  const todayStr = localDateString()
  const todayTasks = state.dailyTasks.filter((t) => t.task_date === todayStr)

  const total = todayTasks.length
  const done = todayTasks.filter((t) => t.status === "Completed").length
  const pending = todayTasks.filter((t) => t.status === "Pending").length
  const inProgress = todayTasks.filter((t) => t.status === "In Progress").length

  document.getElementById("stat-total").textContent = total
  document.getElementById("stat-done").textContent = done
  document.getElementById("stat-pending").textContent = pending
  document.getElementById("stat-inprogress").textContent = inProgress

  const listEl = document.getElementById("dashboard-task-list")

  if (todayTasks.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📋</div>
        <p>No tasks for today yet. Click "Add Task" to get started.</p>
      </div>`
    return
  }

  listEl.innerHTML = todayTasks
    .map((task) => {
      const isCompleted = task.status === "Completed"
      return `
      <div class="task-item ${isCompleted ? "completed" : ""}" data-id="${escHtml(task.id)}">
        <div class="task-check ${isCompleted ? "checked" : ""}"
             onclick="toggleTaskComplete('${escHtml(task.id)}')"
             role="checkbox" aria-checked="${isCompleted}"
             aria-label="Mark complete" tabindex="0">
          ${isCompleted ? "✓" : ""}
        </div>
        <div class="task-info">
          <div class="task-title">${escHtml(task.title)}</div>
          <div class="task-meta">
            ${categoryBadge(task.category)}
            <span>⏱ ${escHtml(String(task.estimated_min))} min est.</span>
            ${task.actual_min != null ? `<span>✓ ${escHtml(String(task.actual_min))} min actual</span>` : ""}
          </div>
        </div>
        <div class="task-actions">
          ${statusBadge(task.status)}
        </div>
      </div>`
    })
    .join("")
}

// Quick-complete toggle from dashboard
window.toggleTaskComplete = async function (id) {
  const task = state.dailyTasks.find((t) => t.id === id)
  if (!task) return

  const newStatus = task.status === "Completed" ? "Pending" : "Completed"

  const { error } = await db
    .from("daily_tasks")
    .update({ status: newStatus })
    .eq("id", id)
    .eq("user_id", state.user.id)

  if (error) {
    toast("Failed to update task: " + error.message, "error")
    return
  }
  task.status = newStatus
  renderDashboard()
}

/* =============================================================================
   7. DAILY TRACKER
   ============================================================================= */

// --- Load from Supabase -------------------------------------------------------
async function loadDailyTasks() {
  const { data, error } = await db
    .from("daily_tasks")
    .select("*")
    .eq("user_id", state.user.id)
    .order("task_date", { ascending: false })
    .order("created_at", { ascending: false })

  if (error) throw error
  state.dailyTasks = data || []
}

// --- Render table ------------------------------------------------------------
function renderDailyTable() {
  const dateFilter = document.getElementById("daily-filter-date").value
  const categoryFilter = document.getElementById("daily-filter-category").value
  const statusFilter = document.getElementById("daily-filter-status").value

  let tasks = state.dailyTasks
  if (dateFilter) tasks = tasks.filter((t) => t.task_date === dateFilter)
  if (categoryFilter) tasks = tasks.filter((t) => t.category === categoryFilter)
  if (statusFilter) tasks = tasks.filter((t) => t.status === statusFilter)

  const tbody = document.getElementById("daily-tbody")
  if (tasks.length === 0) {
    tbody.innerHTML = emptyRow(
      7,
      "No tasks found. Add one with the button above."
    )
    return
  }

  tbody.innerHTML = tasks
    .map(
      (t) => `
    <tr>
      <td class="title-cell" title="${escHtml(t.title)}">${escHtml(t.title)}</td>
      <td>${categoryBadge(t.category)}</td>
      <td>${escHtml(fmtDate(t.task_date))}</td>
      <td>${escHtml(String(t.estimated_min))}</td>
      <td>${t.actual_min != null ? escHtml(String(t.actual_min)) : "—"}</td>
      <td>${statusBadge(t.status)}</td>
      <td>${actionBtns(
        `window.editDailyTask('${t.id}')`,
        `window.confirmDeleteDailyTask('${t.id}')`
      )}</td>
    </tr>`
    )
    .join("")
}

// Set today's date as default for the date filter on page load
document.getElementById("daily-filter-date").value = localDateString()

// Filter event listeners
;["daily-filter-date", "daily-filter-category", "daily-filter-status"].forEach(
  (id) =>
    document.getElementById(id).addEventListener("change", renderDailyTable)
)

document.getElementById("daily-filter-clear").addEventListener("click", () => {
  document.getElementById("daily-filter-date").value = ""
  document.getElementById("daily-filter-category").value = ""
  document.getElementById("daily-filter-status").value = ""
  renderDailyTable()
})

// --- Open modal for Add / Edit ------------------------------------------------
document
  .getElementById("daily-add-btn")
  .addEventListener("click", () => openDailyModal(null))

function openDailyModal(task) {
  document.getElementById("daily-modal-title").textContent = task
    ? "Edit Task"
    : "Add Task"
  document.getElementById("daily-id").value = task ? task.id : ""
  document.getElementById("daily-title").value = task ? task.title : ""
  document.getElementById("daily-category").value = task ? task.category : ""
  document.getElementById("daily-est").value = task ? task.estimated_min : ""
  document.getElementById("daily-actual").value = task
    ? (task.actual_min ?? "")
    : ""
  document.getElementById("daily-status").value = task ? task.status : "Pending"
  document.getElementById("daily-notes").value = task ? (task.notes ?? "") : ""
  clearFieldError("daily-title")
  clearFieldError("daily-category")
  clearFieldError("daily-est")
  openModal("daily-modal")
  // Focus the first input after the modal opens
  setTimeout(() => document.getElementById("daily-title").focus(), 50)
}

window.editDailyTask = function (id) {
  const task = state.dailyTasks.find((t) => t.id === id)
  if (task) openDailyModal(task)
}

// --- Save (Insert or Update) -------------------------------------------------
document
  .getElementById("daily-save-btn")
  .addEventListener("click", async () => {
    const id = document.getElementById("daily-id").value
    const title = document.getElementById("daily-title").value.trim()
    const category = document.getElementById("daily-category").value
    const est = parseInt(document.getElementById("daily-est").value, 10)
    const actualRaw = document.getElementById("daily-actual").value.trim()
    const actual = actualRaw === "" ? null : parseInt(actualRaw, 10)
    const status = document.getElementById("daily-status").value
    const notes = document.getElementById("daily-notes").value.trim() || null

    // Inline field validation
    let valid = true
    if (!title) {
      showFieldError("daily-title", "Please enter a task title.")
      valid = false
    }
    if (!category) {
      showFieldError("daily-category", "Please select a category.")
      valid = false
    }
    if (!est || est < 1) {
      showFieldError("daily-est", "Enter estimated minutes (at least 1).")
      valid = false
    }
    if (!valid) return

    const btn = document.getElementById("daily-save-btn")
    if (btn.disabled) return
    btn.disabled = true

    const payload = {
      user_id: state.user.id,
      title,
      category,
      estimated_min: est,
      actual_min: actual,
      status,
      notes
    }

    // Only stamp the date when creating — never overwrite original date on edit
    if (!id) payload.task_date = localDateString()

    let error
    if (id) {
      ;({ error } = await db
        .from("daily_tasks")
        .update(payload)
        .eq("id", id)
        .eq("user_id", state.user.id))
      if (!error) {
        const idx = state.dailyTasks.findIndex((t) => t.id === id)
        if (idx !== -1)
          state.dailyTasks[idx] = { ...state.dailyTasks[idx], ...payload }
      }
    } else {
      const { data, error: err } = await db
        .from("daily_tasks")
        .insert(payload)
        .select()
        .single()
      error = err
      if (!error && data) state.dailyTasks.unshift(data)
    }

    btn.disabled = false

    if (error) {
      toast("Save failed: " + error.message, "error")
      return
    }

    toast(id ? "Task updated." : "Task added! 🎉", "success")
    closeModal("daily-modal")
    renderDailyTable()
    if (state.currentPage === "dashboard") renderDashboard()
  })

// --- Delete ------------------------------------------------------------------
window.confirmDeleteDailyTask = function (id) {
  state.pendingDeleteFn = async () => {
    const { error } = await db
      .from("daily_tasks")
      .delete()
      .eq("id", id)
      .eq("user_id", state.user.id)
    if (error) {
      toast("Delete failed: " + error.message, "error")
      return
    }
    state.dailyTasks = state.dailyTasks.filter((t) => t.id !== id)
    toast("Task deleted.", "success")
    renderDailyTable()
    if (state.currentPage === "dashboard") renderDashboard()
  }
  openModal("confirm-modal")
}

/* =============================================================================
   8. DSA PATTERN TRACKER
   ============================================================================= */

// --- State for the pattern navigator -----------------------------------------
// dsaSelection holds what the user has currently open: { pattern, variation }
const dsaSelection = { pattern: null, variation: null }

async function loadDsaProblems() {
  const { data, error } = await db
    .from("dsa_problems")
    .select("*")
    .eq("user_id", state.user.id)
    .order("created_at", { ascending: false })
  if (error) throw error
  state.dsaProblems = data || []
}

// Build the unique pattern → variation tree from state.dsaProblems
function buildPatternTree() {
  const tree = {}
  state.dsaProblems.forEach((p) => {
    const pat = p.pattern || "Uncategorised"
    const vari = p.variation || "General"
    if (!tree[pat]) tree[pat] = new Set()
    tree[pat].add(vari)
  })
  // Convert Sets to sorted arrays
  Object.keys(tree).forEach((k) => {
    tree[k] = [...tree[k]].sort()
  })
  return tree
}

// Render the left-hand pattern / variation nav
function renderPatternNav() {
  const tree = buildPatternTree()
  const container = document.getElementById("dsa-pattern-list")
  const patterns = Object.keys(tree).sort()

  if (patterns.length === 0) {
    container.innerHTML = `
      <div style="padding:16px 12px; color:var(--text-muted); font-size:var(--text-sm);">
        No patterns yet.<br>Click <strong>+ Pattern</strong> to get started.
      </div>`
    return
  }

  container.innerHTML = patterns
    .map((pat) => {
      const isPatternActive = dsaSelection.pattern === pat
      const variations = tree[pat]
      const totalForPattern = state.dsaProblems.filter(
        (p) => (p.pattern || "Uncategorised") === pat
      ).length
      const variationItems = variations
        .map((vari) => {
          const count = state.dsaProblems.filter(
            (p) =>
              (p.pattern || "Uncategorised") === pat &&
              (p.variation || "General") === vari
          ).length
          const isActive = isPatternActive && dsaSelection.variation === vari
          return `
        <div class="dsa-variation-item ${isActive ? "active" : ""}"
             onclick="window.dsaSelectVariation('${escHtml(pat)}','${escHtml(vari)}')">
          <span class="dsa-variation-name">${escHtml(vari)}</span>
          <span class="dsa-variation-count">${count}</span>
        </div>`
        })
        .join("")

      return `
      <div class="dsa-pattern-group ${isPatternActive ? "open" : ""}">
        <div class="dsa-pattern-header" onclick="window.dsaTogglePattern('${escHtml(pat)}')">
          <span class="dsa-pattern-chevron">${isPatternActive ? "▾" : "▸"}</span>
          <span class="dsa-pattern-name">${escHtml(pat)}</span>
          <span class="dsa-pattern-count">${totalForPattern}</span>
          <button class="dsa-add-var-btn btn btn-sm btn-secondary"
                  onclick="event.stopPropagation(); window.dsaOpenAddVariation('${escHtml(pat)}')"
                  title="Add variation">+</button>
        </div>
        <div class="dsa-variation-list ${isPatternActive ? "open" : ""}">
          ${variationItems}
        </div>
      </div>`
    })
    .join("")
}

window.dsaTogglePattern = function (pat) {
  if (dsaSelection.pattern === pat) {
    // Collapse if already open and no variation selected
    if (!dsaSelection.variation) {
      dsaSelection.pattern = null
    }
    // If a variation is selected, just keep it open (clicking the header re-selects the pattern)
  } else {
    dsaSelection.pattern = pat
    dsaSelection.variation = null
    showDsaPrompt()
  }
  renderPatternNav()
}

window.dsaSelectVariation = function (pat, vari) {
  dsaSelection.pattern = pat
  dsaSelection.variation = vari
  renderPatternNav()
  renderDsaQuestions()
}

function showDsaPrompt() {
  document.getElementById("dsa-select-prompt").style.display = "block"
  document.getElementById("dsa-question-view").style.display = "none"
}

// Render the right-hand question list for the current selection
function renderDsaQuestions() {
  if (!dsaSelection.pattern || !dsaSelection.variation) {
    showDsaPrompt()
    return
  }

  document.getElementById("dsa-select-prompt").style.display = "none"
  document.getElementById("dsa-question-view").style.display = "block"

  // Breadcrumb
  document.getElementById("dsa-breadcrumb").textContent =
    `${dsaSelection.pattern}  /  ${dsaSelection.variation}`

  const diffFilter = document.getElementById("dsa-filter-difficulty").value
  const statusFilter = document.getElementById("dsa-filter-status").value
  const confFilter = document.getElementById("dsa-filter-confidence").value

  let questions = state.dsaProblems.filter(
    (p) =>
      (p.pattern || "Uncategorised") === dsaSelection.pattern &&
      (p.variation || "General") === dsaSelection.variation
  )
  if (diffFilter)
    questions = questions.filter((q) => q.difficulty === diffFilter)
  if (statusFilter)
    questions = questions.filter((q) => q.status === statusFilter)
  if (confFilter)
    questions = questions.filter((q) => q.confidence === confFilter)

  document.getElementById("dsa-question-count").textContent =
    `${questions.length} question${questions.length !== 1 ? "s" : ""}`

  const listEl = document.getElementById("dsa-question-list")

  if (questions.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state" style="padding-top:40px;">
        <div class="empty-icon">📝</div>
        <p>No questions here yet. Click <strong>+ Add Question</strong> to add one.</p>
      </div>`
    return
  }

  listEl.innerHTML = questions
    .map((q) => {
      const nameDisplay = q.problem_url
        ? `<a href="${escHtml(q.problem_url)}" target="_blank" rel="noopener" class="dsa-question-link">${escHtml(q.problem_name)}</a>`
        : `<span>${escHtml(q.problem_name)}</span>`

      const platform = q.platform
        ? `<span class="badge badge-category">${escHtml(q.platform)}</span>`
        : ""

      return `
      <div class="dsa-question-card">
        <div class="dsa-question-top">
          <div class="dsa-question-title">${nameDisplay}</div>
          <div class="dsa-question-meta">
            ${platform}
            ${difficultyBadge(q.difficulty)}
            ${statusBadge(q.status)}
            ${confidenceBadge(q.confidence)}
          </div>
        </div>
        ${q.notes ? `<div class="dsa-question-notes">${escHtml(q.notes)}</div>` : ""}
        <div class="dsa-question-actions">
          <button class="btn btn-sm btn-secondary" onclick="window.editDsaProblem('${q.id}')">Edit</button>
          <button class="btn btn-sm btn-danger"    onclick="window.confirmDeleteDsaProblem('${q.id}')">Delete</button>
        </div>
      </div>`
    })
    .join("")
}

// Badge for confidence
function confidenceBadge(c) {
  const map = {
    Low: "badge-hard",
    Medium: "badge-medium",
    High: "badge-solved"
  }
  return `<span class="badge ${map[c] || "badge-category"}">${escHtml(c)}</span>`
}

// Called when the DSA page is opened via nav
function renderDsaPage() {
  renderPatternNav()
  renderDsaQuestions()
}

// Filters
;[
  "dsa-filter-difficulty",
  "dsa-filter-status",
  "dsa-filter-confidence"
].forEach((id) =>
  document.getElementById(id).addEventListener("change", renderDsaQuestions)
)

document.getElementById("dsa-filter-clear").addEventListener("click", () => {
  document.getElementById("dsa-filter-difficulty").value = ""
  document.getElementById("dsa-filter-status").value = ""
  document.getElementById("dsa-filter-confidence").value = ""
  renderDsaQuestions()
})

// --- Add Pattern modal -------------------------------------------------------
document.getElementById("dsa-add-pattern-btn").addEventListener("click", () => {
  document.getElementById("dsa-new-pattern").value = ""
  document.getElementById("dsa-new-variation").value = ""
  openModal("dsa-pattern-modal")
  setTimeout(() => document.getElementById("dsa-new-pattern").focus(), 50)
})

document
  .getElementById("dsa-pattern-save-btn")
  .addEventListener("click", () => {
    const pat = document.getElementById("dsa-new-pattern").value.trim()
    const vari = document.getElementById("dsa-new-variation").value.trim()
    if (!pat || !vari) {
      toast("Please enter both a pattern name and a first variation.", "error")
      return
    }
    // Pattern+variation exist in data only when questions are added.
    // We just select them so the user can immediately add questions.
    dsaSelection.pattern = pat
    dsaSelection.variation = vari
    closeModal("dsa-pattern-modal")
    renderPatternNav()
    renderDsaQuestions()
    // Open the add-question modal straight away so the flow is seamless
    openDsaModal(null)
  })

// --- Add Variation modal -----------------------------------------------------
window.dsaOpenAddVariation = function (pat) {
  document.getElementById("dsa-variation-pattern-display").value = pat
  document.getElementById("dsa-new-variation-name").value = ""
  openModal("dsa-variation-modal")
  setTimeout(
    () => document.getElementById("dsa-new-variation-name").focus(),
    50
  )
}

document
  .getElementById("dsa-variation-save-btn")
  .addEventListener("click", () => {
    const pat = document.getElementById("dsa-variation-pattern-display").value
    const vari = document.getElementById("dsa-new-variation-name").value.trim()
    if (!vari) {
      toast("Please enter a variation name.", "error")
      return
    }
    dsaSelection.pattern = pat
    dsaSelection.variation = vari
    closeModal("dsa-variation-modal")
    renderPatternNav()
    renderDsaQuestions()
    openDsaModal(null)
  })

// --- Add Question button (inside question view) ------------------------------
document
  .getElementById("dsa-add-question-btn")
  .addEventListener("click", () => {
    openDsaModal(null)
  })

// --- Open question modal (add or edit) ---------------------------------------
function openDsaModal(question) {
  document.getElementById("dsa-modal-title").textContent = question
    ? "Edit Question"
    : "Add Question"
  document.getElementById("dsa-id").value = question ? question.id : ""
  document.getElementById("dsa-name").value = question
    ? question.problem_name
    : ""
  document.getElementById("dsa-platform").value = question
    ? (question.platform ?? "")
    : ""
  document.getElementById("dsa-url").value = question
    ? (question.problem_url ?? "")
    : ""
  document.getElementById("dsa-difficulty").value = question
    ? question.difficulty
    : ""
  document.getElementById("dsa-status").value = question
    ? question.status
    : "Not Started"
  document.getElementById("dsa-confidence").value = question
    ? (question.confidence ?? "Low")
    : "Low"
  document.getElementById("dsa-notes").value = question
    ? (question.notes ?? "")
    : ""

  // Always reflect the current selection (edit preserves its own pattern/variation)
  const pat = question
    ? question.pattern || dsaSelection.pattern || ""
    : dsaSelection.pattern || ""
  const vari = question
    ? question.variation || dsaSelection.variation || ""
    : dsaSelection.variation || ""
  document.getElementById("dsa-pattern-display").value = pat
  document.getElementById("dsa-variation-display").value = vari

  openModal("dsa-modal")
  setTimeout(() => document.getElementById("dsa-name").focus(), 50)
}

window.editDsaProblem = function (id) {
  const q = state.dsaProblems.find((x) => x.id === id)
  if (q) openDsaModal(q)
}

// --- Save question -----------------------------------------------------------
document.getElementById("dsa-save-btn").addEventListener("click", async () => {
  const id = document.getElementById("dsa-id").value
  const name = document.getElementById("dsa-name").value.trim()
  const platform = document.getElementById("dsa-platform").value || null
  const url = document.getElementById("dsa-url").value.trim() || null
  const difficulty = document.getElementById("dsa-difficulty").value
  const status = document.getElementById("dsa-status").value
  const confidence = document.getElementById("dsa-confidence").value
  const notes = document.getElementById("dsa-notes").value.trim() || null
  const pattern = document.getElementById("dsa-pattern-display").value
  const variation = document.getElementById("dsa-variation-display").value

  if (!name) {
    toast("Question name is required.", "error")
    return
  }
  if (!difficulty) {
    toast("Please select a difficulty.", "error")
    return
  }

  const btn = document.getElementById("dsa-save-btn")
  if (btn.disabled) return
  btn.disabled = true

  const payload = {
    user_id: state.user.id,
    problem_name: name,
    platform,
    problem_url: url,
    pattern,
    variation,
    difficulty,
    status,
    confidence,
    notes
  }

  let error
  if (id) {
    ;({ error } = await db
      .from("dsa_problems")
      .update(payload)
      .eq("id", id)
      .eq("user_id", state.user.id))
    if (!error) {
      const idx = state.dsaProblems.findIndex((x) => x.id === id)
      if (idx !== -1)
        state.dsaProblems[idx] = { ...state.dsaProblems[idx], ...payload }
    }
  } else {
    const { data, error: err } = await db
      .from("dsa_problems")
      .insert(payload)
      .select()
      .single()
    error = err
    if (!error && data) state.dsaProblems.unshift(data)
  }

  btn.disabled = false

  if (error) {
    toast("Save failed: " + error.message, "error")
    return
  }

  toast(id ? "Question updated." : "Question added! 🎉", "success")
  closeModal("dsa-modal")
  renderPatternNav()
  renderDsaQuestions()
})

// --- Delete question ----------------------------------------------------------
window.confirmDeleteDsaProblem = function (id) {
  state.pendingDeleteFn = async () => {
    const { error } = await db
      .from("dsa_problems")
      .delete()
      .eq("id", id)
      .eq("user_id", state.user.id)
    if (error) {
      toast("Delete failed: " + error.message, "error")
      return
    }
    state.dsaProblems = state.dsaProblems.filter((x) => x.id !== id)
    toast("Question deleted.", "success")
    renderPatternNav()
    renderDsaQuestions()
  }
  openModal("confirm-modal")
}

/* =============================================================================
   9. SYSTEM DESIGN TRACKER
   ============================================================================= */

async function loadSdTopics() {
  const { data, error } = await db
    .from("system_design_topics")
    .select("*")
    .eq("user_id", state.user.id)
    .order("created_at", { ascending: false })
  if (error) throw error
  state.sdTopics = data || []
}

function renderSdTable() {
  const typeFilter = document.getElementById("sd-filter-type").value
  const statusFilter = document.getElementById("sd-filter-status").value

  let topics = state.sdTopics
  if (typeFilter) topics = topics.filter((t) => t.type === typeFilter)
  if (statusFilter) topics = topics.filter((t) => t.status === statusFilter)

  const tbody = document.getElementById("sd-tbody")
  if (topics.length === 0) {
    tbody.innerHTML = emptyRow(
      6,
      "No topics found. Add one with the button above."
    )
    return
  }

  tbody.innerHTML = topics
    .map(
      (t) => `
    <tr>
      <td class="title-cell" title="${escHtml(t.topic_name)}">${escHtml(t.topic_name)}</td>
      <td>${typeBadge(t.type)}</td>
      <td>${escHtml(fmtDate(t.topic_date))}</td>
      <td>${statusBadge(t.status)}</td>
      <td class="title-cell" title="${escHtml(t.notes || "")}">${escHtml(t.notes || "—")}</td>
      <td>${actionBtns(
        `window.editSdTopic('${t.id}')`,
        `window.confirmDeleteSdTopic('${t.id}')`
      )}</td>
    </tr>`
    )
    .join("")
}

;["sd-filter-type", "sd-filter-status"].forEach((id) =>
  document.getElementById(id).addEventListener("change", renderSdTable)
)

document.getElementById("sd-filter-clear").addEventListener("click", () => {
  document.getElementById("sd-filter-type").value = ""
  document.getElementById("sd-filter-status").value = ""
  renderSdTable()
})

document
  .getElementById("sd-add-btn")
  .addEventListener("click", () => openSdModal(null))

function openSdModal(topic) {
  document.getElementById("sd-modal-title").textContent = topic
    ? "Edit Topic"
    : "Add Topic"
  document.getElementById("sd-id").value = topic ? topic.id : ""
  document.getElementById("sd-name").value = topic ? topic.topic_name : ""
  document.getElementById("sd-type").value = topic ? topic.type : ""
  document.getElementById("sd-date").value = topic
    ? (topic.topic_date ?? today())
    : today()
  document.getElementById("sd-status").value = topic
    ? topic.status
    : "Not Started"
  document.getElementById("sd-notes").value = topic ? (topic.notes ?? "") : ""
  openModal("sd-modal")
}

window.editSdTopic = function (id) {
  const t = state.sdTopics.find((x) => x.id === id)
  if (t) openSdModal(t)
}

document.getElementById("sd-save-btn").addEventListener("click", async () => {
  const id = document.getElementById("sd-id").value
  const name = document.getElementById("sd-name").value.trim()
  const type = document.getElementById("sd-type").value
  const date = document.getElementById("sd-date").value || null
  const status = document.getElementById("sd-status").value
  const notes = document.getElementById("sd-notes").value.trim() || null

  if (!name || !type) {
    toast("Please fill in all required fields.", "error")
    return
  }

  const payload = {
    user_id: state.user.id,
    topic_name: name,
    type,
    topic_date: date,
    status,
    notes
  }

  const btn = document.getElementById("sd-save-btn")
  btn.disabled = true

  let error
  if (id) {
    ;({ error } = await db
      .from("system_design_topics")
      .update(payload)
      .eq("id", id)
      .eq("user_id", state.user.id))
    if (!error) {
      const idx = state.sdTopics.findIndex((x) => x.id === id)
      if (idx !== -1)
        state.sdTopics[idx] = { ...state.sdTopics[idx], ...payload }
      toast("Topic updated.", "success")
    }
  } else {
    const { data, error: err } = await db
      .from("system_design_topics")
      .insert(payload)
      .select()
      .single()
    error = err
    if (!error && data) {
      state.sdTopics.unshift(data)
      toast("Topic added.", "success")
    }
  }

  btn.disabled = false
  if (error) {
    toast("Save failed: " + error.message, "error")
    return
  }
  closeModal("sd-modal")
  renderSdTable()
})

window.confirmDeleteSdTopic = function (id) {
  state.pendingDeleteFn = async () => {
    const { error } = await db
      .from("system_design_topics")
      .delete()
      .eq("id", id)
      .eq("user_id", state.user.id)
    if (error) {
      toast("Delete failed: " + error.message, "error")
      return
    }
    state.sdTopics = state.sdTopics.filter((x) => x.id !== id)
    toast("Topic deleted.", "success")
    renderSdTable()
  }
  openModal("confirm-modal")
}

/* =============================================================================
   10. BACKEND & AI TRACKER
   ============================================================================= */

async function loadBeTopics() {
  const { data, error } = await db
    .from("backend_topics")
    .select("*")
    .eq("user_id", state.user.id)
    .order("created_at", { ascending: false })
  if (error) throw error
  state.beTopics = data || []
}

function renderBeTable() {
  const categoryFilter = document.getElementById("be-filter-category").value
  const statusFilter = document.getElementById("be-filter-status").value

  let topics = state.beTopics
  if (categoryFilter)
    topics = topics.filter((t) => t.category === categoryFilter)
  if (statusFilter) topics = topics.filter((t) => t.status === statusFilter)

  const tbody = document.getElementById("be-tbody")
  if (topics.length === 0) {
    tbody.innerHTML = emptyRow(
      5,
      "No topics found. Add one with the button above."
    )
    return
  }

  tbody.innerHTML = topics
    .map(
      (t) => `
    <tr>
      <td class="title-cell" title="${escHtml(t.topic_name)}">${escHtml(t.topic_name)}</td>
      <td>${categoryBadge(t.category)}</td>
      <td>${statusBadge(t.status)}</td>
      <td class="title-cell" title="${escHtml(t.notes || "")}">${escHtml(t.notes || "—")}</td>
      <td>${actionBtns(
        `window.editBeTopic('${t.id}')`,
        `window.confirmDeleteBeTopic('${t.id}')`
      )}</td>
    </tr>`
    )
    .join("")
}

;["be-filter-category", "be-filter-status"].forEach((id) =>
  document.getElementById(id).addEventListener("change", renderBeTable)
)

document.getElementById("be-filter-clear").addEventListener("click", () => {
  document.getElementById("be-filter-category").value = ""
  document.getElementById("be-filter-status").value = ""
  renderBeTable()
})

document
  .getElementById("be-add-btn")
  .addEventListener("click", () => openBeModal(null))

function openBeModal(topic) {
  document.getElementById("be-modal-title").textContent = topic
    ? "Edit Topic"
    : "Add Topic"
  document.getElementById("be-id").value = topic ? topic.id : ""
  document.getElementById("be-name").value = topic ? topic.topic_name : ""
  document.getElementById("be-category").value = topic ? topic.category : ""
  document.getElementById("be-status").value = topic
    ? topic.status
    : "Not Started"
  document.getElementById("be-notes").value = topic ? (topic.notes ?? "") : ""
  openModal("be-modal")
}

window.editBeTopic = function (id) {
  const t = state.beTopics.find((x) => x.id === id)
  if (t) openBeModal(t)
}

document.getElementById("be-save-btn").addEventListener("click", async () => {
  const id = document.getElementById("be-id").value
  const name = document.getElementById("be-name").value.trim()
  const category = document.getElementById("be-category").value
  const status = document.getElementById("be-status").value
  const notes = document.getElementById("be-notes").value.trim() || null

  if (!name || !category) {
    toast("Please fill in all required fields.", "error")
    return
  }

  const payload = {
    user_id: state.user.id,
    topic_name: name,
    category,
    status,
    notes
  }

  const btn = document.getElementById("be-save-btn")
  btn.disabled = true

  let error
  if (id) {
    ;({ error } = await db
      .from("backend_topics")
      .update(payload)
      .eq("id", id)
      .eq("user_id", state.user.id))
    if (!error) {
      const idx = state.beTopics.findIndex((x) => x.id === id)
      if (idx !== -1)
        state.beTopics[idx] = { ...state.beTopics[idx], ...payload }
      toast("Topic updated.", "success")
    }
  } else {
    const { data, error: err } = await db
      .from("backend_topics")
      .insert(payload)
      .select()
      .single()
    error = err
    if (!error && data) {
      state.beTopics.unshift(data)
      toast("Topic added.", "success")
    }
  }

  btn.disabled = false
  if (error) {
    toast("Save failed: " + error.message, "error")
    return
  }
  closeModal("be-modal")
  renderBeTable()
})

window.confirmDeleteBeTopic = function (id) {
  state.pendingDeleteFn = async () => {
    const { error } = await db
      .from("backend_topics")
      .delete()
      .eq("id", id)
      .eq("user_id", state.user.id)
    if (error) {
      toast("Delete failed: " + error.message, "error")
      return
    }
    state.beTopics = state.beTopics.filter((x) => x.id !== id)
    toast("Topic deleted.", "success")
    renderBeTable()
  }
  openModal("confirm-modal")
}

/* =============================================================================
   11. MONTHLY ROADMAP
   ============================================================================= */

// Default roadmap data seeded on first login
const DEFAULT_ROADMAP = [
  {
    month_number: 1,
    month_label: "January",
    goals:
      "Advanced Java fundamentals, DSA fundamentals (arrays, strings, linked lists), LLD basics (SOLID principles, design patterns)."
  },
  {
    month_number: 2,
    month_label: "February",
    goals:
      "Continue Advanced Java (concurrency, generics, streams), DSA (trees, graphs basics), LLD (class design practice)."
  },
  {
    month_number: 3,
    month_label: "March",
    goals:
      "Spring Boot (REST APIs, Spring MVC, project setup), Spring Security basics, JPA & Hibernate fundamentals."
  },
  {
    month_number: 4,
    month_label: "April",
    goals:
      "Spring Boot deep dive, Spring Security (JWT auth), advanced JPA & Hibernate, advanced LLD (design patterns in practice)."
  },
  {
    month_number: 5,
    month_label: "May",
    goals:
      "Microservices architecture, Kafka (producers, consumers, topics), Redis (caching, data structures), HLD basics."
  },
  {
    month_number: 6,
    month_label: "June",
    goals:
      "Advanced HLD (design interviews: URL shortener, Twitter, Netflix), Microservices patterns (Saga, CQRS, API Gateway)."
  },
  {
    month_number: 7,
    month_label: "July",
    goals:
      "Docker (images, containers, Compose), AWS (EC2, S3, RDS, IAM), CI/CD pipelines (GitHub Actions)."
  },
  {
    month_number: 8,
    month_label: "August",
    goals:
      "AI Engineering fundamentals, RAG (Retrieval-Augmented Generation) — build a simple RAG app."
  },
  {
    month_number: 9,
    month_label: "September",
    goals:
      "Agentic AI concepts, DSA revision (medium/hard problems on LeetCode), mock coding sessions."
  },
  {
    month_number: 10,
    month_label: "October",
    goals:
      "Build 2 portfolio projects (full-stack with Java/Spring Boot or AI-enhanced), publish to GitHub."
  },
  {
    month_number: 11,
    month_label: "November",
    goals:
      "Mock interviews (coding + system design), resume polish, LinkedIn profile update."
  },
  {
    month_number: 12,
    month_label: "December",
    goals:
      "Company-specific preparation, targeted LeetCode problem sets, final interview rounds."
  }
]

async function loadRoadmap() {
  const { data, error } = await db
    .from("monthly_roadmap")
    .select("*")
    .eq("user_id", state.user.id)
    .order("month_number")
  if (error) throw error

  if (!data || data.length === 0) {
    // Seed default roadmap on first use
    await seedDefaultRoadmap()
  } else {
    state.roadmap = data
  }
}

async function seedDefaultRoadmap() {
  const rows = DEFAULT_ROADMAP.map((m) => ({
    ...m,
    user_id: state.user.id,
    status: "Not Started",
    notes: null
  }))

  const { data, error } = await db.from("monthly_roadmap").insert(rows).select()

  if (error) {
    // Non-fatal: show empty roadmap
    console.error("Could not seed roadmap:", error.message)
    state.roadmap = []
  } else {
    state.roadmap = data || []
  }
}

function renderRoadmap() {
  const grid = document.getElementById("roadmap-grid")
  if (state.roadmap.length === 0) {
    grid.innerHTML = `<div class="empty-state"><div class="empty-icon">🗺️</div><p>Roadmap data unavailable.</p></div>`
    return
  }

  const statusClass = {
    "Not Started": "status-not-started",
    "In Progress": "status-in-progress",
    Completed: "status-completed"
  }

  grid.innerHTML = state.roadmap
    .map(
      (m) => `
    <div class="roadmap-card ${statusClass[m.status] || ""}">
      <div class="roadmap-month">Month ${escHtml(String(m.month_number))}</div>
      <div class="roadmap-title">${escHtml(m.month_label)}</div>
      <div class="roadmap-goals">${escHtml(m.goals)}</div>
      ${m.notes ? `<div class="roadmap-goals text-muted text-sm">${escHtml(m.notes)}</div>` : ""}
      <div class="roadmap-footer">
        ${statusBadge(m.status)}
        <div style="display:flex;gap:8px;">
          <button class="btn btn-sm btn-secondary" onclick="window.editRoadmapMonth('${m.id}')">Edit</button>
        </div>
      </div>
    </div>`
    )
    .join("")
}

window.editRoadmapMonth = function (id) {
  const m = state.roadmap.find((x) => x.id === id)
  if (!m) return
  document.getElementById("roadmap-id").value = m.id
  document.getElementById("roadmap-month-number").value = m.month_number
  document.getElementById("roadmap-label").value = m.month_label
  document.getElementById("roadmap-goals").value = m.goals
  document.getElementById("roadmap-status").value = m.status
  document.getElementById("roadmap-notes").value = m.notes || ""
  document.getElementById("roadmap-modal-title").textContent =
    `Edit — Month ${m.month_number}: ${m.month_label}`
  openModal("roadmap-modal")
}

document
  .getElementById("roadmap-save-btn")
  .addEventListener("click", async () => {
    const id = document.getElementById("roadmap-id").value
    const goals = document.getElementById("roadmap-goals").value.trim()
    const status = document.getElementById("roadmap-status").value
    const notes = document.getElementById("roadmap-notes").value.trim() || null

    if (!goals) {
      toast("Goals cannot be empty.", "error")
      return
    }

    const btn = document.getElementById("roadmap-save-btn")
    btn.disabled = true

    const { error } = await db
      .from("monthly_roadmap")
      .update({ goals, status, notes })
      .eq("id", id)
      .eq("user_id", state.user.id)

    btn.disabled = false

    if (error) {
      toast("Save failed: " + error.message, "error")
      return
    }

    const idx = state.roadmap.findIndex((x) => x.id === id)
    if (idx !== -1) Object.assign(state.roadmap[idx], { goals, status, notes })

    toast("Roadmap updated.", "success")
    closeModal("roadmap-modal")
    renderRoadmap()
  })

/* =============================================================================
   12. BACKUP & RESTORE
   ============================================================================= */

// --- Export ------------------------------------------------------------------
document.getElementById("export-btn").addEventListener("click", async () => {
  showLoading("Preparing export…")
  try {
    // Re-fetch fresh data for the export
    const [t, d, s, b, r] = await Promise.all([
      db.from("daily_tasks").select("*").eq("user_id", state.user.id),
      db.from("dsa_problems").select("*").eq("user_id", state.user.id),
      db.from("system_design_topics").select("*").eq("user_id", state.user.id),
      db.from("backend_topics").select("*").eq("user_id", state.user.id),
      db.from("monthly_roadmap").select("*").eq("user_id", state.user.id)
    ])

    if (t.error || d.error || s.error || b.error || r.error) {
      throw new Error("Failed to fetch data for export.")
    }

    const exportObj = {
      export_version: 1,
      exported_at: new Date().toISOString(),
      user_id: state.user.id,
      data: {
        daily_tasks: t.data || [],
        dsa_problems: d.data || [],
        system_design_topics: s.data || [],
        backend_topics: b.data || [],
        monthly_roadmap: r.data || []
      }
    }

    const blob = new Blob([JSON.stringify(exportObj, null, 2)], {
      type: "application/json"
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `learning-tracker-backup-${today()}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast("Backup downloaded.", "success")
  } catch (err) {
    toast(err.message, "error")
  } finally {
    hideLoading()
  }
})

// --- Import ------------------------------------------------------------------
document.getElementById("import-trigger-btn").addEventListener("click", () => {
  document.getElementById("import-file-input").click()
})

document.getElementById("import-file-input").addEventListener("change", (e) => {
  const file = e.target.files[0]
  if (!file) return

  const reader = new FileReader()
  reader.onload = (ev) => {
    try {
      const parsed = JSON.parse(ev.target.result)
      validateAndPreviewImport(parsed)
    } catch {
      toast("Invalid JSON file. Please choose a valid backup file.", "error")
    }
    // Reset input so the same file can be re-selected
    e.target.value = ""
  }
  reader.readAsText(file)
})

function validateAndPreviewImport(parsed) {
  // Structural validation
  if (!parsed || typeof parsed !== "object") {
    toast("Import failed: file is not a valid backup.", "error")
    return
  }
  if (parsed.export_version !== 1) {
    toast("Import failed: unrecognised backup version.", "error")
    return
  }
  if (!parsed.data || typeof parsed.data !== "object") {
    toast("Import failed: backup data is missing.", "error")
    return
  }

  const tables = [
    "daily_tasks",
    "dsa_problems",
    "system_design_topics",
    "backend_topics",
    "monthly_roadmap"
  ]
  for (const tbl of tables) {
    if (!Array.isArray(parsed.data[tbl])) {
      toast(`Import failed: missing table "${tbl}" in backup.`, "error")
      return
    }
  }

  // Count records
  const counts = {}
  tables.forEach((tbl) => {
    counts[tbl] = parsed.data[tbl].length
  })

  // Check for overlap with existing IDs
  const allExistingIds = new Set([
    ...state.dailyTasks.map((x) => x.id),
    ...state.dsaProblems.map((x) => x.id),
    ...state.sdTopics.map((x) => x.id),
    ...state.beTopics.map((x) => x.id),
    ...state.roadmap.map((x) => x.id)
  ])
  let overlapCount = 0
  tables.forEach((tbl) => {
    parsed.data[tbl].forEach((row) => {
      if (allExistingIds.has(row.id)) overlapCount++
    })
  })

  state.importData = parsed

  const previewCard = document.getElementById("import-preview-card")
  const previewBody = document.getElementById("import-preview-body")

  previewBody.innerHTML = `
    <p class="text-sm text-muted mb-4">Exported on: <strong>${escHtml(parsed.exported_at || "unknown")}</strong></p>
    <table class="data-table" style="margin-bottom:16px;">
      <thead><tr><th>Table</th><th>Records in file</th></tr></thead>
      <tbody>
        ${tables.map((tbl) => `<tr><td>${escHtml(tbl)}</td><td>${counts[tbl]}</td></tr>`).join("")}
      </tbody>
    </table>
    ${
      overlapCount > 0
        ? `<p class="text-sm" style="color:var(--warning);">
           ⚠️ <strong>${overlapCount} record(s)</strong> in this file already exist in your database.
           Confirming will <strong>upsert</strong> (overwrite) those records.
         </p>`
        : `<p class="text-sm text-success">✓ No conflicts with existing records.</p>`
    }`

  previewCard.style.display = "block"
  previewCard.scrollIntoView({ behavior: "smooth", block: "nearest" })
}

document.getElementById("import-cancel-btn").addEventListener("click", () => {
  state.importData = null
  document.getElementById("import-preview-card").style.display = "none"
})

document
  .getElementById("import-confirm-btn")
  .addEventListener("click", async () => {
    if (!state.importData) return

    showLoading("Importing data…")
    const btn = document.getElementById("import-confirm-btn")
    btn.disabled = true

    try {
      const { data: d } = state.importData
      const uid = state.user.id

      // Stamp each row with the current user's id before upserting
      const stamp = (rows) => rows.map((r) => ({ ...r, user_id: uid }))

      const results = await Promise.all([
        db
          .from("daily_tasks")
          .upsert(stamp(d.daily_tasks), { onConflict: "id" }),
        db
          .from("dsa_problems")
          .upsert(stamp(d.dsa_problems), { onConflict: "id" }),
        db
          .from("system_design_topics")
          .upsert(stamp(d.system_design_topics), { onConflict: "id" }),
        db
          .from("backend_topics")
          .upsert(stamp(d.backend_topics), { onConflict: "id" }),
        db
          .from("monthly_roadmap")
          .upsert(stamp(d.monthly_roadmap), { onConflict: "id" })
      ])

      const failed = results.filter((r) => r.error)
      if (failed.length > 0) {
        throw new Error(failed.map((r) => r.error.message).join("; "))
      }

      // Reload all state from Supabase
      await Promise.all([
        loadDailyTasks(),
        loadDsaProblems(),
        loadSdTopics(),
        loadBeTopics(),
        loadRoadmap()
      ])

      toast("Import successful! All data has been updated.", "success")
      state.importData = null
      document.getElementById("import-preview-card").style.display = "none"
    } catch (err) {
      toast("Import failed: " + err.message, "error")
    } finally {
      btn.disabled = false
      hideLoading()
    }
  })

/* =============================================================================
   13. MODAL MANAGEMENT
   ============================================================================= */

function openModal(id) {
  const el = document.getElementById(id)
  if (el) el.classList.add("open")
}

function closeModal(id) {
  const el = document.getElementById(id)
  if (el) el.classList.remove("open")
}

// Close buttons: data-close="modal-id"
document.querySelectorAll("[data-close]").forEach((btn) => {
  btn.addEventListener("click", () => closeModal(btn.dataset.close))
})

// Click outside modal to close
document.querySelectorAll(".modal-overlay").forEach((overlay) => {
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeModal(overlay.id)
  })
})

// Keyboard: Escape closes any open modal; Enter submits the daily task form
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    document
      .querySelectorAll(".modal-overlay.open")
      .forEach((m) => closeModal(m.id))
  }
  if (e.key === "Enter" && !e.shiftKey) {
    const modal = document.getElementById("daily-modal")
    if (modal && modal.classList.contains("open")) {
      const active = document.activeElement
      // Don't intercept Enter inside a textarea
      if (active && active.tagName === "TEXTAREA") return
      e.preventDefault()
      document.getElementById("daily-save-btn").click()
    }
  }
})

// Confirm delete
document
  .getElementById("confirm-delete-btn")
  .addEventListener("click", async () => {
    closeModal("confirm-modal")
    if (state.pendingDeleteFn) {
      await state.pendingDeleteFn()
      state.pendingDeleteFn = null
    }
  })

/* =============================================================================
   14. PWA — SERVICE WORKER REGISTRATION
   ============================================================================= */

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./service-worker.js")
      .then((reg) =>
        console.log("Service worker registered, scope:", reg.scope)
      )
      .catch((err) => console.warn("Service worker registration failed:", err))
  })
}

/* =============================================================================
   15. BOOT
   The auth listener fires automatically on page load if a session already
   exists (e.g. the user refreshed the page). No explicit call needed here.
   ============================================================================= */
