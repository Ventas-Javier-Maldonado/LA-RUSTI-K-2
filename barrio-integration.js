/* =========================================================
   BARRIO DIGITAL - PANEL DE CONEXION
   Sesion independiente: no altera el acceso local de Rusti-K.
========================================================= */
(function () {
  "use strict";

  if (!window.supabase || !window.supabase.createClient) return;

  const barrio = window.supabase.createClient(
    "https://ujcdbtxsdqzteterqgzx.supabase.co",
    "sb_publishable_EaTIwSrBCov2hLpj-7uCGA_qD-6tu82",
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        storageKey: "rustik-barrio-digital-auth"
      }
    }
  );

  const state = {
    negocios: [],
    negocioId: null
  };

  const css = [
    "#barrioPanel[hidden],#barrioLogin[hidden],#barrioContenido[hidden]{display:none!important}",
    "#barrioPanel{margin-top:22px}",
    "#barrioPanel .barrio-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px}",
    "#barrioPanel .barrio-actions{display:flex;gap:9px;flex-wrap:wrap}",
    "#barrioPanel .barrio-button{background:var(--azul);color:white;border:0;border-radius:9px;padding:10px 14px;font-weight:bold;cursor:pointer}",
    "#barrioPanel .barrio-button.primary{background:var(--amarillo);color:#111}",
    "#barrioPanel .barrio-button.secondary{background:#263746;color:var(--blanco)}",
    "#barrioPanel .barrio-status{padding:12px 14px;border:1px solid var(--linea);border-radius:10px;background:#0d1a24;color:var(--gris);margin:12px 0;line-height:1.5}",
    "#barrioPanel .barrio-status.error{border-color:rgba(217,83,79,.4);color:#ffaaa6}",
    "#barrioPanel .barrio-status.ok{border-color:rgba(54,179,126,.4);color:#8ce2ba}",
    "#barrioPanel .barrio-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:16px 0}",
    "#barrioPanel .barrio-stat{padding:16px;background:#0d1a24;border:1px solid var(--linea);border-radius:12px}",
    "#barrioPanel .barrio-stat strong{display:block;color:var(--amarillo);font-size:24px;margin-bottom:4px}",
    "#barrioPanel .barrio-module{margin-top:18px;padding-top:18px;border-top:1px solid var(--linea)}",
    "#barrioPanel .barrio-module h3{margin:0 0 12px;color:var(--blanco)}",
    "#barrioPanel .barrio-table-wrap{overflow-x:auto;border:1px solid var(--linea);border-radius:10px}",
    "#barrioPanel table{width:100%;border-collapse:collapse;min-width:560px;font-size:13px}",
    "#barrioPanel th,#barrioPanel td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--linea)}",
    "#barrioPanel th{color:var(--amarillo);background:#0d1a24;white-space:nowrap}",
    "#barrioPanel td{color:var(--gris)}",
    "#barrioPanel .barrio-empty{padding:18px;color:var(--gris);text-align:center}",
    "@media(max-width:700px){#barrioPanel .barrio-grid{grid-template-columns:1fr}}"
  ].join("\n");

  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  const admin = document.getElementById("pantallaAdmin");
  const contenedor = admin && admin.querySelector(".contenedor");
  const topbar = admin && admin.querySelector(".topbar-inner");
  if (!contenedor || !topbar) return;

  const nav = topbar.querySelector("div[style*='display:flex']");
  const openButton = document.createElement("button");
  openButton.type = "button";
  openButton.className = "btn-salir";
  openButton.textContent = "BARRIO DIGITAL";
  openButton.id = "btnBarrioDigital";
  if (nav) nav.insertBefore(openButton, nav.firstChild);
  else topbar.appendChild(openButton);

  const panel = document.createElement("section");
  panel.id = "barrioPanel";
  panel.className = "panel";
  panel.hidden = true;
  panel.innerHTML =
    '<div class="barrio-row">' +
      '<div><h2>Conexión Barrio Digital</h2><p class="panel-subtitulo">Catálogos e Inventario vinculados al negocio autorizado.</p></div>' +
      '<div class="barrio-actions">' +
        '<button type="button" class="barrio-button secondary" id="barrioActualizar" hidden>ACTUALIZAR</button>' +
        '<button type="button" class="barrio-button secondary" id="barrioSalir" hidden>CERRAR CONEXIÓN</button>' +
      '</div>' +
    '</div>' +
    '<div id="barrioMensaje" class="barrio-status">Inicia sesión con la cuenta del negocio en Barrio Digital. Esta conexión es independiente del acceso actual de LA RUSTI-K.</div>' +
    '<form id="barrioLogin" style="max-width:480px;">' +
      '<label for="barrioEmail">Correo de Barrio Digital</label><input id="barrioEmail" type="email" autocomplete="username" required>' +
      '<label for="barrioPassword">Contraseña de Barrio Digital</label><input id="barrioPassword" type="password" autocomplete="current-password" required>' +
      '<button type="submit" class="barrio-button primary" style="margin-top:16px;">CONECTAR BARRIO DIGITAL</button>' +
    '</form>' +
    '<div id="barrioContenido" hidden>' +
      '<div style="max-width:480px;"><label for="barrioNegocio">Negocio vinculado</label><select id="barrioNegocio"></select></div>' +
      '<div id="barrioResumen" class="barrio-grid"></div>' +
      '<section class="barrio-module"><h3>Catálogos</h3><div id="barrioCatalogoEstado" class="barrio-status"></div>' +
        '<div class="barrio-table-wrap"><table><thead><tr><th>Producto</th><th>Categoría</th><th>Precio</th><th>Estado</th><th>Publicado</th></tr></thead><tbody id="barrioProductos"></tbody></table></div>' +
      '</section>' +
      '<section class="barrio-module"><h3>Inventario</h3><div id="barrioInventarioEstado" class="barrio-status"></div>' +
        '<div class="barrio-table-wrap"><table><thead><tr><th>Insumo</th><th>Existencia</th><th>Unidad</th><th>Mínimo</th><th>Estado</th></tr></thead><tbody id="barrioInsumos"></tbody></table></div>' +
      '</section>' +
      '<section class="barrio-module"><h3>Movimientos recientes</h3>' +
        '<div class="barrio-table-wrap"><table><thead><tr><th>Fecha</th><th>Insumo</th><th>Movimiento</th><th>Cantidad</th><th>Existencia nueva</th><th>Motivo</th></tr></thead><tbody id="barrioMovimientos"></tbody></table></div>' +
      '</section>' +
    '</div>';
  contenedor.appendChild(panel);

  function el(id) { return document.getElementById(id); }

  function safe(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function money(value) {
    return new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "MXN"
    }).format(Number(value || 0));
  }

  function message(text, type) {
    el("barrioMensaje").className = "barrio-status" + (type ? " " + type : "");
    el("barrioMensaje").textContent = text;
  }

  function moduleMessage(id, text, type) {
    el(id).className = "barrio-status" + (type ? " " + type : "");
    el(id).textContent = text;
  }

  function showLogin() {
    el("barrioLogin").hidden = false;
    el("barrioContenido").hidden = true;
    el("barrioActualizar").hidden = true;
    el("barrioSalir").hidden = true;
  }

  function showContent() {
    el("barrioLogin").hidden = true;
    el("barrioContenido").hidden = false;
    el("barrioActualizar").hidden = false;
    el("barrioSalir").hidden = false;
  }

  async function loadBusinesses() {
    message("Consultando los negocios autorizados...", "");
    const result = await barrio.rpc("bd_mis_negocios");
    if (result.error) throw result.error;

    state.negocios = result.data || [];
    if (!state.negocios.length) {
      el("barrioLogin").hidden = true;
      el("barrioContenido").hidden = true;
      el("barrioActualizar").hidden = true;
      el("barrioSalir").hidden = false;
      message(
        "La cuenta sí fue reconocida por Barrio Digital, pero no tiene un negocio activo vinculado. Rusti-K todavía no está registrado/asignado a este usuario. No se modificó ningún otro negocio ni ningún dato.",
        "error"
      );
      return;
    }

    el("barrioNegocio").innerHTML = state.negocios.map(function (negocio) {
      return '<option value="' + safe(negocio.negocio_id) + '">' +
        safe(negocio.nombre_comercial) + " · " + safe(negocio.rol) +
        "</option>";
    }).join("");

    state.negocioId = state.negocios[0].negocio_id;
    showContent();
    await loadModules();
  }

  async function loadModules() {
    if (!state.negocioId) return;

    el("barrioResumen").innerHTML =
      '<div class="barrio-stat"><strong>…</strong>Productos en catálogo</div>' +
      '<div class="barrio-stat"><strong>…</strong>Categorías</div>' +
      '<div class="barrio-stat"><strong>…</strong>Insumos inventariados</div>' +
      '<div class="barrio-stat"><strong>…</strong>Movimientos recientes</div>';

    const results = await Promise.all([
      barrio.rpc("bd_catalogo_obtener_panel", { p_negocio_id: state.negocioId }),
      barrio.rpc("bd_insumos_listar", { p_negocio_id: state.negocioId })
    ]);

    const catalogoResult = results[0];
    const inventarioResult = results[1];

    if (catalogoResult.error) {
      moduleMessage("barrioCatalogoEstado", catalogoResult.error.message, "error");
      el("barrioProductos").innerHTML = '<tr><td colspan="5">No fue posible consultar el catálogo.</td></tr>';
    } else {
      renderCatalogo(catalogoResult.data || {});
    }

    if (inventarioResult.error) {
      moduleMessage("barrioInventarioEstado", inventarioResult.error.message, "error");
      el("barrioInsumos").innerHTML = '<tr><td colspan="5">No fue posible consultar el inventario.</td></tr>';
      el("barrioMovimientos").innerHTML = '<tr><td colspan="6">No fue posible consultar los movimientos.</td></tr>';
    } else {
      renderInventario(inventarioResult.data || {});
    }

    const catalogo = catalogoResult.data || {};
    const inventario = inventarioResult.data || {};
    const productos = Array.isArray(catalogo.productos) ? catalogo.productos : [];
    const categorias = Array.isArray(catalogo.categorias) ? catalogo.categorias : [];
    const insumos = Array.isArray(inventario.insumos) ? inventario.insumos : [];
    const movimientos = Array.isArray(inventario.movimientos) ? inventario.movimientos : [];

    el("barrioResumen").innerHTML =
      '<div class="barrio-stat"><strong>' + productos.length + '</strong>Productos en catálogo</div>' +
      '<div class="barrio-stat"><strong>' + categorias.length + '</strong>Categorías</div>' +
      '<div class="barrio-stat"><strong>' + insumos.length + '</strong>Insumos inventariados</div>' +
      '<div class="barrio-stat"><strong>' + movimientos.length + '</strong>Movimientos recientes</div>';
  }

  function renderCatalogo(data) {
    const productos = Array.isArray(data.productos) ? data.productos : [];
    const categorias = Array.isArray(data.categorias) ? data.categorias : [];

    moduleMessage(
      "barrioCatalogoEstado",
      data.negocio && data.catalogo
        ? "Catálogo conectado: " + (data.catalogo.nombre || data.negocio.nombre_comercial) + ". " + categorias.length + " categorías disponibles."
        : "El negocio está autorizado, pero todavía no tiene un catálogo configurado.",
      "ok"
    );

    if (!productos.length) {
      el("barrioProductos").innerHTML = '<tr><td colspan="5" class="barrio-empty">Todavía no hay productos registrados en Catálogos.</td></tr>';
      return;
    }

    el("barrioProductos").innerHTML = productos.map(function (producto) {
      return "<tr>" +
        "<td>" + safe(producto.nombre) + "</td>" +
        "<td>" + safe(producto.categoria_nombre || "Sin categoría") + "</td>" +
        "<td>" + money(producto.precio) + "</td>" +
        "<td>" + safe(producto.estado || "—") + "</td>" +
        "<td>" + (producto.publicado ? "Sí" : "No") + "</td>" +
        "</tr>";
    }).join("");
  }

  function renderInventario(data) {
    const insumos = Array.isArray(data.insumos) ? data.insumos : [];
    const movimientos = Array.isArray(data.movimientos) ? data.movimientos : [];

    moduleMessage(
      "barrioInventarioEstado",
      insumos.length + " insumos registrados. La consulta respeta los permisos de inventario de la cuenta.",
      "ok"
    );

    if (!insumos.length) {
      el("barrioInsumos").innerHTML = '<tr><td colspan="5" class="barrio-empty">Todavía no hay insumos registrados.</td></tr>';
    } else {
      el("barrioInsumos").innerHTML = insumos.map(function (insumo) {
        const bajo = Number(insumo.stock_actual || 0) <= Number(insumo.stock_minimo || 0);
        return "<tr>" +
          "<td>" + safe(insumo.nombre) + "</td>" +
          "<td>" + Number(insumo.stock_actual || 0) + "</td>" +
          "<td>" + safe(insumo.unidad_base || "") + "</td>" +
          "<td>" + Number(insumo.stock_minimo || 0) + "</td>" +
          "<td>" + (bajo ? "En mínimo" : "Disponible") + "</td>" +
          "</tr>";
      }).join("");
    }

    if (!movimientos.length) {
      el("barrioMovimientos").innerHTML = '<tr><td colspan="6" class="barrio-empty">Todavía no hay movimientos registrados.</td></tr>';
    } else {
      el("barrioMovimientos").innerHTML = movimientos.slice(0, 30).map(function (movimiento) {
        const fecha = movimiento.creado_en
          ? new Date(movimiento.creado_en).toLocaleString("es-MX")
          : "—";
        return "<tr>" +
          "<td>" + safe(fecha) + "</td>" +
          "<td>" + safe(movimiento.insumo_nombre || "—") + "</td>" +
          "<td>" + safe(movimiento.tipo || "—") + "</td>" +
          "<td>" + Number(movimiento.cantidad || 0) + " " + safe(movimiento.unidad_base || "") + "</td>" +
          "<td>" + Number(movimiento.existencia_nueva || 0) + "</td>" +
          "<td>" + safe(movimiento.motivo || "") + "</td>" +
          "</tr>";
      }).join("");
    }
  }

  window.addEventListener("rustik-barrio-login", async function () {
    panel.hidden = false;

    const sessionResult = await barrio.auth.getSession();

    if (sessionResult.error || !sessionResult.data.session) {
      showLogin();
      message(
        "La sesión de Barrio Digital no está disponible. Inicia sesión nuevamente desde el panel.",
        "error"
      );
      return;
    }

    try {
      await loadBusinesses();
    } catch (error) {
      showLogin();
      message(
        error.message || "No se pudo cargar el negocio de Barrio Digital.",
        "error"
      );
    }
  });

  openButton.addEventListener("click", async function () {
    panel.hidden = !panel.hidden;
    if (panel.hidden) return;

    const sessionResult = await barrio.auth.getSession();
    if (sessionResult.error) {
      showLogin();
      message(sessionResult.error.message, "error");
      return;
    }

    if (sessionResult.data.session) {
      try {
        await loadBusinesses();
      } catch (error) {
        showLogin();
        message(error.message || "No se pudo consultar Barrio Digital.", "error");
      }
    } else {
      showLogin();
      message("Conecta la cuenta del negocio de Barrio Digital. El acceso local de LA RUSTI-K sigue funcionando por separado.", "");
    }
  });

  el("barrioLogin").addEventListener("submit", async function (event) {
    event.preventDefault();
    message("Validando acceso de Barrio Digital...", "");

    const result = await barrio.auth.signInWithPassword({
      email: el("barrioEmail").value.trim(),
      password: el("barrioPassword").value
    });

    if (result.error) {
      message(result.error.message, "error");
      return;
    }

    try {
      await loadBusinesses();
    } catch (error) {
      showLogin();
      message(error.message || "No se pudo cargar el negocio.", "error");
    }
  });

  el("barrioNegocio").addEventListener("change", async function (event) {
    state.negocioId = event.target.value;
    try {
      await loadModules();
    } catch (error) {
      message(error.message || "No se pudieron actualizar los módulos.", "error");
    }
  });

  el("barrioActualizar").addEventListener("click", async function () {
    try {
      await loadModules();
      message("Información actualizada.", "ok");
    } catch (error) {
      message(error.message || "No se pudo actualizar la información.", "error");
    }
  });

  el("barrioSalir").addEventListener("click", async function () {
    await barrio.auth.signOut();
    state.negocios = [];
    state.negocioId = null;
    showLogin();
    message("Sesión de Barrio Digital cerrada. El acceso local de LA RUSTI-K permanece independiente.", "ok");
  });
})();