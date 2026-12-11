/* =========================================================
   LA RUSTI-K BURGER 2
   Sincronización del menú con Barrio Digital.
   Conserva el HTML, las clases, el diseño y el carrito originales.
========================================================= */
(function () {
  "use strict";

  const SUPABASE_URL = "https://ujcdbtxsdqzteterqgzx.supabase.co";
  const SUPABASE_KEY = "sb_publishable_EaTIwSrBCov2hLpj-7uCGA_qD-6tu82";
  const NEGOCIO_ID = "c112d7ca-c4ae-4561-bfbd-dba71adb94fa";

  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  let refreshTimer = null;
  let loading = false;

  function normalize(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase();
  }

  function replaceItems(target, products, simple) {
    if (!Array.isArray(target)) return;
    const items = products.map(function (product) {
      if (simple) {
        return [
          String(product.nombre || ""),
          Number(product.precio || 0),
          String(product.descripcion || "")
        ];
      }

      return {
        id: product.id,
        name: String(product.nombre || ""),
        price: Number(product.precio || 0),
        desc: String(product.descripcion || ""),
        img: String(product.imagen_url || "")
      };
    });

    target.splice(0, target.length, ...items);
  }

  function applyMenu(data) {
    if (!data || !Array.isArray(data.productos) || !data.productos.length) {
      console.warn("Barrio Digital no devolvió productos publicados. Se conserva el menú original.");
      return;
    }

    const destinations = {
      "hamburguesas": { target: burgers, simple: false },
      "snacks": { target: snacks, simple: false },
      "carnes y costillas": { target: meats, simple: false },
      "extras": { target: extras, simple: true },
      "postres": { target: desserts, simple: true },
      "smoothies": { target: smoothies, simple: true },
      "frappes": { target: frappes, simple: true },
      "malteadas": { target: malteadas, simple: true },
      "cafe": { target: coffee, simple: true },
      "tes": { target: tes, simple: true },
      "sodas": { target: sodas, simple: true },
      "especiales": { target: specials, simple: false }
    };

    const categoryById = {};
    (data.categorias || []).forEach(function (category) {
      categoryById[category.id] = normalize(category.nombre);
    });

    const grouped = {};
    Object.keys(destinations).forEach(function (key) {
      grouped[key] = [];
    });

    data.productos.forEach(function (product) {
      const categoryName = categoryById[product.categoria_id] || "";
      if (!Object.prototype.hasOwnProperty.call(grouped, categoryName)) return;
      grouped[categoryName].push(product);
    });

    Object.keys(destinations).forEach(function (key) {
      const destination = destinations[key];
      replaceItems(destination.target, grouped[key], destination.simple);
    });

    const menu = document.getElementById("menu");
    if (menu) {
      menu.classList.toggle("barrio-hide-prices", data.catalogo && data.catalogo.mostrar_precios === false);
    }

    if (typeof renderFood === "function") renderFood();
    if (typeof updateCart === "function") updateCart();

    console.info("Menú sincronizado desde Barrio Digital sin reemplazar el diseño original:", data.productos.length, "productos.");
  }

  const priceStyle = document.createElement("style");
  priceStyle.id = "barrioPublicPriceStyle";
  priceStyle.textContent = "#menu.barrio-hide-prices .price{display:none!important}";
  document.head.appendChild(priceStyle);

  async function cargarMenuSupabase() {
    if (loading) return;
    loading = true;

    // El menú local se dibuja primero: Supabase nunca lo deja vacío.
    if (typeof renderFood === "function") renderFood();
    if (typeof updateCart === "function") updateCart();

    try {
      const result = await client.functions.invoke("bd-menu-publico", {
        body: { negocio_id: NEGOCIO_ID }
      });

      if (result.error) throw result.error;
      if (result.data && result.data.error) throw new Error(result.data.error);

      applyMenu(result.data);
    } catch (error) {
      console.warn("No se pudo sincronizar el menú. Se conserva el menú original de Rusti-K.", error);
    } finally {
      loading = false;
    }
  }

  window.cargarMenuSupabase = cargarMenuSupabase;

  window.addEventListener("focus", cargarMenuSupabase);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) cargarMenuSupabase();
  });

  refreshTimer = window.setInterval(cargarMenuSupabase, 60000);
})();