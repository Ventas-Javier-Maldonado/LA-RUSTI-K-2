/* =========================================================
   LA RUSTI-K FOOD - CATÁLOGO PÚBLICO BARRIO DIGITAL
   Solo lectura pública de productos publicados del negocio.
========================================================= */
(function () {
  "use strict";

  const SUPABASE_URL = "https://ujcdbtxsdqzteterqgzx.supabase.co";
  const SUPABASE_KEY = "sb_publishable_EaTIwSrBCov2hLpj-7uCGA_qD-6tu82";
  const NEGOCIO_ID = "f38335b2-8dd5-4844-8212-981a18e2ab51";
  const BUCKET = "bd-catalogos";

  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  const main = document.getElementById("menu");
  const dynamic = document.createElement("section");
  dynamic.id = "barrioLiveMenu";
  dynamic.textContent = "Cargando menú actualizado…";
  main.setAttribute("data-barrio-live", "true");
  const promos = main.querySelector(".promos-section");
  if (promos && promos.nextSibling) main.insertBefore(dynamic, promos.nextSibling);
  else main.appendChild(dynamic);

  const styles = document.createElement("style");
  styles.textContent =
    "#menu[data-barrio-live='true'] .section-title," +
    "#menu[data-barrio-live='true'] .menu-grid," +
    "#menu[data-barrio-live='true'] .two-col," +
    "#menu[data-barrio-live='true'] .note{display:none!important}" +
    "#barrioLiveMenu .bd-live-category{margin:25px 0}" +
    "#barrioLiveMenu .bd-live-title{font-family:'Caveat Brush',cursive;color:#fff;font-size:clamp(2rem,4vw,3rem);margin:0 0 15px;text-shadow:3px 3px 0 #000}" +
    "#barrioLiveMenu .bd-live-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}" +
    "@media(max-width:900px){#barrioLiveMenu .bd-live-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}" +
    "@media(max-width:620px){#barrioLiveMenu .bd-live-grid{grid-template-columns:1fr}}";
  document.head.appendChild(styles);

  function clean(value) {
    return String(value == null ? "" : value);
  }

  async function imageUrl(path) {
    if (!path) return "";
    if (/^https?:\/\//i.test(path)) return path;
    let cleanPath = String(path).replace(/^\/+/, "");
    cleanPath = cleanPath.replace(/^bd-catalogos\//, "");
    const result = await client.storage.from(BUCKET).createSignedUrl(cleanPath, 3600);
    if (result.error) {
      console.warn("No se pudo generar URL de imagen:", result.error.message);
      return "";
    }
    return result.data.signedUrl;
  }

  function createCard(product, image) {
    const card = document.createElement("article");
    card.className = "menu-card";

    if (image) {
      const photo = document.createElement("img");
      photo.className = "food-photo";
      photo.src = image;
      photo.alt = clean(product.nombre);
      photo.loading = "lazy";
      photo.onerror = function () { photo.classList.add("is-missing"); };
      card.appendChild(photo);
    }

    const info = document.createElement("div");
    info.className = "food-info";

    const name = document.createElement("div");
    name.className = "food-name";
    name.textContent = clean(product.nombre);

    const desc = document.createElement("div");
    desc.className = "food-desc";
    desc.textContent = clean(product.descripcion);

    const bottom = document.createElement("div");
    bottom.className = "food-bottom";

    const price = document.createElement("span");
    price.className = "price";
    price.textContent = money(Number(product.precio || 0));

    bottom.appendChild(price);

    const add = document.createElement("button");
    add.className = "add-btn";
    add.type = "button";
    add.textContent = "+ Agregar";
    add.addEventListener("click", function () {
      addToCart({
        name: clean(product.nombre),
        price: Number(product.precio || 0),
        desc: clean(product.descripcion),
        img: image || ""
      });
    });

    bottom.appendChild(add);
    info.append(name, desc, bottom);
    card.appendChild(info);
    return card;
  }

  async function cargarMenuSupabase() {
    try {
      const negocioResult = await client
        .from("bd_negocios")
        .select("id,estado")
        .eq("id", NEGOCIO_ID)
        .eq("estado", "activo")
        .maybeSingle();

      if (negocioResult.error) throw negocioResult.error;
      if (!negocioResult.data) return;

      const catalogoResult = await client
        .from("bd_catalogos")
        .select("id,estado,mostrar_precios")
        .eq("negocio_id", NEGOCIO_ID)
        .eq("estado", "publicado")
        .maybeSingle();

      if (catalogoResult.error) throw catalogoResult.error;
      if (!catalogoResult.data) return;

      const [categoryResult, productResult] = await Promise.all([
        client
          .from("bd_categorias")
          .select("id,nombre,orden")
          .eq("negocio_id", NEGOCIO_ID)
          .eq("estado", "activa")
          .order("orden", { ascending: true }),
        client
          .from("bd_productos")
          .select("id,categoria_id,nombre,descripcion,precio,publicado,estado,orden")
          .eq("negocio_id", NEGOCIO_ID)
          .eq("publicado", true)
          .eq("estado", "activo")
          .order("orden", { ascending: true })
          .order("nombre", { ascending: true })
      ]);

      if (categoryResult.error) throw categoryResult.error;
      if (productResult.error) throw productResult.error;

      const products = productResult.data || [];
      if (!products.length) {
        dynamic.textContent = "Estamos actualizando nuestro menú. Por favor vuelve a consultar en unos minutos.";
        console.info("Barrio Digital está conectado; no hay productos publicados.");
        return;
      }

      const productIds = products.map(function (product) { return product.id; });
      const imageResult = await client
        .from("bd_producto_imagenes")
        .select("producto_id,ruta_storage,es_principal,orden")
        .eq("negocio_id", NEGOCIO_ID)
        .in("producto_id", productIds)
        .order("es_principal", { ascending: false })
        .order("orden", { ascending: true });

      if (imageResult.error) throw imageResult.error;

      const imageByProduct = {};
      await Promise.all((imageResult.data || []).map(async function (item) {
        if (!imageByProduct[item.producto_id]) {
          imageByProduct[item.producto_id] = await imageUrl(item.ruta_storage);
        }
      }));

      dynamic.innerHTML = "";

      const categories = categoryResult.data || [];
      const groups = new Map();
      categories.forEach(function (category) {
        groups.set(category.id, { name: category.nombre, products: [] });
      });

      products.forEach(function (product) {
        const key = product.categoria_id || "sin-categoria";
        if (!groups.has(key)) groups.set(key, { name: "Otros productos", products: [] });
        groups.get(key).products.push(product);
      });

      groups.forEach(function (group) {
        if (!group.products.length) return;
        const section = document.createElement("section");
        section.className = "bd-live-category";

        const heading = document.createElement("h2");
        heading.className = "bd-live-title";
        heading.textContent = group.name;

        const grid = document.createElement("div");
        grid.className = "bd-live-grid";

        group.products.forEach(function (product) {
          grid.appendChild(createCard(product, imageByProduct[product.id] || ""));
        });

        section.append(heading, grid);
        dynamic.appendChild(section);
      });

      if (catalogoResult.data.mostrar_precios === false) {
        dynamic.querySelectorAll(".price").forEach(function (node) {
          node.style.display = "none";
        });
      }

      console.info("Menú público cargado desde Barrio Digital:", products.length, "productos.");
    } catch (error) {
      console.error("No se pudo cargar el menú público de Barrio Digital.", error);
      dynamic.textContent = "No pudimos cargar el menú en este momento. Intenta nuevamente.";
    }
  }

  window.cargarMenuSupabase = cargarMenuSupabase;

  let refreshTimeout = null;
  function scheduleMenuRefresh() {
    clearTimeout(refreshTimeout);
    refreshTimeout = setTimeout(function () {
      cargarMenuSupabase();
    }, 450);
  }

  const liveChannel = client
    .channel("rustik-public-catalog-live")
    .on("postgres_changes", {
      event: "*",
      schema: "public",
      table: "bd_catalogos",
      filter: "negocio_id=eq." + NEGOCIO_ID
    }, scheduleMenuRefresh)
    .on("postgres_changes", {
      event: "*",
      schema: "public",
      table: "bd_categorias",
      filter: "negocio_id=eq." + NEGOCIO_ID
    }, scheduleMenuRefresh)
    .on("postgres_changes", {
      event: "*",
      schema: "public",
      table: "bd_productos",
      filter: "negocio_id=eq." + NEGOCIO_ID
    }, scheduleMenuRefresh)
    .on("postgres_changes", {
      event: "*",
      schema: "public",
      table: "bd_producto_imagenes",
      filter: "negocio_id=eq." + NEGOCIO_ID
    }, scheduleMenuRefresh)
    .subscribe(function (status) {
      console.info("Sincronización en vivo del catálogo:", status);
    });
})();
