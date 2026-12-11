/* LA RUSTI-K · PUNTO DE VENTA CON CAJA ASIGNADA */
(function(){
"use strict";
const SUPABASE_URL="https://ofrhornuybsxqtmlmuqw.supabase.co";
const SUPABASE_KEY="sb_publishable_f6wYBCnKGo4eKRZWqNSm4Q_2T9zdG8u";
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const $=id=>document.getElementById(id);
const money=n=>Number(n||0).toLocaleString("es-MX",{style:"currency",currency:"MXN"});
const safe=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let user=null,assignment=null,sessionId=null,products=[],cart=[],warehouseId=null,branchId=null,busy=false;
function message(id,text,error=true){$(id).textContent=text||"";$(id).style.color=error?"#ff9b8e":"#8fe0b3";}
async function rpc(name,args){const {data,error}=await db.rpc(name,args);if(error)throw error;return data;}
async function query(q){const {data,error}=await q;if(error)throw error;return data||[];}
function show(id,visible){$(id).classList.toggle("hidden",!visible);}
function renderProducts(){
 const term=$("productSearch").value.trim().toLowerCase();
 const rows=products.filter(p=>p.nombre.toLowerCase().includes(term));
 $("productList").innerHTML=rows.map(p=>'<article class="product"><strong>'+safe(p.nombre)+'</strong><small>'+money(p.precio)+'</small><button type="button" data-add="'+safe(p.id)+'">AGREGAR</button></article>').join("")||'<p class="empty">No hay productos disponibles.</p>';
}
function renderCart(){
 $("cartRows").innerHTML=cart.map(item=>'<div class="cart-row"><div><strong>'+safe(item.nombre)+'</strong><small>'+money(item.precio)+' c/u</small></div><div class="qty"><button type="button" data-minus="'+safe(item.id)+'">−</button><span>'+item.cantidad+'</span><button type="button" data-plus="'+safe(item.id)+'">+</button></div><button class="remove" type="button" data-remove="'+safe(item.id)+'">×</button></div>').join("")||'<div class="empty">Agrega productos para comenzar.</div>';
 $("cartTotal").textContent=money(cart.reduce((sum,item)=>sum+item.precio*item.cantidad,0));
}
function cartChange(id,delta){
 const row=cart.find(x=>x.id===id);if(!row)return;
 row.cantidad+=delta;if(row.cantidad<=0)cart=cart.filter(x=>x.id!==id);
 renderCart();
}
async function loadAssigned(){
 const rows=await rpc("bd_mis_cajas",{});
 if(!rows.length)throw new Error("Tu cuenta no tiene una caja asignada. Solicita a administración que te asigne una.");
 assignment=rows[0];
 $("cashboxName").textContent=assignment.nombre+" · "+assignment.codigo;
 $("employeeEmail").textContent=user.email||"Empleado autorizado";
 show("loginPanel",false);show("assignedPanel",true);
 sessionId=assignment.sesion_id||null;
 if(sessionId){
   show("cashOccupiedMessage",false);show("openCashArea",false);show("activeCashArea",true);show("posArea",true);
   $("cashStatus").textContent="En operación";
   $("cashOpenedAt").textContent="Abierta: "+new Date(assignment.apertura_at).toLocaleString("es-MX",{dateStyle:"short",timeStyle:"short"});
   $("countedCash").value=Number(assignment.efectivo_estimado||0).toFixed(2);
   await loadCatalog();
 }else if(assignment.caja_ocupada){
   show("cashOccupiedMessage",true);show("openCashArea",false);show("activeCashArea",false);show("posArea",false);
   $("cashStatus").textContent="Ocupada";
 }else{
   show("cashOccupiedMessage",false);show("openCashArea",true);show("activeCashArea",false);show("posArea",false);
   $("cashStatus").textContent="Asignada";
 }
}
async function loadCatalog(){
 products=await query(db.from("bd_articulos").select("id,nombre,precio,disponible,controla_inventario").eq("disponible",true).order("nombre"));
 const warehouses=await query(db.from("bd_almacenes").select("id,codigo").eq("activo",true).eq("codigo","ALM-PRINCIPAL").limit(1));
 warehouseId=warehouses[0]?.id||null;
 const branches=await query(db.from("bd_sucursales").select("id,codigo").eq("activa",true).eq("codigo","PRINCIPAL").limit(1));
 branchId=branches[0]?.id||null;
 renderProducts();renderCart();
}
async function openCash(event){
 event.preventDefault();const button=$("openCashForm").querySelector("button");button.disabled=true;message("cashMessage","");
 try{
  const amount=Number($("openingAmount").value);
  if(!Number.isFinite(amount)||amount<0)throw new Error("El fondo inicial no es válido.");
  sessionId=await rpc("bd_abrir_mi_caja",{p_fondo_inicial:amount});
  await loadAssigned();message("cashMessage","Caja abierta correctamente.",false);
 }catch(error){message("cashMessage",error.message||"No se pudo abrir la caja.");}
 finally{button.disabled=false;}
}
async function closeCash(){
 const counted=Number($("countedCash").value);
 if(!Number.isFinite(counted)||counted<0){message("cashMessage","El efectivo contado no es válido.");return;}
 if(!window.confirm("¿Confirmas el cierre de esta caja?"))return;
 const button=$("closeCashButton");button.disabled=true;message("cashMessage","");
 try{
  const result=await rpc("bd_cerrar_mi_caja",{p_sesion_caja_id:sessionId,p_efectivo_contado:counted,p_observaciones:"Cierre desde punto de venta móvil"});
  sessionId=null;cart=[];renderCart();await loadAssigned();
  message("cashMessage","Caja cerrada. Diferencia: "+money(result.diferencia),false);
 }catch(error){message("cashMessage",error.message||"No se pudo cerrar la caja.");}
 finally{button.disabled=false;}
}
async function finishSale(){
 if(busy||!cart.length)return;
 const button=$("finishSaleButton");busy=true;button.disabled=true;message("saleMessage","");
 try{
  const total=Math.round(cart.reduce((sum,item)=>sum+item.precio*item.cantidad,0)*100)/100;
  const method=$("paymentMethod").value;
  if(method==="efectivo"&&$("cashReceived").value.trim()!==""){
   const received=Number($("cashReceived").value);
   if(!Number.isFinite(received)||received<total)throw new Error("El efectivo recibido no cubre el total.");
  }
  if(cart.some(item=>item.controla_inventario)&&!warehouseId)throw new Error("No existe el almacén principal para descontar inventario.");
  const ventaId=await rpc("bd_registrar_venta",{
   p_detalles:cart.map(item=>({articulo_id:item.id,cantidad:item.cantidad,descuento:0})),
   p_pagos:[{metodo:method,monto:total,referencia:null}],
   p_almacen_id:cart.some(item=>item.controla_inventario)?warehouseId:null,
   p_cliente_id:null,p_sucursal_id:branchId,p_sesion_caja_id:sessionId,
   p_descuento:0,p_impuestos:0,p_notas:null
  });
  cart=[];$("cashReceived").value="";renderCart();
  message("saleMessage","Venta registrada correctamente. Folio: "+String(ventaId).slice(0,8).toUpperCase(),false);
 }catch(error){message("saleMessage",error.message||"No se pudo registrar la venta.");}
 finally{busy=false;button.disabled=false;}
}
async function signIn(event){
 event.preventDefault();const button=$("loginButton");button.disabled=true;message("loginMessage","");
 try{
  const {data,error}=await db.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});
  if(error)throw error;user=data.user;await loadAssigned();
 }catch(error){await db.auth.signOut();user=null;assignment=null;sessionId=null;show("loginPanel",true);show("assignedPanel",false);show("posArea",false);message("loginMessage",error.message||"No fue posible iniciar sesión.");}
 finally{button.disabled=false;}
}
async function restore(){
 const {data,error}=await db.auth.getSession();
 if(error){message("loginMessage",error.message);return;}
 if(data.session){user=data.session.user;try{await loadAssigned();}catch(error){message("loginMessage",error.message);await db.auth.signOut();show("loginPanel",true);show("assignedPanel",false);}}
}
$("loginForm").addEventListener("submit",signIn);
$("openCashForm").addEventListener("submit",openCash);
$("closeCashButton").addEventListener("click",closeCash);
$("finishSaleButton").addEventListener("click",finishSale);
$("productSearch").addEventListener("input",renderProducts);
$("productList").addEventListener("click",event=>{
 const button=event.target.closest("[data-add]");if(!button)return;
 const product=products.find(p=>p.id===button.dataset.add);if(!product)return;
 const row=cart.find(x=>x.id===product.id);
 if(row)row.cantidad++;else cart.push({id:product.id,nombre:product.nombre,precio:Number(product.precio),cantidad:1,controla_inventario:product.controla_inventario});
 renderCart();
});
$("cartRows").addEventListener("click",event=>{
 const button=event.target.closest("[data-minus],[data-plus],[data-remove]");if(!button)return;
 if(button.dataset.remove){cart=cart.filter(x=>x.id!==button.dataset.remove);renderCart();return;}
 cartChange(button.dataset.minus||button.dataset.plus,button.dataset.minus?-1:1);
});
$("logoutButton").addEventListener("click",async()=>{
 try{await db.auth.signOut();user=null;assignment=null;sessionId=null;cart=[];show("loginPanel",true);show("assignedPanel",false);show("posArea",false);$("loginForm").reset();}
 catch(error){message("cashMessage",error.message||"No se pudo cerrar sesión.");}
});
restore();
})();