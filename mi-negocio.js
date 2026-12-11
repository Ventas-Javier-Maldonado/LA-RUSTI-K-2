/* LA RUSTI-K BURGER 2 - ACCESO TEMPORAL SIN SERVICIOS EXTERNOS */
(function () {
  "use strict";

  const loginScreen = document.getElementById("loginScreen");
  const workspace = document.getElementById("workspace");
  const loginForm = document.getElementById("loginForm");
  const loginMessage = document.getElementById("loginMessage");
  const previewButton = document.getElementById("previewButton");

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
    document.getElementById("userEmail").textContent = "Vista de prueba";
    document.getElementById("userRole").textContent = "Modo visual · sin cuenta activa";
    document.getElementById("businessName").textContent = "LA RUSTI-K BURGER 2";
    showView("home");
  }

  function showView(view) {
    document.querySelectorAll(".view").forEach(function (section) {
      section.hidden = true;
    });

    const names = {
      home: ["Mi negocio", "homeView"],
      cash: ["Caja", "cashView"],
      sales: ["Ventas", "placeholderView"],
      orders: ["Pedidos y mesas", "placeholderView"],
      inventory: ["Inventario", "placeholderView"],
      team: ["Personal", "placeholderView"]
    };

    const item = names[view] || names.home;
    const target = document.getElementById(item[1]);
    target.hidden = false;
    document.getElementById("pageTitle").textContent = item[0];

    if (view !== "home" && view !== "cash") {
      const icons = { sales: "↗", orders: "▤", inventory: "▦", team: "♙" };
      document.getElementById("placeholderTitle").textContent = item[0];
      document.getElementById("placeholderIcon").textContent = icons[view] || "•";
    }

    document.querySelectorAll(".sidebar [data-view]").forEach(function (button) {
      button.classList.toggle("active", button.getAttribute("data-view") === view);
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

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

  loginForm.addEventListener("submit", function (event) {
    event.preventDefault();
    showMessage("El inicio de sesión está pendiente de configurar. No se valida ni almacena ninguna contraseña en esta versión.", "error");
  });

  previewButton.addEventListener("click", showPreview);

  document.querySelectorAll("[data-view]").forEach(function (button) {
    button.addEventListener("click", function () {
      showView(button.getAttribute("data-view"));
    });
  });

  document.getElementById("logoutButton").addEventListener("click", function () {
    showLogin();
    showMessage("Saliste de la vista de prueba.", "ok");
  });

  showLogin();
})();
