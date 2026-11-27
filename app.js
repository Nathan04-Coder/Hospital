// === TOPIC: JAVASCRIPT BASICS (VARIABLES) ===
// Scope demonstration (example only):
// const hospitalName = "Nath's Hospital"; // Outside functions: global lexical scope.
// function showScope() {
//   let message = hospitalName; // Local: accessible only inside this function.
//   return message;
// }
// console.log(message); // Would fail: a local variable is not accessible here.
// The actual portal uses an IIFE below to keep its variables out of global scope.
// const prevents reassignment; objects/arrays declared with const can still change.
// let is used for values that are reassigned, such as notice and the singleton instance.

/* Nath's Hospital: browser-only patient portal. No network requests or dependencies. */
(() => {
  'use strict';
  // ========================================
  // DOM references and application state
  // ========================================
  const app = document.getElementById('app');
  const modal = document.getElementById('booking');
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const pages = {
    dashboard: 'Dashboard',
    doctors: 'Doctors',
    history: 'Appointment History',
    settings: 'Settings',
  };
  let notice = '';
  // ========================================
  // Storage, dates and shared helpers
  // ========================================
  const escape = (value) =>
    String(value ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  // === TOPIC: FACTORY PATTERN ===
  // Each call creates a fresh doctor object with properties AND a method.
  // An object parameter gives names to the arguments and keeps calls readable.
  function DoctorFactory({ id, name, specialty, days = [], times = [] }) {
    return {
      id,
      name,
      specialty,
      days: [...days],
      times: [...times],
      getInfo() {
        return this.name + ' - ' + this.specialty;
      },
    };
  }

  // === TOPIC: SINGLETON PATTERN ===
  // This IIFE runs once. Its private instance variable survives in a closure.
  // createInstance cannot be called from outside; getInstance is the only entry.
  // Every call returns the SAME repository within this loaded application.
  // Separate browser tabs have separate instances but share localStorage data.
  const HospitalDatabase = (() => {
    let instance;

    function createInstance() {
      function read(key, fallback = []) {
        const raw = localStorage.getItem(key);
        if (raw === null) return fallback;
        const value = JSON.parse(raw);
        if (Array.isArray(fallback) && !Array.isArray(value)) {
          throw new Error('Stored data is invalid.');
        }
        return value;
      }

      function save(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
      }

      function getDoctors() {
        // JSON stores properties, not functions. Re-create each record through
        // the factory when reading so getInfo() also works after a page reload.
        return read('doctors').map((doctor) => DoctorFactory(doctor));
      }

      function addDoctors(newDoctors) {
        const doctors = getDoctors();
        for (const doctor of newDoctors) {
          if (doctors.some((existing) => existing.id === doctor.id)) {
            throw new Error('A doctor with this ID already exists.');
          }
          doctors.push(DoctorFactory(doctor));
        }
        // Persist the entire batch together so initial data is not partially saved.
        save('doctors', doctors);
      }

      function addDoctor(doctor) {
        addDoctors([doctor]);
      }

      return Object.freeze({
        read,
        save,
        getDoctors,
        addDoctor,
        addDoctors,
        has: (key) => localStorage.getItem(key) !== null,
        remove: (key) => localStorage.removeItem(key),
      });
    }

    return Object.freeze({
      getInstance() {
        if (!instance) instance = createInstance();
        return instance;
      },
    });
  })();

  const database = HospitalDatabase.getInstance();
  // database === HospitalDatabase.getInstance() is true.

  // === TOPIC: EXISTING FUNCTIONS & ARRAYS ===
  // Existing patient and appointment functions now use the central repository.
  // find locates one record, filter selects records, and map builds a new array.
  const read = database.read;
  const save = database.save;
  const user = () => read('users').find((u) => u.id === read('currentUser', null));
  const id = () => crypto.randomUUID();
  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const dateObject = (value) => new Date(`${value}T00:00:00`);
  const dateLabel = (value) =>
    dateObject(value).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  const timeLabel = (value) =>
    new Date(`2000-01-01T${value}`).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  const status = (a) =>
    a.status === 'Cancelled'
      ? 'Cancelled'
      : new Date(`${a.date}T${a.time}`) <= new Date()
        ? 'Completed'
        : 'Upcoming';
  const mine = () => read('appointments').filter((a) => a.userId === user()?.id);
  const doctorFor = (a) => database.getDoctors().find((d) => d.id === a.doctorId);
  const message = (text, error = false, target = '#message') => {
    const el = document.querySelector(target);
    if (el) {
      el.textContent = text;
      el.className = `message${error ? ' error' : ''}`;
    }
  };
  const go = (page) => {
    if (location.hash === `#${page}`) render();
    else location.hash = page;
  };
  const brand = '<a class="brand" href="#home">Nath\'s Hospital<small>PATIENT PORTAL</small></a>';
  const field = (name, label, type = 'text', value = '', extra = '') =>
    `<div><label for="${name}">${label}</label><input id="${name}" name="${name}" type="${type}" value="${escape(value)}" ${extra}></div>`;
  const heading = (title, description) =>
    `<header class="page-heading"><h1>${title}</h1><p class="intro">${description}</p></header>`;

  // ========================================
  // Password handling and profile validation
  // ========================================
  // Salted PBKDF2 avoids storing plaintext passwords. Browser storage is still not server authentication.
  async function passwordHash(password, salt) {
    const material = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 100000, hash: 'SHA-256' },
      material,
      256,
    );
    return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  function profileError(data, users, ownId) {
    if (data.name.length < 2 || data.name.length > 100)
      return 'Enter your full name (2–100 characters).';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return 'Enter a valid email address.';
    if (users.some((u) => u.email.toLowerCase() === data.email && u.id !== ownId))
      return 'An account with this email already exists.';
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(data.dob) ||
      !Number.isFinite(+dateObject(data.dob)) ||
      data.dob > today() ||
      data.dob < '1900-01-01'
    )
      return 'Enter a valid date of birth between 1900 and today.';
    return '';
  }
  // ========================================
  // Public pages and authentication
  // ========================================
  function publicPage(content) {
    app.innerHTML = `<header class="public-header">${brand}<span>Care, made simpler.</span></header>${content}<footer class="public-footer">Nath's Hospital · Patient Portal</footer>`;
  }
  function authPage(register) {
    publicPage(`<main id="main" class="auth" tabindex="-1"><a class="button secondary back-home" href="#home">Back to Home</a><p class="eyebrow">${register ? 'New patient' : 'Patient access'}</p>${heading(register ? 'Create your account' : 'Welcome back', register ? 'Register to manage your appointments.' : "Log in to your Nath's Hospital account.")}
      <div id="message" class="message" role="status"></div><form id="auth-form">
      ${register ? field('name', 'Full name', 'text', '', 'required maxlength="100" autocomplete="name"') : ''}
      ${field('email', 'Email address', 'email', '', 'required maxlength="254" autocomplete="email"')}
      ${field('password', 'Password', 'password', '', `required ${register ? 'minlength="8"' : ''} autocomplete="${register ? 'new-password' : 'current-password'}"`)}
      ${register ? '<p class="hint">Use at least 8 characters.</p>' + field('confirm', 'Confirm password', 'password', '', 'required autocomplete="new-password"') + field('dob', 'Date of birth', 'date', '', `required min="1900-01-01" max="${today()}" autocomplete="bday"`) : ''}
      <div class="form-actions"><button type="submit">${register ? 'Register' : 'Log In'}</button></div></form>
      <p class="form-foot">${register ? 'Already registered? <a href="#login">Log in</a>' : 'New to the portal? <a href="#register">Register</a>'}</p>
      <p class="hint">This portal stores your information in this browser only.</p></main>`);
    if (notice) {
      message(notice);
      notice = '';
    }
    document.querySelector('#auth-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector('button');
      button.disabled = true;
      try {
        const data = Object.fromEntries(new FormData(form));
        data.email = data.email.trim().toLowerCase();
        if (register) {
          data.name = data.name.trim();
          const error = profileError(data, read('users'));
          if (error) throw new Error(error);
          if (data.password.length < 8)
            throw new Error('Use a password with at least 8 characters.');
          if (data.password !== data.confirm) throw new Error('Passwords do not match.');
          const salt = id();
          const hash = await passwordHash(data.password, salt);
          const users = read('users');
          const recheck = profileError(data, users);
          if (recheck) throw new Error(recheck);
          users.push({
            id: id(),
            name: data.name,
            email: data.email,
            dob: data.dob,
            salt,
            passwordHash: hash,
          });
          save('users', users);
          notice = 'Account created. You can now log in.';
          go('login');
        } else {
          const found = read('users').find((u) => u.email === data.email);
          if (!found || (await passwordHash(data.password, found.salt)) !== found.passwordHash)
            throw new Error('Email or password is incorrect. Please try again.');
          save('currentUser', found.id);
          go('dashboard');
        }
      } catch (error) {
        message(error.message, true);
      } finally {
        button.disabled = false;
      }
    });
  }
  // ========================================
  // Dashboard and patient page templates
  // ========================================
  function dashboard() {
    const next = mine()
      .filter((a) => status(a) === 'Upcoming')
      .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0];
    return `${heading('Your care, at a glance', "Welcome to Nath's Hospital.")}<div class="dashboard-grid"><section class="panel"><p class="panel-label">Next appointment</p>${next ? `<h2>${escape(doctorFor(next)?.name || 'Doctor unavailable')}</h2><p class="specialty">${escape(doctorFor(next)?.specialty || '')}</p><p>${dateLabel(next.date)} · ${timeLabel(next.time)}</p><a class="button secondary" href="#history">View appointments</a>` : '<h2>No upcoming appointments</h2><p class="muted">When you book a visit, the details will appear here.</p><a class="button" href="#doctors">Find a doctor</a>'}</section><section class="panel"><p class="panel-label">Doctors at Nath’s Hospital</p><h2>Plan your next visit</h2><p class="muted">View our doctors and choose an appointment time that works for you.</p><a class="button secondary" href="#doctors">Browse doctors</a></section></div><p class="support-line">You can review or cancel your upcoming visits in Appointment History.</p>`;
  }
  function doctorsPage() {
    // shell() inserts this container into the existing #app element in index.html.
    return (
      heading('Our doctors', "Book an appointment with a doctor at Nath's Hospital.") +
      '<div id="doctor-list" class="doctor-grid"></div>' +
      `<p class="support-line">All appointments are at Nath's Hospital. Dates and times use your device's local time.</p>`
    );
  }

  function displayDoctors() {
    const container = document.getElementById('doctor-list');
    const doctors = database.getDoctors();
    // DOM creation and textContent display factory properties safely as text.
    container.replaceChildren();
    doctors.forEach((doctor) => {
      const card = document.createElement('article');
      card.className = 'panel doctor-card';
      card.setAttribute('aria-label', doctor.getInfo());

      const name = document.createElement('h2');
      name.textContent = doctor.name;
      const specialty = document.createElement('p');
      specialty.className = 'specialty';
      specialty.textContent = doctor.specialty;

      const schedule = document.createElement('div');
      schedule.className = 'schedule';
      const label = document.createElement('strong');
      label.textContent = 'Available appointments';
      schedule.append(
        label,
        doctor.days.map((day) => days[day]).join(', '),
        document.createElement('br'),
        doctor.times.map(timeLabel).join(' / '),
      );

      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Book Appointment';
      button.dataset.book = doctor.id;
      card.append(name, specialty, schedule, button);
      container.appendChild(card);
    });
  }

  function historyPage() {
    const list = mine().sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));
    return `${heading('Appointment history', 'View your visits and manage upcoming appointments.')}<div id="message" class="message" role="status"></div>${
      list.length
        ? `<div class="table-wrap"><table><caption class="hint">Your appointments at Nath's Hospital</caption><thead><tr><th scope="col">Doctor</th><th scope="col">Date</th><th scope="col">Time</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead><tbody>${list
            .map((a) => {
              const state = status(a);
              return `<tr><td>${escape(doctorFor(a)?.name || 'Doctor unavailable')}</td><td>${dateLabel(a.date)}</td><td>${timeLabel(a.time)}</td><td><span class="status ${state.toLowerCase()}">${state}</span></td><td>${state === 'Upcoming' ? `<button class="secondary" data-cancel="${escape(a.id)}">Cancel</button>` : '—'}</td></tr>`;
            })
            .join('')}</tbody></table></div>`
        : '<section class="panel empty"><h2>No appointments yet</h2><p class="muted">Your booked visits will appear here.</p><a class="button" href="#doctors">Browse doctors</a></section>'
    }`;
  }
  function settingsPage() {
    const u = user();
    return `${heading('Settings', 'Keep your patient profile up to date.')}<div class="settings"><section class="panel"><h2>Profile information</h2><div id="message" class="message" role="status"></div><form id="settings-form"><div class="form-grid">${field('name', 'Full name', 'text', u.name, 'required maxlength="100" autocomplete="name"')}${field('email', 'Email address', 'email', u.email, 'required autocomplete="email"')}${field('dob', 'Date of birth', 'date', u.dob, `required min="1900-01-01" max="${today()}" autocomplete="bday"`)}${field('password', 'New password', 'password', '', 'minlength="8" autocomplete="new-password"')}</div><p class="hint">Leave the password blank to keep your current password. New passwords must have at least 8 characters.</p><div class="form-actions"><button type="submit">Save changes</button></div></form></section><section class="panel"><h2>Delete account</h2><p class="muted">Permanently remove your profile and all your appointments from this browser.</p><button class="danger" id="delete-account">Delete Account</button></section></div>`;
  }
  // ========================================
  // Portal layout and navigation actions
  // ========================================
  function shell(page) {
    const content = {
      dashboard,
      doctors: doctorsPage,
      history: historyPage,
      settings: settingsPage,
    }[page]();
    app.innerHTML = `<div class="shell"><aside class="sidebar">${brand}<p class="nav-label">Your portal</p><nav aria-label="Patient navigation">${Object.entries(
      pages,
    )
      .map(
        ([key, label]) =>
          `<a href="#${key}" ${page === key ? 'aria-current="page"' : ''}>${label}</a>`,
      )
      .join(
        '',
      )}</nav><p class="sidebar-note">Nath's Hospital<br>Patient care, in one place.</p></aside><div><header class="topbar"><span>Patient Portal / ${pages[page]}</span><div class="patient"><span>${escape(user().name)}</span><button class="secondary" id="logout">Log Out</button></div></header><main id="main" class="content" tabindex="-1">${content}</main></div></div>`;
    // Populate cards before attaching the existing booking button handlers.
    if (page === 'doctors') displayDoctors();
    document.querySelector('#logout').onclick = () => {
      database.remove('currentUser');
      go('login');
    };
    document
      .querySelectorAll('[data-book]')
      .forEach((b) => (b.onclick = () => openBooking(b.dataset.book)));
    document.querySelectorAll('[data-cancel]').forEach(
      (b) =>
        (b.onclick = () => {
          if (!confirm('Cancel this appointment?')) return;
          try {
            const all = read('appointments');
            const found = all.find((a) => a.id === b.dataset.cancel && a.userId === user()?.id);
            if (!found || status(found) !== 'Upcoming')
              throw new Error('This appointment can no longer be cancelled.');
            found.status = 'Cancelled';
            save('appointments', all);
            render();
            message('Appointment cancelled.');
          } catch (error) {
            message(error.message, true);
          }
        }),
    );
    if (page === 'settings') bindSettings();
    if (notice) {
      message(notice);
      notice = '';
    }
  }
  // ========================================
  // Profile settings and account deletion
  // ========================================
  function bindSettings() {
    document.querySelector('#settings-form').onsubmit = async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector('button');
      button.disabled = true;
      try {
        const ownId = user()?.id;
        const data = Object.fromEntries(new FormData(form));
        data.name = data.name.trim();
        data.email = data.email.trim().toLowerCase();
        const error = profileError(data, read('users'), ownId);
        if (error) throw new Error(error);
        let credentials = {};
        if (data.password) {
          if (data.password.length < 8)
            throw new Error('Use a password with at least 8 characters.');
          const salt = id();
          credentials = { salt, passwordHash: await passwordHash(data.password, salt) };
        }
        const users = read('users');
        const found = users.find((u) => u.id === ownId);
        if (!found || user()?.id !== ownId) throw new Error('Please log in again.');
        const recheck = profileError(data, users, ownId);
        if (recheck) throw new Error(recheck);
        Object.assign(found, { name: data.name, email: data.email, dob: data.dob }, credentials);
        save('users', users);
        render();
        message('Your profile has been updated.');
      } catch (error) {
        message(error.message, true);
      } finally {
        button.disabled = false;
      }
    };
    document.querySelector('#delete-account').onclick = () => {
      if (
        !confirm(
          'Permanently delete your account and all your appointments? This cannot be undone.',
        )
      )
        return;
      try {
        const ownId = user().id;
        save(
          'appointments',
          read('appointments').filter((a) => a.userId !== ownId),
        );
        save(
          'users',
          read('users').filter((u) => u.id !== ownId),
        );
        database.remove('currentUser');
        notice = 'Your account has been deleted.';
        go('login');
      } catch (error) {
        message('Unable to delete the account. Browser storage may be unavailable.', true);
      }
    };
  }
  // ========================================
  // Appointment availability and booking
  // ========================================
  // Re-check date, schedule and every patient's bookings at the moment of saving.
  function available(d, date, time) {
    return (
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      d.days.includes(dateObject(date).getDay()) &&
      d.times.includes(time) &&
      new Date(`${date}T${time}`) > new Date() &&
      !read('appointments').some(
        (a) =>
          a.doctorId === d.id && a.date === date && a.time === time && a.status !== 'Cancelled',
      )
    );
  }
  function openBooking(doctorId) {
    const d = database.getDoctors().find((d) => d.id === doctorId);
    const ownerId = user()?.id;
    if (!d || !ownerId) return;
    modal.innerHTML = `<p class="eyebrow">New appointment</p><h2 id="booking-title">${escape(d.name)}</h2><p class="specialty">${escape(d.specialty)}</p><p class="muted">${d.days.map((n) => days[n]).join(', ')} · Nath's Hospital</p><form id="booking-form">${field('date', 'Appointment date', 'date', '', `required min="${today()}"`)}<label for="time">Time slot</label><select id="time" name="time" required disabled><option value="">Choose a date first</option></select><p class="hint" id="slot-hint">Times are shown in your device’s local time.</p><div id="booking-message" class="message" role="status"></div><div class="actions form-actions"><button id="confirm-booking" type="submit" disabled>Confirm appointment</button><button class="secondary" type="button" id="close-booking">Cancel</button></div></form>`;
    modal.showModal();
    document.querySelector('#close-booking').onclick = () => modal.close();
    const date = document.querySelector('#date');
    const time = document.querySelector('#time');
    const submit = document.querySelector('#confirm-booking');
    date.onchange = () => {
      const slots = d.times.filter((t) => available(d, date.value, t));
      time.innerHTML =
        '<option value="">Select a time</option>' +
        slots.map((t) => `<option value="${t}">${timeLabel(t)}</option>`).join('');
      time.disabled = !slots.length;
      submit.disabled = true;
      document.querySelector('#slot-hint').textContent = slots.length
        ? 'Select an available time. Times use your device’s local time.'
        : 'No available times on this date. Please choose another date.';
      message('', false, '#booking-message');
    };
    time.onchange = () => {
      submit.disabled = !time.value;
    };
    document.querySelector('#booking-form').onsubmit = async (event) => {
      event.preventDefault();
      submit.disabled = true;
      try {
        const commit = () => {
          if (user()?.id !== ownerId) throw new Error('Your session changed. Please log in again.');
          if (!available(d, date.value, time.value))
            throw new Error('This time is no longer available. Choose another date or time.');
          const all = read('appointments');
          all.push({
            id: id(),
            userId: ownerId,
            doctorId: d.id,
            date: date.value,
            time: time.value,
            status: 'Upcoming',
          });
          save('appointments', all);
        };
        // Web Locks also serialize simultaneous bookings from tabs on the same origin.
        if (navigator.locks) await navigator.locks.request('naths-appointment-booking', commit);
        else commit();
        modal.close();
        notice = 'Appointment confirmed. Your visit details are below.';
        go('history');
      } catch (error) {
        message(error.message, true, '#booking-message');
        submit.disabled = false;
      }
    };
  }
  // ========================================
  // Page routing and rendering
  // ========================================
  function render() {
    try {
      if (modal.open) modal.close();
      let page = location.hash.slice(1) || 'home';
      if (pages[page] && !user()) {
        go('login');
        return;
      }
      if (user() && ['home', 'login', 'register'].includes(page)) {
        go('dashboard');
        return;
      }
      document.title = `${pages[page] || (page === 'register' ? 'Register' : page === 'login' ? 'Log In' : 'Patient Portal')} | Nath's Hospital`;
      if (pages[page]) shell(page);
      else if (page === 'register' || page === 'login') authPage(page === 'register');
      else
        publicPage(
          `<main id="main" class="landing" tabindex="-1"><p class="eyebrow">Welcome to your patient portal</p><h1>Nath's Hospital</h1><p class="intro">Your appointments. Your care.<br>All in one place.</p><div class="actions"><a class="button" href="#register">Register</a><a class="button secondary" href="#login">Log In</a></div><p class="landing-note">Book a visit with your doctor, review your appointments, and keep your patient details up to date.</p></main>`,
        );
    } catch (error) {
      app.innerHTML =
        '<main id="main" class="auth"><h1>Browser storage unavailable</h1><p>Allow local storage and reload to use the portal. If saved data has been edited or corrupted, restore it before continuing.</p></main>';
    }
  }
  // ========================================
  // Initial data and application event listeners
  // ========================================
  try {
    // Seed only a new database: preserve existing doctors and appointment IDs.
    if (!database.has('doctors')) {
      const sampleDoctors = [
        {
          id: 'reyes',
          name: 'Dr. Nathan Reyes',
          specialty: 'Cardiology',
          days: [1, 3, 5],
          times: ['09:00', '10:30', '14:00'],
        },
        {
          id: 'santos',
          name: 'Dr. Maria Santos',
          specialty: 'Pediatrics',
          days: [1, 2, 4],
          times: ['09:30', '11:00', '15:00'],
        },
        {
          id: 'chen',
          name: 'Dr. James Chen',
          specialty: 'Neurology',
          days: [2, 4, 6],
          times: ['10:00', '11:30', '14:30'],
        },
        {
          id: 'khan',
          name: 'Dr. Aisha Khan',
          specialty: 'Dermatology',
          days: [1, 3, 5],
          times: ['10:00', '13:00', '15:30'],
        },
        {
          id: 'patel',
          name: 'Dr. Priya Patel',
          specialty: 'General Medicine',
          days: [1, 2, 3, 4, 5],
          times: ['08:30', '10:00', '13:30', '16:00'],
        },
        {
          id: 'morgan',
          name: 'Dr. Daniel Morgan',
          specialty: 'Orthopedics',
          days: [2, 4, 6],
          times: ['09:00', '11:00', '14:00'],
        },
      ].map((doctor) => DoctorFactory(doctor));
      // Factory objects are pushed into the singleton repository and persisted.
      database.addDoctors(sampleDoctors);
    }
    for (const key of ['users', 'appointments']) if (!database.has(key)) save(key, []);
  } catch (error) {
    /* render() presents a storage error without erasing saved data. */
  }
  document.querySelector('.skip-link').addEventListener('click', (event) => {
    event.preventDefault();
    document.querySelector('#main')?.focus();
  });
  window.addEventListener('hashchange', () => {
    render();
    document.querySelector('#main')?.focus();
  });
  window.addEventListener('storage', (event) => {
    if (
      ['currentUser', 'users', 'appointments', 'doctors'].includes(event.key) ||
      event.key === null
    )
      render();
  });
  render();
})();
