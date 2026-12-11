/* =========================================================
   BARRIO DIGITAL - PANEL DE CONEXION
   Sesion independiente: no altera el acceso local de Rusti-K.
========================================================= */
(function () {
  "use strict";

  if (!window.supabase || !window.supabase.createClient) return;

  const barrio = window.barrioAuthClient;
  const RUSTIK_NEGOCIO_ID = "c112d7ca-c4ae-4561-bfbd-dba71adb94fa";

  if (!barrio) {
    console.error("No se encontró el cliente compartido de Barrio Digital.");
    return;
  }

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

    const negociosDeLaCuenta = Array.isArray(result.data) ? result.data : [];
    const negocioRustiK = negociosDeLaCuenta.find(function (negocio) {
      return negocio.negocio_id === RUSTIK_NEGOCIO_ID;
    });

    if (!negocioRustiK) {
      state.negocios = [];
      state.negocioId = null;
      el("barrioContenido").hidden = true;
      el("barrioActualizar").hidden = true;
      el("barrioSalir").hidden = true;
      el("barrioPassword").value = "";
      await barrio.auth.signOut();
      showLogin();
      message(
        "Acceso denegado: esta cuenta no tiene autorización para administrar LA RUSTI-K. Solicita al administrador de Barrio Digital que le asigne acceso directo a este negocio.",
        "error"
      );
      return;
    }

    state.negocios = [negocioRustiK];
    el("barrioNegocio").innerHTML =
      '<option value="' + RUSTIK_NEGOCIO_ID + '">' +
      safe(negocioRustiK.nombre_comercial) + " · " +
      safe(negocioRustiK.rol) + "</option>";
    el("barrioNegocio").value = RUSTIK_NEGOCIO_ID;
    el("barrioNegocio").disabled = true;

    state.negocioId = RUSTIK_NEGOCIO_ID;
    showContent();
    await loadModules();
  }

  async function loadModules() {
    if (!state.negocioId) return;
    if (state.negocioId !== RUSTIK_NEGOCIO_ID) {
      throw new Error("Acceso denegado: este administrador solo puede operar LA RUSTI-K.");
    }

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
    if (event.target.value !== RUSTIK_NEGOCIO_ID) {
      event.target.value = RUSTIK_NEGOCIO_ID;
      state.negocioId = RUSTIK_NEGOCIO_ID;
      message("Acceso denegado: este administrador está vinculado únicamente a LA RUSTI-K.", "error");
      return;
    }

    state.negocioId = RUSTIK_NEGOCIO_ID;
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


  /* OPERACIONES REALES: MENU, INSUMOS Y RECETAS */
  var editingProductId = null;
  function ensureForms() {
    if (el("bdOps")) return;
    var host = el("barrioContenido");
    var ops = document.createElement("div");
    ops.id = "bdOps";
    ops.innerHTML =
      '<section class="barrio-module"><h3>Administrar menú</h3>' +
      '<div class="campo-completo"><button type="button" class="btn-guardar" id="bdImportOriginal">COPIAR FOTOS ORIGINALES A SUPABASE</button><p id="bdImportStatus" class="barrio-status">Importa las fotografías que ya vienen en el menú original de Rusti-K.</p></div>' +
      '<form id="bdProductForm" class="grid-form">' +
      '<div><label>Nombre del platillo</label><input name="nombre" required maxlength="180"></div>' +
      '<div><label>Categoría</label><select name="categoria_id" id="bdProductCategory"></select></div>' +
      '<div><label>Precio (MXN)</label><input name="precio" type="number" min="0" step=".01" required></div>' +
      '<div><label>Unidad</label><select name="unidad_medida"><option value="pieza">Pieza</option><option value="porción">Porción</option></select></div>' +
      '<div class="campo-completo"><label>Descripción</label><textarea name="descripcion"></textarea></div>' +
      '<div class="campo-completo"><label>Fotografía (JPG, PNG o WebP)</label><input name="imagen" type="file" accept="image/jpeg,image/png,image/webp"></div>' +
      '<div class="campo-completo"><button class="btn-guardar" type="submit">GUARDAR PLATILLO</button></div></form>' +
      '<div id="bdProductStatus" class="barrio-status"></div>' +
      '<form id="bdCategoryForm" class="grid-form"><div><label>Nueva categoría</label><input name="nombre" required maxlength="120"></div><div><label>Descripción</label><input name="descripcion"></div><div class="campo-completo"><button class="btn-guardar" type="submit">AGREGAR CATEGORÍA</button></div></form>' +
      '<div class="barrio-table-wrap"><table><thead><tr><th>Platillo</th><th>Precio</th><th>Estado</th><th>Publicado</th><th>Acción</th></tr></thead><tbody id="bdProductRows"></tbody></table></div></section>' +
      '<section class="barrio-module"><h3>Administrar inventario</h3>' +
      '<form id="bdInsumoForm" class="grid-form"><div><label>Nombre del insumo</label><input name="nombre" required minlength="2"></div>' +
      '<div><label>Categoría</label><input name="categoria"></div><div><label>Unidad base</label><select name="unidad_base"><option value="g">Gramos (g)</option><option value="ml">Mililitros (ml)</option><option value="pieza">Piezas</option></select></div>' +
      '<div><label>Stock mínimo</label><input name="stock_minimo" type="number" min="0" step=".001" value="0"></div>' +
      '<div><label>Costo por unidad base</label><input name="costo_por_unidad" type="number" min="0" step=".0001"></div>' +
      '<div class="campo-completo"><button class="btn-guardar" type="submit">GUARDAR INSUMO</button></div></form>' +
      '<form id="bdMovementForm" class="grid-form"><div><label>Insumo</label><select name="insumo_id" id="bdMovementInsumo"></select></div>' +
      '<div><label>Movimiento</label><select name="tipo"><option value="entrada">Entrada</option><option value="salida">Salida / merma</option><option value="ajuste">Ajuste</option></select></div>' +
      '<div><label>Cantidad</label><input name="cantidad" type="number" min="0.001" step=".001" required></div>' +
      '<div><label>Motivo</label><input name="motivo"></div><div class="campo-completo"><button class="btn-guardar" type="submit">REGISTRAR MOVIMIENTO</button></div></form>' +
      '<div class="barrio-table-wrap"><table><thead><tr><th>Insumo</th><th>Existencia</th><th>Unidad</th><th>Mínimo</th><th>Costo unitario</th></tr></thead><tbody id="bdInsumoRows"></tbody></table></div></section>' +
      '<section class="barrio-module"><h3>Recetas y costo por platillo</h3>' +
      '<form id="bdRecipeForm" class="grid-form"><div><label>Platillo</label><select name="producto_id" id="bdRecipeProduct"></select></div>' +
      '<div><label>Notas de preparación</label><input name="notas"></div>' +
      '<div class="campo-completo" id="bdRecipeLines"></div><div class="campo-completo"><button type="button" class="btn-cancelar" id="bdAddRecipeLine" style="display:inline-block">AGREGAR INGREDIENTE</button> <button class="btn-guardar" type="submit">GUARDAR RECETA</button></div></form>' +
      '<p id="bdRecipeCost" class="preview-info">Costo estimado por porción: $0.00</p>' +
      '<div class="barrio-table-wrap"><table><thead><tr><th>Platillo</th><th>Ingredientes</th><th>Costo por porción</th></tr></thead><tbody id="bdRecipeRows"></tbody></table></div></section>';
    host.appendChild(ops);

    el("bdImportOriginal").addEventListener("click", async function () {
      var button = el("bdImportOriginal");
      var status = el("bdImportStatus");
      button.disabled = true;
      status.textContent = "Copiando fotografías originales a Supabase. No cierres esta pantalla…";
      try {
        var result = await barrio.functions.invoke("bd-importar-menu-rustik", {
          body: { negocio_id: state.negocioId }
        });
        if (result.error) throw result.error;
        if (result.data && result.data.error) throw new Error(result.data.error);
        var copied = Number(result.data && result.data.copiadas || 0);
        var total = Number(result.data && result.data.total || 0);
        status.textContent = copied + " de " + total + " fotografías copiadas al almacenamiento privado de Supabase. Las imágenes siguen protegidas por el acceso del negocio.";
        await loadModules();
      } catch (error) {
        status.textContent = "No se pudieron copiar las fotografías: " + (error.message || "Error desconocido.");
      } finally {
        button.disabled = false;
      }
    });

    function fillSelect(id, rows, label, empty) {
      el(id).innerHTML = (empty ? '<option value="">Sin categoría</option>' : '') +
        rows.map(function (r) { return '<option value="' + safe(r.id) + '">' + safe(r[label]) + '</option>'; }).join("");
    }
    function renderOps() {
      fillSelect("bdProductCategory", state.catalogoData ? state.catalogoData.categorias : [], "nombre", true);
      fillSelect("bdMovementInsumo", state.inventoryData ? state.inventoryData.insumos : [], "nombre", false);
      fillSelect("bdRecipeProduct", state.catalogoData ? state.catalogoData.productos.filter(function(p){return p.estado==="activo";}) : [], "nombre", false);
      el("bdProductRows").innerHTML = state.catalogoData && state.catalogoData.productos.length ?
        state.catalogoData.productos.map(function(p) {
          return '<tr><td>' + safe(p.nombre) + '</td><td>' + money(p.precio) + '</td><td>' + safe(p.estado) + '</td><td>' + (p.publicado ? 'Sí' : 'No') + '</td><td><button type="button" class="btn-editar" data-bd-edit="' + safe(p.id) + '">EDITAR</button> <button type="button" class="btn-toggle" data-bd-pub="' + safe(p.id) + '" data-value="' + (!p.publicado) + '">' + (p.publicado ? 'OCULTAR' : 'PUBLICAR') + '</button></td></tr>';
        }).join("") : '<tr><td colspan="5">No hay platillos registrados.</td></tr>';
      el("bdInsumoRows").innerHTML = state.inventoryData && state.inventoryData.insumos.length ?
        state.inventoryData.insumos.map(function(i) {
          return '<tr><td>' + safe(i.nombre) + '</td><td>' + Number(i.stock_actual) + '</td><td>' + safe(i.unidad_base) + '</td><td>' + Number(i.stock_minimo) + '</td><td>' + (i.costo_por_unidad == null ? '—' : money(i.costo_por_unidad)) + '</td></tr>';
        }).join("") : '<tr><td colspan="5">No hay insumos registrados.</td></tr>';
      el("bdRecipeRows").innerHTML = state.inventoryData && state.inventoryData.recetas.length ?
        state.inventoryData.recetas.map(function(r) {
          var cost = (r.ingredientes || []).reduce(function(sum,d) {
            var item = state.inventoryData.insumos.find(function(i){return i.id===d.insumo_id;});
            return sum + Number(d.cantidad || 0) * Number(item && item.costo_por_unidad || 0);
          },0);
          return '<tr><td>' + safe(r.producto_nombre) + '</td><td>' + (r.ingredientes || []).map(function(d){return safe(d.nombre) + ' ' + Number(d.cantidad) + ' ' + safe(d.unidad_base);}).join('<br>') + '</td><td>' + money(cost) + '</td></tr>';
        }).join("") : '<tr><td colspan="3">Todavía no hay recetas.</td></tr>';
    }
    state.renderOps = renderOps;
    renderOps();

    el("bdProductForm").addEventListener("submit", async function(ev) {
      ev.preventDefault();
      var form=ev.currentTarget, fd=new FormData(form), productId;
      try {
        var result=await barrio.rpc("bd_catalogo_guardar_producto", {
          p_negocio_id:state.negocioId,p_producto_id:editingProductId,
          p_datos:{nombre:fd.get("nombre"),categoria_id:fd.get("categoria_id")||null,precio:fd.get("precio"),unidad_medida:fd.get("unidad_medida"),descripcion:fd.get("descripcion")}
        });
        if(result.error) throw result.error;
        productId=result.data;
        var file=fd.get("imagen");
        if(file && file.size) {
          if(!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size>6291456) throw new Error("Usa JPG, PNG o WebP de máximo 6 MB.");
          var ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
          var path=state.negocioId+"/"+productId+"/"+Date.now()+"."+ext;
          var up=await barrio.storage.from("bd-catalogos").upload(path,file,{contentType:file.type,upsert:false});
          if(up.error) throw up.error;
          var reg=await barrio.rpc("bd_catalogo_imagen_registrar",{p_negocio_id:state.negocioId,p_producto_id:productId,p_ruta_storage:path,p_texto_alternativo:fd.get("nombre"),p_es_principal:true});
          if(reg.error) throw reg.error;
        }
        form.reset();
        editingProductId=null;
        await loadModules();
        el("bdProductStatus").textContent="Platillo guardado. Publica el producto cuando esté listo.";
      } catch(err) { el("bdProductStatus").textContent=err.message; }
    });

    el("bdProductRows").addEventListener("click",async function(ev) {
      var edit=ev.target.closest("[data-bd-edit]");
      if(edit) {
        var p=state.catalogoData.productos.find(function(x){return x.id===edit.dataset.bdEdit;});
        if(p) {
          editingProductId=p.id;
          var f=el("bdProductForm");
          f.elements.nombre.value=p.nombre||"";
          f.elements.categoria_id.value=p.categoria_id||"";
          f.elements.precio.value=p.precio||0;
          f.elements.unidad_medida.value=p.unidad_medida||"pieza";
          f.elements.descripcion.value=p.descripcion||"";
          el("bdProductStatus").textContent="Editando "+p.nombre+". Guarda para aplicar los cambios.";
          f.scrollIntoView({behavior:"smooth",block:"center"});
        }
        return;
      }
      var b=ev.target.closest("[data-bd-pub]"); if(!b)return;
      try {
        var r=await barrio.rpc("bd_catalogo_producto_publicacion",{p_negocio_id:state.negocioId,p_producto_id:b.dataset.bdPub,p_publicado:b.dataset.value==="true"});
        if(r.error)throw r.error;
        await loadModules();
      } catch(err){el("bdProductStatus").textContent=err.message;}
    });

    el("bdCategoryForm").addEventListener("submit",async function(ev) {
      ev.preventDefault();
      var fd=new FormData(ev.currentTarget);
      try {
        var r=await barrio.rpc("bd_catalogo_guardar_categoria",{p_negocio_id:state.negocioId,p_categoria_id:null,p_datos:{nombre:fd.get("nombre"),descripcion:fd.get("descripcion"),orden:(state.catalogoData.categorias||[]).length+1}});
        if(r.error)throw r.error;
        ev.currentTarget.reset();
        await loadModules();
        el("bdProductStatus").textContent="Categoría agregada.";
      } catch(err){el("bdProductStatus").textContent=err.message;}
    });

    el("bdInsumoForm").addEventListener("submit",async function(ev) {
      ev.preventDefault(); var fd=new FormData(ev.currentTarget);
      try {
        var r=await barrio.rpc("bd_insumo_guardar",{p_negocio_id:state.negocioId,p_insumo_id:null,p_datos:{nombre:fd.get("nombre"),categoria:fd.get("categoria"),unidad_base:fd.get("unidad_base"),stock_minimo:fd.get("stock_minimo"),costo_por_unidad:fd.get("costo_por_unidad")}});
        if(r.error)throw r.error;
        ev.currentTarget.reset(); await loadModules();
      } catch(err){el("bdInventarioEstado").textContent=err.message;}
    });

    el("bdMovementForm").addEventListener("submit",async function(ev) {
      ev.preventDefault(); var fd=new FormData(ev.currentTarget);
      try {
        var r=await barrio.rpc("bd_insumo_movimiento",{p_negocio_id:state.negocioId,p_insumo_id:fd.get("insumo_id"),p_tipo:fd.get("tipo"),p_cantidad:Number(fd.get("cantidad")),p_motivo:fd.get("motivo"),p_referencia:""});
        if(r.error)throw r.error;
        ev.currentTarget.reset(); await loadModules();
      } catch(err){el("bdInventarioEstado").textContent=err.message;}
    });

    function addRecipeLine() {
      var line=document.createElement("div");
      line.className="bd-recipe-line";
      line.style.cssText="display:grid;grid-template-columns:minmax(0,1fr) 130px 38px;gap:8px;margin:8px 0";
      line.innerHTML='<select class="bd-recipe-insumo"></select><input class="bd-recipe-qty" type="number" min=".001" step=".001" placeholder="Cantidad"><button type="button" class="btn-toggle">×</button>';
      fillSelectOnElement(line.querySelector("select"));
      line.querySelector("button").addEventListener("click",function(){line.remove();calcRecipeCost();});
      line.querySelectorAll("input,select").forEach(function(x){x.addEventListener("input",calcRecipeCost);});
      el("bdRecipeLines").appendChild(line);
    }
    function fillSelectOnElement(select) {
      select.innerHTML=state.inventoryData.insumos.filter(function(i){return i.estado==="activo";}).map(function(i){return '<option value="'+safe(i.id)+'">'+safe(i.nombre)+' ('+safe(i.unidad_base)+')</option>';}).join("");
    }
    function calcRecipeCost() {
      var cost=0;
      el("bdRecipeLines").querySelectorAll(".bd-recipe-line").forEach(function(line){
        var ins=state.inventoryData.insumos.find(function(i){return i.id===line.querySelector("select").value;});
        cost+=Number(line.querySelector("input").value||0)*Number(ins && ins.costo_por_unidad||0);
      });
      el("bdRecipeCost").textContent="Costo estimado por porción: "+money(cost);
    }
    el("bdAddRecipeLine").addEventListener("click",addRecipeLine);
    addRecipeLine();
    el("bdRecipeForm").addEventListener("submit",async function(ev) {
      ev.preventDefault();
      var fd=new FormData(ev.currentTarget);
      var details=Array.from(el("bdRecipeLines").querySelectorAll(".bd-recipe-line")).map(function(line){return {insumo_id:line.querySelector("select").value,cantidad:Number(line.querySelector("input").value)};});
      try {
        if(!details.length || details.some(function(d){return !d.insumo_id || d.cantidad<=0;}))throw new Error("Agrega ingredientes y cantidades válidas.");
        var r=await barrio.rpc("bd_receta_guardar",{p_negocio_id:state.negocioId,p_producto_id:fd.get("producto_id"),p_detalles:details,p_notas:fd.get("notas")});
        if(r.error)throw r.error;
        await loadModules();
        el("bdRecipeCost").textContent="Receta guardada. El consumo se realiza al cobrar la venta.";
      } catch(err){el("bdRecipeCost").textContent=err.message;}
    });
  }

  var originalLoadModules = loadModules;
  loadModules = async function() {
    await originalLoadModules();
    var catalog = await barrio.rpc("bd_catalogo_obtener_panel",{p_negocio_id:state.negocioId});
    var inventory = await barrio.rpc("bd_insumos_listar",{p_negocio_id:state.negocioId});
    if(catalog.error) throw catalog.error;
    if(inventory.error) throw inventory.error;
    state.catalogoData=catalog.data||{};
    state.inventoryData=inventory.data||{};
    ensureForms();
    state.renderOps();
  };

  el("barrioSalir").addEventListener("click", async function () {
    await barrio.auth.signOut();
    state.negocios = [];
    state.negocioId = null;
    showLogin();
    message("Sesión de Barrio Digital cerrada. El acceso local de LA RUSTI-K permanece independiente.", "ok");
  });
})();