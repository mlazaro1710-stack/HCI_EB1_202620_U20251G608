document.addEventListener("DOMContentLoaded", () => {
  /* =========================================
     0. Menú móvil y Sistema de Notificaciones Push
     ========================================= */
  const menuToggle = document.querySelector(".menu-toggle");
  const navMenu = document.getElementById("nav-menu");

  const closeMenu = () => {
    navMenu.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
  };

  menuToggle.addEventListener("click", () => {
    const isOpen = navMenu.classList.toggle("is-open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
  });

  navMenu.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));

  const pushContainer = document.getElementById("push-container");

  function showPushNotification(title, message, options = {}) {
    const { isError = false, actionLabel = null, onAction = null, duration = 5000 } = options;

    // Evita duplicar la misma advertencia visible simultáneamente
    const existing = Array.from(pushContainer.querySelectorAll(".push-toast-msg")).find(
      (el) => el.textContent === message
    );
    if (existing) return;

    const toast = document.createElement("div");
    toast.className = `push-toast ${isError ? "push-error" : ""}`;
    toast.setAttribute("role", isError ? "alert" : "status");

    toast.innerHTML = `
      <div>
        <div class="push-toast-title">${title}</div>
        <div class="push-toast-msg">${message}</div>
      </div>
      <div class="push-actions">
        ${actionLabel ? `<button type="button" class="push-undo-btn">${actionLabel}</button>` : ""}
        <button type="button" class="push-close" aria-label="Cerrar aviso">&times;</button>
      </div>
    `;

    const closeToast = () => {
      if (toast.parentElement) toast.remove();
    };

    toast.querySelector(".push-close").addEventListener("click", closeToast);
    if (actionLabel && onAction) {
      toast.querySelector(".push-undo-btn").addEventListener("click", () => {
        onAction();
        closeToast();
      });
    }

    pushContainer.appendChild(toast);
    setTimeout(closeToast, duration);
  }

  /* =========================================
     1. Modal del Chatbot (Botón Rojo con Estrella Blanca)
     ========================================= */
  const chatbotModal = document.getElementById("chatbot-modal");
  const btnCloseChatbot = document.getElementById("btn-close-chatbot");
  const chatbotButtons = document.querySelectorAll(".btn-chatbot");
  let lastFocusedTrigger = null;

  function openChatbotModal(trigger) {
    lastFocusedTrigger = trigger;
    chatbotModal.classList.remove("hidden");
    btnCloseChatbot.focus();
  }

  function closeChatbotModal() {
    chatbotModal.classList.add("hidden");
    if (lastFocusedTrigger) lastFocusedTrigger.focus();
  }

  chatbotButtons.forEach((btn) => {
    btn.addEventListener("click", () => openChatbotModal(btn));
  });

  btnCloseChatbot.addEventListener("click", closeChatbotModal);
  chatbotModal.addEventListener("click", (e) => {
    if (e.target === chatbotModal) closeChatbotModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!chatbotModal.classList.contains("hidden")) {
        closeChatbotModal();
      } else if (navMenu.classList.contains("is-open")) {
        closeMenu();
        menuToggle.focus();
      }
    }
  });

  /* =========================================
     2. Pestañas de Perfiles
     ========================================= */
  const roleTabs = document.querySelectorAll(".role-tab");
  const rolePanels = document.querySelectorAll('[role="tabpanel"]');

  roleTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      roleTabs.forEach((t) => {
        t.classList.remove("is-active");
        t.setAttribute("aria-selected", "false");
      });
      rolePanels.forEach((panel) => {
        panel.hidden = true;
      });

      tab.classList.add("is-active");
      tab.setAttribute("aria-selected", "true");
      document.getElementById(tab.dataset.target).hidden = false;
    });
  });

  /* =========================================
     3. MÓDULO PACIENTES (Clínicas cercanas)
     ========================================= */
  const clinicsData = [
    {
      id: 1,
      name: "Clínica San Gabriel",
      hours: "Lun - Dom: 07:00 - 22:00",
      address: "Av. La Marina 2955, San Miguel",
      distance: "0.8 km",
      phone: "(01) 614-2222",
      open: true,
      specialty: "Urgencias, Medicina General, Pediatría",
      x: 34,
      y: 42,
    },
    {
      id: 2,
      name: "Centro Médico Vida Activa",
      hours: "Lun - Sáb: 08:00 - 20:00",
      address: "Av. Universitaria 1420, Pueblo Libre",
      distance: "1.4 km",
      phone: "(01) 463-8810",
      open: true,
      specialty: "Cardiología, Laboratorio, Traumatología",
      x: 68,
      y: 35,
    },
    {
      id: 3,
      name: "Policlínico Salud Norte",
      hours: "Lun - Vie: 08:00 - 18:00",
      address: "Jr. Libertad 540, Magdalena",
      distance: "2.1 km",
      phone: "(01) 552-1940",
      open: false,
      specialty: "Dermatología, Odontología, Nutrición",
      x: 60,
      y: 74,
    },
  ];

  let selectedPatientClinicId = clinicsData[0].id;
  let patientDebounce = null;
  const patientSearchForm = document.getElementById("patient-search-form");
  const patientSearch = document.getElementById("patient-search");
  const patientOpenOnly = document.getElementById("patient-open-only");
  const patientMapPins = document.getElementById("patient-map-pins");
  const patientEmpty = document.getElementById("patient-empty");
  const patientCard = document.getElementById("patient-clinic-card");
  const patientSettingsPanel = document.getElementById("patient-settings-panel");

  function renderPatientClinicCard(clinic) {
    if (!clinic) {
      patientCard.hidden = true;
      return;
    }
    patientCard.hidden = false;
    document.getElementById("p-clinic-name").textContent = clinic.name;
    document.getElementById("p-clinic-hours").textContent = `🕒 ${clinic.hours}`;
    document.getElementById("p-clinic-address").textContent = `📍 ${clinic.address} (a ${clinic.distance})`;

    const statusPill = document.getElementById("p-clinic-status");
    statusPill.textContent = clinic.open ? "Abierto ahora" : "Cerrado";
    statusPill.className = `status-pill ${clinic.open ? "status-open" : "status-closed"}`;
  }

  function renderPatientMap(notifyOnEmpty = false) {
    const query = patientSearch.value.trim().toLowerCase();
    const onlyOpen = patientOpenOnly.checked;

    const filtered = clinicsData.filter((c) => {
      const matchesText =
        c.name.toLowerCase().includes(query) ||
        c.address.toLowerCase().includes(query) ||
        c.specialty.toLowerCase().includes(query);
      const matchesOpen = !onlyOpen || c.open;
      return matchesText && matchesOpen;
    });

    patientMapPins.innerHTML = "";

    if (filtered.length === 0) {
      patientEmpty.hidden = false;
      renderPatientClinicCard(null);
      if (notifyOnEmpty && query) {
        showPushNotification(
          "Clínica no encontrada",
          "La clínica buscada no existe. Por favor, busca otra clínica.",
          { isError: true }
        );
      }
      return;
    }

    patientEmpty.hidden = true;
    if (!filtered.some((c) => c.id === selectedPatientClinicId)) {
      selectedPatientClinicId = filtered[0].id;
    }

    filtered.forEach((clinic) => {
      const pin = document.createElement("button");
      pin.type = "button";
      pin.className = `map-pin ${clinic.id === selectedPatientClinicId ? "is-selected" : ""}`;
      pin.style.left = `${clinic.x}%`;
      pin.style.top = `${clinic.y}%`;
      pin.innerHTML = `🏥 <span>${clinic.name}</span>`;
      pin.setAttribute("aria-pressed", String(clinic.id === selectedPatientClinicId));
      pin.addEventListener("click", () => {
        selectedPatientClinicId = clinic.id;
        renderPatientMap(false);
      });
      patientMapPins.appendChild(pin);
    });

    renderPatientClinicCard(filtered.find((c) => c.id === selectedPatientClinicId));
  }

  patientSearchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    clearTimeout(patientDebounce);
    renderPatientMap(true);
  });

  patientSearch.addEventListener("input", () => {
    renderPatientMap(false);
    clearTimeout(patientDebounce);
    if (patientSearch.value.trim()) {
      patientDebounce = setTimeout(() => renderPatientMap(true), 650);
    }
  });

  patientOpenOnly.addEventListener("change", () => renderPatientMap(false));
  document.getElementById("patient-settings-btn").addEventListener("click", () => {
    patientSettingsPanel.hidden = !patientSettingsPanel.hidden;
  });

  const resetPatientView = () => {
    patientSearch.value = "";
    patientOpenOnly.checked = false;
    selectedPatientClinicId = clinicsData[0].id;
    renderPatientMap(false);
  };

  document.getElementById("patient-home-btn").addEventListener("click", () => {
    resetPatientView();
    showPushNotification("Vista restablecida", "Se muestran todas las clínicas cercanas.");
  });
  document.getElementById("patient-reset-filter").addEventListener("click", resetPatientView);
  document.getElementById("patient-locate-btn").addEventListener("click", () => {
    selectedPatientClinicId = clinicsData[0].id;
    renderPatientMap(false);
    showPushNotification("Ubicación actualizada", "La clínica más cercana está a 0.8 km.");
  });
  document.getElementById("p-route-btn").addEventListener("click", () => {
    const clinic = clinicsData.find((c) => c.id === selectedPatientClinicId);
    if (clinic) showPushNotification("Ruta lista", `Cómo llegar a ${clinic.name} (${clinic.distance}).`);
  });
  document.getElementById("p-call-btn").addEventListener("click", () => {
    const clinic = clinicsData.find((c) => c.id === selectedPatientClinicId);
    if (clinic) showPushNotification("Contacto directo", `Teléfono de ${clinic.name}: ${clinic.phone}`);
  });

  /* =========================================
     4. MÓDULO MÉDICOS (Clínicas asignadas y mapa)
     ========================================= */
  const doctorAssignedClinics = [
    {
      id: "m1",
      name: "Clínica San Gabriel",
      hours: "Turno Mañana: Lun, Mié y Vie (08:00 - 14:00)",
      address: "Av. La Marina 2955, San Miguel",
      x: 32,
      y: 48,
    },
    {
      id: "m2",
      name: "Centro Médico Vida Activa",
      hours: "Turno Tarde: Mar y Jue (15:00 - 20:00)",
      address: "Av. Universitaria 1420, Pueblo Libre",
      x: 68,
      y: 38,
    },
    {
      id: "m3",
      name: "Policlínico Salud Norte",
      hours: "Guardia Sábados: 09:00 - 13:00",
      address: "Jr. Libertad 540, Magdalena",
      x: 54,
      y: 66,
    },
  ];

  let selectedDoctorClinicId = doctorAssignedClinics[0].id;
  let doctorDebounce = null;
  const doctorSearchForm = document.getElementById("doctor-search-form");
  const doctorSearch = document.getElementById("doctor-search");
  const doctorListEl = document.getElementById("doctor-clinics-list");
  const doctorEmpty = document.getElementById("doctor-empty");
  const doctorPinContainer = document.getElementById("doctor-map-pin-container");

  function renderDoctorModule(notifyOnEmpty = false) {
    const query = doctorSearch.value.trim().toLowerCase();
    const filtered = doctorAssignedClinics.filter(
      (c) =>
        c.name.toLowerCase().includes(query) ||
        c.address.toLowerCase().includes(query) ||
        c.hours.toLowerCase().includes(query)
    );

    doctorListEl.innerHTML = "";
    doctorPinContainer.innerHTML = "";

    if (filtered.length === 0) {
      doctorEmpty.hidden = false;
      document.getElementById("d-selected-name").textContent = "Sin clínica seleccionada";
      document.getElementById("d-selected-address").textContent = "Busca otra clínica asignada";
      if (notifyOnEmpty && query) {
        showPushNotification(
          "Clínica no encontrada",
          "La clínica asignada que buscas no existe. Por favor, busca otra.",
          { isError: true }
        );
      }
      return;
    }

    doctorEmpty.hidden = true;
    if (!filtered.some((c) => c.id === selectedDoctorClinicId)) {
      selectedDoctorClinicId = filtered[0].id;
    }

    filtered.forEach((clinic) => {
      const isSelected = clinic.id === selectedDoctorClinicId;
      const li = document.createElement("li");
      li.innerHTML = `
        <button type="button" class="assigned-clinic-btn ${isSelected ? "is-selected" : ""}" aria-pressed="${isSelected}">
          <div class="assigned-clinic-main">
            <span class="clinic-avatar" aria-hidden="true">🏥</span>
            <div class="assigned-clinic-text">
              <strong>${clinic.name}</strong>
              <span>🕒 ${clinic.hours}</span>
              <span>📍 ${clinic.address}</span>
            </div>
          </div>
          <span aria-hidden="true">${isSelected ? "📍" : "➡️"}</span>
        </button>
      `;

      li.querySelector("button").addEventListener("click", () => {
        selectedDoctorClinicId = clinic.id;
        renderDoctorModule(false);
      });
      doctorListEl.appendChild(li);
    });

    const active = filtered.find((c) => c.id === selectedDoctorClinicId);
    const pin = document.createElement("div");
    pin.className = "map-pin is-selected";
    pin.style.left = `${active.x}%`;
    pin.style.top = `${active.y}%`;
    pin.innerHTML = `🏥 <span>${active.name}</span>`;
    doctorPinContainer.appendChild(pin);

    document.getElementById("d-selected-name").textContent = active.name;
    document.getElementById("d-selected-address").textContent = active.address;
  }

  doctorSearchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    clearTimeout(doctorDebounce);
    renderDoctorModule(true);
  });

  doctorSearch.addEventListener("input", () => {
    renderDoctorModule(false);
    clearTimeout(doctorDebounce);
    if (doctorSearch.value.trim()) {
      doctorDebounce = setTimeout(() => renderDoctorModule(true), 650);
    }
  });

  const resetDoctorView = () => {
    doctorSearch.value = "";
    selectedDoctorClinicId = doctorAssignedClinics[0].id;
    renderDoctorModule(false);
  };

  document.getElementById("doctor-home-btn").addEventListener("click", () => {
    resetDoctorView();
    showPushNotification("Lista restablecida", "Se muestran todas tus clínicas asignadas.");
  });
  document.getElementById("doctor-reset-filter").addEventListener("click", resetDoctorView);
  document.getElementById("doctor-settings-btn").addEventListener("click", () => {
    showPushNotification("Resumen semanal", `Tienes ${doctorAssignedClinics.length} clínicas asignadas esta semana.`);
  });

  /* =========================================
     5. MÓDULO CLÍNICAS (Médicos y pacientes asignados)
     ========================================= */
  const clinicStaffData = [
    {
      id: "doc-1",
      name: "Dra. Lucía Paredes",
      specialty: "Medicina General",
      initials: "LP",
      patients: [
        { name: "Mateo Quispe", detail: "Control preventivo · 10:30 AM" },
        { name: "Valeria Rojas", detail: "Revisión de análisis · 11:15 AM" },
      ],
    },
    {
      id: "doc-2",
      name: "Dr. Javier Soto",
      specialty: "Cardiología",
      initials: "JS",
      patients: [
        { name: "Elena Morales", detail: "Seguimiento presión arterial · 09:00 AM" },
        { name: "Ricardo Núñez", detail: "Electrocardiograma · 12:00 PM" },
        { name: "Sofía Delgado", detail: "Consulta de control · 04:00 PM" },
      ],
    },
    {
      id: "doc-3",
      name: "Dra. Carmen Vela",
      specialty: "Pediatría",
      initials: "CV",
      patients: [
        { name: "Lucas Herrera", detail: "Control de crecimiento · 03:30 PM" },
      ],
    },
  ];

  const expandedDoctors = new Set(["doc-1"]);
  let clinicDebounce = null;
  const clinicSearchForm = document.getElementById("clinic-search-form");
  const clinicSearch = document.getElementById("clinic-search");
  const accordionContainer = document.getElementById("clinic-doctors-accordion");
  const clinicEmpty = document.getElementById("clinic-empty");

  function renderClinicDirectory(notifyOnEmpty = false) {
    const query = clinicSearch.value.trim().toLowerCase();
    accordionContainer.innerHTML = "";

    const filtered = clinicStaffData.filter((doc) => {
      const matchDoc =
        doc.name.toLowerCase().includes(query) || doc.specialty.toLowerCase().includes(query);
      const matchPatient = doc.patients.some((p) => p.name.toLowerCase().includes(query));
      return matchDoc || matchPatient;
    });

    if (filtered.length === 0) {
      clinicEmpty.hidden = false;
      if (notifyOnEmpty && query) {
        showPushNotification(
          "Sin resultados",
          "El médico o paciente buscado no existe. Por favor, busca otro.",
          { isError: true }
        );
      }
      return;
    }

    clinicEmpty.hidden = true;

    filtered.forEach((doc) => {
      const patientMatches = query
        ? doc.patients.filter((p) => p.name.toLowerCase().includes(query))
        : doc.patients;
      const shouldAutoExpand = Boolean(query && patientMatches.length > 0);
      const isExpanded = shouldAutoExpand || expandedDoctors.has(doc.id);
      const patientsToShow = query && patientMatches.length > 0 ? patientMatches : doc.patients;

      const item = document.createElement("div");
      item.className = "doctor-accordion-item";

      item.innerHTML = `
        <button
          type="button"
          class="doctor-accordion-trigger"
          aria-expanded="${isExpanded}"
          aria-controls="patients-${doc.id}"
        >
          <div class="doctor-summary">
            <span class="person-avatar" aria-hidden="true">${doc.initials}</span>
            <div class="doctor-meta">
              <strong>${doc.name}</strong>
              <span>${doc.specialty}</span>
            </div>
          </div>
          <div class="accordion-right">
            <span class="patient-count-pill">${doc.patients.length} ${doc.patients.length === 1 ? "paciente" : "pacientes"}</span>
            <span class="chevron" aria-hidden="true">▼</span>
          </div>
        </button>
        <ul id="patients-${doc.id}" class="patients-sublist" ${isExpanded ? "" : "hidden"}>
          ${patientsToShow
            .map(
              (p) => `
            <li class="patient-row">
              <div class="patient-info">
                <span class="person-avatar patient-avatar" aria-hidden="true">👤</span>
                <div>
                  <strong>${p.name}</strong>
                  <span>${p.detail}</span>
                </div>
              </div>
              <span class="status-pill status-open">Asignado</span>
            </li>`
            )
            .join("")}
        </ul>
      `;

      item.querySelector(".doctor-accordion-trigger").addEventListener("click", () => {
        if (expandedDoctors.has(doc.id)) {
          expandedDoctors.delete(doc.id);
        } else {
          expandedDoctors.add(doc.id);
        }
        renderClinicDirectory(false);
      });

      accordionContainer.appendChild(item);
    });
  }

  clinicSearchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    clearTimeout(clinicDebounce);
    renderClinicDirectory(true);
  });

  clinicSearch.addEventListener("input", () => {
    renderClinicDirectory(false);
    clearTimeout(clinicDebounce);
    if (clinicSearch.value.trim()) {
      clinicDebounce = setTimeout(() => renderClinicDirectory(true), 650);
    }
  });

  const resetClinicDirectory = () => {
    clinicSearch.value = "";
    expandedDoctors.clear();
    expandedDoctors.add("doc-1");
    renderClinicDirectory(false);
  };

  document.getElementById("clinic-home-btn").addEventListener("click", () => {
    resetClinicDirectory();
    showPushNotification("Directorio restablecido", "Se muestran todos los médicos y sus pacientes.");
  });
  document.getElementById("clinic-reset-filter").addEventListener("click", resetClinicDirectory);
  document.getElementById("clinic-expand-all-btn").addEventListener("click", () => {
    if (expandedDoctors.size === clinicStaffData.length) {
      expandedDoctors.clear();
      showPushNotification("Directorio actualizado", "Todos los médicos fueron contraídos.");
    } else {
      clinicStaffData.forEach((d) => expandedDoctors.add(d.id));
      showPushNotification("Directorio actualizado", "Todos los médicos fueron expandidos.");
    }
    renderClinicDirectory(false);
  });

  /* =========================================
     6. Formulario de Contacto (Usabilidad y Recuperación)
     ========================================= */
  const DRAFT_KEY = "conectasalud_draft_v2";
  const form = document.getElementById("contact-form");
  const errorSummary = document.getElementById("error-summary");
  const errorSummaryList = document.getElementById("error-summary-list");
  const successBox = document.getElementById("form-success");
  const submitBtn = document.getElementById("submit-btn");
  const resetBtn = document.getElementById("reset-btn");
  const newRequestBtn = document.getElementById("new-request-btn");
  const charCount = document.getElementById("char-count");
  const emailSuggestionBox = document.getElementById("email-suggestion");
  let lastClearedSnapshot = null;

  const fields = {
    nombre: document.getElementById("nombre"),
    email: document.getElementById("email"),
    perfil: document.getElementById("perfil"),
    mensaje: document.getElementById("mensaje"),
  };

  const commonDomainTypos = {
    "gmial.com": "gmail.com",
    "gmal.com": "gmail.com",
    "hotmial.com": "hotmail.com",
    "outlok.com": "outlook.com",
    "yaho.com": "yahoo.com",
  };

  const validators = {
    nombre(v) {
      const t = v.trim();
      if (!t) return "Ingresa tu nombre completo.";
      if (t.length < 2) return "El nombre debe tener al menos 2 caracteres.";
      return "";
    },
    email(v) {
      const t = v.trim();
      if (!t) return "Ingresa tu correo electrónico.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t)) {
        return "Usa un formato de correo válido, por ejemplo: nombre@correo.com";
      }
      return "";
    },
    perfil(v) {
      return v ? "" : "Selecciona si eres paciente, médico o clínica.";
    },
    mensaje(v) {
      const t = v.trim();
      if (!t) return "Cuéntanos brevemente qué función te interesa.";
      if (t.length < 10) return `Faltan ${10 - t.length} caracteres para completar el mínimo.`;
      return "";
    },
  };

  function validateField(name) {
    const input = fields[name];
    const errorEl = document.getElementById(`${name}-error`);
    const msg = validators[name](input.value);

    if (msg) {
      input.classList.add("is-invalid");
      input.classList.remove("is-valid");
      input.setAttribute("aria-invalid", "true");
      errorEl.textContent = msg;
      return msg;
    }

    input.classList.remove("is-invalid");
    input.classList.add("is-valid");
    input.removeAttribute("aria-invalid");
    errorEl.textContent = "";
    return "";
  }

  function checkEmailSuggestion() {
    const parts = fields.email.value.trim().split("@");
    if (parts.length !== 2) {
      emailSuggestionBox.hidden = true;
      return;
    }
    const suggestion = commonDomainTypos[parts[1].toLowerCase()];
    if (suggestion) {
      const corrected = `${parts[0]}@${suggestion}`;
      emailSuggestionBox.innerHTML = `
        <span>¿Quisiste decir <strong>${corrected}</strong>?</span>
        <button type="button" class="suggestion-btn">Corregir ahora</button>
      `;
      emailSuggestionBox.hidden = false;
      emailSuggestionBox.querySelector(".suggestion-btn").addEventListener("click", () => {
        fields.email.value = corrected;
        emailSuggestionBox.hidden = true;
        validateField("email");
        saveDraft();
        fields.email.focus();
      });
    } else {
      emailSuggestionBox.hidden = true;
    }
  }

  function updateCharCount() {
    charCount.textContent = `${fields.mensaje.value.length} / 300`;
  }

  function getFormData() {
    return Object.fromEntries(Object.keys(fields).map((k) => [k, fields[k].value]));
  }

  function applyFormData(data) {
    Object.keys(fields).forEach((k) => {
      fields[k].value = data[k] || "";
    });
    updateCharCount();
  }

  function saveDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(getFormData()));
    } catch {}
  }

  function loadDraft() {
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (Object.values(parsed).some((v) => v && v.trim() !== "")) {
        applyFormData(parsed);
        showPushNotification("Borrador recuperado", "Restauramos los datos que estabas escribiendo.");
      }
    } catch {}
  }

  function clearValidationUI() {
    Object.keys(fields).forEach((k) => {
      fields[k].classList.remove("is-invalid", "is-valid");
      fields[k].removeAttribute("aria-invalid");
      document.getElementById(`${k}-error`).textContent = "";
    });
    emailSuggestionBox.hidden = true;
    errorSummary.hidden = true;
  }

  Object.keys(fields).forEach((name) => {
    const input = fields[name];
    input.addEventListener("blur", () => {
      validateField(name);
      if (name === "email") checkEmailSuggestion();
    });
    input.addEventListener("input", () => {
      saveDraft();
      if (name === "mensaje") updateCharCount();
      if (input.classList.contains("is-invalid")) validateField(name);
    });
  });

  resetBtn.addEventListener("click", () => {
    const snapshot = getFormData();
    if (!Object.values(snapshot).some((v) => v.trim() !== "")) return;

    lastClearedSnapshot = snapshot;
    form.reset();
    clearValidationUI();
    updateCharCount();
    localStorage.removeItem(DRAFT_KEY);

    showPushNotification("Formulario limpiado", "Puedes recuperar tus datos si fue un error.", {
      actionLabel: "Deshacer",
      onAction: () => {
        if (lastClearedSnapshot) {
          applyFormData(lastClearedSnapshot);
          saveDraft();
          lastClearedSnapshot = null;
        }
      },
      duration: 7000,
    });
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const errors = [];
    Object.keys(fields).forEach((name) => {
      const msg = validateField(name);
      if (msg) errors.push({ name, msg });
    });

    if (errors.length > 0) {
      errorSummaryList.innerHTML = errors
        .map(({ name, msg }) => `<li><a href="#${name}">${msg}</a></li>`)
        .join("");
      errorSummary.hidden = false;
      errorSummary.focus();
      return;
    }

    errorSummary.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = "Enviando...";

    setTimeout(() => {
      submitBtn.disabled = false;
      submitBtn.textContent = "Solicitar acceso";
      form.hidden = true;
      successBox.hidden = false;
      successBox.focus();
      localStorage.removeItem(DRAFT_KEY);
    }, 700);
  });

  newRequestBtn.addEventListener("click", () => {
    form.reset();
    clearValidationUI();
    updateCharCount();
    successBox.hidden = true;
    form.hidden = false;
    fields.nombre.focus();
  });

  // Inicialización
  renderPatientMap(false);
  renderDoctorModule(false);
  renderClinicDirectory(false);
  updateCharCount();
  loadDraft();
});
