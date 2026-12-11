/* LA RUSTI-K BURGER 2 - CONTROL DEL NEGOCIO
   La pantalla permanece bloqueada hasta verificar sesión y membresía.
   Los RPC de Caja se conectarán en la siguiente etapa.
*/
(function () {
  "use strict";

  const SUPABASE_URL = "https://ujcdbtxsdqzteterqgzx.supabase.co";
  const SUPABASE_KEY = "sb_publishable_EaTIwSrBCov2hLpj-7uCGA_qD-6tu82";
  const NEGOCIO_ID = "2a7f4d8a-e433-415f-8fc2-41260e18cce8";
  const STORAGE_KEY = "rustik-barrio-digital-auth";

  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storageKey: STORAGE_KEY
    }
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
  const APP_URL = "https://ventas-javier-maldonado.github.io/LA-RUSTI-K-BURGUER2/mi-negocio.html";

  function showMessage(text, type) {
    loginMessage.textContent = text || "";
    loginMessage.className = "feedback" + (type ? " " + type : "");
  }

  function showLogin() {
    workspace.hidden = true;
    loginScreen.hidden = false;
  }

  function showPreview() {
    loginScreen.hidden = true;
    workspace.hidden = false;
    document.getElementById("userEmail").textContent = "Vista previa";
    document.getElementById("userRole").textContent = "Solo visual · sin operaciones";
    document.getElementById("businessName").textContent = "LA RUSTI-K BURGER 2";
    document.querySelectorAll(".sidebar [data-view]").forEach(function (button) {
      button.disabled = true;
    });
  }

  previewButton.addEventListener("click", showPreview);

  function showWorkspace(member, session) {
    loginScreen.hidden = true;
    workspace.hidden = false;
    document.getElementById("userEmail").textContent =
      session.user.email || "Cuenta autorizada";
    document.getElementById("userRole").textContent =
      member.rol || "Usuario del negocio";
    document.getElementById("businessName").textContent =
      member.nombre_comercial || "LA RUSTI-K BURGER 2";
  }

  async function verifyAccess(session) {
    if (!session || !session.user) {
      showLogin();
      return;
    }

    showMessage("Verificando acceso al negocio…", "");
    const result = await client.rpc("bd_mis_negocios");

    if (result.error) {
      showLogin();
      showMessage("No fue posible verificar tus permisos: " + result.error.message, "error");
      return;
    }

    const memberships = Array.isArray(result.data) ? result.data : [];
    const member = memberships.find(function (item) {
      return item.negocio_id === NEGOCIO_ID;
    });

    if (!member) {
      showLogin();
      showMessage("Esta cuenta no tiene acceso autorizado a LA RUSTI-K BURGER 2.", "error");
      return;
    }

    showWorkspace(member, session);
  }

  forgotPasswordButton.addEventListener("click", async function () {
    const email = emailInput.value.trim();
    if (!email) {
      showMessage("Escribe primero el correo de la cuenta para enviarte el enlace de recuperación.", "error");
      emailInput.focus();
      return;
    }

    forgotPasswordButton.disabled = true;
    showMessage("Solicitando correo de recuperación…", "");
    try {
      const result = await client.auth.resetPasswordForEmail(email, {
        redirectTo: APP_URL
      });
      if (result.error) throw result.error;
      showMessage("Si el correo está registrado, Supabase enviará un enlace para crear una contraseña nueva. Revisa también Spam.", "ok");
    } catch (error) {
      showMessage("No se pudo solicitar la recuperación: " + error.message, "error");
    } finally {
      forgotPasswordButton.disabled = false;
    }
  });

  recoveryForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const password = newPasswordInput.value;
    if (password.length < 8) {
      showMessage("La contraseña debe tener al menos 8 caracteres.", "error");
      return;
    }
    if (password !== confirmPasswordInput.value) {
      showMessage("Las contraseñas no coinciden.", "error");
      return;
    }

    const button = recoveryForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const result = await client.auth.updateUser({ password: password });
      if (result.error) throw result.error;
      await client.auth.signOut();
      recoveryForm.hidden = true;
      loginForm.hidden = false;
      forgotPasswordButton.hidden = false;
      newPasswordInput.value = "";
      confirmPasswordInput.value = "";
      passwordInput.value = "";
      showMessage("Contraseña actualizada. Ya puedes iniciar sesión.", "ok");
    } catch (error) {
      showMessage("No se pudo actualizar la contraseña: " + error.message, "error");
    } finally {
      button.disabled = false;
    }
  });

  loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    showMessage("Validando cuenta…", "");

    const result = await client.auth.signInWithPassword({ email: email, password: password });
    if (result.error) {
      showMessage("No se pudo iniciar sesión: " + result.error.message, "error");
      return;
    }

    await verifyAccess(result.data.session);
  });

  document.getElementById("logoutButton").addEventListener("click", async function () {
    await client.auth.signOut();
    showLogin();
    showMessage("Sesión cerrada.", "ok");
  });

  document.querySelectorAll("[data-view]").forEach(function (button) {
    button.addEventListener("click", function () {
      const view = button.getAttribute("data-view");
      document.querySelectorAll(".view").forEach(function (section) {
        section.hidden = true;
      });

      if (view === "home") {
        document.getElementById("homeView").hidden = false;
        document.getElementById("pageTitle").textContent = "Mi negocio";
      } else if (view === "cash") {
        document.getElementById("cashView").hidden = false;
        document.getElementById("pageTitle").textContent = "Caja";
      } else {
        const names = {
          sales: ["Ventas", "↗"],
          orders: ["Pedidos y mesas", "▤"],
          inventory: ["Inventario", "▦"],
          team: ["Personal", "♙"]
        };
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

  client.auth.getSession().then(function (result) {
    if (result.error) {
      showLogin();
      showMessage(result.error.message, "error");
      return;
    }
    verifyAccess(result.data.session);
  });

  client.auth.onAuthStateChange(function (event, session) {
    if (event === "PASSWORD_RECOVERY") {
      loginForm.hidden = true;
      forgotPasswordButton.hidden = true;
      recoveryForm.hidden = false;
      showMessage("Crea una contraseña nueva para tu cuenta.", "ok");
      newPasswordInput.focus();
      return;
    }
    if (event === "SIGNED_OUT") {
      showLogin();
    }
  });
})();