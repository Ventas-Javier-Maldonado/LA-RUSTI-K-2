/* LA RUSTI-K BURGER 2 · ADMINISTRACIÓN GENERAL · SUPABASE */
(function(){
"use strict";

const SUPABASE_URL="https://ofrhornuybsxqtmlmuqw.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_f6wYBCnKGo4eKRZWqNSm4Q_2T9zdG8u";
const OWNER_ROLE_ID="3303f5d9-824d-420c-868a-28df030ab4ed";
const $=id=>document.getElementById(id);
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const money=n=>Number(n||0).toLocaleString("es-MX",{style:"currency",currency:"MXN"});
const safe=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const stamp=v=>v?new Date(v).toLocaleString("es-MX"):"—";
const empty={employees:[],history:[],tables:[],accountDetails:[],articles:[],inventory:[],inventoryMovements:[],cashboxes:[],cashSessions:[],cashAssignments:[],sales:[],payments:[],mesas:[],categories:[],warehouses:[],branches:[],profiles:[],audit:[]};
let state=structuredClone(empty);
let currentUser=null;
let busy=false;
let tableQrGeneration=Promise.resolve();
let tableQrSignature="";
let tableRealtimeChannel=null;
let tableRefreshTimer=null;

function msg(text,isError=true){
  const el=$("loginMessage");
  el.textContent=text||"";
  el.classList.toggle("error",!!text&&isError);
  el.classList.toggle("ok",!!text&&!isError);
}
function sessionMsg(text,isError=true){
  const el=$("sessionMessage");
  el.textContent=text||"";
  el.classList.toggle("error",!!text&&isError);
  el.classList.toggle("ok",!!text&&!isError);
}
function notify(text){window.alert(text)}
function fail(error){
  const message=error?.message||String(error||"Ocurrió un error inesperado.");
  console.error("[LA RUSTI-K Supabase]",error);
  notify(message);
}
async function runQuery(query){
  const {data,error}=await query;
  if(error) throw error;
  return data||[];
}
async function rpc(name,args){
  const {data,error}=await db.rpc(name,args);
  if(error) throw error;
  return data;
}
async function loadData(){
  const results=await Promise.all([
    runQuery(db.from("bd_empleados").select("id,nombre,telefono,correo,puesto,activo,auth_user_id,created_at").order("nombre")),
    runQuery(db.from("bd_categorias").select("id,nombre,activa").eq("activa",true).order("nombre")),
    runQuery(db.from("bd_articulos").select("id,nombre,unidad,precio,categoria_id,disponible,controla_inventario").order("nombre")),
    runQuery(db.from("bd_existencias").select("articulo_id,almacen_id,cantidad,minimo,updated_at")),
    runQuery(db.from("bd_almacenes").select("id,codigo,nombre,activo").eq("activo",true).order("nombre")),
    runQuery(db.from("bd_movimientos_inventario").select("id,articulo_id,tipo,cantidad,almacen_origen_id,almacen_destino_id,observaciones,usuario_id,created_at").order("created_at",{ascending:false}).limit(250)),
    runQuery(db.from("bd_cajas").select("id,codigo,nombre,activa").order("nombre")),
    runQuery(db.from("bd_caja_sesiones").select("id,caja_id,usuario_apertura,usuario_cierre,responsable_empleado_id,apertura_at,cierre_at,fondo_inicial,efectivo_esperado,efectivo_contado,diferencia,estado,observaciones").order("apertura_at",{ascending:false}).limit(250)),
    runQuery(db.from("bd_mesas").select("id,codigo,nombre,estado,activa,capacidad,sucursal_id").order("codigo")),
    runQuery(db.from("bd_cuentas").select("id,mesa_id,nombre,estado,subtotal,total,responsable_empleado_id,abierta_por,cerrada_por,abierta_at,cerrada_at").order("abierta_at",{ascending:false}).limit(250)),
    runQuery(db.from("bd_ventas").select("id,folio,sesion_caja_id,estado,subtotal,total,notas,usuario_id,fecha_venta").order("fecha_venta",{ascending:false}).limit(500)),
    runQuery(db.from("bd_pagos").select("id,venta_id,metodo,monto,referencia,recibido_por,created_at").order("created_at",{ascending:false}).limit(1000)),
    runQuery(db.from("bd_auditoria").select("id,usuario_id,accion,entidad,entidad_id,detalle,created_at").order("created_at",{ascending:false}).limit(500)),
    runQuery(db.from("bd_sucursales").select("id,codigo,nombre,activa").eq("activa",true).order("nombre")),
    runQuery(db.from("bd_perfiles").select("id,nombre,email")),
    runQuery(db.from("bd_caja_asignaciones").select("id,caja_id,empleado_id,activo,created_at,updated_at").eq("activo",true))
  ]);
  state.employees=results[0];
  state.categories=results[1];
  state.articles=results[2];
  state.inventory=results[2].map(item=>{
    const stocks=results[3].filter(x=>x.articulo_id===item.id);
    const stock=stocks.reduce((sum,x)=>sum+Number(x.cantidad||0),0);
    const min=stocks.reduce((sum,x)=>sum+Number(x.minimo||0),0);
    return {...item,stock,min,stockRows:stocks};
  }).filter(x=>x.controla_inventario);
  state.warehouses=results[4];
  state.inventoryMovements=results[5].map(x=>({...x,item:results[2].find(a=>a.id===x.articulo_id)?.nombre||"Artículo"}));
  state.cashboxes=results[6];
  state.cashSessions=results[7].map(x=>({...x,cashboxName:results[6].find(c=>c.id===x.caja_id)?.nombre||"Caja",employeeName:results[0].find(e=>e.id===x.responsable_empleado_id)?.nombre||"Sin asignar"}));
  state.mesas=results[8];
  state.tables=results[9].map(x=>({...x,table:results[8].find(m=>m.id===x.mesa_id)?.nombre||x.nombre||"Cuenta",customer:x.nombre||"—",employeeName:results[0].find(e=>e.id===x.responsable_empleado_id)?.nombre||"Sin asignar",opened:x.abierta_at}));
  const openAccountIds=state.tables.filter(x=>x.estado==="abierta").map(x=>x.id);
  state.accountDetails=openAccountIds.length?await runQuery(db.from("bd_cuenta_detalles").select("id,cuenta_id,articulo_id,nombre_articulo,cantidad,precio_unitario,notas,usuario_id,created_at").in("cuenta_id",openAccountIds).order("created_at",{ascending:true})):[];
  state.sales=results[10].map(x=>({...x,date:x.fecha_venta,cashboxName:state.cashSessions.find(s=>s.id===x.sesion_caja_id)?.cashboxName||"Sin caja",employeeName:"Usuario"}));
  state.payments=results[11];
  state.audit=results[12];
  state.history=results[12].map(x=>({id:x.id,date:stamp(x.created_at),type:x.entidad,action:x.accion,detail:x.entidad_id||JSON.stringify(x.detalle||{}),who:x.usuario_id||"Sistema"}));
  state.branches=results[13];
  state.profiles=results[14];
  state.cashAssignments=results[15];
  const profileName=id=>state.profiles.find(p=>p.id===id)?.nombre||state.profiles.find(p=>p.id===id)?.email||id||"—";
  state.inventoryMovements=state.inventoryMovements.map(x=>({...x,employee:profileName(x.usuario_id)}));
  state.sales=state.sales.map(x=>({...x,employeeName:profileName(x.usuario_id)}));
  state.history=state.history.map(x=>({...x,who:profileName(x.usuario_id)}));
  renderAll();
}
function employeeOptions(selected){
  const rows=state.employees.filter(e=>e.activo);
  return '<option value="">Seleccionar responsable</option>'+rows.map(e=>'<option value="'+safe(e.id)+'" '+(e.id===selected?"selected":"")+'>'+safe(e.nombre)+" · "+safe(e.puesto)+'</option>').join("");
}
function renderEmployees(){
  const q=$("employeeSearch").value.toLowerCase();
  const rows=state.employees.filter(e=>[e.nombre,e.correo,e.telefono,e.puesto].join(" ").toLowerCase().includes(q));
  $("employeeRows").innerHTML=rows.map(e=>'<tr><td>'+safe(e.nombre)+'</td><td>'+safe(e.telefono||"—")+'</td><td>'+safe(e.correo||"—")+'</td><td>'+safe(e.puesto)+'</td><td><span class="data-status '+(e.activo?"done":"cancelled")+'">'+(e.activo?"Activo":"Inactivo")+'</span></td><td><button class="small-action" data-employee-toggle="'+safe(e.id)+'">'+(e.activo?"Desactivar":"Activar")+'</button></td></tr>').join("")||'<tr><td colspan="6">No hay empleados registrados.</td></tr>';
  $("employeeCount").textContent=state.employees.length;
  $("employeeActive").textContent=state.employees.filter(e=>e.activo).length;
  $("tableEmployee").innerHTML=employeeOptions();
  $("cashboxEmployee").innerHTML=employeeOptions();
}
function renderHistory(){
  const q=$("historySearch").value.toLowerCase(),f=$("historyFilter").value;
  const rows=state.history.filter(h=>(!f||h.type===f)&&[h.date,h.type,h.action,h.detail,h.who].join(" ").toLowerCase().includes(q));
  $("historyRows").innerHTML=rows.map(h=>'<tr><td>'+safe(h.date)+'</td><td>'+safe(h.type)+'</td><td>'+safe(h.action)+'</td><td>'+safe(h.who)+'</td><td>'+safe(h.detail)+'</td></tr>').join("")||'<tr><td colspan="5">No hay movimientos registrados.</td></tr>';
}
function renderTableQrLabels(){
  const grid=$("tableQrGrid");
  const status=$("tableQrStatus");
  if(!grid)return;
  const mesas=[...state.mesas].filter(m=>m.activa).sort((a,b)=>a.nombre.localeCompare(b.nombre,"es",{numeric:true}));
  const signature=mesas.map(m=>m.id+"|"+m.codigo+"|"+m.nombre).join("::");
  if(signature&&signature===tableQrSignature&&grid.querySelectorAll("[data-table-qr]").length===mesas.length)return;
  if(!mesas.length){
    tableQrSignature="";
    grid.innerHTML='<p>No hay mesas activas para generar códigos.</p>';
    if(status)status.textContent="No hay mesas activas registradas.";
    tableQrGeneration=Promise.resolve();
    return;
  }
  grid.innerHTML=mesas.map(m=>
    '<article class="qr-label">'+
      '<img data-table-qr="'+safe(m.codigo)+'" alt="Código QR de '+safe(m.nombre)+'" width="190" height="190" style="width:190px;height:190px;object-fit:contain" />'+
      '<strong>'+safe(m.nombre)+'</strong>'+
      '<small>'+safe(m.codigo)+'</small>'+
      '<small>ESCANEA PARA VER EL MENÚ</small>'+
    '</article>'
  ).join("");
  tableQrSignature=signature;
  if(status)status.textContent="Generando "+mesas.length+" códigos QR…";
  tableQrGeneration=Promise.all(mesas.map(m=>{
    const img=Array.from(grid.querySelectorAll("img[data-table-qr]")).find(item=>item.dataset.tableQr===m.codigo);
    const target=new URL("./index.html",window.location.href);
    target.searchParams.set("mesa",m.codigo);
    const qrImage=new URL("https://api.qrserver.com/v1/create-qr-code/");
    qrImage.searchParams.set("size","500x500");
    qrImage.searchParams.set("margin","12");
    qrImage.searchParams.set("ecc","H");
    qrImage.searchParams.set("data",target.href);
    return new Promise((resolve,reject)=>{
      img.onload=()=>resolve();
      img.onerror=()=>reject(new Error("No se pudo cargar el QR de "+m.nombre+". Comprueba la conexión a internet."));
      img.src=qrImage.href;
      if(img.complete&&img.naturalWidth>0)resolve();
    });
  })).then(()=>{
    if(status)status.textContent="Los "+mesas.length+" códigos QR están listos para escanear e imprimir.";
  }).catch(error=>{
    tableQrSignature="";
    console.error("No se pudieron generar los QR de mesas",error);
    if(status)status.textContent=error.message||"No se pudieron generar los códigos QR.";
    throw error;
  });
}
function renderTables(){
  const q=$("tableSearch").value.toLowerCase();
  const open=state.tables.filter(t=>t.estado==="abierta");
  $("tableRows").innerHTML=open.filter(t=>(t.table+" "+t.customer+" "+t.employeeName).toLowerCase().includes(q)).map(t=>'<tr><td>'+safe(t.table)+'</td><td>'+safe(t.customer)+'</td><td>'+safe(t.employeeName)+'</td><td>'+safe(stamp(t.opened))+'</td><td>'+money(t.total)+'</td><td><span class="data-status">Abierta</span></td><td><button class="small-action" data-account-open="'+safe(t.id)+'">Ver cuenta / consumo</button></td></tr>').join("")||'<tr><td colspan="7">No hay cuentas abiertas.</td></tr>';
  const orderedMesas=[...state.mesas].sort((a,b)=>a.nombre.localeCompare(b.nombre,"es",{numeric:true}));
  $("mesaRows").innerHTML=orderedMesas.map(m=>'<tr><td>'+safe(m.nombre)+'</td><td>'+safe(m.codigo)+'</td><td>'+(m.capacidad||"—")+'</td><td><span class="data-status '+(m.activa?"done":"cancelled")+'">'+(m.activa?"Activa":"Inactiva")+'</span></td><td>'+(m.estado==="ocupada"?"En servicio":m.estado==="reservada"?"Reservada":"Disponible")+'</td><td>'+(m.estado==="ocupada"?"Cuenta abierta":'<button class="small-action" data-mesa-toggle="'+safe(m.id)+'">'+(m.activa?"Desactivar":"Activar")+'</button>')+'</td></tr>').join("")||'<tr><td colspan="6">Aún no hay mesas registradas.</td></tr>';
  const mesaSelect=$("tableSelect");
  if(mesaSelect){
    const selected=mesaSelect.value;
    const available=state.mesas.filter(m=>m.activa&&m.estado==="disponible")
      .sort((a,b)=>a.nombre.localeCompare(b.nombre,"es",{numeric:true}));
    mesaSelect.innerHTML='<option value="">Selecciona una mesa disponible</option>'+
      available.map(m=>'<option value="'+safe(m.nombre)+'">'+safe(m.nombre)+'</option>').join("");
    if(available.some(m=>m.nombre===selected))mesaSelect.value=selected;
  }
  $("tableOpenCount").textContent=open.length;
  $("tableOpenTotal").textContent=money(open.reduce((sum,t)=>sum+Number(t.total||0),0));
  renderTableQrLabels();
  renderAccountWorkspace();
}

function renderAccountWorkspace(){
  const panel=$("accountWorkspace");
  const account=state.tables.find(t=>t.id===state.selectedAccountId&&t.estado==="abierta");
  if(!account){panel.hidden=true;state.selectedAccountId=null;return;}
  panel.hidden=false;
  $("accountTitle").textContent=account.table+" · "+account.customer;
  $("accountMeta").textContent="Responsable: "+account.employeeName+" · Apertura: "+stamp(account.opened);
  const details=state.accountDetails.filter(d=>d.cuenta_id===account.id);
  $("accountDetailRows").innerHTML=details.map(d=>'<tr><td>'+safe(d.nombre_articulo)+'</td><td>'+Number(d.cantidad).toLocaleString("es-MX")+'</td><td>'+money(d.precio_unitario)+'</td><td>'+money(Number(d.cantidad)*Number(d.precio_unitario))+'</td><td>'+safe(d.notas||"—")+'</td></tr>').join("")||'<tr><td colspan="5">Todavía no hay artículos agregados.</td></tr>';
  const total=details.reduce((sum,d)=>sum+Number(d.cantidad)*Number(d.precio_unitario),0);
  $("accountDetailTotal").textContent=money(total);
  $("accountArticle").innerHTML='<option value="">Seleccionar artículo del menú</option>'+state.articles.filter(a=>a.disponible).map(a=>'<option value="'+safe(a.id)+'">'+safe(a.nombre)+' · '+money(a.precio)+'</option>').join("");
  const open=state.cashSessions.filter(c=>c.estado==="abierta");
  $("accountCashSession").innerHTML='<option value="">Seleccionar caja abierta</option>'+open.map(c=>'<option value="'+safe(c.id)+'">'+safe(c.cashboxName)+' · '+safe(c.employeeName)+'</option>').join("");
  $("accountWarehouse").innerHTML='<option value="">Sin almacén</option>'+state.warehouses.map(w=>'<option value="'+safe(w.id)+'">'+safe(w.nombre)+'</option>').join("");
  const tracks=details.some(d=>state.articles.find(a=>a.id===d.articulo_id)?.controla_inventario);
  $("accountWarehouse").required=tracks;
  $("accountPaymentHint").textContent=details.length?"El cobro crea la venta, registra el pago y descuenta inventario cuando el artículo lo controla.":"Agrega al menos un artículo antes de cobrar esta cuenta.";
  $("accountPayButton").disabled=!details.length||!open.length;
}
function openAccountWorkspace(id){state.selectedAccountId=id;renderAccountWorkspace();$("accountWorkspace").scrollIntoView({behavior:"smooth",block:"start"});}
function renderInventory(){
  const q=$("inventorySearch").value.toLowerCase();
  $("inventoryRows").innerHTML=state.inventory.filter(i=>(i.nombre+" "+(state.categories.find(c=>c.id===i.categoria_id)?.nombre||"")).toLowerCase().includes(q)).map(i=>{
    const category=state.categories.find(c=>c.id===i.categoria_id)?.nombre||"—";
    const status=!i.disponible?"Inactivo":(i.stock<=i.min?"Bajo mínimo":"Disponible");
    const statusClass=!i.disponible?"cancelled":(i.stock<=i.min?"low":"done");
    return '<tr><td>'+safe(i.nombre)+'</td><td>'+safe(category)+'</td><td>'+Number(i.stock)+' '+safe(i.unidad)+'</td><td>'+Number(i.min)+' '+safe(i.unidad)+'</td><td><span class="data-status '+statusClass+'">'+status+'</span></td><td>'+(i.disponible?'<button class="small-action" data-inventory-edit-min="'+safe(i.id)+'">Cambiar mínimo</button> ':'')+'<button class="small-action" data-inventory-toggle="'+safe(i.id)+'">'+(i.disponible?"Desactivar":"Activar")+'</button></td></tr>';
  }).join("")||'<tr><td colspan="6">No hay artículos registrados.</td></tr>';
  $("inventoryItem").innerHTML=state.inventory.filter(i=>i.disponible).map(i=>'<option value="'+safe(i.id)+'">'+safe(i.nombre)+'</option>').join("");
  $("inventoryCount").textContent=state.inventory.filter(i=>i.disponible).length;
  $("inventoryLow").textContent=state.inventory.filter(i=>i.disponible&&i.stock<=i.min).length;
  $("inventoryMovementCount").textContent=state.inventoryMovements.length;
  $("inventoryMovementRows").innerHTML=state.inventoryMovements.map(m=>'<tr><td>'+safe(stamp(m.created_at))+'</td><td>'+safe(m.item)+'</td><td>'+safe(m.tipo)+'</td><td>'+Number(m.cantidad)+'</td><td>'+safe(m.employee||"—")+'</td><td>'+safe(m.observaciones||"—")+'</td></tr>').join("")||'<tr><td colspan="6">No hay movimientos registrados.</td></tr>';
}
function renderCashboxes(){
  const open=state.cashSessions.filter(c=>c.estado==="abierta");
  $("cashboxCount").textContent=state.cashboxes.length;
  $("cashboxOpenCount").textContent=open.length;
  $("cashboxOpeningTotal").textContent=money(open.reduce((sum,c)=>sum+Number(c.fondo_inicial||0),0));
  const linked=state.employees.filter(e=>e.activo&&e.auth_user_id);
  $("cashboxEmployee").innerHTML='<option value="">Seleccionar empleado vinculado</option>'+linked.map(e=>'<option value="'+safe(e.id)+'">'+safe(e.nombre)+' · '+safe(e.correo||"Cuenta vinculada")+'</option>').join("");
  $("cashboxSelect").innerHTML='<option value="">Seleccionar caja</option>'+state.cashboxes.filter(c=>c.activa).map(c=>'<option value="'+safe(c.id)+'">'+safe(c.nombre)+' · '+safe(c.codigo)+'</option>').join("");
  $("cashboxRows").innerHTML=state.cashboxes.map(c=>{
    const assignment=state.cashAssignments.find(a=>a.caja_id===c.id&&a.activo);
    const employee=assignment?state.employees.find(e=>e.id===assignment.empleado_id):null;
    const session=open.find(s=>s.caja_id===c.id);
    const assigned=employee?'<span>'+safe(employee.nombre)+'</span><small>'+safe(employee.correo||"Cuenta vinculada")+'</small>':"Sin asignar";
    const sessionText=session?'<span class="data-status done">Abierta</span>':'<span class="data-status cancelled">Cerrada</span>';
    const action=assignment&&employee?'<button class="small-action" data-cash-unassign="'+safe(employee.id)+'" data-cash-id="'+safe(c.id)+'">Retirar</button>':"—";
    return '<tr><td>'+safe(c.nombre)+'<small>'+safe(c.codigo)+'</small></td><td>'+assigned+'</td><td>'+sessionText+'</td><td>'+safe(session?stamp(session.apertura_at):"—")+'</td><td>'+money(session?.fondo_inicial||0)+'</td><td>'+action+'</td></tr>';
  }).join("")||'<tr><td colspan="6">No hay cajas registradas.</td></tr>';
  $("salesCashboxFilter").innerHTML='<option value="">Todas las cajas</option>'+state.cashboxes.map(c=>'<option value="'+safe(c.id)+'">'+safe(c.nombre)+'</option>').join("");
}
function renderCashSales(){
  const box=$("salesCashboxFilter").value,method=$("salesMethodFilter").value;
  const rows=state.sales.filter(s=>s.estado==="registrada"&&(!box||state.cashSessions.find(c=>c.id===s.sesion_caja_id)?.caja_id===box)&&(!method||state.payments.some(p=>p.venta_id===s.id&&p.metodo===method)));
  $("cashSalesTotal").textContent=money(rows.reduce((sum,s)=>sum+Number(s.total||0),0));
  $("cashSalesCount").textContent=rows.length;
  $("cashSalesRows").innerHTML=rows.map(s=>{
    const payment=state.payments.filter(p=>p.venta_id===s.id).map(p=>p.metodo+" "+money(p.monto)).join(", ")||"—";
    const cash=state.cashSessions.find(c=>c.id===s.sesion_caja_id);
    return '<tr><td>'+safe(stamp(s.fecha_venta))+'</td><td>'+safe(s.folio||s.id.slice(0,8))+'</td><td>'+safe(cash?.cashboxName||"Sin caja")+'</td><td>'+safe(s.employeeName||"—")+'</td><td>'+safe(payment)+'</td><td>'+safe(s.notas||"—")+'</td><td>'+money(s.total)+'</td></tr>';
  }).join("")||'<tr><td colspan="7">No hay ventas para los filtros seleccionados.</td></tr>';
}
function renderHome(){
  $("homeEmployees").textContent=state.employees.filter(e=>e.activo).length;
  $("homeAccounts").textContent=state.tables.filter(t=>t.estado==="abierta").length;
  $("homeCashboxes").textContent=state.cashSessions.filter(c=>c.estado==="abierta").length;
  $("homeInventory").textContent=state.inventory.length;
}
function renderAll(){
  renderEmployees();renderHistory();renderTables();renderInventory();renderCashboxes();renderCashSales();renderHome();
}
function show(view){
  const names={home:["Administración general","homeView"],employees:["Empleados","employeesView"],history:["Historial general","historyView"],tables:["Mesas y cuentas abiertas","tablesView"],inventory:["Inventario","inventoryView"],cashboxes:["Cajas y responsables","cashboxesView"],cashsales:["Ventas por caja","cashsalesView"]};
  const selected=names[view]||names.home;
  document.querySelectorAll(".view").forEach(el=>el.hidden=true);
  $(selected[1]).hidden=false;
  $("pageTitle").textContent=selected[0];
  document.querySelectorAll(".sidebar [data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
  window.scrollTo({top:0,behavior:"smooth"});
}
function scheduleTablesRealtimeRefresh(){
  if(!currentUser||document.visibilityState==="hidden")return;
  if(tableRefreshTimer)window.clearTimeout(tableRefreshTimer);
  tableRefreshTimer=window.setTimeout(()=>{
    tableRefreshTimer=null;
    refresh().catch(fail);
  },350);
}
async function subscribeTablesRealtime(){
  if(tableRealtimeChannel){
    await db.removeChannel(tableRealtimeChannel);
    tableRealtimeChannel=null;
  }
  tableRealtimeChannel=db.channel("rustik-mesas-cuentas-sync")
    .on("postgres_changes",{event:"*",schema:"public",table:"bd_mesas"},scheduleTablesRealtimeRefresh)
    .on("postgres_changes",{event:"*",schema:"public",table:"bd_cuentas"},scheduleTablesRealtimeRefresh)
    .on("postgres_changes",{event:"*",schema:"public",table:"bd_cuenta_detalles"},scheduleTablesRealtimeRefresh)
    .subscribe(status=>{
      if(status==="SUBSCRIBED"){
        console.info("Sincronización de mesas y cuentas conectada.");
      }else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT"){
        console.warn("Sincronización de mesas temporalmente desconectada:",status);
      }
    });
}
async function openAuthenticatedPanel(user){
  const {data:role,error}=await db.from("bd_usuario_roles").select("id").eq("usuario_id",user.id).eq("rol_id",OWNER_ROLE_ID).eq("activo",true).maybeSingle();
  if(error) throw error;
  if(!role) throw new Error("Tu cuenta inició sesión, pero no tiene asignado el rol Propietario activo.");
  currentUser=user;
  $("loginScreen").hidden=true;
  $("workspace").hidden=false;
  $("userEmail").textContent=user.email||"Cuenta autorizada";
  $("userRole").textContent="Propietario";
  try{
    await loadData();
    await subscribeTablesRealtime();
    const requestedView=new URLSearchParams(window.location.search).get("view");
    const allowedViews=["home","history","tables","inventory","cashboxes","cashsales"];
    show(allowedViews.includes(requestedView)?requestedView:"home");
    sessionMsg("Conectado a Supabase. Las operaciones se guardan en la base de datos.",false);
  }catch(error){
    console.error(error);
    sessionMsg("La sesión está autenticada, pero no se pudieron cargar todos los datos: "+(error.message||"Error de conexión"));
    throw error;
  }
}
async function restoreSession(){
  const {data,error}=await db.auth.getSession();
  if(error){msg("No se pudo comprobar la sesión. Intenta de nuevo.");return}
  if(data.session){
    try{await openAuthenticatedPanel(data.session.user)}
    catch(err){await db.auth.signOut();$("workspace").hidden=true;$("loginScreen").hidden=false;msg(err.message||"No tienes acceso autorizado.")}
  }
}
async function refresh(){
  await loadData();
}
function requireText(value,label){
  const v=String(value||"").trim();
  if(!v) throw new Error("El campo "+label+" es obligatorio.");
  return v;
}
function selectedWarehouse(){
  const warehouse=state.warehouses.find(w=>w.codigo==="ALM-PRINCIPAL"&&w.activo);
  if(!warehouse) throw new Error("No existe el almacén principal. Revisa la configuración inicial.");
  return warehouse.id;
}
function selectedBranch(){
  const branch=state.branches.find(b=>b.codigo==="PRINCIPAL"&&b.activa);
  if(!branch) throw new Error("No existe la sucursal principal.");
  return branch.id;
}
function selectedOpenCashSession(id){
  const session=state.cashSessions.find(c=>c.id===id&&c.estado==="abierta");
  if(!session) throw new Error("Selecciona una sesión de caja abierta.");
  return session;
}
function lockForm(form){
  if(form.dataset.submitting==="true")return null;
  form.dataset.submitting="true";
  form.setAttribute("aria-busy","true");
  return ()=>{
    form.dataset.submitting="false";
    form.removeAttribute("aria-busy");
  };
}
function bindEvents(){
  $("loginForm").addEventListener("submit",async e=>{
    e.preventDefault();
    const button=$("loginButton");button.disabled=true;button.textContent="VERIFICANDO...";msg("");
    try{
      const {data,error}=await db.auth.signInWithPassword({email:$("loginEmail").value.trim(),password:$("loginPassword").value});
      if(error) throw error;
      await openAuthenticatedPanel(data.user);
      msg("Sesión iniciada correctamente.",false);
    }catch(error){
      await db.auth.signOut();
      msg(error.message==="Invalid login credentials"?"Correo o contraseña incorrectos.":(error.message||"No fue posible iniciar sesión."));
    }finally{button.disabled=false;button.textContent="ENTRAR AL PANEL"}
  });
  $("logoutButton").addEventListener("click",async()=>{
    try{
      if(tableRealtimeChannel){await db.removeChannel(tableRealtimeChannel);tableRealtimeChannel=null;}
      if(tableRefreshTimer){window.clearTimeout(tableRefreshTimer);tableRefreshTimer=null;}
      await db.auth.signOut();
      currentUser=null;state=structuredClone(empty);$("workspace").hidden=true;$("loginScreen").hidden=false;$("loginForm").reset();msg("");
    }catch(error){fail(error)}
  });
  const attendanceUrl=new URL("./marcar-asistencia.html",window.location.href);
  attendanceUrl.searchParams.set("v","20261211-shift-v2");
  $("attendanceLink").href=attendanceUrl.href;
  const attendancePanel=$("attendanceQrPanel");
  let attendanceQrReady=false;
  const renderAttendanceQr=()=>{
    attendanceQrReady=false;
    const canvas=$("attendanceQr");
    const status=$("sessionMessage");
    if(!window.QRCode||typeof QRCode.toCanvas!=="function"){
      status.textContent="No se pudo cargar el generador del QR. Recarga la página.";
      return;
    }
    status.textContent="Generando código QR…";
    QRCode.toCanvas(canvas,$("attendanceLink").href,{width:220,margin:3,errorCorrectionLevel:"H"})
      .then(()=>{attendanceQrReady=true;status.textContent="QR listo. Escanéalo para abrir el checador de asistencia.";})
      .catch(error=>{
        console.error("QR asistencia",error);
        status.textContent="No se pudo generar el QR. Usa el botón Abrir checador.";
      });
  };
  $("printAttendanceQr").addEventListener("click",()=>{
    const canvas=$("attendanceQr");
    if(!canvas||!attendanceQrReady){
      sessionMsg("Primero espera a que el QR termine de generarse.",true);
      return;
    }
    const image=canvas.toDataURL("image/png");
    const printWindow=window.open("","_blank","width=520,height=680");
    if(!printWindow){
      sessionMsg("Permite las ventanas emergentes para imprimir el QR.",true);
      return;
    }
    printWindow.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>QR de asistencia · LA RUSTI-K</title><style>
      *{box-sizing:border-box}
      body{margin:0;padding:35px;background:#fff;color:#111;font-family:Arial,sans-serif;text-align:center}
      main{width:100%;max-width:420px;margin:0 auto;padding:28px;border:2px solid #111;border-radius:16px}
      .brand{font-size:14px;letter-spacing:3px;font-weight:700}
      h1{margin:14px 0 8px;font-size:24px}
      p{font-size:14px;line-height:1.5}
      img{display:block;width:260px;height:260px;max-width:100%;margin:20px auto}
      small{display:block;margin-top:18px;font-size:11px;color:#444}
      @media print{body{padding:0}main{border:0}}
    </style></head><body><main><div class="brand">LA RUSTI-K BURGER 2</div><h1>CHECADOR DE ASISTENCIA</h1><p>Escanea este código al llegar para abrir el checador e iniciar sesión.</p><img src="${image}" alt="Código QR de asistencia"><p>Registra tu entrada al comenzar y pulsa <strong>TERMINAR TURNO</strong> al salir.</p><small>Este QR es permanente. No lo retires de la entrada del personal.</small></main><script>window.onload=()=>window.print();<\/script></body></html>`);
    printWindow.document.close();
  });
  attendancePanel.addEventListener("toggle",()=>{
    if(attendancePanel.open)renderAttendanceQr();
  });
  if(attendancePanel.open)renderAttendanceQr();
  document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>show(b.dataset.view)));
  $("employeeSearch").addEventListener("input",renderEmployees);
  $("employeeForm").addEventListener("submit",async e=>{
    e.preventDefault();const form=e.currentTarget;const unlock=lockForm(form);if(!unlock)return;const v=Object.fromEntries(new FormData(form));
    try{

      const {error}=await db.from("bd_empleados").insert({nombre:requireText(v.name,"nombre"),telefono:v.phone.trim()||null,correo:v.email.trim()||null,puesto:v.role,creado_por:currentUser.id});
      if(error)throw error;
      form.reset();await refresh();show("employees");
    }catch(error){fail(error)}finally{unlock()}
  });
  $("employeeRows").addEventListener("click",async e=>{
    const b=e.target.closest("[data-employee-toggle]");if(!b)return;
    const employee=state.employees.find(x=>x.id===b.dataset.employeeToggle);if(!employee)return;
    try{

      const {error}=await db.from("bd_empleados").update({activo:!employee.activo,actualizado_por:currentUser.id}).eq("id",employee.id);
      if(error)throw error;
      await refresh();
    }catch(error){fail(error)}
  });
  $("historySearch").addEventListener("input",renderHistory);
  $("historyFilter").addEventListener("change",renderHistory);
  $("tableSearch").addEventListener("input",renderTables);
  $("printTableQrs").addEventListener("click",async()=>{
    try{
      await tableQrGeneration;
      document.body.classList.add("print-qr");
      const cleanup=()=>document.body.classList.remove("print-qr");
      window.addEventListener("afterprint",cleanup,{once:true});
      window.print();
      window.setTimeout(cleanup,1500);
    }catch(error){
      sessionMsg("No fue posible preparar los códigos QR. Recarga el panel.",true);
    }
  });
  $("tableForm").addEventListener("submit",async e=>{
    e.preventDefault();const form=e.currentTarget;const unlock=lockForm(form);if(!unlock)return;const v=Object.fromEntries(new FormData(form));
    try{
      const label=requireText(v.table,"mesa");
      const mesa=state.mesas.find(m=>m.nombre===label);
      if(!mesa||!mesa.activa)throw new Error("Selecciona una mesa activa.");
      if(mesa.estado!=="disponible")throw new Error("Esta mesa ya está ocupada o reservada.");
      const id=await rpc("bd_abrir_cuenta_panel",{p_mesa_id:mesa.id,p_nombre:(v.customer.trim()||label),p_total:0,p_responsable_empleado_id:v.employee||null});
      form.reset();await refresh();show("tables");openAccountWorkspace(id);
    }catch(error){fail(error)}finally{unlock()}
  });
  $("tableRows").addEventListener("click",async e=>{
    const open=e.target.closest("[data-account-open]");
    if(open){openAccountWorkspace(open.dataset.accountOpen);return;}
  });
  $("mesaRows").addEventListener("click",async e=>{
    const button=e.target.closest("[data-mesa-toggle]");if(!button)return;
    const mesa=state.mesas.find(m=>m.id===button.dataset.mesaToggle);if(!mesa)return;
    try{
      if(["ocupada","reservada"].includes(mesa.estado))throw new Error("No puedes desactivar una mesa ocupada o reservada.");
      const {error}=await db.from("bd_mesas").update({activa:!mesa.activa,estado:mesa.activa?"inactiva":"disponible"}).eq("id",mesa.id);
      if(error)throw error;
      await refresh();
    }catch(error){fail(error)}
  });
  $("closeAccountWorkspace").addEventListener("click",()=>{state.selectedAccountId=null;renderAccountWorkspace();});
  $("accountItemForm").addEventListener("submit",async e=>{
    e.preventDefault();const form=e.currentTarget;const unlock=lockForm(form);if(!unlock)return;const v=Object.fromEntries(new FormData(form));
    try{
      const account=state.tables.find(t=>t.id===state.selectedAccountId&&t.estado==="abierta");
      if(!account)throw new Error("Selecciona una cuenta abierta.");
      const article=state.articles.find(a=>a.id===v.article&&a.disponible);
      if(!article)throw new Error("Selecciona un artículo disponible.");
      const quantity=Number(v.quantity);
      if(!Number.isFinite(quantity)||quantity<=0)throw new Error("La cantidad debe ser mayor que cero.");
      await rpc("bd_agregar_articulo_cuenta",{p_cuenta_id:account.id,p_articulo_id:article.id,p_cantidad:quantity,p_notas:v.notes.trim()||null});
      form.reset();await refresh();state.selectedAccountId=account.id;renderAccountWorkspace();
    }catch(error){fail(error)}finally{unlock()}
  });
  $("accountPaymentForm").addEventListener("submit",async e=>{
    e.preventDefault();const form=e.currentTarget;const unlock=lockForm(form);if(!unlock)return;const v=Object.fromEntries(new FormData(form));
    try{
      const account=state.tables.find(t=>t.id===state.selectedAccountId&&t.estado==="abierta");
      if(!account)throw new Error("Selecciona una cuenta abierta.");
      const details=state.accountDetails.filter(d=>d.cuenta_id===account.id);
      if(!details.length)throw new Error("Agrega al menos un artículo antes de cobrar.");
      const total=details.reduce((sum,d)=>sum+Number(d.cantidad)*Number(d.precio_unitario),0);
      if(total<=0)throw new Error("El total debe ser mayor que cero.");
      const session=selectedOpenCashSession(v.cashSession);
      const tracks=details.some(d=>state.articles.find(a=>a.id===d.articulo_id)?.controla_inventario);
      const warehouse=tracks?state.warehouses.find(w=>w.id===v.warehouse):null;
      if(tracks&&!warehouse)throw new Error("Selecciona el almacén para descontar existencias.");
      const method=v.method;
      if(!["efectivo","tarjeta","transferencia","otro"].includes(method))throw new Error("Forma de pago no válida.");
      await rpc("bd_cobrar_cuenta",{p_cuenta_id:account.id,p_pagos:[{metodo:method,monto:Number(total.toFixed(2)),referencia:v.reference.trim()||null}],p_almacen_id:warehouse?.id||null,p_sesion_caja_id:session.id,p_descuento:0,p_impuestos:0});
      state.selectedAccountId=null;form.reset();await refresh();
      notify("Cuenta cobrada correctamente. La venta, el pago y el inventario quedaron registrados.");
    }catch(error){fail(error)}finally{unlock()}
  });
$("inventorySearch").addEventListener("input",renderInventory);
  $("inventoryItemForm").addEventListener("submit",async e=>{
    e.preventDefault();const form=e.currentTarget;const unlock=lockForm(form);if(!unlock)return;const v=Object.fromEntries(new FormData(form));
    try{

      await rpc("bd_crear_articulo_inventario_panel",{p_nombre:requireText(v.name,"artículo"),p_categoria:v.category.trim()||null,p_unidad:requireText(v.unit,"unidad"),p_stock_inicial:Number(v.stock||0),p_minimo:Number(v.min||0)});
      form.reset();await refresh();show("inventory");
    }catch(error){fail(error)}finally{unlock()}
  });
  $("inventoryRows").addEventListener("click",async e=>{
    const toggle=e.target.closest("[data-inventory-toggle]");
    const edit=e.target.closest("[data-inventory-edit-min]");
    if(!toggle&&!edit)return;
    const id=(toggle||edit).dataset.inventoryToggle||(toggle||edit).dataset.inventoryEditMin;
    const item=state.inventory.find(x=>x.id===id);if(!item)return;
    try{

      if(toggle){
        const {error}=await db.from("bd_articulos").update({disponible:!item.disponible,publicado:item.disponible?false:item.publicado,actualizado_por:currentUser.id}).eq("id",item.id);
        if(error)throw error;
      }else{
        const rawMin=prompt("Nueva existencia mínima para "+item.nombre+":",String(item.min));
        if(rawMin===null||rawMin.trim()==="")return;
        const min=Number(rawMin);
        if(!Number.isFinite(min)||min<0)return;
        await rpc("bd_actualizar_minimo_inventario_panel",{p_articulo_id:item.id,p_almacen_id:selectedWarehouse(),p_minimo:min});
      }
      await refresh();
    }catch(error){fail(error)}
  });
  $("inventoryMovementForm").addEventListener("submit",async e=>{
    e.preventDefault();const form=e.currentTarget;const unlock=lockForm(form);if(!unlock)return;const v=Object.fromEntries(new FormData(form));
    try{

      const item=state.inventory.find(x=>x.id===v.item);
      if(!item)throw new Error("Selecciona un artículo.");
      const quantity=Number(v.quantity);
      if(!Number.isFinite(quantity)||quantity<=0)throw new Error("Cantidad no válida.");
      const warehouse=selectedWarehouse();
      await rpc("bd_registrar_movimiento_inventario_panel",{
        p_articulo_id:item.id,p_tipo:v.type.toLowerCase(),p_cantidad:quantity,
        p_almacen_origen_id:v.type==="Salida"?warehouse:null,
        p_almacen_destino_id:v.type==="Entrada"?warehouse:null,
        p_observaciones:v.notes.trim()||null,p_costo_unitario:null
      });
      form.reset();await refresh();
    }catch(error){fail(error)}finally{unlock()}
  });
  $("cashboxForm").addEventListener("submit",async e=>{
    e.preventDefault();const form=e.currentTarget;const unlock=lockForm(form);if(!unlock)return;const v=Object.fromEntries(new FormData(form));
    try{
      if(!v.employee||!v.cashbox)throw new Error("Selecciona empleado y caja.");
      await rpc("bd_asignar_caja_empleado",{p_empleado_id:v.employee,p_caja_id:v.cashbox,p_activo:true});
      form.reset();await refresh();
    }catch(error){fail(error)}finally{unlock()}
  });
  $("createCashboxForm").addEventListener("submit",async e=>{
    e.preventDefault();const form=e.currentTarget;const unlock=lockForm(form);if(!unlock)return;const v=Object.fromEntries(new FormData(form));
    try{
      const id=await rpc("bd_crear_caja",{p_codigo:requireText(v.code,"código"),p_nombre:requireText(v.name,"nombre")});
      form.reset();await refresh();$("cashboxSelect").value=id;
      notify("Caja creada. Ahora puedes asignarla a un empleado con cuenta vinculada.");
    }catch(error){fail(error)}finally{unlock()}
  });
  $("cashboxRows").addEventListener("click",async e=>{
    const b=e.target.closest("[data-cash-unassign]");if(!b)return;
    try{
      await rpc("bd_asignar_caja_empleado",{p_empleado_id:b.dataset.cashUnassign,p_caja_id:b.dataset.cashId,p_activo:false});
      await refresh();
    }catch(error){fail(error)}
  });
  $("salesCashboxFilter").addEventListener("change",renderCashSales);
  $("salesMethodFilter").addEventListener("change",renderCashSales);
}
function start(){
  bindEvents();
  $("workspace").hidden=true;
  $("loginScreen").hidden=false;
  restoreSession();
}
if(!window.supabase||!window.supabase.createClient){
  msg("No se pudo cargar la conexión con Supabase. Recarga la página.");
  return;
}
start();
})();