/* LA RUSTI-K BURGER 2 - CONTROL DEL NEGOCIO */
(function () {
  "use strict";

  const SUPABASE_URL = "https://ujcdbtxsdqzteterqgzx.supabase.co";
  const SUPABASE_KEY = "sb_publishable_EaTIwSrBCov2hLpj-7uCGA_qD-6tu82";
  const STORAGE_KEY = "rustik-barrio-digital-auth";
  const APP_URL = "https://ventas-javier-maldonado.github.io/LA-RUSTI-K-BURGUER2/mi-negocio.html";
  const INVITE_FLAG = "rustik-burger2-set-password";
  const BUSINESS_ID = "c112d7ca-c4ae-4561-bfbd-dba71adb94fa";

  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: STORAGE_KEY }
  });

  const loginScreen = document.getElementById("loginScreen");
  const workspace = document.getElementById("workspace");
  const loginForm = document.getElementById("loginForm");
  const loginMessage = document.getElementById("loginMessage");
  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");
  const forgotPasswordButton = document.getElementById("forgotPasswordButton");
  const previewButton = document.getElementById("previewButton");
  const recoveryForm = document.getElementById("recoveryForm");
  const newPasswordInput = document.getElementById("newPassword");
  const confirmPasswordInput = document.getElementById("confirmPassword");


  document.querySelectorAll("[data-password-toggle]").forEach(function (toggle) {
    toggle.addEventListener("click", function () {
      const input = document.getElementById(toggle.getAttribute("data-password-toggle"));
      if (!input) return;
      const reveal = input.type === "password";
      input.type = reveal ? "text" : "password";
      toggle.textContent = reveal ? "Ocultar" : "Mostrar";
      toggle.setAttribute("aria-pressed", reveal ? "true" : "false");
    });
  });

  function showMessage(text, type) {
    loginMessage.textContent = text || "";
    loginMessage.className = "feedback" + (type ? " " + type : "");
  }

  function showLogin() {
    workspace.hidden = true;
    loginScreen.hidden = false;
  }

  function showPasswordSetup(message) {
    showLogin();
    loginForm.hidden = true;
    forgotPasswordButton.hidden = true;
    recoveryForm.hidden = false;
    showMessage(message || "Invitación confirmada. Crea tu contraseña.", "ok");
    newPasswordInput.focus();
  }

  function hasInviteInUrl() {
    const query = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const type = query.get("type") || hash.get("type");
    return type === "invite" || type === "recovery";
  }

  function cleanAuthUrl() {
    window.history.replaceState({}, document.title, APP_URL);
  }

  function showPreview() {
    loginScreen.hidden = true;
    workspace.hidden = false;
    document.getElementById("userEmail").textContent = "Vista previa";
    document.getElementById("userRole").textContent = "Solo visual · sin operaciones";
    document.getElementById("businessName").textContent = "LA RUSTI-K BURGER 2";
    document.querySelectorAll(".sidebar [data-view]").forEach(function (button) { button.disabled = true; });
  }
  previewButton.addEventListener("click", showPreview);

  function showWorkspace(member, session) {
    loginScreen.hidden = true;
    workspace.hidden = false;
    document.getElementById("userEmail").textContent = session.user.email || "Cuenta autorizada";
    document.getElementById("userRole").textContent = member.rol || "Usuario del negocio";
    document.getElementById("businessName").textContent = member.nombre_comercial || "LA RUSTI-K BURGER 2";
  }

  async function verifyAccess(session) {
    if (!session || !session.user) { showLogin(); return; }
    showMessage("Contraseña creada. Verificando permisos…", "");
    const result = await client.rpc("bd_mis_negocios");
    if (result.error) {
      showLogin();
      showMessage("La contraseña quedó guardada, pero no se pudieron verificar permisos: " + result.error.message, "error");
      return;
    }
    const memberships = Array.isArray(result.data) ? result.data : [];
    const member = memberships.find(function (item) {
      return String(item.negocio_id || "").trim().toLowerCase() === BUSINESS_ID;
    });
    if (!member) {
      const ids = memberships.map(function (item) {
        return String(item.negocio_id || "sin ID");
      }).join(", ");
      showLogin();
      showMessage(
        "La cuenta inició sesión, pero la consulta no devolvió el ID autorizado de LA RUSTI-K BURGER 2. " +
        (ids ? "IDs recibidos: " + ids : "La consulta no devolvió negocios para esta cuenta.") +
        " No se modificaron permisos.",
        "error"
      );
      return;
    }
    showWorkspace(member, session);
  }

  forgotPasswordButton.addEventListener("click", async function () {
    const email = emailInput.value.trim();
    if (!email) {
      showMessage("Escribe primero el correo de tu cuenta.", "error");
      emailInput.focus();
      return;
    }
    forgotPasswordButton.disabled = true;
    showMessage("Solicitando enlace…", "");
    try {
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: APP_URL });
      if (error) throw error;
      showMessage("Si el correo está registrado, recibirás un enlace para crear una contraseña nueva. Revisa Spam.", "ok");
    } catch (error) {
      showMessage("No se pudo solicitar el enlace: " + error.message, "error");
    } finally {
      forgotPasswordButton.disabled = false;
    }
  });

  recoveryForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const password = newPasswordInput.value;
    if (password.length < 8) { showMessage("La contraseña debe tener al menos 8 caracteres.", "error"); return; }
    if (password !== confirmPasswordInput.value) { showMessage("Las contraseñas no coinciden.", "error"); return; }

    const button = recoveryForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const { data, error } = await client.auth.updateUser({ password: password });
      if (error) throw error;
      sessionStorage.removeItem(INVITE_FLAG);
      recoveryForm.hidden = true;
      loginForm.hidden = false;
      forgotPasswordButton.hidden = false;
      newPasswordInput.value = "";
      confirmPasswordInput.value = "";
      passwordInput.value = "";
      cleanAuthUrl();
      showMessage("Contraseña creada correctamente. Revisando tu acceso…", "ok");
      const current = await client.auth.getSession();
      await verifyAccess(current.data && current.data.session ? current.data.session : null);
    } catch (error) {
      showMessage("No se pudo guardar la contraseña: " + error.message, "error");
    } finally {
      button.disabled = false;
    }
  });

  loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    showMessage("Validando cuenta…", "");
    const { data, error } = await client.auth.signInWithPassword({
      email: emailInput.value.trim(),
      password: passwordInput.value
    });
    if (error) { showMessage("No se pudo iniciar sesión: " + error.message, "error"); return; }
    await verifyAccess(data.session);
  });

  document.getElementById("logoutButton").addEventListener("click", async function () {
    await client.auth.signOut();
    showLogin();
    showMessage("Sesión cerrada.", "ok");
  });

  document.querySelectorAll("[data-view]").forEach(function (button) {
    button.addEventListener("click", function () {
      const view = button.getAttribute("data-view");
      document.querySelectorAll(".view").forEach(function (section) { section.hidden = true; });
      if (view === "home") {
        document.getElementById("homeView").hidden = false;
        document.getElementById("pageTitle").textContent = "Mi negocio";
      } else if (view === "cash") {
        document.getElementById("cashView").hidden = false;
        document.getElementById("pageTitle").textContent = "Caja";
      } else {
        const names = { sales: ["Ventas", "↗"], orders: ["Pedidos y mesas", "▤"], inventory: ["Inventario", "▦"], team: ["Personal", "♙"] };
        const item = names[view] || ["Módulo", "•"];
        document.getElementById("placeholderTitle").textContent = item[0];
        document.getElementById("placeholderIcon").textContent = item[1];
        document.getElementById("placeholderView").hidden = false;
        document.getElementById("pageTitle").textContent = item[0];
      }
      document.querySelectorAll(".sidebar [data-view]").forEach(function (item) {
        item.classList.toggle("active", item.getAttribute("data-view") === view);
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  client.auth.onAuthStateChange(function (event, session) {
    if (event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && hasInviteInUrl())) {
      sessionStorage.setItem(INVITE_FLAG, "1");
      showPasswordSetup(event === "PASSWORD_RECOVERY"
        ? "Enlace confirmado. Crea tu contraseña nueva."
        : "Invitación confirmada. Crea aquí la contraseña de tu cuenta.");
    } else if (event === "SIGNED_OUT") {
      showLogin();
    }
  });

  (async function init() {
    const { data, error } = await client.auth.getSession();
    if (error) { showLogin(); showMessage(error.message, "error"); return; }
    if (hasInviteInUrl() && data.session) {
      sessionStorage.setItem(INVITE_FLAG, "1");
      showPasswordSetup("Invitación confirmada. Crea aquí la contraseña de tu cuenta.");
      return;
    }
    if (sessionStorage.getItem(INVITE_FLAG) === "1" && data.session) {
      showPasswordSetup("Termina la activación creando tu contraseña.");
      return;
    }
    await verifyAccess(data.session);
  })();
})();
