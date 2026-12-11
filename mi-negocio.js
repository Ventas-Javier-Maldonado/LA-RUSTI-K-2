/* LA RUSTI-K BURGER 2 - PANEL LOCAL DE PRUEBA */
(function () {
  "use strict";

  const KEY = "rustik2_mi_negocio_demo_v1";
  const $ = id => document.getElementById(id);
  const money = value => Number(value || 0).toLocaleString("es-MX", { style: "currency", currency: "MXN" });
  const safe = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;" })[c]);
  const today = new Date().toLocaleDateString("es-MX");

  const seed = {
    sales: [
      { id:"RK-018", date:today+" 19:42", customer:"Mesa 4", method:"Efectivo", total:680, status:"Pagada" },
      { id:"RK-017", date:today+" 19:20", customer:"Domicilio · Luis", method:"Transferencia", total:310, status:"Pagada" },
      { id:"RK-016", date:today+" 18:58", customer:"Mostrador", method:"Tarjeta", total:245, status:"Pagada" },
      { id:"RK-015", date:today+" 18:30", customer:"Mesa 2", method:"Efectivo", total:420, status:"Pagada" }
    ],
    orders: [
      { id:"PD-031", customer:"Mesa 3", channel:"Mesa", total:485, status:"Nuevo", items:"2 hamburguesas · papas · bebidas" },
      { id:"PD-030", customer:"Carlos · domicilio", channel:"Domicilio", total:320, status:"Preparando", items:"1 hamburguesa · 1 snack" },
      { id:"PD-029", customer:"Mostrador", channel:"Mostrador", total:189, status:"Listo", items:"Double Smash" }
    ],
    inventory: [
      { id:1, name:"Carne para hamburguesa", category:"Proteína", stock:18, min:8, unit:"pzas" },
      { id:2, name:"Pan brioche", category:"Panadería", stock:12, min:10, unit:"pzas" },
      { id:3, name:"Queso cheddar", category:"Lácteos", stock:6, min:8, unit:"porciones" },
      { id:4, name:"Papas", category:"Congelados", stock:22, min:8, unit:"kg" },
      { id:5, name:"Tocino", category:"Proteína", stock:9, min:4, unit:"kg" },
      { id:6, name:"Aceite", category:"Insumos", stock:3, min:4, unit:"L" },
      { id:7, name:"Refrescos", category:"Bebidas", stock:48, min:12, unit:"pzas" },
      { id:8, name:"Aderezo de la casa", category:"Preparación", stock:7, min:3, unit:"L" }
    ],
    inventoryMovements: [],
    team: [
      { id:1, name:"Encargado de turno", email:"encargado@ejemplo.com", role:"Encargado", active:true },
      { id:2, name:"Personal de mostrador", email:"mostrador@ejemplo.com", role:"Caja", active:true },
      { id:3, name:"Personal de cocina", email:"cocina@ejemplo.com", role:"Cocina", active:true }
    ],
    nextId: 40
  };

  let state;
  try { state = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (error) { state = null; }
  if (!state) state = seed;
  state.sales = Array.isArray(state.sales) ? state.sales : [];
  state.orders = Array.isArray(state.orders) ? state.orders : [];
  state.inventory = Array.isArray(state.inventory) ? state.inventory : [];
  state.inventoryMovements = Array.isArray(state.inventoryMovements) ? state.inventoryMovements : [];
  state.team = Array.isArray(state.team) ? state.team : [];
  state.nextId = Number(state.nextId || 40);
  const save = () => localStorage.setItem(KEY, JSON.stringify(state));

  const loginScreen = $("loginScreen");
  const workspace = $("workspace");
  const loginMessage = $("loginMessage");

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
    $("userEmail").textContent = "Vista de prueba";
    $("userRole").textContent = "Modo local · sin cuenta activa";
    $("businessName").textContent = "LA RUSTI-K BURGER 2";
    renderAll();
    showView("home");
  }

  function showView(view) {
    if (view === "cash") {
      window.location.href = "./caja.html";
      return;
    }
    const names = {
      home: ["Mi negocio", "homeView"],
      sales: ["Ventas", "salesView"],
      orders: ["Pedidos y mesas", "ordersView"],
      inventory: ["Inventario", "inventoryView"],
      team: ["Personal", "teamView"]
    };
    const item = names[view] || names.home;
    document.querySelectorAll(".view").forEach(section => { section.hidden = true; });
    $(item[1]).hidden = false;
    $("pageTitle").textContent = item[0];
    document.querySelectorAll(".sidebar [data-view]").forEach(button => {
      button.classList.toggle("active", button.dataset.view === view);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderSales() {
    const query = $("salesSearch").value.trim().toLowerCase();
    const method = $("salesFilter").value;
    const rows = state.sales.filter(sale =>
      (!method || sale.method === method) &&
      [sale.id, sale.customer, sale.method].join(" ").toLowerCase().includes(query)
    );
    $("salesRows").innerHTML = rows.map(sale =>
      "<tr><td>" + safe(sale.id) + "</td><td>" + safe(sale.date) + "</td><td>" + safe(sale.customer) +
      "</td><td>" + safe(sale.method) + "</td><td><span class='data-status done'>" + safe(sale.status) +
      "</span></td><td>" + money(sale.total) + "</td></tr>"
    ).join("") || '<tr><td colspan="6">No hay ventas que coincidan con la búsqueda.</td></tr>';
    const total = state.sales.reduce((sum, sale) => sum + Number(sale.total || 0), 0);
    $("salesTotal").textContent = money(total);
    $("salesCount").textContent = state.sales.length;
    $("salesAverage").textContent = money(state.sales.length ? total / state.sales.length : 0);
    const methods = state.sales.reduce((counts, sale) => {
      counts[sale.method] = (counts[sale.method] || 0) + 1;
      return counts;
    }, {});
    $("salesMethod").textContent = Object.keys(methods).sort((a,b) => methods[b]-methods[a])[0] || "—";
  }

  function renderOrders() {
    const filter = $("ordersFilter").value;
    const orders = state.orders.filter(order => !filter || order.status === filter);
    $("ordersList").innerHTML = orders.map(order => {
      const next = order.status === "Nuevo" ? "Preparando" : order.status === "Preparando" ? "Listo" : order.status === "Listo" ? "Entregado" : "";
      return '<article class="order-card"><div><h4>' + safe(order.id) + " · " + safe(order.customer) +
        '</h4><p>' + safe(order.channel) + " · " + safe(order.items) + "<br>Total: " + money(order.total) +
        '</p><p style="margin-top:8px"><span class="data-status ' + (order.status === "Cancelado" ? "cancelled" : order.status === "Entregado" ? "done" : "") +
        '">' + safe(order.status) + "</span></p></div><div class='order-actions'>" +
        (next ? '<button class="primary" data-order-next="' + safe(order.id) + '">' + next + "</button>" : "") +
        (["Entregado","Cancelado"].includes(order.status) ? "" : '<button data-order-cancel="' + safe(order.id) + '">Cancelar</button>') +
        "</div></article>";
    }).join("") || '<p class="empty-state">No hay pedidos en este estado.</p>';
    $("ordersOpen").textContent = state.orders.filter(o => !["Entregado","Cancelado"].includes(o.status)).length;
    $("ordersPreparing").textContent = state.orders.filter(o => o.status === "Preparando").length;
    $("ordersReady").textContent = state.orders.filter(o => o.status === "Listo").length;
    $("ordersDone").textContent = state.orders.filter(o => o.status === "Entregado").length;
  }

  function renderInventory() {
    $("inventoryRows").innerHTML = state.inventory.map(item => {
      const low = Number(item.stock) <= Number(item.min);
      return "<tr><td>" + safe(item.name) + "</td><td>" + safe(item.category) + "</td><td>" +
        Number(item.stock) + " " + safe(item.unit) + "</td><td>" + Number(item.min) + " " + safe(item.unit) +
        "</td><td><span class='data-status " + (low ? "low" : "done") + "'>" + (low ? "Bajo mínimo" : "Disponible") +
        "</span></td></tr>";
    }).join("");
    $("inventoryItem").innerHTML = state.inventory.map(item =>
      '<option value="' + item.id + '">' + safe(item.name) + "</option>"
    ).join("");
    $("inventoryCount").textContent = state.inventory.length;
    $("inventoryLow").textContent = state.inventory.filter(item => Number(item.stock) <= Number(item.min)).length;
    $("inventoryUnits").textContent = state.inventory.reduce((sum,item) => sum + Number(item.stock || 0), 0);
    $("inventoryMovements").textContent = state.inventoryMovements.length;
  }

  function renderTeam() {
    $("teamRows").innerHTML = state.team.map(person =>
      "<tr><td>" + safe(person.name) + "</td><td>" + safe(person.email) + "</td><td>" + safe(person.role) +
      "</td><td><span class='data-status done'>Activo · ejemplo</span></td><td><button class='small-action' type='button' data-team-delete='" +
      person.id + "'>Quitar</button></td></tr>"
    ).join("") || '<tr><td colspan="5">No hay colaboradores en el directorio.</td></tr>';
    $("teamCount").textContent = state.team.length;
    $("teamActive").textContent = state.team.length;
  }

  function renderAll() {
    renderSales();
    renderOrders();
    renderInventory();
    renderTeam();
    const homeStats = document.querySelectorAll("#homeView .summary-card strong");
    if (homeStats.length === 4) {
      homeStats[0].textContent = "2 abiertas · ejemplo";
      homeStats[1].textContent = money(state.sales.reduce((sum, sale) => sum + Number(sale.total || 0), 0));
      homeStats[2].textContent = state.orders.filter(order => !["Entregado", "Cancelado"].includes(order.status)).length;
      homeStats[3].textContent = state.team.length;
    }
    save();
  }

  $("previewButton").addEventListener("click", showPreview);
  document.querySelectorAll("[data-view]").forEach(button => {
    button.addEventListener("click", () => showView(button.dataset.view));
  });
  $("logoutButton").addEventListener("click", () => {
    showLogin();
    showMessage("Saliste de la vista de prueba.", "ok");
  });

  $("salesSearch").addEventListener("input", renderSales);
  $("salesFilter").addEventListener("change", renderSales);
  $("ordersFilter").addEventListener("change", renderOrders);

  $("ordersList").addEventListener("click", event => {
    const next = event.target.closest("[data-order-next]");
    const cancel = event.target.closest("[data-order-cancel]");
    const order = state.orders.find(item => item.id === (next ? next.dataset.orderNext : cancel && cancel.dataset.orderCancel));
    if (!order) return;
    if (next) {
      order.status = order.status === "Nuevo" ? "Preparando" : order.status === "Preparando" ? "Listo" : "Entregado";
    } else if (cancel && window.confirm("¿Cancelar este pedido de prueba?")) {
      order.status = "Cancelado";
    }
    save();
    renderOrders();
  });

  $("newOrderForm").addEventListener("submit", event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    state.orders.unshift({
      id: "PD-" + String(++state.nextId).padStart(3, "0"),
      customer: values.customer,
      channel: values.channel,
      total: Number(values.total),
      status: "Nuevo",
      items: "Pedido agregado desde la vista de prueba"
    });
    event.currentTarget.reset();
    save();
    renderOrders();
  });

  $("inventoryForm").addEventListener("submit", event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    const item = state.inventory.find(record => String(record.id) === values.item);
    const quantity = Number(values.quantity);
    if (!item || !Number.isFinite(quantity) || quantity <= 0) return;
    if (values.type === "Salida" && quantity > Number(item.stock)) {
      window.alert("No hay existencia suficiente para registrar esa salida.");
      return;
    }
    item.stock += values.type === "Entrada" ? quantity : -quantity;
    state.inventoryMovements.unshift({
      date: new Date().toLocaleString("es-MX"),
      item: item.name,
      type: values.type,
      quantity,
      notes: values.notes || ""
    });
    event.currentTarget.reset();
    save();
    renderInventory();
  });

  $("teamForm").addEventListener("submit", event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    if (state.team.some(person => person.email.toLowerCase() === values.email.toLowerCase())) {
      window.alert("Ese correo ya aparece en el directorio.");
      return;
    }
    state.team.push({
      id: ++state.nextId,
      name: values.name.trim(),
      email: values.email.trim(),
      role: values.role,
      active: true
    });
    event.currentTarget.reset();
    save();
    renderTeam();
  });

  $("teamRows").addEventListener("click", event => {
    const button = event.target.closest("[data-team-delete]");
    if (!button) return;
    const person = state.team.find(item => String(item.id) === button.dataset.teamDelete);
    if (!person || !window.confirm("¿Quitar a " + person.name + " del directorio de prueba?")) return;
    state.team = state.team.filter(item => item.id !== person.id);
    save();
    renderTeam();
  });

  showLogin();
})();
