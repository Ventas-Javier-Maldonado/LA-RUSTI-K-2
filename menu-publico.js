/* DESPLIEGUE FINAL 2026-12-11 · CACHÉ 09 */
/* LA RUSTI-K · MENÚ PÚBLICO Y PEDIDOS */
(function(){
"use strict";

const SUPABASE_URL="https://ofrhornuybsxqtmlmuqw.supabase.co";
const SUPABASE_KEY="sb_publishable_f6wYBCnKGo4eKRZWqNSm4Q_2T9zdG8u";
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{
  auth:{
    persistSession:false,
    autoRefreshToken:false,
    detectSessionInUrl:false
  }
});
const $=id=>document.getElementById(id);
let WHATSAPP="";
let pricesVisible=true;
let cart=[];
let products=[];
let categories=[];
let promotions=[];
let business=null;
let currentTrackingToken=null;
let orderAttemptKey=null;
let catalogSyncChannel=null;
let catalogRefreshTimer=null;
let submitting=false;
let qrMesa="";
function createUuid(){
  if(window.crypto?.randomUUID)return window.crypto.randomUUID();
  const bytes=new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  bytes[6]=(bytes[6]&0x0f)|0x40;
  bytes[8]=(bytes[8]&0x3f)|0x80;
  const hex=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
  return hex.slice(0,8)+"-"+hex.slice(8,12)+"-"+hex.slice(12,16)+"-"+hex.slice(16,20)+"-"+hex.slice(20);
}
let waFallbackUrl="";

const escapeHTML=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const money=value=>"$"+Number(value||0).toLocaleString("es-MX",{minimumFractionDigits:2,maximumFractionDigits:2});
const imageURL=path=>{
  if(!path)return "";
  if(/^https?:\/\//i.test(path))return path;
  if(path.startsWith("images/")||path.startsWith("./images/"))return "./"+path.replace(/^\.\//,"");
  return db.storage.from("bd-publico").getPublicUrl(path).data.publicUrl;
};
function toast(text){
  const el=$("toast");
  if(!el)return;
  el.textContent=text;
  el.classList.add("show");
  clearTimeout(window.rustikToastTimer);
  window.rustikToastTimer=setTimeout(()=>el.classList.remove("show"),2400);
}
async function query(request){
  const {data,error}=await request;
  if(error)throw error;
  return data;
}
function setNotice(text,isError=false){
  const el=$("publicNotice");
  if(!el)return;
  el.textContent=text||"";
  el.classList.toggle("hidden",!text);
  el.classList.toggle("notice-error",!!text&&isError);
}
function renderPromotions(){
  const section=document.querySelector(".promos-section");
  const grid=$("publicPromotions");
  if(!section||!grid)return;
  if(!business?.mostrar_promociones||!promotions.length){
    section.classList.add("hidden");
    return;
  }
  section.classList.remove("hidden");
  grid.innerHTML=promotions.map(promo=>{
    const image=promo.imagen_path?'<img class="promo-photo" src="'+escapeHTML(imageURL(promo.imagen_path))+'" alt="'+escapeHTML(promo.nombre)+'" loading="lazy" onerror="this.style.display=\'none\'">':"";
    return '<article class="promo-card">'+image+
      '<div class="promo-day">'+escapeHTML(promo.etiqueta||"PROMOCIÓN")+'</div>'+
      '<div class="promo-text">'+escapeHTML(promo.nombre)+'<br>'+escapeHTML(promo.descripcion||"")+'</div>'+
    '</article>';
  }).join("");
}
function productCard(product){
  const image=product.imagen_path?'<img class="food-photo" loading="lazy" src="'+escapeHTML(imageURL(product.imagen_path))+'" alt="'+escapeHTML(product.nombre)+'" onerror="this.classList.add(\'is-missing\')">':"";
  const price=pricesVisible&&product.precio!==null?'<span class="price">'+money(product.precio)+'</span>':'<span class="price">Consultar</span>';
  const item={
    id:product.id,
    name:product.nombre,
    price:pricesVisible&&product.precio!==null?Number(product.precio):null,
    desc:product.descripcion||"",
    img:product.imagen_path?imageURL(product.imagen_path):""
  };
  const cardClass=product.imagen_path?"menu-card":"menu-card catalog-simple-card";
  return '<article class="'+cardClass+'">'+image+
    '<div class="food-info">'+
      '<div class="food-name">'+escapeHTML(product.nombre)+'</div>'+
      '<div class="food-desc">'+escapeHTML(product.descripcion||"")+'</div>'+
      '<div class="food-bottom">'+price+
        '<button class="add-btn" type="button" data-add-item="'+escapeHTML(JSON.stringify(item))+'">+ Agregar</button>'+
      '</div>'+
    '</div></article>';
}
function renderFood(){
  const root=$("catalogSections");
  if(!root)return;
  const visibleProducts=products.filter(product=>product.disponible!==false);
  const grouped=categories.filter(category=>category.activa!==false).map(category=>({
    category,
    items:visibleProducts.filter(product=>product.categoria_id===category.id)
      .sort((a,b)=>(a.orden||0)-(b.orden||0)||a.nombre.localeCompare(b.nombre,"es"))
  })).filter(group=>group.items.length);
  const categoryOrder=[
    "burgers",
    "extras",
    "snacks",
    "desserts",
    "specials",
    "smoothies",
    "frappes",
    "malteadas",
    "coffee",
    "tes",
    "sodas",
    "meats"
  ];
  grouped.sort((a,b)=>{
    const aOrder=categoryOrder.indexOf(String(a.category.codigo||"").toLowerCase());
    const bOrder=categoryOrder.indexOf(String(b.category.codigo||"").toLowerCase());
    return (aOrder<0?categoryOrder.length:aOrder)-(bOrder<0?categoryOrder.length:bOrder);
  });
  if(!grouped.length){
    root.innerHTML='<div class="catalog-loading">El menú se está actualizando. Vuelve a consultar en unos momentos.</div>';
    return;
  }
  root.innerHTML=grouped.map(group=>{
    const category=group.category;
    const code=String(category.codigo||"").toUpperCase();
    const heading=category.nombre;
    const cards=group.items.map(productCard).join("");
    const burgerNote=category.codigo==="burgers"?'<div class="note"><strong>TODAS INCLUYEN 200 g. DE PAPA A ELEGIR:</strong><br>Papa ahumada gajo o papa a la francesa.<br><span style="color:#f2c300">★ Sal con ajo &nbsp; ★ Sal/pimienta limón &nbsp; ★ O natural con sal de la bahía</span></div>':"";
    return '<section class="catalog-category">'+
      '<div class="section-title"><span>'+escapeHTML(code||"MENÚ")+'</span><h2>'+escapeHTML(heading)+'</h2></div>'+
      '<div class="menu-grid">'+cards+'</div>'+burgerNote+
    '</section>';
  }).join("");
}
async function loadPublicMenu(){
  setNotice("Conectando con el menú de LA RUSTI-K...");
  // Las promociones son opcionales: un error en ellas nunca debe ocultar los platillos.
  const results=await Promise.allSettled([
    query(db.from("bd_negocio_publico").select("*").eq("id",1).limit(1)),
    query(db.from("bd_categorias_publicas").select("id,codigo,nombre,descripcion,orden").order("orden").order("nombre")),
    query(db.from("bd_menu_publico").select("id,categoria_id,categoria,categoria_codigo,nombre,descripcion,tipo,unidad,precio,imagen_path,orden").order("orden").order("nombre")),
    query(db.from("bd_promociones_publicas").select("id,nombre,descripcion,tipo_descuento,valor,inicia_at,termina_at,etiqueta,imagen_path,orden,regla").order("orden").order("nombre"))
  ]);
  const failed=results.map((result,index)=>({result,index})).filter(item=>item.result.status==="rejected");
  const value=index=>results[index].status==="fulfilled"?results[index].value:null;
  business=value(0)?.[0]||null;
  categories=value(1)||[];
  products=value(2)||[];
  promotions=value(3)||[];
  if(!business||results[1].status==="rejected"||results[2].status==="rejected"){
    console.error("No se pudo cargar la información principal del menú:",failed);
    setNotice("No pudimos cargar el menú. Intenta recargar la página.",true);
    $("catalogSections").innerHTML='<div class="catalog-loading">El menú no está disponible temporalmente. Intenta recargar la página.</div>';
    return;
  }
  if(results[3].status==="rejected"){
    console.warn("Promociones no disponibles; se muestra el menú sin promociones.",results[3].reason);
  }
  WHATSAPP=String(business.whatsapp||"").replace(/\D/g,"");
  pricesVisible=business.mostrar_precios!==false;
  if(business.catalogo_publico===false){
    setNotice("El catálogo está temporalmente fuera de servicio. Contacta directamente al negocio.",false);
    $("menu").innerHTML='<div class="catalog-loading">El menú no está disponible en este momento. Vuelve a consultar más tarde.</div>';
    document.querySelectorAll(".cart-pill").forEach(button=>button.hidden=true);
    return;
  }
  document.title=(business.nombre_comercial||business.nombre||"LA RUSTI-K")+" | Menú";
  const tagline=document.querySelector(".tagline");
  if(tagline)tagline.textContent=business.descripcion_publica||"FOOD CON ACTITUD";
  const fallback=document.querySelector(".brand-fallback .name");
  if(fallback)fallback.textContent=business.nombre_comercial||business.nombre||"LA RUSTI-K";
  if(business.logo_path){
    const logo=document.querySelector(".site-header .logo");
    if(logo)logo.src=imageURL(business.logo_path);
  }
  renderPromotions();
  renderFood();
  if(business.aviso_publico)setNotice(business.aviso_publico,false);
  else setNotice("",false);
  updateCart();
}
function calculateCartPromotion(){
  const subtotal=cart.reduce((sum,item)=>sum+(Number(item.price)||0)*item.qty,0);
  for(const promo of promotions){
    const rule=promo.regla||{};
    let discount=0;
    if(rule.kind==="second_half"){
      const eligible=cart.filter(item=>(rule.eligible_ids||[]).includes(item.id));
      let units=Math.floor(eligible.reduce((sum,item)=>sum+item.qty,0)/2);
      const prices=eligible.map(item=>({price:Number(item.price)||0,qty:item.qty}))
        .sort((a,b)=>a.price-b.price);
      for(const row of prices){
        if(units<=0)break;
        const take=Math.min(units,row.qty);
        discount+=Math.round(row.price*0.5*take*100)/100;
        units-=take;
      }
    }else if(rule.kind==="addon_price"){
      const primary=(rule.primary_ids||[]).reduce((sum,id)=>sum+cart.filter(item=>item.id===id).reduce((n,item)=>n+item.qty,0),0);
      const addons=cart.filter(item=>(rule.addon_ids||[]).includes(item.id));
      let pairs=Math.min(primary,addons.reduce((sum,item)=>sum+item.qty,0));
      if(Number.isFinite(Number(rule.max_bundles)))pairs=Math.min(pairs,Number(rule.max_bundles));
      const addonRows=addons.map(item=>({price:Number(item.price)||0,qty:item.qty})).sort((a,b)=>b.price-a.price);
      for(const row of addonRows){
        if(pairs<=0)break;
        const take=Math.min(pairs,row.qty);
        discount+=Math.round(Math.max(0,row.price-Math.max(0,Number(rule.addon_price)||0))*take*100)/100;
        pairs-=take;
      }
    }else if(rule.kind==="bundle_fixed"){
      let bundles=Infinity;
      for(const group of rule.groups||[]){
        const ids=group.product_ids||[];
        const quantity=Math.max(1,Number(group.quantity)||1);
        const count=cart.filter(item=>ids.includes(item.id)).reduce((sum,item)=>sum+item.qty,0);
        bundles=Math.min(bundles,Math.floor(count/quantity));
      }
      if(Number.isFinite(Number(rule.max_bundles)))bundles=Math.min(bundles,Number(rule.max_bundles));
      if(bundles>0&&Number.isFinite(bundles)){
        let bundleCost=0;
        for(const group of rule.groups||[]){
          let needed=bundles*Math.max(1,Number(group.quantity)||1);
          const rows=cart.filter(item=>(group.product_ids||[]).includes(item.id))
            .map(item=>({price:Number(item.price)||0,qty:item.qty})).sort((a,b)=>a.price-b.price);
          for(const row of rows){
            if(needed<=0)break;
            const take=Math.min(needed,row.qty);
            bundleCost+=row.price*take;
            needed-=take;
          }
          if(needed>0){bundleCost=0;break;}
        }
        discount=Math.max(0,bundleCost-Math.max(0,Number(rule.bundle_price)||0)*bundles);
      }
    }
    discount=Math.min(subtotal,Math.round(discount*100)/100);
    if(discount>0)return {subtotal,discount,total:Math.max(0,Math.round((subtotal-discount)*100)/100),name:promo.nombre};
  }
  return {subtotal,discount:0,total:subtotal,name:""};
}
function renderCart(){
  const count=cart.reduce((sum,item)=>sum+item.qty,0);
  $("cartCount").textContent=count;
  const items=$("cartItems");
  const empty=$("emptyCart");
  const form=$("orderForm");
  const receipt=$("orderReceipt");
  if(!cart.length){
    items.innerHTML="";
    empty.classList.toggle("hidden",!receipt.classList.contains("hidden"));
    form.classList.add("hidden");
    $("cartTotalWrap").hidden=!pricesVisible;
    return;
  }
  receipt.classList.add("hidden");
  empty.classList.add("hidden");
  form.classList.remove("hidden");
  $("cartTotalWrap").hidden=!pricesVisible;
  items.innerHTML=cart.map((item,index)=>{
    const priceLine=pricesVisible&&item.price!==null?'<p>'+money(item.price)+' c/u</p>':'<p>Precio por confirmar</p>';
    const image=item.img?'<img class="cart-thumb" src="'+escapeHTML(item.img)+'" alt="'+escapeHTML(item.name)+'" loading="lazy" onerror="this.style.visibility=\'hidden\'">':'<div class="cart-thumb"></div>';
    const lineTotal=pricesVisible&&item.price!==null?'<strong>'+money(item.price*item.qty)+'</strong>':'<strong></strong>';
    return '<div class="cart-item">'+image+'<div><h4>'+escapeHTML(item.name)+'</h4>'+priceLine+
      '<div class="qty"><button type="button" aria-label="Disminuir cantidad" onclick="changeQty('+index+',-1)">−</button><strong>'+item.qty+'</strong><button type="button" aria-label="Aumentar cantidad" onclick="changeQty('+index+',1)">+</button><button type="button" class="remove" onclick="removeItem('+index+')">Eliminar</button></div>'+
    '</div>'+lineTotal+'</div>';
  }).join("");
  if(pricesVisible){
    const pricing=calculateCartPromotion();
    $("cartTotal").textContent=money(pricing.total);
    const preview=$("cartPromoPreview");
    if(preview){
      preview.textContent=pricing.discount>0?pricing.name+" · Ahorras "+money(pricing.discount):"";
      preview.hidden=pricing.discount<=0;
    }
  }
}
function updateCart(){renderCart()}
function addToCart(item){
  const id=String(item?.id||"");
  const name=String(item?.name||"").trim();
  const price=item?.price===null||item?.price===undefined?null:Number(item.price);
  if(!id||!name||(price!==null&&(!Number.isFinite(price)||price<0))){
    toast("No pudimos agregar ese artículo. Actualiza el menú.");
    return;
  }
  const current=products.find(product=>product.id===id&&product.disponible!==false);
  if(!current){
    toast("Este artículo ya no está disponible. Actualiza el menú.");
    return;
  }
  const found=cart.find(row=>row.id===id);
  if(found){
    if(found.qty>=50){
      toast("Puedes pedir hasta 50 unidades del mismo artículo.");
      return;
    }
    found.qty++;
  }else{
    if(cart.length>=30){
      toast("El pedido admite hasta 30 artículos diferentes.");
      return;
    }
    cart.push({id,name,price,desc:String(item.desc||""),img:String(item.img||""),qty:1});
  }
  orderAttemptKey=null;
  $("orderReceipt").classList.add("hidden");
  updateCart();
  toast(name+" agregado al pedido");
}
function changeQty(index,delta){
  if(!cart[index]||!Number.isInteger(delta)||Math.abs(delta)!==1)return;
  if(delta>0&&cart[index].qty>=50){
    toast("Puedes pedir hasta 50 unidades del mismo artículo.");
    return;
  }
  cart[index].qty+=delta;
  if(cart[index].qty<=0)cart.splice(index,1);
  orderAttemptKey=null;
  updateCart();
}
function removeItem(index){
  if(!cart[index])return;
  cart.splice(index,1);
  orderAttemptKey=null;
  updateCart();
}
function openCart(){
  $("drawer").classList.add("open");
  document.body.style.overflow="hidden";
  updateCart();
}
function closeCart(){
  $("drawer").classList.remove("open");
  document.body.style.overflow="";
}
function backdropClose(event){
  if(event.target.id==="drawer")closeCart();
}
function scrollToMenu(){
  $("menu").scrollIntoView({behavior:"smooth",block:"start"});
}
function applyTableFromQr(){
  const code=(new URLSearchParams(window.location.search).get("mesa")||"").trim().toUpperCase();
  const match=code.match(/^M-MESA-(10|[1-9])$/);
  if(!match)return;
  qrMesa="Mesa "+match[1];
  const input=$("tableNumber");
  if(input){
    input.value=qrMesa;
    input.readOnly=true;
    input.setAttribute("aria-readonly","true");
  }
  const notice=$("tableQrNotice");
  if(notice){
    notice.textContent="Código de mesa confirmado: "+qrMesa+". Estás viendo el menú de esta mesa.";
    notice.classList.remove("hidden");
  }
}
function getOrderType(){
  return document.querySelector('input[name="orderType"]:checked')?.value||"restaurant";
}
function changeOrderType(){
  const type=getOrderType();
  $("tableField").classList.toggle("hidden",type!=="restaurant");
  $("addressField").classList.toggle("hidden",type!=="delivery");
  $("phoneField").classList.toggle("hidden",type==="restaurant");
  $("tableNumber").required=type==="restaurant";
  $("tableNumber").readOnly=!!qrMesa;
  if(qrMesa)$("tableNumber").value=qrMesa;
  $("address").required=type==="delivery";
  $("phone").required=type!=="restaurant";
}
function orderMessage(order,details,customer){
  const type=getOrderType();
  const labels={restaurant:"EN RESTAURANTE",pickup:"PARA RECOGER",delivery:"A DOMICILIO"};
  const table=$("tableNumber").value.trim();
  const address=$("address").value.trim();
  const phone=$("phone").value.trim();
  const payment=$("payment").value;
  const observations=$("observations").value.trim();
  let message="*NUEVO PEDIDO - "+(business?.nombre_comercial||"LA RUSTI-K")+"*\n";
  message+="*Folio:* "+order.folio+"\n";
  message+="*Modalidad:* "+labels[type]+"\n";
  message+="*Nombre:* "+customer.nombre+"\n";
  if(type==="restaurant")message+="*Mesa:* "+table+"\n";
  if(type==="delivery")message+="*Domicilio:* "+address+"\n";
  if(type!=="restaurant")message+="*Teléfono:* "+phone+"\n";
  message+="*Pago preferido:* "+payment+"\n\n*PEDIDO:*\n";
  details.forEach(item=>{message+="• "+item.cantidad+" × "+item.nombre_articulo+"\n"});
  if(pricesVisible&&order.total!==null&&order.total!==undefined)message+="\n*TOTAL:* "+money(order.total)+"\n";
  if(observations)message+="\n*Observaciones:* "+observations+"\n";
  message+="\nGracias.";
  return message;
}
function showReceipt(order,details){
  $("receiptFolio").textContent="Folio: "+order.folio;
  $("receiptMessage").textContent="Tu pedido quedó registrado. Revisa aquí los platillos y el importe de tu cuenta.";
  currentTrackingToken=order.tracking_token;
  const lines=(details||[]).map(item=>'<li>'+escapeHTML(item.cantidad)+' × '+escapeHTML(item.nombre_articulo)+'</li>').join("");
  const total=order.total===null||order.total===undefined?"Importe por confirmar":money(order.total);
  $("trackingResult").innerHTML='<p><strong>Estado:</strong> Recibido</p><p><strong>Total de tu cuenta:</strong> '+escapeHTML(total)+'</p><p><strong>Lo que pediste:</strong></p><ul>'+lines+'</ul>';
  $("orderReceipt").classList.remove("hidden");
  $("emptyCart").classList.add("hidden");
}
async function sendWhatsApp(){
  if(submitting||!cart.length)return;
  const type=getOrderType();
  const customerName=$("customerName").value.trim();
  const table=$("tableNumber").value.trim();
  const address=$("address").value.trim();
  const phone=$("phone").value.trim();
  const phoneDigits=phone.replace(/\D/g,"");
  const payment=$("payment").value;
  const observations=$("observations").value.trim();
  if(customerName.length<2||customerName.length>80){toast("Escribe tu nombre completo.");$("customerName").focus();return;}
  if(type==="restaurant"&&!table){toast("Indica el número de mesa.");$("tableNumber").focus();return;}
  if(type==="delivery"&&address.length<8){toast("Escribe el domicilio completo.");$("address").focus();return;}
  if(type!=="restaurant"&&(phoneDigits.length<10||phoneDigits.length>15)){toast("Indica un teléfono válido de 10 a 15 dígitos.");$("phone").focus();return;}
  if(!payment){toast("Selecciona el tipo de pago preferido.");$("payment").focus();return;}
  if(observations.length>500){toast("Las observaciones son demasiado largas.");return;}
  if(cart.some(item=>!item.id||!Number.isInteger(item.qty)||item.qty<1)){toast("Revisa los artículos del pedido.");return;}
  submitting=true;
  const button=$("sendOrderBtn");
  button.disabled=true;
  button.textContent="REGISTRANDO PEDIDO...";
  $("orderFeedback").textContent="Guardando tu pedido...";
  try{
    if(!orderAttemptKey)orderAttemptKey=createUuid();
    const notes=["Pago preferido: "+payment,observations].filter(Boolean).join(" · ");
    if(notes.length>500)throw new Error("Reduce un poco las observaciones del pedido.");
    const args={
      p_cliente:{nombre:customerName,telefono:type==="restaurant"?"":phoneDigits},
      p_tipo:type==="restaurant"?"mesa":type==="pickup"?"recoger":"domicilio",
      p_detalles:cart.map(item=>({articulo_id:item.id,cantidad:item.qty})),
      p_notas:notes,
      p_mesa:table,
      p_entrega:{direccion:type==="delivery"?address:"",referencias:""},
      p_clave:orderAttemptKey,
      p_sitio_web:$("orderWebsite").value.trim()
    };
    const order=await (async()=>{
      const {data,error}=await db.rpc("bd_crear_pedido_publico",args);
      if(error)throw error;
      return data;
    })();
    if(!order?.pedido_id||!order?.folio||!order?.tracking_token)throw new Error("El pedido no devolvió su folio de confirmación. Contacta al negocio antes de volver a intentarlo.");
    const details=cart.map(item=>({nombre_articulo:item.name,cantidad:item.qty}));
    showReceipt(order,details);
    cart=[];
    orderAttemptKey=null;
    $("customerName").value="";
    $("tableNumber").value=qrMesa;
    $("address").value="";
    $("phone").value="";
    $("payment").value="";
    $("observations").value="";
    $("orderWebsite").value="";
    document.querySelector('input[name="orderType"][value="restaurant"]').checked=true;
    changeOrderType();
    updateCart();
    $("orderReceipt").classList.remove("hidden");
    if(order.total!==null&&order.total!==undefined&&pricesVisible){
      $("receiptMessage").textContent="Tu pedido quedó registrado por "+money(order.total)+". Folio guardado y listo para seguimiento.";
    }else{
      $("receiptMessage").textContent="Tu pedido quedó registrado. El negocio confirmará el importe.";
    }
    $("orderFeedback").textContent="";
    toast("Pedido registrado: "+order.folio);
  }catch(error){
    console.error("No fue posible registrar el pedido",error);
    $("orderFeedback").textContent=error.message||"No fue posible registrar el pedido. Intenta nuevamente.";
    toast("No se pudo registrar el pedido.");
  }finally{
    submitting=false;
    button.disabled=false;
    button.textContent="REGISTRAR PEDIDO";
  }
}
async function trackOrder(){
  if(!currentTrackingToken)return;
  const result=$("trackingResult");
  result.textContent="Consultando tu cuenta...";
  try{
    const {data,error}=await db.rpc("bd_consultar_pedido_publico",{p_token:currentTrackingToken});
    if(error)throw error;
    const lines=(data.detalles||[]).map(item=>{
      const quantity=Number(item.cantidad)||0;
      const unitPrice=item.precio===null||item.precio===undefined?null:Number(item.precio);
      const unitText=unitPrice===null?"Precio no disponible":money(unitPrice);
      const subtotalText=unitPrice===null?"Por confirmar":money(unitPrice*quantity);
      return '<li class="account-line"><div><strong>'+escapeHTML(item.nombre)+'</strong><div>'+escapeHTML(quantity)+' × '+escapeHTML(unitText)+'</div></div><strong>'+escapeHTML(subtotalText)+'</strong></li>';
    }).join("");
    const total=data.total===null||data.total===undefined?"Importe por confirmar":money(data.total);
    $("receiptFolio").textContent="Folio: "+data.folio;
    $("receiptMessage").textContent="Tu cuenta · "+new Date(data.created_at).toLocaleString("es-MX",{dateStyle:"medium",timeStyle:"short"});
    result.innerHTML='<p><strong>Detalle de tu cuenta:</strong></p>'+
      '<ul class="account-lines">'+lines+'</ul>'+
      '<p><strong>Total a pagar:</strong> '+escapeHTML(total)+'</p>';
  }catch(error){
    console.error(error);
    result.textContent=error.message||"No se pudo consultar tu cuenta.";
  }
}
let activeDish=null;
function ensureDishOverlay(){
  let overlay=$("dishOverlay");
  if(overlay)return overlay;
  overlay=document.createElement("div");
  overlay.id="dishOverlay";
  overlay.className="dish-overlay";
  overlay.hidden=true;
  overlay.innerHTML='<div class="dish-panel" role="dialog" aria-modal="true" aria-label="Detalle del platillo">'+
    '<button class="dish-close" type="button" data-close-dish aria-label="Cerrar ficha">×</button>'+
    '<img class="dish-photo" id="dishPhoto" alt="">'+
    '<div class="dish-info"><div class="food-name" id="dishName"></div><div class="food-desc" id="dishDescription"></div>'+
    '<div class="food-bottom"><span class="price" id="dishPrice"></span><button class="add-btn" type="button" id="dishAddButton">+ Agregar al pedido</button></div></div></div>';
  overlay.addEventListener("click",event=>{if(event.target===overlay)closeDish();});
  document.body.appendChild(overlay);
  return overlay;
}
function openDish(item){
  activeDish=item;
  ensureDishOverlay();
  const photo=$("dishPhoto");
  photo.src=item.img||"";
  photo.alt=item.name||"";
  photo.classList.toggle("is-missing",!item.img);
  $("dishName").textContent=item.name||"";
  $("dishDescription").textContent=item.desc||"";
  $("dishPrice").textContent=item.price===null?"Consultar":money(item.price);
  $("dishAddButton").onclick=()=>{addToCart(activeDish);closeDish();};
  $("dishOverlay").hidden=false;
  document.body.style.overflow="hidden";
}
function closeDish(){
  const overlay=$("dishOverlay");
  if(!overlay||overlay.hidden)return;
  overlay.hidden=true;
  document.body.style.overflow="";
  activeDish=null;
}
function scheduleCatalogRefresh(){
  if(document.visibilityState==="hidden")return;
  if(catalogRefreshTimer)window.clearTimeout(catalogRefreshTimer);
  catalogRefreshTimer=window.setTimeout(()=>{
    catalogRefreshTimer=null;
    loadPublicMenu().catch(error=>console.error("No se pudo sincronizar el menú",error));
  },450);
}
function registerCatalogSync(){
  if(!db||typeof db.channel!=="function")return;
  catalogSyncChannel=db.channel("rustik-catalogo-sync")
    .on("postgres_changes",{
      event:"UPDATE",
      schema:"public",
      table:"bd_catalogo_revision"
    },()=>{
      scheduleCatalogRefresh();
    })
    .subscribe(status=>{
      if(status==="SUBSCRIBED"){
        console.info("Sincronización del catálogo conectada.");
        scheduleCatalogRefresh();
      }else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT"){
        console.warn("Sincronización del catálogo temporalmente desconectada:",status);
      }
    });
  document.addEventListener("visibilitychange",()=>{
    if(document.visibilityState==="visible")scheduleCatalogRefresh();
  });
  window.addEventListener("focus",scheduleCatalogRefresh);
  window.addEventListener("pageshow",scheduleCatalogRefresh);
}
function registerServiceWorker(){
  if("serviceWorker" in navigator){
    window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(error=>console.warn("No se pudo registrar el modo sin conexión",error)));
  }
}
function bindEvents(){
  const siteHeader=$("siteHeader");
  const updateHeader=()=>{
    if(siteHeader)siteHeader.classList.toggle("scrolled",window.scrollY>60);
  };
  window.addEventListener("scroll",updateHeader,{passive:true});
  updateHeader();
  document.addEventListener("click",event=>{
    const close=event.target.closest("[data-close-dish]");
    if(close){closeDish();return;}
    const addButton=event.target.closest("[data-add-item]");
    if(addButton){
      try{addToCart(JSON.parse(addButton.dataset.addItem));closeDish();}
      catch(error){console.error(error);toast("No se pudo agregar el artículo. Actualiza el menú.")}
      return;
    }
    const card=event.target.closest(".menu-card");
    if(card){
      try{
        const item=JSON.parse(card.querySelector("[data-add-item]").dataset.addItem);
        openDish(item);
      }catch(error){console.error(error);}
    }
  });
  document.addEventListener("keydown",event=>{if(event.key==="Escape")closeDish();});
  window.addEventListener("wheel",()=>{if(activeDish)closeDish();},{passive:true});
  window.addEventListener("touchmove",()=>{if(activeDish)closeDish();},{passive:true});
  $("trackOrderButton").addEventListener("click",trackOrder);
  const music=$("bgMusic");
  const musicButton=$("musicToggle");
  if(music&&musicButton){
    musicButton.addEventListener("click",async()=>{
      try{
        if(music.paused){await music.play();musicButton.textContent="🔊";musicButton.title="Pausar música"}
        else{music.pause();musicButton.textContent="♫";musicButton.title="Activar música"}
      }catch(error){toast("La música no se pudo reproducir en este dispositivo.")}
    });
  }
  let deferredInstallPrompt=null;
  window.addEventListener("beforeinstallprompt",event=>{
    event.preventDefault();
    deferredInstallPrompt=event;
    $("installBtn")?.classList.remove("hidden");
  });
  $("installBtn")?.addEventListener("click",async()=>{
    if(!deferredInstallPrompt)return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt=null;
    $("installBtn").classList.add("hidden");
  });
}
window.escapeHTML=escapeHTML;
window.money=money;
window.scrollToMenu=scrollToMenu;
window.openCart=openCart;
window.closeCart=closeCart;
window.backdropClose=backdropClose;
window.changeOrderType=changeOrderType;
window.addToCart=addToCart;
window.changeQty=changeQty;
window.removeItem=removeItem;
window.sendWhatsApp=sendWhatsApp;
window.trackOrder=trackOrder;
async function start(){
  bindEvents();
  applyTableFromQr();
  changeOrderType();
  updateCart();
  registerServiceWorker();
  registerCatalogSync();
  try{
    await loadPublicMenu();
    const tracking=new URLSearchParams(window.location.search).get("seguimiento");
    if(tracking&&/^[0-9a-f-]{36}$/i.test(tracking)){
      currentTrackingToken=tracking;
      $("receiptFolio").textContent="Seguimiento de pedido";
      $("receiptMessage").textContent="Consultando el estado del pedido...";
      $("orderReceipt").classList.remove("hidden");
      trackOrder().catch(error=>console.error("Seguimiento de pedido",error));
    }
  }catch(error){
    console.error("No se pudo cargar el menú central",error);
    setNotice("No se pudo conectar con el menú. Comprueba tu conexión e inténtalo de nuevo.",true);
    $("catalogSections").innerHTML='<div class="catalog-loading">El menú no está disponible temporalmente. Intenta recargar la página.</div>';
    const section=document.querySelector(".promos-section");
    if(section)section.classList.add("hidden");
  }
}
start();
})();