/* LA RUSTI-K BURGER 2 · EMPLEADOS */
(function(){
"use strict";
const URL="https://ofrhornuybsxqtmlmuqw.supabase.co";
const KEY="sb_publishable_f6wYBCnKGo4eKRZWqNSm4Q_2T9zdG8u";
const OWNER_ROLE_ID="3303f5d9-824d-420c-868a-28df030ab4ed";
const db=window.supabase.createClient(URL,KEY);
const $=id=>document.getElementById(id);
const safe=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const state={employees:[],roles:[],permissions:[],rolePermissions:[],assignments:[],attendance:[]};
let currentUser=null;
let selectedRoleId="";
let attendanceRealtimeChannel=null;
function message(text,isError){
  $("pageMessage").textContent=text||"";
  $("pageMessage").classList.toggle("error",!!isError);
}
function loginMessage(text,isError){
  $("loginMessage").textContent=text||"";
  $("loginMessage").classList.toggle("error",!!text&&!!isError);
}
function fail(error){console.error("[Empleados]",error);message(error?.message||"Ocurrió un error.",true)}
function todayLocal(){
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Mexico_City",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
  const part=name=>parts.find(x=>x.type===name)?.value||"";
  return part("year")+"-"+part("month")+"-"+part("day");
}
function dateMinusDays(days){
  const d=new Date();d.setDate(d.getDate()-days);
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Mexico_City",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(d);
  const part=name=>parts.find(x=>x.type===name)?.value||"";
  return part("year")+"-"+part("month")+"-"+part("day");
}
function dateTime(value){
  return value?new Date(value).toLocaleString("es-MX",{timeZone:"America/Mexico_City",dateStyle:"short",timeStyle:"short"}):"—";
}
function timeOnly(value){
  return value?new Date(value).toLocaleTimeString("es-MX",{timeZone:"America/Mexico_City",hour:"2-digit",minute:"2-digit"}):"—";
}
async function queryData(query){
  const {data,error}=await query;
  if(error)throw error;
  return data||[];
}
async function openPanel(user){
  const rows=await queryData(db.from("bd_usuario_roles").select("rol_id").eq("usuario_id",user.id).eq("rol_id",OWNER_ROLE_ID).eq("activo",true));
  if(!rows.length)throw new Error("Esta sección está reservada a la cuenta Propietario.");
  currentUser=user;
  $("loginScreen").hidden=true;
  $("workspace").hidden=false;
  $("userEmail").textContent=user.email||"Cuenta Propietario";
  await loadData();
  subscribeAttendanceRealtime();
}
async function loadData(){
  const [employees,roles,permissions,rolePermissions,assignments]=await Promise.all([
    queryData(db.from("bd_empleados").select("id,nombre,telefono,correo,puesto,activo,notas,auth_user_id,created_at,updated_at").order("nombre")),
    queryData(db.from("bd_roles").select("id,codigo,nombre,descripcion,es_sistema").order("nombre")),
    queryData(db.from("bd_permisos").select("id,codigo,descripcion").order("codigo")),
    queryData(db.from("bd_rol_permisos").select("rol_id,permiso_id")),
    queryData(db.from("bd_usuario_roles").select("usuario_id,rol_id,activo"))
  ]);
  state.employees=employees;
  state.roles=roles;
  state.permissions=permissions;
  state.rolePermissions=rolePermissions;
  state.assignments=assignments;
  await loadAttendance();
  renderAll();
}
function activeRoles(userId){
  return state.assignments.filter(a=>a.usuario_id===userId&&a.activo).map(a=>state.roles.find(r=>r.id===a.rol_id)).filter(Boolean);
}
function renderAll(){
  $("countAll").textContent=state.employees.length;
  $("countActive").textContent=state.employees.filter(e=>e.activo).length;
  $("countLinked").textContent=state.employees.filter(e=>e.auth_user_id).length;
  $("countAttendance").textContent=state.attendance.filter(a=>a.fecha_local===todayLocal()&&a.entrada_at).length;
  renderEmployees();
  renderSelectors();
  renderAssignments();
  renderRoles();
  renderAttendance();
}
function renderEmployees(){
  const q=$("employeeSearch").value.trim().toLowerCase();
  const rows=state.employees.filter(e=>[e.nombre,e.correo,e.telefono,e.puesto].join(" ").toLowerCase().includes(q));
  $("employeeRows").innerHTML=rows.map(e=>{
    const roles=e.auth_user_id?activeRoles(e.auth_user_id).map(r=>r.nombre).join(", "):"Sin cuenta";
    return '<tr><td><span class="employee-name">'+safe(e.nombre)+'</span><span class="employee-sub">'+safe(e.correo||"Sin correo")+'</span></td><td>'+safe(e.telefono||"—")+'</td><td>'+safe(e.puesto)+'</td><td>'+safe(roles)+'</td><td><span class="data-status '+(e.activo?"done":"cancelled")+'">'+(e.activo?"Activo":"Inactivo")+'</span></td><td><div class="employee-actions"><button data-edit="'+safe(e.id)+'">Editar</button><button data-toggle="'+safe(e.id)+'" class="'+(e.activo?"danger":"")+'">'+(e.activo?"Desactivar":"Activar")+'</button></div></td></tr>';
  }).join("")||'<tr><td colspan="6">No hay empleados registrados.</td></tr>';
}
function renderSelectors(){
  const available=state.employees.filter(e=>e.activo&&!e.auth_user_id&&e.correo);
  const linked=state.employees.filter(e=>e.activo&&e.auth_user_id);
  const operational=state.roles.filter(r=>r.codigo!=="propietario");
  const opts=(rows,label,selected)=>'<option value="">'+label+'</option>'+rows.map(r=>'<option value="'+safe(r.id)+'" '+(r.id===selected?"selected":"")+'>'+safe(r.nombre)+(r.correo?" · "+safe(r.correo):"")+'</option>').join("");
  $("inviteEmployee").innerHTML=opts(available,"Seleccionar empleado");
  $("assignEmployee").innerHTML=opts(linked,"Seleccionar cuenta vinculada");
  const roleOpts='<option value="">Seleccionar rol</option>'+operational.map(r=>'<option value="'+safe(r.codigo)+'">'+safe(r.nombre)+'</option>').join("");
  $("inviteRole").innerHTML=roleOpts;
  $("assignRole").innerHTML=roleOpts;
  $("attendanceEmployee").innerHTML='<option value="">Todos los empleados</option>'+state.employees.map(e=>'<option value="'+safe(e.id)+'">'+safe(e.nombre)+'</option>').join("");
  const picker=$("rolePicker");
  const previous=selectedRoleId||picker.value;
  picker.innerHTML=state.roles.map(r=>'<option value="'+safe(r.id)+'">'+safe(r.nombre)+(r.es_sistema?" · sistema":" · personalizado")+'</option>').join("");
  if(previous&&state.roles.some(r=>r.id===previous))picker.value=previous;
  else if(state.roles.length)picker.value=state.roles[0].id;
  selectedRoleId=picker.value||"";
}
function renderAssignments(){
  const linked=state.employees.filter(e=>e.auth_user_id);
  const rows=[];
  linked.forEach(e=>{
    const roles=activeRoles(e.auth_user_id);
    if(!roles.length){
      rows.push('<tr><td>'+safe(e.nombre)+'</td><td>'+safe(e.correo||"—")+'</td><td>Sin rol activo</td><td>—</td></tr>');
      return;
    }
    roles.forEach(r=>{
      rows.push('<tr><td>'+safe(e.nombre)+'</td><td>'+safe(e.correo||"—")+'</td><td>'+safe(r.nombre)+'</td><td><button class="small-action" data-remove-role="'+safe(e.auth_user_id)+'" data-role-code="'+safe(r.codigo)+'">Quitar rol</button></td></tr>');
    });
  });
  $("assignmentRows").innerHTML=rows.join("")||'<tr><td colspan="4">Todavía no hay cuentas de empleados vinculadas.</td></tr>';
}
function renderRoles(){
  const picker=$("rolePicker");
  if(!picker.value)return;
  selectedRoleId=picker.value;
  const role=state.roles.find(r=>r.id===selectedRoleId);
  if(!role)return;
  $("roleList").innerHTML=state.roles.map(r=>'<button type="button" class="role-option '+(r.id===role.id?"active":"")+'" data-pick-role="'+safe(r.id)+'">'+safe(r.nombre)+'<small>'+(r.es_sistema?"Rol del sistema":"Rol personalizado")+'</small></button>').join("");
  const codes=state.rolePermissions.filter(x=>x.rol_id===role.id).map(x=>state.permissions.find(p=>p.id===x.permiso_id)?.codigo).filter(Boolean);
  $("roleId").value=role.id;
  $("roleCode").value=role.codigo;
  $("roleName").value=role.nombre;
  $("roleDescription").value=role.descripcion||"";
  const isOwner=role.codigo==="propietario";
  $("roleCode").disabled=true;
  $("roleName").disabled=true;
  $("roleDescription").disabled=true;
  $("roleSave").disabled=isOwner;
  $("roleMode").textContent=isOwner?"El rol Propietario conserva el control total y no se modifica.":"Marca manualmente los permisos que el dueño autoriza para este rol. No hay permisos automáticos por puesto.";

  $("permissionGrid").innerHTML=state.permissions.map(p=>{
    const checked=codes.includes(p.codigo);
    return '<label class="permission-item"><input type="checkbox" data-permission="'+safe(p.codigo)+'" '+(checked?"checked ":"")+(isOwner?"disabled":"")+'><span>'+safe(p.descripcion||p.codigo)+'<code>'+safe(p.codigo)+'</code></span></label>';
  }).join("");
}
function newRole(){
  selectedRoleId="";
  $("rolePicker").value="";
  $("roleId").value="";
  $("roleCode").value="";
  $("roleName").value="";
  $("roleDescription").value="";
  $("roleCode").disabled=false;
  $("roleName").disabled=false;
  $("roleDescription").disabled=false;
  $("roleSave").disabled=false;
  $("roleMode").textContent="Nuevo rol personalizado. El código debe iniciar con letra minúscula y usar solo letras, números o guion bajo.";
  $("roleList").querySelectorAll(".role-option").forEach(x=>x.classList.remove("active"));
  $("permissionGrid").innerHTML=state.permissions.map(p=>'<label class="permission-item"><input type="checkbox" data-permission="'+safe(p.codigo)+'"><span>'+safe(p.descripcion||p.codigo)+'<code>'+safe(p.codigo)+'</code></span></label>').join("");
}
async function loadAttendance(){
  let query=db.from("bd_asistencias").select("id,empleado_id,fecha_local,entrada_at,salida_at").gte("fecha_local",$("attendanceFrom").value||dateMinusDays(7)).lte("fecha_local",$("attendanceTo").value||todayLocal()).order("fecha_local",{ascending:false}).order("entrada_at",{ascending:false}).limit(1000);
  if($("attendanceEmployee").value)query=query.eq("empleado_id",$("attendanceEmployee").value);
  try{
    state.attendance=await queryData(query);
  }catch(error){
    state.attendance=[];
    message("No se pudo leer el historial de asistencia: "+(error.message||"Permiso o conexión"),true);
  }
}
function renderAttendance(){
  $("attendanceRows").innerHTML=state.attendance.map(a=>{
    const employee=state.employees.find(e=>e.id===a.empleado_id);
    const duration=a.entrada_at&&a.salida_at?Math.max(0,Math.round((new Date(a.salida_at)-new Date(a.entrada_at))/60000))+" min":a.entrada_at?"Salida pendiente":"—";
    return '<tr><td>'+safe(a.fecha_local)+'</td><td>'+safe(employee?.nombre||"Empleado")+'</td><td>'+safe(timeOnly(a.entrada_at))+'</td><td>'+safe(timeOnly(a.salida_at))+'</td><td>'+safe(duration)+'</td></tr>';
  }).join("")||'<tr><td colspan="5">No hay asistencias para el periodo seleccionado.</td></tr>';
}

let attendanceQrReady=false;
function renderAttendanceQr(){
  const qrImage=$("attendanceQr");
  if(!qrImage)return;
  const status=$("attendanceQrStatus");
  const qrFile=new URL("./images/Captura%20de%20pantalla%202026-12-11%20210146.png",window.location.href);
  $("attendanceQrLink").href=new URL("./marcar-asistencia.html",window.location.href).href;
  if(qrImage.complete&&qrImage.naturalWidth>0){
    attendanceQrReady=true;
    status.textContent="QR listo. Es el mismo código para todo el personal.";
    return;
  }
  qrImage.onload=function(){
    attendanceQrReady=true;
    status.textContent="QR listo. Es el mismo código para todo el personal.";
  };
  qrImage.onerror=function(){
    attendanceQrReady=false;
    status.textContent="No se encontró la imagen del QR en la carpeta images.";
  };
  if(!qrImage.getAttribute("src"))qrImage.src=qrFile.href;
}
function printAttendanceQr(){
  const qrImage=$("attendanceQr");
  if(!qrImage||!qrImage.complete||qrImage.naturalWidth===0){
    $("attendanceQrStatus").textContent="La imagen del QR todavía no está disponible.";
    return;
  }
  const printWindow=window.open("","_blank","width=520,height=680");
  if(!printWindow){$("attendanceQrStatus").textContent="Permite las ventanas emergentes para imprimir.";return;}
  const image=qrImage.src;
  printWindow.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>QR de asistencia · LA RUSTI-K</title><style>body{margin:0;padding:35px;font-family:Arial,sans-serif;text-align:center;color:#111}main{max-width:420px;margin:auto;padding:25px;border:2px solid #111;border-radius:14px}img{display:block;width:280px;height:280px;object-fit:contain;margin:20px auto}h1{font-size:24px}p{line-height:1.5}@media print{body{padding:0}main{border:0}}</style></head><body><main><strong>LA RUSTI-K BURGER 2</strong><h1>ASISTENCIA DEL PERSONAL</h1><p>Escanea este código QR para abrir el checador.</p><img src="'+image+'"><small>Un solo QR para todo el personal</small></main><script>window.onload=()=>window.print()<\/script></body></html>');
  printWindow.document.close();
}
function showTab(tab){
  ["directory","access","attendance"].forEach(name=>{
    $(name+"Tab").hidden=name!==tab;
    document.querySelector('[data-tab="'+name+'"]').classList.toggle("active",name===tab);
  });
  if(tab==="attendance")renderAttendanceQr();
}
function resetEmployeeForm(){
  $("employeeForm").reset();
  $("employeeId").value="";
  $("employeeFormTitle").textContent="Agregar empleado";
  $("employeeSave").textContent="GUARDAR EMPLEADO";
  $("employeeCancel").hidden=true;
  $("employeeEmail").disabled=false;
}
function editEmployee(id){
  const e=state.employees.find(x=>x.id===id);
  if(!e)return;
  $("employeeId").value=e.id;
  $("employeeName").value=e.nombre||"";
  $("employeeEmail").value=e.correo||"";
  $("employeePhone").value=e.telefono||"";
  $("employeePosition").value=e.puesto||"";
  $("employeeNotes").value=e.notas||"";
  $("employeeEmail").disabled=!!e.auth_user_id;
  $("employeeFormTitle").textContent="Editar empleado";
  $("employeeSave").textContent="GUARDAR CAMBIOS";
  $("employeeCancel").hidden=false;
  window.scrollTo({top:0,behavior:"smooth"});
}
async function saveEmployee(event){
  event.preventDefault();
  const id=$("employeeId").value;
  const payload={
    nombre:$("employeeName").value.trim(),
    correo:$("employeeEmail").value.trim().toLowerCase()||null,
    telefono:$("employeePhone").value.trim()||null,
    puesto:$("employeePosition").value.trim(),
    notas:$("employeeNotes").value.trim()||null
  };
  if(payload.nombre.length<2)throw new Error("Escribe el nombre completo del empleado.");
  if(payload.puesto.length<2)throw new Error("Escribe el puesto del empleado.");
  if(id){
    const existing=state.employees.find(e=>e.id===id);
    if(existing?.auth_user_id&&payload.correo!==existing.correo)throw new Error("Este empleado ya tiene cuenta vinculada. No cambies su correo desde la ficha.");
    const {error}=await db.from("bd_empleados").update({...payload,actualizado_por:currentUser.id}).eq("id",id);
    if(error)throw error;
    message("Ficha del empleado actualizada.");
  }else{
    const {error}=await db.from("bd_empleados").insert({...payload,creado_por:currentUser.id});
    if(error)throw error;
    message("Empleado registrado.");
  }
  resetEmployeeForm();
  await loadData();
}
async function toggleEmployee(id){
  const e=state.employees.find(x=>x.id===id);
  if(!e)return;
  const next=!e.activo;
  const promptText=next?"¿Activar nuevamente a "+e.nombre+"?":"¿Desactivar a "+e.nombre+"? Su acceso y sus permisos quedarán suspendidos; su historial se conservará.";
  if(!window.confirm(promptText))return;
  const {data,error}=await db.rpc("bd_establecer_empleado_activo",{p_empleado_id:e.id,p_activo:next});
  if(error)throw error;
  if(data!==true)throw new Error("No se pudo actualizar el estado del empleado.");
  message(next?"Empleado activado.":"Empleado desactivado; su ficha e historial se conservaron.");
  await loadData();
}
async function sendInvite(event){
  event.preventDefault();
  const employeeId=$("inviteEmployee").value;
  const role=$("inviteRole").value;
  if(!employeeId||!role)throw new Error("Selecciona al empleado y el rol de acceso.");
  const employee=state.employees.find(e=>e.id===employeeId);
  if(!employee||!employee.activo||employee.auth_user_id||!employee.correo)throw new Error("Revisa que el empleado esté activo, tenga correo y aún no tenga cuenta.");
  $("inviteForm").querySelector("button").disabled=true;
  try{
    const {data,error}=await db.functions.invoke("bd-invitar-usuario",{body:{employee_id:employeeId,rol:role}});
    if(error)throw error;
    if(!data?.ok)throw new Error(data?.error||"No se pudo enviar la invitación.");
    message("Invitación enviada a "+employee.correo+". La cuenta quedó vinculada a su ficha.");
    $("inviteForm").reset();
    await loadData();
  }finally{$("inviteForm").querySelector("button").disabled=false;}
}
async function assignRole(event){
  event.preventDefault();
  const employee=state.employees.find(e=>e.id===$("assignEmployee").value);
  const role=$("assignRole").value;
  if(!employee?.auth_user_id||!role)throw new Error("Selecciona una cuenta vinculada y el rol.");
  const {error}=await db.rpc("bd_asignar_rol",{p_usuario_id:employee.auth_user_id,p_codigo_rol:role});
  if(error)throw error;
  message("Rol asignado a "+employee.nombre+".");
  $("assignForm").reset();
  await loadData();
}
async function removeRole(userId,code){
  if(!window.confirm("¿Quitar el rol "+code+" de esta cuenta?"))return;
  const {data,error}=await db.rpc("bd_quitar_rol",{p_usuario_id:userId,p_codigo_rol:code});
  if(error)throw error;
  if(data!==true)throw new Error("No se pudo quitar el rol.");
  message("Rol retirado.");
  await loadData();
}
async function saveRole(event){
  event.preventDefault();
  const id=$("roleId").value;
  const code=$("roleCode").value.trim().toLowerCase();
  const name=$("roleName").value.trim();
  const description=$("roleDescription").value.trim();
  const permissions=Array.from(document.querySelectorAll("[data-permission]:checked")).map(x=>x.dataset.permission);
  if(!/^[a-z][a-z0-9_]{2,30}$/.test(code))throw new Error("El código debe tener de 3 a 31 caracteres, iniciar con letra minúscula y usar letras, números o guion bajo.");
  if(name.length<3)throw new Error("El nombre del rol debe tener al menos 3 caracteres.");
  let result;
  if(id){
    const role=state.roles.find(r=>r.id===id);
    if(!role||role.codigo==="propietario")throw new Error("El rol Propietario está protegido.");
    result=await db.rpc("bd_actualizar_permisos_rol",{p_rol_id:id,p_permisos:permissions});
    if(result.error)throw result.error;
    message("Permisos del rol actualizado.");
  }else{
    result=await db.rpc("bd_crear_rol",{p_codigo:code,p_nombre:name,p_descripcion:description||null,p_permisos:permissions});
    if(result.error)throw result.error;
    message("Rol personalizado creado.");
  }
  await loadData();
  const createdId=typeof result.data==="string"?result.data:"";
  if(createdId&&state.roles.some(r=>r.id===createdId))$("rolePicker").value=createdId;
  renderRoles();
}
async function refreshAttendance(){
  if($("attendanceFrom").value&&$("attendanceTo").value&&$("attendanceFrom").value>$("attendanceTo").value)throw new Error("La fecha inicial no puede ser posterior a la fecha final.");
  await loadAttendance();
  renderAttendance();
  $("countAttendance").textContent=state.attendance.filter(a=>a.fecha_local===todayLocal()&&a.entrada_at).length;
}
function subscribeAttendanceRealtime(){
  if(attendanceRealtimeChannel){
    db.removeChannel(attendanceRealtimeChannel);
    attendanceRealtimeChannel=null;
  }
  attendanceRealtimeChannel=db.channel("rustik-asistencia-admin")
    .on("postgres_changes",{
      event:"*",
      schema:"public",
      table:"bd_asistencias"
    },()=>{
      refreshAttendance().catch(fail);
    })
    .subscribe(status=>{
      if(status==="SUBSCRIBED"){
        console.info("Sincronización de asistencia conectada.");
      }else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT"){
        console.warn("Sincronización de asistencia temporalmente desconectada:",status);
      }
    });
}
function refreshAttendanceWhenVisible(){
  if(!currentUser||document.visibilityState==="hidden")return;
  refreshAttendance().catch(fail);
}
function bindEvents(){
  $("loginForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const button=$("loginButton");button.disabled=true;button.textContent="VERIFICANDO...";
    try{
      const {data,error}=await db.auth.signInWithPassword({email:$("loginEmail").value.trim(),password:$("loginPassword").value});
      if(error)throw error;
      await openPanel(data.user);
      loginMessage("");
    }catch(error){
      await db.auth.signOut();
      loginMessage(error.message||"No se pudo iniciar sesión.",true);
    }finally{button.disabled=false;button.textContent="ENTRAR";}
  });
  $("printAttendanceQr").addEventListener("click",printAttendanceQr);
  window.addEventListener("focus",refreshAttendanceWhenVisible);
  document.addEventListener("visibilitychange",refreshAttendanceWhenVisible);
  $("logoutButton").addEventListener("click",async()=>{
    try{
      const {data:activeSession,error:sessionError}=await db.from("bd_sesiones_operativas").select("id").eq("usuario_id",currentUser.id).eq("estado","abierta").maybeSingle();
      if(sessionError)throw sessionError;
      if(activeSession){
        const {error:closeError}=await db.rpc("bd_cerrar_sesion_operativa",{p_sesion_id:activeSession.id,p_observaciones:"Cierre automático al salir del panel de empleados"});
        if(closeError)throw closeError;
      }
      if(attendanceRealtimeChannel){await db.removeChannel(attendanceRealtimeChannel);attendanceRealtimeChannel=null;}
      await db.auth.signOut();
      currentUser=null;
      $("workspace").hidden=true;
      $("loginScreen").hidden=false;
      $("loginForm").reset();
      loginMessage("");
    }catch(error){fail(error)}
  });
  document.querySelectorAll("[data-tab]").forEach(button=>button.addEventListener("click",()=>showTab(button.dataset.tab)));
  let employeeSaving=false;
  $("employeeForm").addEventListener("submit",event=>{
    event.preventDefault();
    if(employeeSaving)return;
    employeeSaving=true;
    $("employeeSave").disabled=true;
    saveEmployee(event).catch(fail).finally(()=>{
      employeeSaving=false;
      $("employeeSave").disabled=false;
    });
  });
  $("employeeCancel").addEventListener("click",resetEmployeeForm);
  $("employeeSearch").addEventListener("input",renderEmployees);
  $("employeeRows").addEventListener("click",event=>{
    const edit=event.target.closest("[data-edit]");
    const toggle=event.target.closest("[data-toggle]");
    if(edit){editEmployee(edit.dataset.edit);return;}
    if(toggle)toggleEmployee(toggle.dataset.toggle).catch(fail);
  });
  $("inviteForm").addEventListener("submit",event=>sendInvite(event).catch(fail));
  $("assignForm").addEventListener("submit",event=>assignRole(event).catch(fail));
  $("assignmentRows").addEventListener("click",event=>{
    const button=event.target.closest("[data-remove-role]");
    if(button)removeRole(button.dataset.removeRole,button.dataset.roleCode).catch(fail);
  });
  $("newRoleButton").addEventListener("click",newRole);
  $("rolePicker").addEventListener("change",renderRoles);
  $("roleList").addEventListener("click",event=>{
    const button=event.target.closest("[data-pick-role]");
    if(button){$("rolePicker").value=button.dataset.pickRole;renderRoles();}
  });
  $("roleForm").addEventListener("submit",event=>saveRole(event).catch(fail));
  ["attendanceEmployee","attendanceFrom","attendanceTo"].forEach(id=>$(id).addEventListener("change",()=>refreshAttendance().catch(fail)));
}
async function start(){
  $("attendanceFrom").value=dateMinusDays(7);
  $("attendanceTo").value=todayLocal();
  bindEvents();
  $("workspace").hidden=true;
  $("loginScreen").hidden=true;
  const {data,error}=await db.auth.getSession();
  if(error)throw error;
  if(data.session){
    try{await openPanel(data.session.user);}
    catch(error){await db.auth.signOut();$("loginScreen").hidden=false;loginMessage(error.message||"No tienes acceso autorizado.",true);}
  }else{
    $("loginScreen").hidden=false;
  }
}
if(!window.supabase||!window.supabase.createClient){
  $("loginMessage").textContent="No se pudo cargar Supabase. Recarga la página.";
}else{
  start().catch(error=>{$("loginScreen").hidden=false;loginMessage(error.message||"No se pudo iniciar el panel.",true);});
}
})();