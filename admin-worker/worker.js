// IDDI Mall admin service (Cloudflare Worker "iddi-mall-admin").
// Saves product photos, categories and promotion banners into the GitHub repo
// that hosts the IDDI Mall site.
// Secrets (Cloudflare → Worker → Settings → Variables and Secrets):
//   ADMIN_PASSWORD  password your team types on narakrongchan.github.io/iddi-mall/admin
//   GITHUB_TOKEN    fine-grained GitHub token, repo iddi-mall, Contents: read & write
// KV binding (Settings → Bindings): TEAM → any KV namespace (e.g. iddi-mall-ORDERS).
//   Needed for team log-ins. Without it only the owner can sign in, with ADMIN_PASSWORD.
//   Owner signs in with user name "owner" + ADMIN_PASSWORD and adds team members in the Team tab.
import { WorkerEntrypoint } from "cloudflare:workers";

const REPO = "narakrongchan/iddi-mall";
const BRANCH = "main";
const ALLOWED_ORIGINS = ["https://narakrongchan.github.io"];
const MAX_BYTES = 3 * 1024 * 1024;

const cors = origin => ({
  "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Vary": "Origin",
});
const json = (data, status, origin) =>
  new Response(JSON.stringify(data), { status: status || 200, headers: { "Content-Type": "application/json", ...cors(origin) } });

async function sameSecret(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const u = new Uint8Array(x), v = new Uint8Array(y);
  let d = 0; for (let i = 0; i < u.length; i++) d |= u[i] ^ v[i];
  return d === 0;
}

const b64ToUtf8 = b => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\n/g, "")), c => c.charCodeAt(0)));
const utf8ToB64 = s => { const bytes = new TextEncoder().encode(s); let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(bin); };

async function gh(env, path, init) {
  // Every change saved to GitHub says who made it, e.g. "Admin (Dara): edit product".
  if (env.WHO && init && typeof init.body === "string") {
    try { const b = JSON.parse(init.body); if (b.message) { b.message = b.message.replace(/^Admin:/, "Admin (" + env.WHO + "):"); init = { ...init, body: JSON.stringify(b) }; } } catch {}
  }
  const res = await fetch("https://api.github.com/repos/" + REPO + path, {
    ...init,
    headers: { "Authorization": "Bearer " + env.GITHUB_TOKEN, "Accept": "application/vnd.github+json", "User-Agent": "iddi-mall-admin", "X-GitHub-Api-Version": "2022-11-28", ...(init && init.headers) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error("GitHub " + res.status + ": " + (body.message || "error"));
  return body;
}

async function readProducts(env, ref) {
  const f = await gh(env, "/contents/products.json?ref=" + (ref || BRANCH));
  // Files over 1 MB come back without content: read them as a blob instead.
  const content = f.content || (await gh(env, "/git/blobs/" + f.sha)).content;
  return { sha: f.sha, data: JSON.parse(b64ToUtf8(content.replace(/\n/g, ""))) };
}

// Sold-out items are hidden from the shop. soldOutAt remembers since when, so the
// daily clean-up can delete items that stayed sold out for SOLD_OUT_DAYS.
const SOLD_OUT_DAYS = 180;
const isSoldOut = p => p.inStock === false || (typeof p.stock === "number" && p.stock <= 0);
function markSoldOut(data) {
  const now = new Date().toISOString();
  for (const p of data.products || []) {
    if (isSoldOut(p)) { if (!p.soldOutAt) p.soldOutAt = now; }
    else if (p.soldOutAt) delete p.soldOutAt;
  }
}

async function writeProducts(env, sha, data, message) {
  markSoldOut(data);
  return gh(env, "/contents/products.json", {
    method: "PUT",
    body: JSON.stringify({ message, branch: BRANCH, sha, content: utf8ToB64(JSON.stringify(data)) }),
  });
}

// Apply a change to products.json, retrying once if someone else saved at the same time.
async function updateProducts(env, message, change) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { sha, data } = await readProducts(env);
    const result = change(data);
    try { await writeProducts(env, sha, data, message); return result; }
    catch (e) { if (!/GitHub 409|GitHub 422/.test(e.message) || attempt === 2) throw e; }
  }
}

const clean = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max || 80);
const okImagePath = (v, folder) => typeof v === "string" && new RegExp("^images/" + folder + "/[a-z0-9-]+\\.(jpg|png|webp)$").test(v) ? v : "";

// Check and tidy the category list sent by the admin page.
function cleanCategories(list) {
  if (!Array.isArray(list)) throw new Error("Bad category list");
  const seen = new Set();
  return list.map(c => {
    const name = clean(c && c.name);
    if (!name) throw new Error("Every category needs a name");
    if (seen.has(name.toLowerCase())) throw new Error("Two categories are called " + name);
    seen.add(name.toLowerCase());
    const subSeen = new Set(), subs = [], subImages = {};
    for (const s of Array.isArray(c.subcategories) ? c.subcategories : []) {
      const n = clean(s);
      if (!n) throw new Error("A subcategory in " + name + " has no name");
      if (subSeen.has(n.toLowerCase())) throw new Error("Two subcategories in " + name + " are called " + n);
      subSeen.add(n.toLowerCase()); subs.push(n);
      const img = okImagePath(c.subImages && c.subImages[s], "categories");
      if (img) subImages[n] = img;
    }
    const out = { name };
    const img = okImagePath(c.image, "categories");
    if (img) out.image = img;
    out.subcategories = subs;
    if (Object.keys(subImages).length) out.subImages = subImages;
    return out;
  });
}

// Check and tidy the banner list sent by the admin page. Unknown old fields
// (emoji, colour, badge) are kept so the old text banners still look the same.
function cleanBanners(list, products) {
  if (!Array.isArray(list)) throw new Error("Bad banner list");
  return list.slice(0, 20).map(b => {
    const out = {};
    for (const k of ["title", "text", "badge", "button"]) { const v = clean(b[k], 120); if (v) out[k] = v; }
    const emoji = clean(b.emoji, 8); if (emoji) out.emoji = emoji;
    if (/^#[0-9a-f]{3,8}$/i.test(b.color || "")) out.color = b.color;
    const img = okImagePath(b.image, "banners"); if (img) out.image = img;
    // Side photo on a text banner: a shop picture or an https link (e.g. a free stock photo).
    if (typeof b.photo === "string" && (okImagePath(b.photo, "banners") || /^https:\/\/[^\s"<>]+$/.test(b.photo))) out.photo = b.photo.slice(0, 400);
    if (b.product && products.some(p => p.id === b.product)) out.product = b.product;
    else if (b.category) out.category = clean(b.category);
    else if (/^https:\/\/[^\s"]+$/.test(b.link || "")) out.link = b.link.slice(0, 300);
    for (const k of ["from", "until"]) if (/^\d{4}-\d{2}-\d{2}$/.test(b[k] || "")) out[k] = b[k];
    if (!out.image && !out.title) throw new Error("Every banner needs a picture or a title");
    return out;
  });
}

function cleanHome(b, d) {
  if (Array.isArray(b.ticker)) {
    const t = b.ticker.map(x => clean(x, 120)).filter(Boolean).slice(0, 10);
    if (t.length) d.ticker = t; else delete d.ticker;
  }
  if (b.promo !== undefined) {
    const p = b.promo && typeof b.promo === "object" ? b.promo : {};
    const out = {};
    for (const [k, n] of [["badge", 30], ["title", 80], ["text", 300], ["button", 30]]) { const v = clean(p[k], n); if (v) out[k] = v; }
    if (typeof p.photo === "string" && (okImagePath(p.photo, "banners") || /^https:\/\/[^\s"<>]+$/.test(p.photo))) out.photo = p.photo.slice(0, 400);
    if (typeof p.video === "string" && (/^videos\/[a-z0-9]+\.(mp4|webm)$/.test(p.video) || /^https:\/\/[^\s"<>]+$/.test(p.video))) out.video = p.video.slice(0, 400);
    if (p.product && (d.products || []).some(x => x.id === p.product)) out.product = p.product;
    else if (p.category) out.category = clean(p.category, 60);
    if (/^\d{4}-\d{2}-\d{2}$/.test(p.until || "")) out.until = p.until;
    if (out.title || out.text) d.promo = out; else delete d.promo;
  }
  if (Array.isArray(b.posters)) {
    const out = b.posters.slice(0, 12).map(p => {
      p = p && typeof p === "object" ? p : {};
      const o = {};
      for (const [k, n] of [["kicker", 40], ["title", 80], ["button", 30]]) { const v = clean(p[k], n); if (v) o[k] = v; }
      if (typeof p.photo === "string" && (okImagePath(p.photo, "banners") || /^https:\/\/[^\s"<>]+$/.test(p.photo))) o.photo = p.photo.slice(0, 400);
      if (p.product && (d.products || []).some(x => x.id === p.product)) o.product = p.product;
      else if (p.category) o.category = clean(p.category, 60);
      if (/^\d{4}-\d{2}-\d{2}$/.test(p.until || "")) o.until = p.until;
      return o;
    }).filter(o => o.title || o.kicker);
    d.posters = out;
  }
  if (b.postersTitle !== undefined) { const t = clean(b.postersTitle, 40); if (t) d.postersTitle = t; else delete d.postersTitle; }
  // "Try the Look": styled looks, each a photo (optional) + 1–6 products with pin positions in %.
  if (Array.isArray(b.looks)) {
    const ids = new Set((d.products || []).map(x => x.id));
    const out = b.looks.slice(0, 12).map(l => {
      l = l && typeof l === "object" ? l : {};
      const o = { title: clean(l.title, 40) };
      if (typeof l.photo === "string" && (okImagePath(l.photo, "looks") || okImagePath(l.photo, "banners") || /^https:\/\/[^\s"<>]+$/.test(l.photo))) o.photo = l.photo.slice(0, 400);
      o.pieces = (Array.isArray(l.pieces) ? l.pieces : []).slice(0, 6).map(x => {
        const pc = { product: String(x && x.product || "") };
        const px = Number(x && x.x), py = Number(x && x.y);
        if (x && x.x !== undefined && x.x !== "" && px >= 0 && px <= 100 && py >= 0 && py <= 100) { pc.x = Math.round(px * 10) / 10; pc.y = Math.round(py * 10) / 10; }
        return pc;
      }).filter(pc => ids.has(pc.product));
      return o;
    }).filter(o => o.pieces.length);
    if (out.length) d.looks = out; else delete d.looks;
  }
  if (b.looksTitle !== undefined) { const t = clean(b.looksTitle, 40); if (t) d.looksTitle = t; else delete d.looksTitle; }
  if (b.looksText !== undefined) { const t = clean(b.looksText, 160); if (t) d.looksText = t; else delete d.looksText; }
  if (Array.isArray(b.reviews)) {
    const r = b.reviews.map(x => {
      const o = { name: clean(x && x.name, 60), text: clean(x && x.text, 600) };
      const n = Math.round(Number(x && x.rating) * 10) / 10;
      if (n >= 1 && n <= 5) o.rating = n;
      return o;
    }).filter(x => x.text).slice(0, 30);
    if (r.length) d.reviews = r; else delete d.reviews;
  }
}

function cleanBrands(list) {
  if (!Array.isArray(list)) throw new Error("Bad brand list");
  const seen = new Set();
  return list.map(b => {
    const name = clean(b && b.name, 40);
    if (!name) throw new Error("Every brand needs a name");
    if (seen.has(name.toLowerCase())) throw new Error("Two brands are called " + name);
    seen.add(name.toLowerCase());
    const out = { name };
    const logo = okImagePath(b.logo, "brands") || (typeof b.logo === "string" && /^images\/brands\/[a-z0-9.-]+\.(png|svg|jpg|webp)(\?v=\d+)?$/.test(b.logo) ? b.logo : "");
    if (logo) out.logo = logo;
    return out;
  });
}

const money = v => { const n = Math.round(Number(v) * 100) / 100; return isFinite(n) && n >= 0 ? n : null; };

// Copy the editable product fields from the admin page onto a product.
const GENDERS = ["Women", "Men", "Kids", "Unisex"];

function applyDetails(p, b, d) {
  if (b.name !== undefined) { const n = clean(b.name, 120); if (!n) throw new Error("The product needs a name"); p.name = n; }
  if (b.brand !== undefined) {
    const brand = clean(b.brand, 40);
    if (brand && !(d.brands || []).some(x => (x.name || x) === brand)) throw new Error("Unknown brand: " + brand);
    p.brand = brand;
  }
  if (b.price !== undefined) { const v = money(b.price); if (v === null) throw new Error("Price must be a number"); p.price = v; }
  if (b.discountPrice !== undefined) {
    const v = b.discountPrice === "" || b.discountPrice === null ? null : money(b.discountPrice);
    if (v && v < p.price) p.discountPrice = v; else if (v && v >= p.price) throw new Error("Sale price must be lower than the normal price"); else delete p.discountPrice;
  }
  if (b.inStock !== undefined) p.inStock = !!b.inStock;
  if (b.stock !== undefined) { if (b.stock === "" || b.stock === null) delete p.stock; else { const q = Number(b.stock); if (!Number.isInteger(q) || q < 0 || q > 99999) throw new Error("Qty in stock must be a whole number from 0"); p.stock = q; p.inStock = q > 0; } }
  if (b.description !== undefined) p.description = String(b.description == null ? "" : b.description).replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, 2000);
  if (b.sku !== undefined) { const v = clean(b.sku, 40); if (v) p.sku = v; else delete p.sku; }
  if (b.gender !== undefined) {
    const g = clean(b.gender, 20);
    if (g && !GENDERS.includes(g)) throw new Error("Gender must be Women, Men, Kids or Unisex");
    if (g) p.gender = g; else delete p.gender;
  }
  if (b.sizes !== undefined) {
    const list = [...new Set(String(b.sizes || "").split(",").map(s => clean(s, 20)).filter(Boolean))].slice(0, 30);
    p.options = p.options && typeof p.options === "object" ? p.options : {};
    if (list.length) p.options.Size = list; else delete p.options.Size;
  }
  if (b.bestSeller !== undefined) { if (b.bestSeller) p.bestSeller = true; else delete p.bestSeller; }
  if (b.isNew !== undefined) { if (b.isNew) p.isNew = true; else delete p.isNew; }
  if (b.season !== undefined) { const v = clean(b.season, 20).toUpperCase(); if (v) p.season = v; else delete p.season; }
  if (b.cutout !== undefined) { const v = okImagePath(b.cutout, "cutouts"); if (v) p.cutout = v; else delete p.cutout; } // see-through photo for the outfit builder
  const longText = v => Array.from(String(v == null ? "" : v), c => c.charCodeAt(0) < 32 && c !== "\n" ? " " : c).join("").trim().slice(0, 2000);
  if (b.sizeFit !== undefined) { const v = longText(b.sizeFit); if (v) p.sizeFit = v; else delete p.sizeFit; }
  if (b.care !== undefined) { const v = longText(b.care); if (v) p.care = v; else delete p.care; }
  if (b.reviewsText !== undefined) {
    const list = String(b.reviewsText || "").split("\n").map(l => l.split("|").map(x => x.trim())).filter(x => x.some(Boolean)).slice(0, 50).map(x => {
      const r = x.length >= 3 ? { name: clean(x[0], 60), rating: Number(x[1]), text: clean(x.slice(2).join(" | "), 600) } : x.length === 2 && !isNaN(Number(x[0])) ? { rating: Number(x[0]), text: clean(x[1], 600) } : { text: clean(x.join(" | "), 600) };
      if (!(r.rating >= 1 && r.rating <= 5)) delete r.rating; else r.rating = Math.round(r.rating * 10) / 10;
      if (!r.name) delete r.name;
      return r;
    }).filter(r => r.text);
    if (list.length) p.reviews = list; else delete p.reviews;
  }
  if (b.qaText !== undefined) {
    const list = String(b.qaText || "").split("\n").map(l => l.split("|")).filter(x => x[0] && x[0].trim()).slice(0, 50).map(x => ({ q: clean(x[0], 300), a: clean(x.slice(1).join("|"), 600) })).map(o => o.a ? o : { q: o.q });
    if (list.length) p.qa = list; else delete p.qa;
  }
  if (b.condition !== undefined) { const v = clean(b.condition, 40); if (v) p.condition = v; else delete p.condition; }
}

const findProduct = (data, id) => {
  const p = (data.products || []).find(x => x.id === id);
  if (!p) throw new Error("Product not found: " + id);
  return p;
};

// ---------- Team log-ins ----------
const ROLES = { products: "Products only", full: "Everything except Team" };
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
async function hashPw(pw, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
  return b64(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256));
}
const cleanUser = v => String(v || "").trim().toLowerCase();
const okUser = u => /^[a-z0-9._-]{3,30}$/.test(u) && u !== "owner";
function checkNewPassword(p) {
  p = String(p || "");
  if (p.length < 8 || !/[a-zA-Z]/.test(p) || !/[0-9]/.test(p)) throw new Error("Password needs at least 8 characters, with letters and numbers");
  return p;
}
const randomToken = () => { const a = new Uint8Array(24); crypto.getRandomValues(a); return Array.from(a, x => x.toString(16).padStart(2, "0")).join(""); };
const SESSION_TTL = 7 * 24 * 3600;

// Who is calling: { user, name, role } or null.
async function whoIs(env, token) {
  if (!token) return null;
  if (env.TEAM && /^[0-9a-f]{48}$/.test(token)) {
    const s = await env.TEAM.get("admsess:" + token, "json");
    if (!s) return null;
    if (s.user === "owner") return { user: "owner", name: "Owner", role: "owner" };
    const m = await env.TEAM.get("staff:" + s.user, "json");
    if (!m || m.ver !== s.ver) return null;
    return { user: s.user, name: m.name, role: m.role };
  }
  // The owner password itself still works (older admin pages, or no TEAM binding yet).
  if (await sameSecret(token, env.ADMIN_PASSWORD)) return { user: "owner", name: "Owner", role: "owner" };
  return null;
}
async function tooManyTries(env, ip) {
  if (!env.TEAM) return false;
  const k = "rladm:" + ip, n = Number(await env.TEAM.get(k)) || 0;
  if (n >= 10) return true;
  await env.TEAM.put(k, String(n + 1), { expirationTtl: 900 });
  return false;
}
async function teamList(env) {
  const out = [];
  let cursor;
  do {
    const r = await env.TEAM.list({ prefix: "staff:", cursor });
    for (const k of r.keys) { const m = await env.TEAM.get(k.name, "json"); if (m) out.push({ user: k.name.slice(6), name: m.name, role: m.role, added: m.added }); }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

// ---------- Excel import ----------
const TYPE_ALIASES = { shoes: "footwear", shoe: "footwear", clothing: "apparel", clothes: "apparel", accessories: "equipment", accessory: "equipment" };
const EMOJI = { Footwear: "👟", Apparel: "👕", Equipment: "🎒" };
const yn = v => { const t = String(v == null ? "" : v).trim().toLowerCase(); return ["y", "yes", "true", "1", "x"].includes(t) ? true : ["n", "no", "false", "0"].includes(t) ? false : undefined; };
const blank = v => v == null || String(v).trim() === "";

function findCategory(d, sport) {
  const t = String(sport || "").trim().toLowerCase();
  if (!t) return null;
  const cats = (d.categories || []).map(c => typeof c === "string" ? { name: c, subcategories: [] } : c);
  return cats.find(c => c.name.toLowerCase() === t) || cats.find(c => c.name.toLowerCase().split("/").map(x => x.trim()).includes(t)) || null;
}

// Turn one spreadsheet row into a new or updated product. Empty cells keep what the product already has.
function importRow(d, r, seen) {
  let style = clean(r.style, 40).toUpperCase().replace(/\s+/g, "");
  if (!style) throw new Error("Style Code is empty");
  let cc = clean(r.colorCode, 10).toUpperCase();
  if (/^\d{1,2}$/.test(cc)) cc = cc.padStart(3, "0"); // Excel turns 008 into 8
  const m = /^(.+?)-([0-9A-Z]{3})$/.exec(style);
  if (m && cc && cc !== m[2]) throw new Error("Style Code " + style + " already ends with colour " + m[2] + " but Color Code says " + cc);
  if (m) { style = m[1]; cc = m[2]; }
  const id = (style + (cc ? "-" + cc : "")).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  if (!id) throw new Error("Style Code is not valid");
  if (seen.has(id)) throw new Error("Same Style Code + Color Code as row " + seen.get(id));
  const old = (d.products || []).find(p => p.id === id);
  const p = old ? JSON.parse(JSON.stringify(old)) : { id, name: "", brand: "", category: "", subcategory: "", price: 0, images: [], options: {}, emoji: "📦", description: "", inStock: true };
  const need = (v, what) => { if (!old && blank(v)) throw new Error(what + " is empty"); return !blank(v); };

  if (need(r.name, "Product Name")) p.name = clean(r.name, 120);
  if (need(r.brand, "Brand")) {
    const b = (d.brands || []).map(x => x.name || x).find(n => n.toLowerCase() === String(r.brand).trim().toLowerCase());
    if (!b) throw new Error("Unknown brand \"" + clean(r.brand, 40) + "\" (add it in the Brands tab first)");
    p.brand = b;
  }
  if (need(r.gender, "Gender")) {
    const g = GENDERS.find(x => x.toLowerCase() === String(r.gender).trim().toLowerCase());
    if (!g) throw new Error("Gender must be Women, Men, Kids or Unisex");
    p.gender = g;
  }
  if (need(r.sport, "Sport")) {
    const c = findCategory(d, r.sport);
    if (!c) throw new Error("Unknown sport \"" + clean(r.sport, 40) + "\"");
    p.category = c.name;
    if (blank(r.type) && p.subcategory && !(c.subcategories || []).includes(p.subcategory)) p.subcategory = "";
  }
  if (need(r.type, "Type")) {
    const c = findCategory(d, p.category) || { subcategories: [] };
    let t = String(r.type).trim().toLowerCase(); t = TYPE_ALIASES[t] || t;
    const s = (c.subcategories || []).find(x => x.toLowerCase() === t);
    if (!s) throw new Error("Type must be one of " + (c.subcategories || []).join(", ") + " for " + p.category);
    p.subcategory = s; p.emoji = EMOJI[s] || p.emoji || "📦";
  }
  if (!blank(r.colorName)) p.colorName = clean(r.colorName, 100);
  if (!blank(r.season)) { const v = clean(r.season, 20).toUpperCase(); if (v === "-" || v === "0") delete p.season; else p.season = v; } // for sales reports only; not shown in the shop
  if (cc) { p.style = style; p.colorCode = cc; }
  if (need(r.price, "Price")) {
    const v = money(String(r.price).replace(/[$,\s]/g, ""));
    if (!v) throw new Error("Price must be a number above 0");
    p.price = v;
  }
  if (!blank(r.sale)) {
    const t = String(r.sale).trim();
    if (["0", "-", "none", "no"].includes(t.toLowerCase())) delete p.discountPrice;
    else { const v = money(t.replace(/[$,\s]/g, "")); if (!v) throw new Error("Sale Price must be a number"); if (v >= p.price) throw new Error("Sale Price must be lower than Price"); p.discountPrice = v; }
  } else if (p.discountPrice >= p.price) delete p.discountPrice;
  if (!blank(r.stock)) {
    const q = Number(String(r.stock).trim());
    if (!Number.isInteger(q) || q < 0 || q > 99999) throw new Error("Stock must be a whole number from 0");
    p.stock = q; p.inStock = q > 0;
  }
  if (!blank(r.description)) p.description = String(r.description).replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, 2000);
  for (const [k, f] of [["isNew", "isNew"], ["bestSeller", "bestSeller"]]) { const v = yn(r[k]); if (v === true) p[f] = true; else if (v === false) delete p[f]; }
  const code = (style + (cc ? "-" + cc : "")).toUpperCase();
  p.sku = code;
  if (!blank(r.sizes)) {
    const list = [...new Set(String(r.sizes).split(/[,;\n]+/).map(s => clean(s, 20)).filter(Boolean))].slice(0, 40);
    p.options = p.options && typeof p.options === "object" ? p.options : {};
    if (list.length && !(list.length === 1 && /^(misc|one size|os|-)$/i.test(list[0]))) {
      p.options.Size = list;
      p.variants = list.map(s => ({ opts: { Size: s }, sku: code + "-" + s.replace(/\s+/g, "") }));
    } else { delete p.options.Size; delete p.variants; }
  } else if (!old) throw new Error("Sizes is empty (write MISC if it has no sizes)");
  if (!blank(r.photos)) {
    const links = String(r.photos).split(/[\s,]+/).filter(x => /^https:\/\/[^\s"<>]+$/.test(x)).slice(0, 12);
    if (!links.length) throw new Error("Photo Links must start with https://");
    p.images = links;
  }
  return { p, old };
}

// Called only by the shop bot through a service binding (not reachable from the internet):
// lowers stock when an order is confirmed/paid and puts it back when it's cancelled.
// Delete products sold out for more than SOLD_OUT_DAYS, with their own photo files, in one commit.
async function cleanupSoldOut(env, now) {
  const cut = (now || Date.now()) - SOLD_OUT_DAYS * 86400e3;
  for (let attempt = 0; attempt < 3; attempt++) {
    const ref = await gh(env, "/git/ref/heads/" + BRANCH);
    const head = await gh(env, "/git/commits/" + ref.object.sha);
    const { data } = await readProducts(env, ref.object.sha);
    markSoldOut(data);
    const old = (data.products || []).filter(p => isSoldOut(p) && p.soldOutAt && Date.parse(p.soldOutAt) < cut);
    if (!old.length) return { deleted: 0 };
    const gone = new Set(old.map(p => p.id));
    data.products = data.products.filter(p => !gone.has(p.id));
    const stillUsed = new Set(JSON.stringify(data).match(/images\/products\/[a-z0-9-]+\.(?:jpg|png|webp)/g) || []);
    const files = [...new Set(old.flatMap(p => (p.images || []).filter(x => /^images\/products\/[a-z0-9-]+\.(jpg|png|webp)$/.test(x) && !stillUsed.has(x))))];
    const pj = await gh(env, "/git/blobs", { method: "POST", body: JSON.stringify({ content: utf8ToB64(JSON.stringify(data)), encoding: "base64" }) });
    const tree = await gh(env, "/git/trees", { method: "POST", body: JSON.stringify({ base_tree: head.tree.sha,
      tree: [{ path: "products.json", mode: "100644", type: "blob", sha: pj.sha }, ...files.map(f => ({ path: f, mode: "100644", type: "blob", sha: null }))] }) });
    const names = old.map(p => (p.sku || p.id).toUpperCase());
    const commit = await gh(env, "/git/commits", { method: "POST", body: JSON.stringify({
      message: "Auto clean-up: delete " + old.length + " item(s) sold out over " + SOLD_OUT_DAYS + " days: " + names.slice(0, 20).join(", ") + (names.length > 20 ? " …" : ""), tree: tree.sha, parents: [ref.object.sha] }) });
    try { await gh(env, "/git/refs/heads/" + BRANCH, { method: "PATCH", body: JSON.stringify({ sha: commit.sha, force: false }) }); return { deleted: old.length, photos: files.length, codes: names }; }
    catch (e) { if (!/GitHub 409|GitHub 422/.test(e.message) || attempt === 2) throw e; }
  }
}

export class StockService extends WorkerEntrypoint {
  async adjust(changes, message) {
    if (!Array.isArray(changes) || !changes.length) return [];
    return updateProducts(this.env, clean(message, 100) || "Stock update", data => {
      const out = [];
      for (const c of changes.slice(0, 50)) {
        const p = (data.products || []).find(x => x.id === c.id);
        const d = Number(c && c.delta);
        if (!p || typeof p.stock !== "number" || !Number.isInteger(d)) continue;
        p.stock = Math.max(0, Math.min(99999, p.stock + d));
        p.inStock = p.stock > 0;
        out.push({ id: p.id, name: p.name, stock: p.stock });
      }
      return out;
    });
  }
}

export default {
  // Daily cron (set in Cloudflare → Settings → Trigger events): delete long sold-out items.
  async scheduled(event, env, ctx) {
    if (!env.GITHUB_TOKEN) return;
    ctx.waitUntil(cleanupSoldOut(env).then(r => console.log("Sold-out clean-up", JSON.stringify(r))).catch(e => console.log("Clean-up failed: " + e.message)));
  },
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null, { headers: cors(origin) });
    const url = new URL(request.url);
    try {
      if (!env.ADMIN_PASSWORD || !env.GITHUB_TOKEN) return json({ error: "Admin service is not set up yet (missing secrets)." }, 500, origin);

      // Sign in with a user name + password. Returns a token for the other requests.
      if (request.method === "POST" && url.pathname === "/login") {
        const ip = request.headers.get("CF-Connecting-IP") || "x";
        if (await tooManyTries(env, ip)) return json({ error: "Too many tries. Please wait 15 minutes." }, 429, origin);
        const b = await request.json().catch(() => ({}));
        const user = cleanUser(b.user) || "owner", pw = String(b.password || "");
        let me = null, ver = 0;
        if (user === "owner") { if (pw && await sameSecret(pw, env.ADMIN_PASSWORD)) me = { user: "owner", name: "Owner", role: "owner" }; }
        else if (env.TEAM) {
          const m = await env.TEAM.get("staff:" + user, "json");
          if (m && await sameSecret(await hashPw(pw, m.salt), m.hash)) { me = { user, name: m.name, role: m.role }; ver = m.ver; }
        }
        if (!me) { await new Promise(r => setTimeout(r, 800)); return json({ error: env.TEAM || user === "owner" ? "Wrong user name or password" : "Team log-ins are not set up yet. Ask the owner." }, 401, origin); }
        if (!env.TEAM) return json({ ok: true, token: pw, me, teamReady: false }, 200, origin);
        const token = randomToken();
        await env.TEAM.put("admsess:" + token, JSON.stringify({ user, ver }), { expirationTtl: SESSION_TTL });
        return json({ ok: true, token, me, teamReady: true }, 200, origin);
      }

      const auth = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      const me = await whoIs(env, auth);
      if (!me) {
        await new Promise(r => setTimeout(r, 800));
        return json({ error: "Please sign in again" }, 401, origin);
      }
      if (me.role !== "owner") env = Object.assign(Object.create(env), { WHO: me.name.replace(/[()\n]/g, "").slice(0, 40) });
      const ownerOnly = () => { if (me.role !== "owner") throw Object.assign(new Error("Only the owner can do this"), { status: 403 }); };
      const fullOnly = () => { if (me.role === "products") throw Object.assign(new Error("Your account can only change products"), { status: 403 }); };

      if (request.method === "POST" && url.pathname === "/logout") {
        if (env.TEAM && /^[0-9a-f]{48}$/.test(auth)) await env.TEAM.delete("admsess:" + auth);
        return json({ ok: true }, 200, origin);
      }

      // Team members (owner only).
      if (url.pathname.startsWith("/team")) {
        ownerOnly();
        if (!env.TEAM) return json({ error: "Team log-ins need the TEAM KV binding on the iddi-mall-admin worker." }, 400, origin);
        const b = request.method === "POST" ? await request.json() : {};
        if (url.pathname === "/team/add") {
          const user = cleanUser(b.user), name = clean(b.name, 40);
          if (!okUser(user)) throw new Error("User name: 3–30 letters or numbers, no spaces");
          if (!name) throw new Error("Write the person's name");
          if (await env.TEAM.get("staff:" + user)) throw new Error("That user name is taken");
          const salt = randomToken().slice(0, 16);
          await env.TEAM.put("staff:" + user, JSON.stringify({ name, role: ROLES[b.role] ? b.role : "products", salt, hash: await hashPw(checkNewPassword(b.password), salt), ver: 1, added: new Date().toISOString().slice(0, 10) }));
        } else if (url.pathname === "/team/update") {
          const user = cleanUser(b.user), m = await env.TEAM.get("staff:" + user, "json");
          if (!m) throw new Error("Not found");
          if (b.password) { m.salt = randomToken().slice(0, 16); m.hash = await hashPw(checkNewPassword(b.password), m.salt); m.ver = (m.ver || 1) + 1; }
          if (ROLES[b.role]) m.role = b.role;
          if (b.name) m.name = clean(b.name, 40) || m.name;
          await env.TEAM.put("staff:" + user, JSON.stringify(m));
        } else if (url.pathname === "/team/remove") {
          await env.TEAM.delete("staff:" + cleanUser(b.user));
        } else if (url.pathname !== "/team") return json({ error: "Not found" }, 404, origin);
        return json({ ok: true, team: await teamList(env), roles: ROLES }, 200, origin);
      }

      // Add or update many products from the Excel sheet. dryRun = check only.
      if (request.method === "POST" && url.pathname === "/products/import") {
        const b = await request.json();
        const rows = Array.isArray(b.rows) ? b.rows.slice(0, 2000) : [];
        if (!rows.length) return json({ error: "No product rows found" }, 400, origin);
        const run = d => {
          const seen = new Map(), results = [];
          let added = 0, updated = 0;
          rows.forEach((r, i) => {
            const rowNo = Number(r && r.row) || i + 2;
            try {
              const { p, old } = importRow(d, r || {}, seen);
              seen.set(p.id, rowNo);
              if (old) { Object.keys(old).forEach(k => delete old[k]); Object.assign(old, p); updated++; }
              else { d.products.unshift(p); added++; }
              results.push({ row: rowNo, id: p.id, name: p.name, action: old ? "update" : "add" });
            } catch (e) { results.push({ row: rowNo, action: "error", error: e.message }); }
          });
          return { added, updated, errors: results.filter(x => x.action === "error").length, results };
        };
        if (b.dryRun) { const { data } = await readProducts(env); return json({ ok: true, ...run(data) }, 200, origin); }
        let summary;
        await updateProducts(env, "Admin: import products from Excel", d => {
          summary = run(d);
          if (!summary.added && !summary.updated) throw new Error("No rows could be imported. Fix the errors and try again.");
        });
        return json({ ok: true, ...summary }, 200, origin);
      }

      if (!["/products", "/photo", "/photo/remove", "/photo/first", "/photos/bulk"].includes(url.pathname) && !url.pathname.startsWith("/product/")) fullOnly();

      if (request.method === "GET" && url.pathname === "/products") {
        const { data } = await readProducts(env);
        return json({
          products: data.products.map(p => ({ id: p.id, name: p.name, brand: p.brand, category: p.category, subcategory: p.subcategory || "", images: p.images || [], ...(p.style ? { style: p.style } : {}), ...(p.colorCode ? { colorCode: p.colorCode } : {}), ...(p.colorName ? { colorName: p.colorName } : {}), ...(p.soldOutAt ? { soldOutAt: p.soldOutAt } : {}) })),
          categories: (data.categories || []).map(c => typeof c === "string" ? { name: c, subcategories: [] } : c),
          banners: data.banners || [],
          home: { ticker: data.ticker || [], promo: data.promo || null, posters: data.posters || [], postersTitle: data.postersTitle || "", reviews: data.reviews || [], looks: data.looks || [], looksTitle: data.looksTitle || "", looksText: data.looksText || "" },
          brands: (data.brands || []).map(b => typeof b === "string" ? { name: b } : b),
          khrRate: Number(data.khrRate) || 4150,
          me, teamReady: !!env.TEAM,
          extra: Object.fromEntries(data.products.map(p => [p.id, { price: p.price, discountPrice: p.discountPrice, inStock: p.inStock !== false, ...(typeof p.stock === "number" ? { stock: p.stock } : {}), description: p.description || "", sku: p.sku || "", condition: p.condition || "", gender: p.gender || "", season: p.season || "", cutout: p.cutout || "", sizes: ((p.options || {}).Size || []).join(", "), bestSeller: !!p.bestSeller, isNew: !!p.isNew, sizeFit: p.sizeFit || "", care: p.care || "",
            reviewsText: (p.reviews || []).map(r => [r.name || "", r.rating || "", r.text].join(" | ")).join("\n"), qaText: (p.qa || []).map(x => x.q + (x.a ? " | " + x.a : "")).join("\n") }])),
        }, 200, origin);
      }

      // Upload a category or banner picture. Returns its path; the picture is
      // used once the category or banner list is saved.
      if (request.method === "POST" && url.pathname === "/upload") {
        const body = await request.json();
        const folder = ["banners", "categories", "brands", "looks", "cutouts"].includes(body.folder) ? body.folder : "";
        const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(body.image || "");
        if (!folder || !m) return json({ error: "Bad request" }, 400, origin);
        if (m[2].length * 0.75 > MAX_BYTES) return json({ error: "Picture is too large (max 3 MB)" }, 400, origin);
        const ext = m[1] === "jpeg" ? "jpg" : m[1];
        const path = "images/" + folder + "/" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + "." + ext;
        await gh(env, "/contents/" + path, { method: "PUT", body: JSON.stringify({ message: "Admin: " + folder.slice(0, -1) + " picture", branch: BRANCH, content: m[2] }) });
        return json({ ok: true, path }, 200, origin);
      }

      // Upload a short video (Season Sale banner). Stored in the repo under videos/.
      if (request.method === "POST" && url.pathname === "/upload-video") {
        const body = await request.json();
        const m = /^data:video\/(mp4|webm);base64,(.+)$/.exec(body.video || "");
        if (!m) return json({ error: "Please choose an MP4 or WebM video" }, 400, origin);
        if (m[2].length * 0.75 > 20 * 1024 * 1024) return json({ error: "Video is too large (max 20 MB). Make it shorter or smaller." }, 400, origin);
        const path = "videos/" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + "." + m[1];
        await gh(env, "/contents/" + path, { method: "PUT", body: JSON.stringify({ message: "Admin: banner video", branch: BRANCH, content: m[2] }) });
        return json({ ok: true, path }, 200, origin);
      }

      // Save the whole category list. "renames" moves products (and banners)
      // from an old category / subcategory name to the new one.
      if (request.method === "POST" && url.pathname === "/categories") {
        const body = await request.json();
        const cats = cleanCategories(body.categories);
        const renames = Array.isArray(body.renames) ? body.renames : [];
        const result = await updateProducts(env, "Admin: update categories", d => {
          for (const r of renames) {
            const from = clean(r.from), to = clean(r.to), cat = clean(r.category);
            if (!from || !to) continue;
            for (const p of d.products) {
              if (r.type === "category" && p.category === from) p.category = to;
              if (r.type === "subcategory" && p.category === cat && p.subcategory === from) p.subcategory = to;
            }
            if (r.type === "category") for (const b of d.banners || []) if (b.category === from) b.category = to;
          }
          const names = new Map(cats.map(c => [c.name, c.subcategories]));
          const lost = d.products.filter(p => p.category && !names.has(p.category));
          if (lost.length) throw new Error(lost.length + " product(s) still use the category \"" + lost[0].category + "\". Move them to another category first.");
          const lostSub = d.products.filter(p => p.subcategory && !names.get(p.category).includes(p.subcategory));
          if (lostSub.length) throw new Error(lostSub.length + " product(s) still use the subcategory \"" + lostSub[0].subcategory + "\". Move them first.");
          d.categories = cats;
          return { categories: cats, products: d.products.map(p => ({ id: p.id, category: p.category, subcategory: p.subcategory || "" })) };
        });
        return json({ ok: true, ...result }, 200, origin);
      }

      // Move one product to another category / subcategory.
      if (request.method === "POST" && url.pathname === "/product/category") {
        const body = await request.json();
        const id = String(body.id || ""), cat = clean(body.category), sub = clean(body.subcategory);
        const p = await updateProducts(env, "Admin: change category", d => {
          const c = (d.categories || []).find(x => (x.name || x) === cat);
          if (!c) throw new Error("Unknown category: " + cat);
          if (sub && !(c.subcategories || []).includes(sub)) throw new Error("Unknown subcategory: " + sub);
          const p = findProduct(d, id);
          p.category = cat;
          if (sub) p.subcategory = sub; else delete p.subcategory;
          return { category: p.category, subcategory: p.subcategory || "" };
        });
        return json({ ok: true, ...p }, 200, origin);
      }

      // Change a product's name, brand, price, sale price, stock and text.
      if (request.method === "POST" && url.pathname === "/product/save") {
        const b = await request.json();
        const saved = await updateProducts(env, "Admin: edit product", d => {
          const p = findProduct(d, String(b.id || ""));
          applyDetails(p, b, d);
          return p;
        });
        return json({ ok: true, product: saved }, 200, origin);
      }

      // Add a new product (photos are added afterwards like any other product).
      if (request.method === "POST" && url.pathname === "/product/new") {
        const b = await request.json();
        const saved = await updateProducts(env, "Admin: add product", d => {
          const name = clean(b.name, 120);
          if (!name) throw new Error("The product needs a name");
          let base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "product", id = base, n = 2;
          while (d.products.some(p => p.id === id)) id = base + "-" + n++;
          const cat = clean(b.category), sub = clean(b.subcategory);
          const c = (d.categories || []).find(x => (x.name || x) === cat);
          if (!c) throw new Error("Choose a category");
          const p = { id, name, brand: "", category: cat, subcategory: sub && (c.subcategories || []).includes(sub) ? sub : "", price: 0, images: [], options: {}, emoji: "📦", description: "", inStock: true };
          applyDetails(p, b, d);
          d.products.unshift(p);
          return p;
        });
        return json({ ok: true, product: saved }, 200, origin);
      }

      // Remove a product from the shop.
      if (request.method === "POST" && url.pathname === "/product/delete") {
        const b = await request.json();
        await updateProducts(env, "Admin: delete product", d => {
          const p = findProduct(d, String(b.id || ""));
          d.products = d.products.filter(x => x !== p);
          for (const bn of d.banners || []) if (bn.product === p.id) delete bn.product;
        });
        return json({ ok: true }, 200, origin);
      }

      // Save the whole brand list. "renames" moves products to the new brand name.
      if (request.method === "POST" && url.pathname === "/brands") {
        const body = await request.json();
        const brands = cleanBrands(body.brands);
        const renames = Array.isArray(body.renames) ? body.renames : [];
        const result = await updateProducts(env, "Admin: update brands", d => {
          for (const r of renames) {
            const from = clean(r.from), to = clean(r.to);
            if (from && to) for (const p of d.products) if (p.brand === from) p.brand = to;
          }
          const names = new Set(brands.map(b => b.name));
          const lost = d.products.filter(p => p.brand && !names.has(p.brand));
          if (lost.length) throw new Error(lost.length + " product(s) still use the brand \"" + lost[0].brand + "\". Change their brand first.");
          d.brands = brands;
          return { brands, products: d.products.map(p => ({ id: p.id, brand: p.brand })) };
        });
        return json({ ok: true, ...result }, 200, origin);
      }

      // Home page: running banner messages, promotion block and customer reviews.
      // Exchange rate (riel per US dollar) printed on new E-Receipts.
      if (request.method === "POST" && url.pathname === "/rate") {
        const body = await request.json();
        const v = Math.round(Number(body.khrRate));
        if (!(v >= 3000 && v <= 6000)) return json({ error: "The rate must be a number from 3,000 to 6,000 riel per dollar" }, 400, origin);
        await updateProducts(env, `Admin: exchange rate ${v} KHR/USD`, d => { d.khrRate = v; return v; });
        return json({ ok: true, khrRate: v }, 200, origin);
      }

      if (request.method === "POST" && url.pathname === "/home") {
        const body = await request.json();
        const home = await updateProducts(env, "Admin: update home page", d => {
          cleanHome(body, d);
          return { ticker: d.ticker || [], promo: d.promo || null, posters: d.posters || [], postersTitle: d.postersTitle || "", reviews: d.reviews || [], looks: d.looks || [], looksTitle: d.looksTitle || "", looksText: d.looksText || "" };
        });
        return json({ ok: true, home }, 200, origin);
      }

      // Save the whole banner list (order = order in the shop).
      if (request.method === "POST" && url.pathname === "/banners") {
        const body = await request.json();
        const banners = await updateProducts(env, "Admin: update promotion banners", d => {
          d.banners = cleanBanners(body.banners, d.products);
          return d.banners;
        });
        return json({ ok: true, banners }, 200, origin);
      }

      if (request.method === "POST" && url.pathname === "/photo") {
        const body = await request.json();
        const id = String(body.id || "");
        const mode = body.mode === "replace" ? "replace" : "add";
        const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(body.image || "");
        if (!/^[a-z0-9-]+$/.test(id) || !m) return json({ error: "Bad request" }, 400, origin);
        const ext = m[1] === "jpeg" ? "jpg" : m[1];
        if (m[2].length * 0.75 > MAX_BYTES) return json({ error: "Photo is too large (max 3 MB)" }, 400, origin);
        const { data } = await readProducts(env);
        const name = findProduct(data, id).name;
        const path = "images/products/" + id + "-" + Date.now().toString(36) + "." + ext;
        await gh(env, "/contents/" + path, { method: "PUT", body: JSON.stringify({ message: "Admin: photo for " + name, branch: BRANCH, content: m[2] }) });
        const images = await updateProducts(env, "Admin: " + (mode === "replace" ? "set" : "add") + " photo for " + name, d => {
          const p = findProduct(d, id);
          p.images = mode === "replace" ? [path] : [...(p.images || []), path];
          return p.images;
        });
        return json({ ok: true, path, images }, 200, origin);
      }

      // Many photos for many products in ONE GitHub commit (photo files + products.json together).
      // Body: { items: [{ id, image: "data:image/jpeg;base64,..." }], replace: [ids whose old photos are dropped] }
      if (request.method === "POST" && url.pathname === "/photos/bulk") {
        const body = await request.json();
        const items = Array.isArray(body.items) ? body.items : [];
        const replace = new Set(Array.isArray(body.replace) ? body.replace.map(String) : []);
        if (!items.length || items.length > 12) return json({ error: "Send 1 to 12 photos at a time" }, 400, origin);
        const files = [];
        for (const it of items) {
          const id = String(it && it.id || "");
          const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(it && it.image || "");
          if (!/^[a-z0-9-]+$/.test(id) || !m) return json({ error: "Bad photo for " + id }, 400, origin);
          if (m[2].length * 0.75 > MAX_BYTES) return json({ error: "A photo for " + id.toUpperCase() + " is too large (max 3 MB)" }, 400, origin);
          files.push({ id, ext: m[1] === "jpeg" ? "jpg" : m[1], b64: m[2] });
        }
        const stamp = Date.now().toString(36);
        const blobs = [];
        for (let i = 0; i < files.length; i++) {
          const f = files[i], b = await gh(env, "/git/blobs", { method: "POST", body: JSON.stringify({ content: f.b64, encoding: "base64" }) });
          blobs.push({ path: "images/products/" + f.id + "-" + stamp + i + "." + f.ext, sha: b.sha, id: f.id });
        }
        for (let attempt = 0; attempt < 3; attempt++) {
          const ref = await gh(env, "/git/ref/heads/" + BRANCH);
          const head = await gh(env, "/git/commits/" + ref.object.sha);
          const { data } = await readProducts(env, ref.object.sha);
          const touched = new Map();
          for (const b of blobs) {
            const p = findProduct(data, b.id);
            if (!touched.has(p.id)) { touched.set(p.id, p.name); if (replace.has(p.id)) p.images = []; }
            p.images = [...(p.images || []), b.path];
          }
          markSoldOut(data);
          const pj = await gh(env, "/git/blobs", { method: "POST", body: JSON.stringify({ content: utf8ToB64(JSON.stringify(data)), encoding: "base64" }) });
          const tree = await gh(env, "/git/trees", { method: "POST", body: JSON.stringify({ base_tree: head.tree.sha,
            tree: [...blobs.map(b => ({ path: b.path, mode: "100644", type: "blob", sha: b.sha })), { path: "products.json", mode: "100644", type: "blob", sha: pj.sha }] }) });
          const names = [...touched.values()];
          const msg = "Admin: " + blobs.length + " photo" + (blobs.length > 1 ? "s" : "") + " for " + (names.length === 1 ? names[0] : names.length + " products");
          const commit = await gh(env, "/git/commits", { method: "POST", body: JSON.stringify({ message: msg, tree: tree.sha, parents: [ref.object.sha] }) });
          try {
            await gh(env, "/git/refs/heads/" + BRANCH, { method: "PATCH", body: JSON.stringify({ sha: commit.sha, force: false }) });
            const out = {}; for (const id of touched.keys()) out[id] = findProduct(data, id).images;
            return json({ ok: true, images: out }, 200, origin);
          } catch (e) { if (!/GitHub 409|GitHub 422/.test(e.message) || attempt === 2) throw e; }
        }
      }

      if (request.method === "POST" && url.pathname === "/photo/remove") {
        const body = await request.json();
        const id = String(body.id || ""), src = String(body.src || "");
        const images = await updateProducts(env, "Admin: remove a photo", d => {
          const p = findProduct(d, id);
          p.images = (p.images || []).filter(x => x !== src);
          return p.images;
        });
        return json({ ok: true, images }, 200, origin);
      }

      if (request.method === "POST" && url.pathname === "/photo/first") {
        const body = await request.json();
        const id = String(body.id || ""), src = String(body.src || "");
        const images = await updateProducts(env, "Admin: change main photo", d => {
          const p = findProduct(d, id);
          if ((p.images || []).includes(src)) p.images = [src, ...p.images.filter(x => x !== src)];
          return p.images;
        });
        return json({ ok: true, images }, 200, origin);
      }

      return json({ error: "Not found" }, 404, origin);
    } catch (e) {
      return json({ error: e.message || String(e) }, e.status || 500, origin);
    }
  },
};
