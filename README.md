# 🏥 Nath's Hospital — Patient Portal

A **browser-only patient portal** for Nath's Hospital. Register an account, log in,
browse doctors, book appointments, manage your visit history, and keep your patient
profile up to date — all without a server, build step, or external dependency.

> **Live demo:** https://YOUR-USERNAME.github.io/naths-hospital-portal/
> *(replace with your GitHub Pages URL after enabling Pages)*

---

## ✨ Features

| Area | What it does |
|------|--------------|
| **Authentication** | Register and log in with email + password. Passwords are hashed with salted **PBKDF2** (100,000 iterations, SHA-256). |
| **Doctors** | Six seeded doctors across Cardiology, Pediatrics, Neurology, Dermatology, General Medicine, and Orthopedics. |
| **Booking** | Pick an available date and time; occupied slots are blocked per doctor across all patients. |
| **History** | Upcoming and completed visits, plus cancellation of upcoming appointments. |
| **Profile** | Update name, email, date of birth, and password. Delete your account and all its appointments. |
| **Persistence** | Data is saved in `localStorage` and survives page reloads. |
| **Concurrency** | Booking writes are serialized between tabs with the **Web Locks API** where supported. |
| **Responsive** | Layout adapts from desktop sidebar to mobile top navigation. |
| **Accessibility** | Skip link, focus management, ARIA roles, semantic tables, and a native `<dialog>` for booking. |

---

## 🚀 Getting started

### Option A — Open locally
1. Download the project folder.
2. Open `index.html` in a modern browser (Chrome, Edge, Firefox, Safari).

### Option B — Clone with Git
```bash
git clone https://github.com/YOUR-USERNAME/naths-hospital-portal.git
cd naths-hospital-portal
open index.html      # macOS
start index.html     # Windows
xdg-open index.html  # Linux
```

> No `npm install`, no bundler, no framework. Just HTML, CSS, and vanilla JavaScript.

---

## 🗂️ Project structure

```
naths-hospital-portal/
├── index.html   # Single entry point; mounts the app and the booking dialog
├── app.js       # Routing, auth, validation, booking, and storage logic
├── styles.css   # Theme variables, layout, and responsive rules
├── README.md
└── .gitignore
```

### Inside `app.js`
- **DoctorFactory** — factory pattern producing doctor records with a `getInfo()` method.
- **HospitalDatabase** — singleton repository (IIFE + closure) wrapping all `localStorage` access.
- **Routing** — hash-based views (`#dashboard`, `#doctors`, `#history`, `#settings`, `#login`, `#register`).
- **Password hashing** — PBKDF2 via `crypto.subtle`.
- **Booking** — availability re-checked at commit time; Web Locks serialize cross-tab writes.

---

## 🔐 Storage keys

| Key | Contents |
|-----|----------|
| `users` | Registered patients (with salt + PBKDF2 hash) |
| `currentUser` | ID of the logged-in user |
| `appointments` | All bookings (id, userId, doctorId, date, time, status) |
| `doctors` | Doctor records (seeded on first load) |

To reset the app, clear these keys from your browser's DevTools → Application → Local Storage.

---

## ⚠️ Security notice

This is a **local demonstration**, **not** production-ready authentication or storage
for real medical records. Anyone with access to the browser's storage can read or
alter it. Data is per-browser and does **not** sync across devices. Clearing browser
storage removes everything. Do **not** use this to store actual patient information.

---

## ✅ Verified behaviors

- Registration, login, invalid login
- Booking, occupied-slot exclusion, persistence after reload
- Cancellation, profile/password changes
- Account deletion (removes that user's appointments)

---

## 🛠️ Tech stack

- **HTML5** — semantic markup, native `<dialog>`
- **CSS3** — custom properties, grid, responsive media queries
- **JavaScript (ES2020+)** — IIFE modules, factory + singleton patterns, `crypto.subtle`, `crypto.randomUUID`, Web Locks API

---

## 📄 License

MIT — free to use for learning and coursework. See `LICENSE` if you add one.