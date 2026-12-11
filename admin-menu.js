/* LA RUSTI-K · ADMINISTRACIÓN CENTRAL DEL MENÚ */
(function(){
"use strict";

const SUPABASE_URL="https://ofrhornuybsxqtmlmuqw.supabase.co";
const SUPABASE_KEY="sb_publishable_f6wYBCnKGo4eKRZWqNSm4Q_2T9zdG8u";
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const $=id=>document.getElementById(id);
const money=value=>Number(value||0).toLocaleString("es-MX",{style:"currency",currency:"MXN"});
const safe=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const dateText=value=>value?new Date(value).toLocaleString("es-MX",{dateStyle:"short",timeStyle:"short"}):"—";
const slug=value=>String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const state={
  user:null,
  permissions:new Set(),
  business:null,
  categories:[],
  articles:[],
  products:[],
  promotions:[],
  recipes:[],
  recipeDetails:[],
  orders:[],
  customers:[],
  orderDetails:[],
  deliveries:[],
  employees:[],
  editingProductId:null,
  editingRecipeId:null,
  editingPromoId:null,
  productImagePath:"",
  promoImagePath:"",
  activeView:"inicio",
  busy:false,
  realtime:null
};
const permissionLabels={
  "catalogo.gestionar":"Administrar catálogo",
  "promociones.gestionar":"Administrar promociones",
  "inventario.gestionar":"Administrar recetas e inventario",
  "pedidos.gestionar":"Administrar pedidos",
  "domicilios.gestionar":"Administrar entregas",
  "negocio.configurar":"Configurar negocio"
};
function message(id,text,isError=true){
  const el=$(id);
  if(!el)return;
  el.textContent=text||"";
  el.classList.toggle("error",!!text&&isError);
  el.classList.toggle("ok",!!text&&!isError);
}
function notify(text){
  window.alert(text);
}
function handleError(error){
  console.error("[LA RUSTI-K administración]",error);
  notify(error?.message||"No se pudo completar la operación.");
}
async function run(query){
  const {data,error}=await query;
  if(error)throw error;
  return data;
}
async function rpc(name,args){
  const {data,error}=await db.rpc(name,args);
  if(error)throw error;
  return data;
}
async function hasPermission(code){
  return Boolean(await rpc("bd_tiene_permiso",{p_permiso:code}));
}
function lockForm(form){
  if(form.dataset.submitting==="true")return null;
  form.dataset.submitting="true";
  form.setAttribute("aria-busy","true");
  const button=form.querySelector('button[type="submit"]');
  if(button)button.disabled=true;
  return ()=>{
    form.dataset.submitting="false";
    form.removeAttribute("aria-busy");
    if(button)button.disabled=false;
  };
}
function publicImage(path){
  if(!path)return "";
  if(/^https?:\/\//i.test(path))return path;
  if(path.startsWith("images/")||path.startsWith("./images/"))return "./"+path.replace(/^\.\//,"");
  return db.storage.from("bd-publico").getPublicUrl(path).data.publicUrl;
}
async function imageBlob(file){
  if(!file)return null;
  if(!file.type.startsWith("image/"))throw new Error("Selecciona un archivo de imagen válido.");
  if(file.size>12*1024*1024)throw new Error("La imagen original debe pesar máximo 12 MB.");
  const dataUrl=await new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onerror=()=>reject(new Error("No se pudo leer la imagen."));
    reader.onload=()=>resolve(reader.result);
    reader.readAsDataURL(file);
  });
  const image=await new Promise((resolve,reject)=>{
    const img=new Image();
    img.onload=()=>resolve(img);
    img.onerror=()=>reject(new Error("El archivo seleccionado no es una imagen válida."));
    img.src=dataUrl;
  });
  const scale=Math.min(1,1600/Math.max(image.width,image.height));
  const canvas=document.createElement("canvas");
  canvas.width=Math.max(1,Math.round(image.width*scale));
  canvas.height=Math.max(1,Math.round(image.height*scale));
  const context=canvas.getContext("2d");
  if(!context)throw new Error("No se pudo procesar la imagen.");
  context.drawImage(image,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",0.82));
  if(!blob)throw new Error("No se pudo comprimir la imagen.");
  if(blob.size>9*1024*1024)throw new Error("La imagen optimizada sigue siendo demasiado grande.");
  return blob;
}
async function uploadImage(file,folder){
  if(!file)return null;
  const blob=await imageBlob(file);
  const path=folder+"/"+crypto.randomUUID()+".jpg";
  const {error}=await db.storage.from("bd-publico").upload(path,blob,{
    contentType:"image/jpeg",
    cacheControl:"31536000",
    upsert:false
  });
  if(error)throw error;
  return path;
}
function setView(view){
  state.activeView=view;
  document.querySelectorAll(".view").forEach(section=>section.classList.toggle("active",section.id==="view-"+view));
  document.querySelectorAll("[data-view]").forEach(button=>button.classList.toggle("active",button.dataset.view===view));
  window.scrollTo({top:0,behavior:"smooth"});
  if(view==="pedidos")loadOrders().catch(handleError);
}
function showWorkspace(){
  $("loginScreen").style.display="none";
  $("app").style.display="block";
  $("app").hidden=false;
}
function showLogin(){
  $("app").style.display="none";
  $("app").hidden=true;
  $("loginScreen").style.display="grid";
}
function applyPermissions(){
  const canCatalog=state.permissions.has("catalogo.gestionar");
  const canPromos=state.permissions.has("promociones.gestionar");
  const canRecipes=state.permissions.has("inventario.gestionar");
  const canOrders=state.permissions.has("pedidos.gestionar");
  const canBusiness=state.permissions.has("negocio.configurar");
  const canOverview=canCatalog||canPromos||canRecipes||canBusiness;
  document.querySelectorAll('[data-view="inicio"],[data-view="publico"]').forEach(el=>el.hidden=!canOverview);
  document.querySelectorAll('[data-view="editor"],[data-view="categorias"]').forEach(el=>el.hidden=!canCatalog);
  document.querySelectorAll('[data-view="promociones"]').forEach(el=>el.hidden=!canPromos);
  document.querySelectorAll('[data-view="recetas"]').forEach(el=>el.hidden=!canRecipes);
  document.querySelectorAll('[data-view="pedidos"]').forEach(el=>el.hidden=!canOrders);
  $("newProduct").hidden=!canCatalog;
  $("categoryForm").hidden=!canCatalog;
  $("newPromo").hidden=!canPromos;
  $("newRecipe").hidden=!canRecipes;
  $("pTrackInventory").disabled=!canRecipes;
  $("productForm").querySelectorAll("input,select,textarea,button").forEach(el=>el.disabled=!canCatalog);
  $("promoForm").querySelectorAll("input,select,textarea,button").forEach(el=>el.disabled=!canPromos);
  $("recipeForm").querySelectorAll("input,select,textarea,button").forEach(el=>el.disabled=!canRecipes);
  $("settingsForm").querySelectorAll("input,select,textarea,button").forEach(el=>el.disabled=!canBusiness);
  if(!canOrders){
    const tab=document.querySelector('[data-view="pedidos"]');
    if(tab)tab.hidden=true;
  }
  $("publicStatus").textContent="Catálogo central conectado. La página pública obtiene productos, categorías y promociones desde Supabase.";
}
async function verifyAdmin(user){
  const checks=await Promise.all(Object.keys(permissionLabels).map(async code=>[code,await hasPermission(code)]));
  state.permissions=new Set(checks.filter(([,active])=>active).map(([code])=>code));
  const canOpenMenuAdmin=[
    "catalogo.gestionar","promociones.gestionar","inventario.gestionar",
    "pedidos.gestionar","negocio.configurar"
  ].some(code=>state.permissions.has(code));
  if(!canOpenMenuAdmin){
    throw new Error("Tu cuenta no tiene un permiso de administración habilitado.");
  }
  state.user=user;
  $("menuUserEmail").textContent=user.email||"Cuenta autorizada";
  showWorkspace();
  applyPermissions();
  await loadCatalog();
  subscribeOrders();
  const firstView=state.permissions.has("catalogo.gestionar")||state.permissions.has("negocio.configurar")
    ?"inicio"
    :state.permissions.has("pedidos.gestionar")
      ?"pedidos"
      :state.permissions.has("promociones.gestionar")
        ?"promociones"
        :"recetas";
  setView(firstView);
  message("menuLoginMessage","",false);
}
async function loadCatalog(){
  const canReadCatalog=[
    "catalogo.leer","catalogo.gestionar","inventario.leer","inventario.gestionar"
  ].some(code=>state.permissions.has(code));
  const [categories,articles,promotions,recipes,business]=await Promise.all([
    canReadCatalog
      ?run(db.from("bd_categorias").select("id,codigo,nombre,descripcion,orden,activa").order("orden").order("nombre"))
      :Promise.resolve([]),
    canReadCatalog
      ?run(db.from("bd_articulos").select("id,codigo,categoria_id,nombre,descripcion,tipo,unidad,precio,imagen_path,controla_inventario,disponible,publicado,orden,updated_at").order("orden").order("nombre"))
      :Promise.resolve([]),
    state.permissions.has("promociones.gestionar")||state.permissions.has("catalogo.leer")||state.permissions.has("catalogo.gestionar")
      ?run(db.from("bd_promociones").select("id,nombre,descripcion,tipo_descuento,valor,inicia_at,termina_at,activa,etiqueta,imagen_path,orden").order("orden").order("created_at",{ascending:false}))
      :Promise.resolve([]),
    state.permissions.has("inventario.gestionar")
      ?run(db.from("bd_recetas").select("id,articulo_final_id,rendimiento,unidad_rendimiento,instrucciones,activa,updated_at").order("updated_at",{ascending:false}))
      :Promise.resolve([]),
    (state.permissions.has("negocio.leer")||state.permissions.has("negocio.configurar"))
      ?run(db.from("bd_negocio_publico").select("*").eq("id",1).single())
      :Promise.resolve(null)
  ]);
  state.categories=categories;
  state.articles=articles;
  state.products=articles.filter(item=>["producto","combo"].includes(item.tipo));
  state.promotions=promotions;
  state.recipes=recipes;
  state.business=business;
  if(recipes.length){
    state.recipeDetails=await run(db.from("bd_receta_detalles").select("id,receta_id,insumo_id,cantidad,unidad").in("receta_id",recipes.map(x=>x.id)));
  }else{
    state.recipeDetails=[];
  }
  renderAll();
}
function activeCategories(){
  return state.categories.filter(category=>category.activa);
}
function renderOptions(){
  const active=activeCategories();
  $("pCategory").innerHTML=active.map(category=>'<option value="'+safe(category.id)+'">'+safe(category.nombre)+'</option>').join("");
  $("productFilter").innerHTML='<option value="">Todas las categorías</option>'+state.categories.map(category=>'<option value="'+safe(category.id)+'">'+safe(category.nombre)+'</option>').join("");
  $("rProduct").innerHTML=state.products.map(product=>'<option value="'+safe(product.id)+'">'+safe(product.nombre)+'</option>').join("");
}
function productCategory(product){
  return state.categories.find(category=>category.id===product.categoria_id);
}
function renderProducts(){
  const search=$("productSearch").value.trim().toLowerCase();
  const filter=$("productFilter").value;
  const filtered=state.products.filter(product=>{
    const category=productCategory(product);
    return (!filter||product.categoria_id===filter)&&[product.nombre,product.descripcion,category?.nombre].join(" ").toLowerCase().includes(search);
  });
  const groups=state.categories.filter(category=>!filter||category.id===filter)
    .map(category=>({category,items:filtered.filter(product=>product.categoria_id===category.id)}))
    .filter(group=>group.items.length);
  $("productList").innerHTML=groups.length?groups.map(group=>(
    '<section class="menu-admin-section">'+
      '<div class="menu-admin-section-head"><div><span>SECCIÓN DEL MENÚ</span><h3>'+safe(group.category.nombre)+'</h3></div><small>'+group.items.length+' platillos</small></div>'+
      '<div class="menu-admin-grid">'+group.items.map(product=>{
        const published=product.disponible&&product.publicado;
        return '<article class="menu-admin-card">'+
          (product.imagen_path?'<img class="food-photo" src="'+safe(publicImage(product.imagen_path))+'" alt="'+safe(product.nombre)+'" loading="lazy">':'<div class="menu-admin-no-photo">SIN FOTOGRAFÍA</div>')+
          '<div class="food-info"><div class="food-name">'+safe(product.nombre)+'</div><div class="food-desc">'+safe(product.descripcion||"")+'</div><div class="food-bottom"><span class="price">'+money(product.precio)+'</span></div></div>'+
          '<div class="menu-admin-product-status"><span class="tag '+(!published?"off":"")+'">'+(published?"Publicado":"Oculto")+'</span></div>'+
          '<div class="menu-admin-product-tools"><label class="menu-action-photo">CAMBIAR FOTO<input type="file" accept="image/jpeg,image/png,image/webp" data-change-photo="'+safe(product.id)+'" aria-label="Cambiar foto de '+safe(product.nombre)+'"></label>'+
          '<button type="button" data-edit-product="'+safe(product.id)+'">EDITAR PRECIO Y DESCRIPCIÓN</button>'+
          '<button type="button" data-toggle-product="'+safe(product.id)+'">'+(published?"OCULTAR":"PUBLICAR")+'</button>'+
          '<button type="button" class="remove" data-delete-product="'+safe(product.id)+'">ARCHIVAR</button></div></article>';
      }).join("")+'</div></section>'
  )).join(""):'<div class="empty">No hay platillos que coincidan con la búsqueda.</div>';
  $("statProducts").textContent=state.products.length;
  $("statPublished").textContent=state.products.filter(p=>p.disponible&&p.publicado).length;
}
function renderCategories(){
  $("categoryRows").innerHTML=state.categories.map(category=>{
    const total=state.products.filter(product=>product.categoria_id===category.id).length;
    return '<tr><td>'+safe(category.nombre)+'</td><td>'+safe(category.codigo)+'</td><td>'+total+'</td><td><span class="tag '+(!category.activa?"off":"")+'">'+(category.activa?"Activa":"Oculta")+'</span></td><td><div class="rowactions"><button type="button" data-toggle-category="'+safe(category.id)+'">'+(category.activa?"OCULTAR":"ACTIVAR")+'</button></div></td></tr>';
  }).join("");
}
function renderPromotions(){
  $("promoList").innerHTML=state.promotions.length?state.promotions.map(promo=>{
    return '<article class="product">'+
      '<div>'+(promo.imagen_path?'<img src="'+safe(publicImage(promo.imagen_path))+'" alt="" loading="lazy">':'<div class="noimg">PROMO</div>')+'</div>'+
      '<div><h4>'+safe(promo.nombre)+'</h4><p>'+safe(promo.etiqueta||"Promoción")+' · '+safe(promo.descripcion||"")+'</p>'+
      '<small>'+dateText(promo.inicia_at)+' — '+dateText(promo.termina_at)+'</small>'+
      '<span class="tag '+(!promo.activa?"off":"")+'">'+(promo.activa?"Publicada":"Pausada")+'</span></div>'+
      '<div class="rowactions"><button type="button" data-edit-promo="'+safe(promo.id)+'">EDITAR</button><button type="button" data-toggle-promo="'+safe(promo.id)+'">'+(promo.activa?"PAUSAR":"PUBLICAR")+'</button></div></article>';
  }).join(""):'<div class="empty">No hay promociones registradas.</div>';
  $("statPromos").textContent=state.promotions.filter(promo=>promo.activa).length;
}
function recipeForProduct(productId){
  return state.recipes.find(recipe=>recipe.articulo_final_id===productId);
}
function renderRecipes(){
  const search=$("recipeSearch").value.trim().toLowerCase();
  const rows=state.recipes.filter(recipe=>{
    const product=state.products.find(item=>item.id===recipe.articulo_final_id);
    return (product?.nombre||"").toLowerCase().includes(search);
  });
  $("recipeRows").innerHTML=rows.length?rows.map(recipe=>{
    const product=state.products.find(item=>item.id===recipe.articulo_final_id);
    const ingredients=state.recipeDetails.filter(detail=>detail.receta_id===recipe.id);
    const preparation=recipe.instrucciones||"";
    return '<tr><td>'+safe(product?.nombre||"Platillo no disponible")+'</td><td>'+safe(recipe.rendimiento)+' '+safe(recipe.unidad_rendimiento)+'</td><td>'+ingredients.length+' ingredientes</td><td>'+safe(preparation.slice(0,70))+'</td><td><div class="rowactions"><button type="button" data-edit-recipe="'+safe(recipe.id)+'">EDITAR</button><button type="button" data-toggle-recipe="'+safe(recipe.id)+'">'+(recipe.activa?"DESACTIVAR":"ACTIVAR")+'</button></div></td></tr>';
  }).join(""):'<tr><td colspan="5" class="empty">No hay recetas registradas.</td></tr>';
  $("statRecipes").textContent=state.recipes.filter(recipe=>recipe.activa).length;
}
function renderSettings(){
  const business=state.business||{};
  $("menuTitle").value=business.nombre_comercial||business.nombre||"LA RUSTI-K";
  $("menuSubtitle").value=business.descripcion_publica||"Food con actitud";
  $("menuNotice").value=business.aviso_publico||"";
  $("menuWhatsApp").value=business.whatsapp||"";
  $("menuShowPromos").checked=business.mostrar_promociones!==false;
  $("menuCatalogPublic").checked=business.catalogo_publico!==false;
  $("menuShowPrices").checked=business.mostrar_precios!==false;
  $("previewTitle").textContent=$("menuTitle").value;
  $("previewSubtitle").textContent=$("menuSubtitle").value;
  $("previewNotice").textContent=$("menuNotice").value;
}
function renderPublicSummary(){
  const published=state.products.filter(product=>product.disponible&&product.publicado);
  $("publicProductSummary").innerHTML=published.length?published.map(product=>{
    return '<article class="product"><div>'+(product.imagen_path?'<img src="'+safe(publicImage(product.imagen_path))+'" alt="" loading="lazy">':'<div class="noimg">SIN FOTO</div>')+'</div><div><h4>'+safe(product.nombre)+'</h4><p>'+safe(productCategory(product)?.nombre||"")+' · '+safe(product.descripcion||"")+'</p><strong>'+money(product.precio)+'</strong></div></article>';
  }).join(""):'<div class="empty">No hay platillos publicados.</div>';
}
function renderAll(){
  renderOptions();
  renderProducts();
  renderCategories();
  renderPromotions();
  renderRecipes();
  renderSettings();
  renderPublicSummary();
}
function resetProduct(){
  state.editingProductId=null;
  state.productImagePath="";
  $("productForm").reset();
  $("pPublished").checked=true;
  $("pTrackInventory").checked=false;
  $("pPreview").style.display="none";
  $("productFormTitle").textContent="Nuevo platillo";
  message("productMessage","");
  closeProductEditor();
}
function closeProductEditor(){
  $("productEditor").classList.remove("is-open");
  $("productEditor").setAttribute("aria-hidden","true");
}
function openProductEditor(){
  $("productEditor").classList.add("is-open");
  $("productEditor").setAttribute("aria-hidden","false");
  $("pName").focus();
}
function addIngredient(data={}){
  const row=document.createElement("div");
  row.className="recipe-line";
  row.innerHTML='<input placeholder="Ingrediente" aria-label="Ingrediente" value="'+safe(data.name||"")+'" required>'+
    '<input type="number" min="0.001" step="0.001" placeholder="Cantidad" aria-label="Cantidad" value="'+safe(data.quantity??"")+'" required>'+
    '<input placeholder="Unidad" aria-label="Unidad" value="'+safe(data.unit||"pieza")+'" maxlength="30" required>'+
    '<button type="button" aria-label="Quitar ingrediente">×</button>';
  row.querySelector("button").addEventListener("click",()=>row.remove());
  $("recipeLines").append(row);
}
function resetRecipe(){
  state.editingRecipeId=null;
  $("recipeForm").reset();
  $("rYield").value="1";
  $("rYieldUnit").value="pieza";
  $("recipeLines").innerHTML="";
  addIngredient();
  message("recipeMessage","");
}
function resetPromo(){
  state.editingPromoId=null;
  state.promoImagePath="";
  $("promoForm").reset();
  $("promoActive").checked=true;
  message("promoMessage","");
}
async function saveProduct(event){
  event.preventDefault();
  const form=event.currentTarget,unlock=lockForm(form);
  if(!unlock)return;
  try{
    const existing=state.products.find(item=>item.id===state.editingProductId);
    const name=$("pName").value.trim();
    const category=state.categories.find(item=>item.id===$("pCategory").value);
    const price=Number($("pPrice").value);
    if(name.length<2||name.length>90||!category||!Number.isFinite(price)||price<0)throw new Error("Revisa el nombre, la categoría y el precio.");
    let imagePath=state.productImagePath||existing?.imagen_path||null;
    const file=$("pPhoto").files?.[0];
    if(file)imagePath=await uploadImage(file,"products");
    const code=existing?.codigo||("RK-"+category.codigo.toUpperCase()+"-"+slug(name).slice(0,34)+"-"+crypto.randomUUID().slice(0,6).toUpperCase());
    const payload={
      codigo:code,nombre,descripcion:$("pDescription").value.trim()||null,
      categoria_id:category.id,tipo:"producto",unidad:"pieza",precio,
      imagen_path:imagePath,controla_inventario:$("pTrackInventory").checked,
      disponible:$("pPublished").checked,publicado:$("pPublished").checked,
      orden:existing?.orden??state.products.length+1,actualizado_por:state.user.id
    };
    if(existing){
      await run(db.from("bd_articulos").update(payload).eq("id",existing.id));
      message("productMessage","Platillo actualizado en el catálogo central.",false);
    }else{
      await run(db.from("bd_articulos").insert({...payload,creado_por:state.user.id}));
      message("productMessage","Platillo agregado al catálogo central.",false);
    }
    await loadCatalog();
    resetProduct();
  }finally{
    unlock();
  }
}
async function saveCategory(event){
  event.preventDefault();
  const form=event.currentTarget,unlock=lockForm(form);
  if(!unlock)return;
  try{
    const name=$("catName").value.trim();
    const code=$("catCode").value.trim().toLowerCase();
    if(name.length<2||!/^[a-z0-9_-]{2,30}$/.test(code))throw new Error("Escribe un nombre y un identificador válido (2–30 caracteres, letras, números, guion o guion bajo).");
    await run(db.from("bd_categorias").insert({nombre:name,codigo:code,orden:state.categories.length+1,activa:true}));
    form.reset();
    await loadCatalog();
  }finally{unlock()}
}
async function changeCategoryState(id){
  const category=state.categories.find(item=>item.id===id);
  if(!category)return;
  await run(db.from("bd_categorias").update({activa:!category.activa,updated_at:new Date().toISOString()}).eq("id",id));
  await loadCatalog();
}
async function changeProductState(id,remove=false){
  const product=state.products.find(item=>item.id===id);
  if(!product)return;
  const next=remove?false:!(product.disponible&&product.publicado);
  const prompt=remove?"¿Archivar "+product.nombre+"? Se conservará en el historial de pedidos.":"¿"+(next?"Publicar ":"Ocultar ")+product.nombre+"?";
  if(!window.confirm(prompt))return;
  await run(db.from("bd_articulos").update({disponible:next,publicado:next,actualizado_por:state.user.id}).eq("id",id));
  await loadCatalog();
}
async function editProduct(id){
  const product=state.products.find(item=>item.id===id);
  if(!product)return;
  state.editingProductId=id;
  state.productImagePath=product.imagen_path||"";
  $("pName").value=product.nombre;
  $("pCategory").value=product.categoria_id||"";
  $("pPrice").value=product.precio;
  $("pDescription").value=product.descripcion||"";
  $("pPublished").checked=product.disponible&&product.publicado;
  $("pTrackInventory").checked=product.controla_inventario;
  $("pPreview").src=publicImage(product.imagen_path);
  $("pPreview").style.display=product.imagen_path?"block":"none";
  $("productFormTitle").textContent="Editar platillo";
  openProductEditor();
}
async function savePromotion(event){
  event.preventDefault();
  const form=event.currentTarget,unlock=lockForm(form);
  if(!unlock)return;
  try{
    const title=$("promoTitle").value.trim();
    const description=$("promoDescription").value.trim();
    const start=$("promoStart").value?new Date($("promoStart").value).toISOString():null;
    const end=$("promoEnd").value?new Date($("promoEnd").value).toISOString():null;
    if(title.length<2||description.length<3)throw new Error("Completa el título y la descripción de la promoción.");
    if(start&&end&&new Date(end)<=new Date(start))throw new Error("La fecha final debe ser posterior al inicio.");
    let imagePath=state.promoImagePath;
    const file=$("promoPhoto").files?.[0];
    if(file)imagePath=await uploadImage(file,"promotions");
    const existing=state.promotions.find(item=>item.id===state.editingPromoId);
    const payload={
      nombre:title,descripcion,etiqueta:$("promoBadge").value.trim()||"PROMOCIÓN",
      tipo_descuento:"monto",valor:0,inicia_at:start,termina_at:end,
      activa:$("promoActive").checked,imagen_path:imagePath||null,
      orden:existing?.orden??state.promotions.length+1
    };
    if(existing)await run(db.from("bd_promociones").update(payload).eq("id",existing.id));
    else await run(db.from("bd_promociones").insert(payload));
    resetPromo();
    await loadCatalog();
    message("promoMessage","Promoción publicada en el catálogo central.",false);
  }finally{unlock()}
}
async function togglePromotion(id){
  const promo=state.promotions.find(item=>item.id===id);
  if(!promo)return;
  await run(db.from("bd_promociones").update({activa:!promo.activa,updated_at:new Date().toISOString()}).eq("id",id));
  await loadCatalog();
}
async function editPromotion(id){
  const promo=state.promotions.find(item=>item.id===id);
  if(!promo)return;
  state.editingPromoId=id;
  state.promoImagePath=promo.imagen_path||"";
  $("promoTitle").value=promo.nombre;
  $("promoBadge").value=promo.etiqueta||"";
  $("promoDescription").value=promo.descripcion||"";
  $("promoStart").value=promo.inicia_at?new Date(promo.inicia_at).toISOString().slice(0,16):"";
  $("promoEnd").value=promo.termina_at?new Date(promo.termina_at).toISOString().slice(0,16):"";
  $("promoActive").checked=promo.activa;
  $("promoForm").scrollIntoView({behavior:"smooth",block:"center"});
}
async function saveRecipe(event){
  event.preventDefault();
  const form=event.currentTarget,unlock=lockForm(form);
  if(!unlock)return;
  try{
    const ingredients=[...$("recipeLines").children].map(row=>{
      const fields=row.querySelectorAll("input");
      return {nombre:fields[0].value.trim(),cantidad:Number(fields[1].value),unidad:fields[2].value.trim()};
    });
    if(!ingredients.length||ingredients.some(x=>x.nombre.length<2||!Number.isFinite(x.cantidad)||x.cantidad<=0||!x.unidad))throw new Error("Revisa que cada ingrediente tenga nombre, cantidad y unidad válidos.");
    const payload={
      p_articulo_final_id:$("rProduct").value,
      p_rendimiento:Number($("rYield").value||1),
      p_unidad:$("rYieldUnit").value.trim()||"pieza",
      p_instrucciones:$("rSteps").value.trim()||null,
      p_ingredientes:ingredients
    };
    if(!payload.p_articulo_final_id||!Number.isFinite(payload.p_rendimiento)||payload.p_rendimiento<=0)throw new Error("Selecciona un platillo y un rendimiento válido.");
    await rpc("bd_guardar_receta",payload);
    await loadCatalog();
    resetRecipe();
    message("recipeMessage","Receta y sus insumos guardados en Supabase.",false);
  }finally{unlock()}
}
async function editRecipe(id){
  const recipe=state.recipes.find(item=>item.id===id);
  if(!recipe)return;
  state.editingRecipeId=id;
  $("rProduct").value=recipe.articulo_final_id;
  $("rYield").value=recipe.rendimiento;
  $("rYieldUnit").value=recipe.unidad_rendimiento;
  $("rSteps").value=recipe.instrucciones||"";
  $("recipeLines").innerHTML="";
  const details=state.recipeDetails.filter(item=>item.receta_id===id);
  for(const detail of details){
    const ingredient=state.articles.find(item=>item.id===detail.insumo_id);
    addIngredient({name:ingredient?.nombre||"Insumo",quantity:detail.cantidad,unit:detail.unidad});
  }
  if(!details.length)addIngredient();
  $("recipeForm").scrollIntoView({behavior:"smooth",block:"center"});
}
async function toggleRecipe(id){
  const recipe=state.recipes.find(item=>item.id===id);
  if(!recipe)return;
  await run(db.from("bd_recetas").update({activa:!recipe.activa,updated_at:new Date().toISOString()}).eq("id",id));
  await loadCatalog();
}
async function loadOrders(){
  if(!state.permissions.has("pedidos.gestionar"))return;
  $("orderList").innerHTML='<div class="empty">Cargando pedidos...</div>';
  const [orders,customers,details,deliveries,employees]=await Promise.all([
    run(db.from("bd_pedidos").select("id,folio,cliente_id,mesa_id,tipo,estado,subtotal,descuento,total,notas,created_at,updated_at,inventario_procesado_at").order("created_at",{ascending:false}).limit(200)),
    run(db.from("bd_clientes").select("id,nombre,telefono,direccion")),
    run(db.from("bd_pedido_detalles").select("id,pedido_id,articulo_id,nombre_articulo,cantidad,precio_unitario,notas,estado").order("created_at")),
    run(db.from("bd_entregas").select("id,pedido_id,direccion,referencias,estado,costo,repartidor_id,entregada_at")),
    state.permissions.has("domicilios.gestionar")
      ?rpc("bd_listar_repartidores",{})
      :Promise.resolve([])
  ]);
  state.orders=orders;
  state.customers=customers;
  state.orderDetails=details;
  state.deliveries=deliveries;
  state.employees=employees;
  renderOrders();
}
const orderStateNames={nuevo:"Nuevo",aceptado:"Aceptado",preparacion:"En preparación",listo:"Listo",entregado:"Entregado",cancelado:"Cancelado"};
const orderTypeNames={mesa:"En restaurante",recoger:"Para recoger",domicilio:"A domicilio",mostrador:"Mostrador",otro:"Otro"};
const deliveryStateNames={pendiente:"Pendiente",asignada:"Asignada",en_camino:"En camino",entregada:"Entregada",fallida:"Fallida",cancelada:"Cancelada"};
function renderOrders(){
  const q=$("orderSearch").value.trim().toLowerCase();
  const status=$("orderStatusFilter").value;
  const type=$("orderTypeFilter").value;
  const open=state.orders.filter(order=>!["entregado","cancelado"].includes(order.estado));
  $("orderOpenCount").textContent=open.length;
  $("orderPrepCount").textContent=state.orders.filter(order=>order.estado==="preparacion").length;
  const filtered=state.orders.filter(order=>{
    const customer=state.customers.find(item=>item.id===order.cliente_id);
    return (!status||order.estado===status)&&(!type||order.tipo===type)&&[order.folio,customer?.nombre,customer?.telefono].join(" ").toLowerCase().includes(q);
  });
  $("orderList").innerHTML=filtered.length?filtered.map(order=>{
    const customer=state.customers.find(item=>item.id===order.cliente_id);
    const delivery=state.deliveries.find(item=>item.pedido_id===order.id);
    const details=state.orderDetails.filter(item=>item.pedido_id===order.id);
    const lines=details.map(item=>'<div class="order-line"><span>'+safe(item.cantidad)+' × '+safe(item.nombre_articulo)+'</span><strong>'+money(Number(item.cantidad)*Number(item.precio_unitario))+'</strong></div>').join("");
    let actions="";
    if(order.estado==="nuevo")actions+='<button class="btn primary" type="button" data-order-state="'+order.id+'" data-next-state="aceptado">ACEPTAR PEDIDO</button>';
    if(order.estado==="aceptado")actions+='<button class="btn primary" type="button" data-order-state="'+order.id+'" data-next-state="preparacion">INICIAR PREPARACIÓN</button>';
    if(order.estado==="preparacion")actions+='<button class="btn primary" type="button" data-order-state="'+order.id+'" data-next-state="listo">MARCAR LISTO</button>';
    const deliveryCanComplete=order.tipo!=="domicilio"||delivery?.estado==="en_camino";
    if(order.estado==="listo"&&deliveryCanComplete)actions+='<button class="btn primary" type="button" data-order-state="'+order.id+'" data-next-state="entregado">MARCAR ENTREGADO</button>';
    if(!["entregado","cancelado"].includes(order.estado))actions+='<button class="btn danger" type="button" data-order-state="'+order.id+'" data-next-state="cancelado">CANCELAR</button>';
    let deliveryActions="";
    if(delivery&&order.estado!=="entregado"&&order.estado!=="cancelado"){
      if(state.permissions.has("domicilios.gestionar")&&["pendiente","asignada"].includes(delivery.estado)){
        const options=state.employees.map(employee=>'<option value="'+safe(employee.usuario_id)+'" '+(employee.usuario_id===delivery.repartidor_id?"selected":"")+'>'+safe(employee.nombre)+'</option>').join("");
        deliveryActions+='<label class="delivery-assignment">Repartidor<select data-delivery-employee="'+delivery.id+'"><option value="">Seleccionar empleado...</option>'+options+'</select></label>';
        deliveryActions+='<button class="btn" type="button" data-assign-delivery="'+delivery.id+'">GUARDAR REPARTIDOR</button>';
      }
      if(delivery.estado==="asignada")deliveryActions+='<button class="btn" type="button" data-delivery-state="'+delivery.id+'" data-delivery-next="en_camino">EN CAMINO</button>';
      if(["pendiente","asignada","en_camino"].includes(delivery.estado))deliveryActions+='<button class="btn danger" type="button" data-delivery-state="'+delivery.id+'" data-delivery-next="fallida">MARCAR FALLIDA</button>';
      if(delivery.estado==="en_camino")deliveryActions+='<span class="tag">EN CAMINO</span>';
      if(delivery.estado==="fallida")deliveryActions+='<span class="tag off">ENTREGA FALLIDA</span>';
    }
    const driver=delivery?.repartidor_id?state.employees.find(employee=>employee.usuario_id===delivery.repartidor_id):null;
    const address=delivery?'<p><strong>Domicilio:</strong> '+safe(delivery.direccion)+' '+safe(delivery.referencias||"")+'</p>':"";
    const driverText=delivery?'<p><strong>Repartidor:</strong> '+safe(driver?.nombre||"Sin asignar")+'</p>':"";
    return '<article class="panel order-card">'+
      '<div class="order-card-head"><div><span class="tag '+(["entregado","cancelado"].includes(order.estado)?"off":"")+'">'+safe(orderStateNames[order.estado]||order.estado)+'</span><h3>'+safe(order.folio||order.id.slice(0,8))+'</h3><small>'+dateText(order.created_at)+' · '+safe(orderTypeNames[order.tipo]||order.tipo)+'</small></div><strong class="price">'+money(order.total)+'</strong></div>'+
      '<p><strong>Cliente:</strong> '+safe(customer?.nombre||"Cliente")+' · '+safe(customer?.telefono||"Sin teléfono")+'</p>'+address+
      '<div class="order-lines">'+lines+'</div>'+
      (order.notas?'<p><strong>Notas:</strong> '+safe(order.notas)+'</p>':"")+
      (delivery?'<p><strong>Entrega:</strong> '+safe(deliveryStateNames[delivery.estado]||delivery.estado)+'</p>':"")+driverText+
      '<div class="actions">'+actions+deliveryActions+'</div>'+
    '</article>';
  }).join(""):'<div class="empty">No hay pedidos que coincidan con los filtros.</div>';
}
async function changeOrderState(id,next){
  const order=state.orders.find(item=>item.id===id);
  if(!order)return;
  if(next==="cancelado"&&!window.confirm("¿Cancelar el pedido "+(order.folio||"")+"? Si ya descontó inventario, el sistema solicitará sesión QR de Almacén para devolverlo."))return;
  await rpc("bd_actualizar_estado_pedido",{p_pedido_id:id,p_estado:next});
  await loadOrders();
}
async function assignDelivery(id){
  if(!state.permissions.has("domicilios.gestionar"))throw new Error("No tienes permiso para asignar repartidores.");
  const select=document.querySelector('[data-delivery-employee="'+id+'"]');
  const userId=select?.value;
  if(!userId)throw new Error("Selecciona un empleado activo con cuenta vinculada.");
  await rpc("bd_asignar_repartidor",{p_entrega_id:id,p_repartidor_usuario_id:userId});
  await loadOrders();
}
async function changeDeliveryState(id,next){
  const delivery=state.deliveries.find(item=>item.id===id);
  if(!delivery)return;
  if(next==="en_camino"&&!delivery.repartidor_id)throw new Error("Primero asigna un repartidor a esta entrega.");
  if(next==="fallida"&&!window.confirm("¿Registrar esta entrega como fallida? La entrega quedará cerrada; cancela el pedido si ya no se realizará."))return;
  await rpc("bd_actualizar_estado_entrega",{p_entrega_id:id,p_estado:next});
  await loadOrders();
}
async function saveSettings(event){
  event.preventDefault();
  const form=event.currentTarget,unlock=lockForm(form);
  if(!unlock)return;
  try{
    const whatsapp=$("menuWhatsApp").value.replace(/\D/g,"");
    if(whatsapp&& (whatsapp.length<10||whatsapp.length>15))throw new Error("El WhatsApp debe tener entre 10 y 15 dígitos, con clave de país.");
    const payload={
      nombre_comercial:$("menuTitle").value.trim()||"LA RUSTI-K",
      descripcion_publica:$("menuSubtitle").value.trim()||null,
      aviso_publico:$("menuNotice").value.trim()||null,
      whatsapp:whatsapp||null,
      catalogo_publico:$("menuCatalogPublic").checked,
      mostrar_precios:$("menuShowPrices").checked,
      mostrar_promociones:$("menuShowPromos").checked,
      updated_at:new Date().toISOString()
    };
    await run(db.from("bd_negocio").update(payload).eq("id",1));
    await loadCatalog();
    message("settingsMessage","Presentación y publicación actualizadas.",false);
  }finally{unlock()}
}
function subscribeOrders(){
  if(state.realtime){db.removeChannel(state.realtime);state.realtime=null}
  if(!state.permissions.has("pedidos.gestionar"))return;
  state.realtime=db.channel("rustik-menu-orders")
    .on("postgres_changes",{event:"*",schema:"public",table:"bd_pedidos"},()=>loadOrders().catch(handleError))
    .on("postgres_changes",{event:"*",schema:"public",table:"bd_entregas"},()=>loadOrders().catch(handleError))
    .subscribe();
}
function bindEvents(){
  $("menuLoginForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const form=event.currentTarget,button=$("menuLoginButton");
    button.disabled=true;button.textContent="VERIFICANDO...";
    message("menuLoginMessage","");
    try{
      const {data,error}=await db.auth.signInWithPassword({email:$("menuLoginEmail").value.trim(),password:$("menuLoginPassword").value});
      if(error)throw error;
      await verifyAdmin(data.user);
    }catch(error){
      await db.auth.signOut();
      message("menuLoginMessage",error.message||"No fue posible iniciar sesión.");
    }finally{button.disabled=false;button.textContent="ENTRAR A ADMINISTRACIÓN";}
  });
  $("exitMenu").addEventListener("click",async()=>{
    const button=$("exitMenu");
    button.disabled=true;
    try{
      if(state.user){
        const {data:activeSession,error:sessionError}=await db.from("bd_sesiones_operativas")
          .select("id")
          .eq("usuario_id",state.user.id)
          .eq("estado","abierta")
          .maybeSingle();
        if(sessionError)throw sessionError;
        if(activeSession){
          const {data:closed,error:closeError}=await db.rpc("bd_cerrar_sesion_operativa",{
            p_sesion_id:activeSession.id,
            p_observaciones:"Cierre automático al salir de Administración del menú"
          });
          if(closeError)throw closeError;
          if(closed!==true)throw new Error("No se pudo cerrar la sesión QR operativa. Cierra la sesión antes de salir.");
        }
      }
      if(state.realtime){await db.removeChannel(state.realtime);state.realtime=null}
      const {error}=await db.auth.signOut();
      if(error)throw error;
      state.user=null;state.permissions.clear();
      showLogin();
    }catch(error){handleError(error)}
    finally{button.disabled=false;}
  });
  document.querySelectorAll("[data-view]").forEach(button=>button.addEventListener("click",()=>setView(button.dataset.view)));
  document.querySelectorAll("[data-open]").forEach(button=>button.addEventListener("click",()=>setView(button.dataset.open)));
  $("newProduct").addEventListener("click",()=>{resetProduct();openProductEditor()});
  $("closeProductEditor").addEventListener("click",closeProductEditor);
  $("cancelProduct").addEventListener("click",resetProduct);
  document.addEventListener("keydown",event=>{if(event.key==="Escape")closeProductEditor()});
  $("pPhoto").addEventListener("change",async event=>{
    const file=event.target.files?.[0];if(!file)return;
    try{
      const blob=await imageBlob(file);
      $("pPreview").src=URL.createObjectURL(blob);
      $("pPreview").style.display="block";
    }catch(error){message("productMessage",error.message)}
  });
  $("productForm").addEventListener("submit",event=>saveProduct(event).catch(handleError));
  $("productSearch").addEventListener("input",renderProducts);
  $("productFilter").addEventListener("change",renderProducts);
  $("productList").addEventListener("click",event=>{
    const edit=event.target.closest("[data-edit-product]");
    const toggle=event.target.closest("[data-toggle-product]");
    const remove=event.target.closest("[data-delete-product]");
    const button=edit||toggle||remove;if(!button)return;
    const id=button.dataset.editProduct||button.dataset.toggleProduct||button.dataset.deleteProduct;
    if(edit)editProduct(id).catch(handleError);
    if(toggle)changeProductState(id).catch(handleError);
    if(remove)changeProductState(id,true).catch(handleError);
  });
  $("productList").addEventListener("change",async event=>{
    const input=event.target.closest("[data-change-photo]");
    if(!input||!input.files?.[0])return;
    const product=state.products.find(item=>item.id===input.dataset.changePhoto);
    if(!product)return;
    try{
      const imagePath=await uploadImage(input.files[0],"products");
      await run(db.from("bd_articulos").update({imagen_path:imagePath,actualizado_por:state.user.id}).eq("id",product.id));
      await loadCatalog();
    }catch(error){handleError(error)}finally{input.value=""}
  });
  $("categoryForm").addEventListener("submit",event=>saveCategory(event).catch(handleError));
  $("categoryRows").addEventListener("click",event=>{
    const button=event.target.closest("[data-toggle-category]");
    if(button)changeCategoryState(button.dataset.toggleCategory).catch(handleError);
  });
  $("newPromo").addEventListener("click",()=>{resetPromo();$("promoForm").scrollIntoView({behavior:"smooth"})});
  $("cancelPromo").addEventListener("click",resetPromo);
  $("promoPhoto").addEventListener("change",event=>{state.promoImagePath="";});
  $("promoForm").addEventListener("submit",event=>savePromotion(event).catch(handleError));
  $("promoList").addEventListener("click",event=>{
    const edit=event.target.closest("[data-edit-promo]");
    const toggle=event.target.closest("[data-toggle-promo]");
    if(edit)editPromotion(edit.dataset.editPromo);
    if(toggle)togglePromotion(toggle.dataset.togglePromo).catch(handleError);
  });
  $("newRecipe").addEventListener("click",()=>{resetRecipe();$("recipeForm").scrollIntoView({behavior:"smooth"})});
  $("cancelRecipe").addEventListener("click",resetRecipe);
  $("addIngredient").addEventListener("click",()=>addIngredient());
  $("recipeForm").addEventListener("submit",event=>saveRecipe(event).catch(handleError));
  $("recipeSearch").addEventListener("input",renderRecipes);
  $("recipeRows").addEventListener("click",event=>{
    const edit=event.target.closest("[data-edit-recipe]");
    const toggle=event.target.closest("[data-toggle-recipe]");
    if(edit)editRecipe(edit.dataset.editRecipe).catch(handleError);
    if(toggle)toggleRecipe(toggle.dataset.toggleRecipe).catch(handleError);
  });
  $("settingsForm").addEventListener("submit",event=>saveSettings(event).catch(handleError));
  $("menuTitle").addEventListener("input",()=>{$("previewTitle").textContent=$("menuTitle").value});
  $("menuSubtitle").addEventListener("input",()=>{$("previewSubtitle").textContent=$("menuSubtitle").value});
  $("menuNotice").addEventListener("input",()=>{$("previewNotice").textContent=$("menuNotice").value});
  $("refreshOrders").addEventListener("click",()=>loadOrders().catch(handleError));
  ["orderSearch","orderStatusFilter","orderTypeFilter"].forEach(id=>$(id).addEventListener(id==="orderSearch"?"input":"change",renderOrders));
  $("orderList").addEventListener("click",event=>{
    const stateButton=event.target.closest("[data-order-state]");
    const deliveryButton=event.target.closest("[data-delivery-state]");
    const assignButton=event.target.closest("[data-assign-delivery]");
    if(stateButton)changeOrderState(stateButton.dataset.orderState,stateButton.dataset.nextState).catch(handleError);
    if(deliveryButton)changeDeliveryState(deliveryButton.dataset.deliveryState,deliveryButton.dataset.deliveryNext).catch(handleError);
    if(assignButton)assignDelivery(assignButton.dataset.assignDelivery).catch(handleError);
  });
}
async function restoreSession(){
  const {data,error}=await db.auth.getSession();
  if(error)throw error;
  if(data.session){
    try{await verifyAdmin(data.session.user)}
    catch(error){
      await db.auth.signOut();
      showLogin();
      message("menuLoginMessage",error.message||"Tu cuenta no tiene acceso al menú.");
    }
  }else{
    showLogin();
  }
}
async function start(){
  if(!window.supabase?.createClient){
    message("menuLoginMessage","No se pudo cargar Supabase. Comprueba la conexión a internet y recarga.",true);
    return;
  }
  bindEvents();
  showLogin();
  await restoreSession();
}
start().catch(error=>{
  console.error(error);
  showLogin();
  message("menuLoginMessage",error.message||"No se pudo iniciar la administración.",true);
});
})();