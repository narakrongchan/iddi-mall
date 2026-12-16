// Header in a clean two-row layout: a grey utility row (running messages, Help,
// About Us, Log In, language) and a white main row (shop name, menu, search,
// saved items, cart). Also adds product search and a saved-items (heart) list.
let hbarDone = false, query = "", savedMode = false, menuView = null;
const SAVED_KEY = "shop-saved";
let saved = []; try { saved = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]").filter(x => typeof x === "string"); } catch {}
const isSaved = id => saved.includes(id);
function toggleSaved(id){
saved = isSaved(id) ? saved.filter(x => x !== id) : [...saved, id];
try { localStorage.setItem(SAVED_KEY, JSON.stringify(saved)); } catch {}
updateBadges();
}
const scrollTop = () => window.scrollTo({ top: 0, behavior: "smooth" });
function toCatalog(){ if (view !== "catalog"){ view = "catalog"; refresh(); } }
function resetFilters(){ query = ""; savedMode = false; menuView = null; const q = $("hSearch"); if (q) q.value = ""; cat = "All"; sub = "All"; brand = "All"; gender = "All"; const s = $("brandSel"); if (s) s.value = "All"; }
function goHome(){ toCatalog(); resetFilters(); renderChips(); renderGrid(); scrollTop(); }
function showList(setup){ toCatalog(); resetFilters(); setup(); renderChips(); showAll = true; renderGrid(); scrollTop(); markNav(); }

function buildHeaderBar(){
const head = $("top");
let bar = head.querySelector(".titlebar");
if (!bar){ bar = el("div", "titlebar"); $("shopName").before(bar); bar.appendChild($("shopName")); }
bar.classList.add("hbar");
head.classList.add("hbarred");
head.style.paddingRight = "";
const tk = head.querySelector(".ticker"); if (tk) tk.style.marginRight = "";

const h1 = $("shopName");
h1.setAttribute("role", "button"); h1.tabIndex = 0;
h1.onclick = e => { if (e.target.closest(".cinfo")) return; goHome(); };

// Utility row
const util = el("div", "hutil");
util.appendChild(tk || el("div", "ticker empty"));
const ur = el("div", "uright");
const ulink = (label, fn) => { const b = el("button", "ulink", label); b.type = "button"; b.onclick = fn; return b; };
ur.append(ulink("Help", () => openAbout(true)), el("span", "usep"), ulink("About Us", () => openAbout(false)), el("span", "usep"));
const mb = $("memberBtn"); if (mb){ mb.style.right = ""; ur.appendChild(mb); }
const ls = $("langBtn"); if (ls) ur.appendChild(ls);
util.appendChild(ur);
head.insertBefore(util, head.firstChild);

// Menu bar: New Arrival, Men, Women, Sale. Each opens a drop-down panel with
// "shop by type" and "shop by sport" columns (wide screens: on hover).
const nav = el("nav", "hnav"); nav.setAttribute("aria-label", "Shop menu");
const mega = el("div", "mega"); mega.id = "mega"; mega.hidden = true;
for (const m of menuData()){
const a = el("button", "hlink", m.label); a.type = "button"; a.dataset.key = m.key;
if (!m.cols){ a.onclick = () => { closeMega(); openMenuView(m.all); }; nav.appendChild(a); continue; }
a.setAttribute("aria-expanded", "false"); a.setAttribute("aria-haspopup", "true");
a.onclick = () => { if (megaFor === m.key && !mega.hidden) closeMega(); else openMega(m, a); };
a.onmouseenter = () => { if (matchMedia("(hover:hover) and (min-width:901px)").matches) openMega(m, a); };
nav.appendChild(a);
}
head.appendChild(mega);
head.addEventListener("mouseleave", () => { if (matchMedia("(hover:hover) and (min-width:901px)").matches) closeMega(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeMega(); });
document.addEventListener("click", e => { if (!mega.hidden && !e.target.closest("#mega, .hlink")) closeMega(); });

// Search, saved, cart
const right = el("div", "hright");
const sf = el("form", "hsearch"); sf.setAttribute("role", "search");
sf.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const qi = el("input"); qi.id = "hSearch"; qi.type = "search"; qi.placeholder = "Search"; qi.setAttribute("aria-label", "Search products"); qi.autocomplete = "off"; qi.enterKeyHint = "search";
let tmr;
qi.oninput = () => { clearTimeout(tmr); tmr = setTimeout(() => { toCatalog(); query = qi.value.trim(); savedMode = false; renderGrid(); markNav(); }, 200); };
sf.onsubmit = e => { e.preventDefault(); qi.blur(); query = qi.value.trim(); toCatalog(); renderGrid(); };
sf.appendChild(qi);
const sBtn = el("button", "hicon hsbtn"); sBtn.type = "button"; sBtn.setAttribute("aria-label", "Search");
sBtn.innerHTML = sf.querySelector("svg").outerHTML;
sBtn.onclick = () => { head.classList.toggle("searching"); if (head.classList.contains("searching")) qi.focus(); };
const heart = el("button", "hicon hheart"); heart.id = "hSaved"; heart.type = "button";
heart.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg><span class="hcount"></span>';
heart.onclick = () => { toCatalog(); resetFilters(); savedMode = true; renderChips(); renderGrid(); scrollTop(); markNav(); };
const cartB = el("button", "hicon hcart"); cartB.id = "hCart"; cartB.type = "button";
cartB.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1.2 12H6.2z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 10V7a3 3 0 0 1 6 0v3" fill="none" stroke="currentColor" stroke-width="1.7"/></svg><span class="hcount"></span>';
cartB.onclick = () => { if (count()) goCheckout(); else { const t = $("toast"); if (t){ t.textContent = "Your cart is empty"; t.hidden = false; setTimeout(() => t.hidden = true, 1800); } } };
right.append(sf, sBtn, heart, cartB);
bar.append(nav, right);
updateBadges();
}

function markNav(){
const key = menuView && !savedMode && !query ? menuView.top : "";
document.querySelectorAll(".hlink").forEach(a => a.classList.toggle("on", a.dataset.key === key));
}

function updateBadges(){
const n = count(), b = $("hCart"), h = $("hSaved");
if (b){ b.querySelector(".hcount").textContent = n ? String(n) : ""; b.setAttribute("aria-label", n ? "Cart, " + n + " item" + (n > 1 ? "s" : "") : "Cart is empty"); b.classList.toggle("has", n > 0); }
if (h){ h.querySelector(".hcount").textContent = saved.length ? String(saved.length) : ""; h.setAttribute("aria-label", "Saved items" + (saved.length ? ", " + saved.length : "")); h.classList.toggle("has", saved.length > 0); }
}

// Search results / saved items take over the product area.
const baseGrid14 = renderGrid;
renderGrid = function(){
if (menuView && (cat !== "All" || sub !== "All" || brand !== "All" || gender !== "All")){ menuView = null; markNav(); }
if (menuView && !query && !savedMode) return renderMenuView();
if (!query && !savedMode){ baseGrid14(); return; }
const grid = $("grid"); grid.textContent = ""; grid.classList.remove("home");
const bsec = $("brandSec"); if (bsec) bsec.hidden = true;
const words = query.toLowerCase().split(/\s+/).filter(Boolean);
const list = savedMode ? saved.map(product).filter(Boolean)
: shop.products.filter(p => { const t = [p.name, p.brand, p.category, p.subcategory, p.gender, p.description, p.sku, ...(p.variants || []).map(v => v.sku)].join(" ").toLowerCase(); return words.every(w => t.includes(w)); });
const head = el("div", "rhead");
head.appendChild(el("h2", "rtitle", savedMode ? "Saved items" : "Results for “" + query + "”"));
head.appendChild(el("span", "rcount", list.length + (list.length === 1 ? " item" : " items")));
const clr = el("button", "seeall", "Clear"); clr.type = "button"; clr.onclick = goHome; head.appendChild(clr);
grid.appendChild(head);
if (!list.length) grid.appendChild(el("div", "empty", savedMode ? "Tap ♡ on a product to save it here." : "No products match your search."));
list.forEach(p => grid.appendChild(cardFor(p)));
};

// Heart button on the product page.
const baseProduct14 = renderProduct;
renderProduct = function(){
baseProduct14();
const p = product(current); if (!p) return;
const box = $("product"), gal = box.querySelector(".gallery") || box.firstChild;
const h = el("button", "psave"); h.type = "button";
const paint = () => { const on = isSaved(p.id); h.classList.toggle("on", on); h.textContent = on ? "♥" : "♡"; h.setAttribute("aria-label", on ? "Remove from saved items" : "Save this item"); h.setAttribute("aria-pressed", String(on)); };
h.onclick = e => { e.stopPropagation(); toggleSaved(p.id); paint(); };
paint();
if (gal){ gal.style.position = "relative"; gal.appendChild(h); }
};

const baseRefresh14 = refresh;
refresh = function(){ baseRefresh14(); updateBadges(); };

const baseChips14 = renderChips;
renderChips = function(){
baseChips14();
if (!hbarDone){ hbarDone = true; buildHeaderBar(); }
markNav();
};
// The language switch may be added after the header is built.
document.addEventListener("DOMContentLoaded", () => setTimeout(() => {
const ls = $("langBtn"), r = document.querySelector(".uright");
if (ls && r && !r.contains(ls)) r.appendChild(ls);
}, 0));

function openAbout(help){
const c = shop.company || {};
const old = $("aboutModal"); if (old) old.remove();
const m = el("div", "modal"); m.id = "aboutModal";
const sh = el("div", "sheet msheet"); sh.setAttribute("role", "dialog"); sh.setAttribute("aria-modal", "true");
const head = el("div", "mhead"); head.appendChild(el("strong", "", help ? "Help" : "About Us"));
const x = el("button", "mclose", "✕"); x.type = "button"; x.setAttribute("aria-label", "Close"); x.onclick = () => m.remove();
head.appendChild(x); sh.appendChild(head);
const body = el("div", "mbody");
if (!help){ body.appendChild(el("div", "aname", c.name || shop.shopName || "")); if (c.tagline) body.appendChild(el("div", "atag", c.tagline)); }
if (help){
for (const p of (c.policies || []).filter(p => p && p.title && p.text)){ body.appendChild(el("div", "aq", p.title)); body.appendChild(el("p", "mnote", p.text)); }
body.appendChild(el("div", "aq", "Contact us"));
} else if (c.about) body.appendChild(el("p", "mnote", c.about));
const rows = [];
for (const p of phonesOf(c)) rows.push(["Phone", p.number, telHref(p.number)]);
for (const t of tgsOf(c)) rows.push(["Telegram", "@" + tgUser(t), "https://t.me/" + tgUser(t)]);
if (c.email) rows.push(["Email", c.email, "mailto:" + c.email]);
for (const f of fbsOf(c)) rows.push(["Facebook", f.label || "Facebook", f.url]);
if (c.address) rows.push(["Address", c.address, c.map || ""]);
if (c.hours) rows.push(["Hours", c.hours, ""]);
for (const [k, v, href] of rows){
const r = href ? el("a", "arow") : el("div", "arow");
if (href){ r.href = href; if (/^https:/.test(href)) r.onclick = e => { e.preventDefault(); openUrl(href); }; }
r.append(el("span", "ak", k), el("span", "av", v));
body.appendChild(r);
}
sh.appendChild(body); m.appendChild(sh);
m.onclick = e => { if (e.target === m) m.remove(); };
document.body.appendChild(m); x.focus();
}

// ---------- Menu data and drop-down panel ----------
const TYPES = [["Shoes", "Footwear"], ["Clothing", "Apparel"], ["Accessories & Equipment", "Equipment"]];
const forGender = g => p => p.gender === g || (p.gender === "Unisex" && g !== "Kids");
const isNewP = p => { const marked = shop.products.some(x => x.isNew); return marked ? !!p.isNew : shop.products.slice(-8).includes(p); };
function menuData(){
const cats = (shop.categories || []).map(catName);
const sports = list => list.filter(c => cats.includes(c));
const typeLinks = (top, prefix, base) => TYPES.map(([label, subName]) => ({ label, top, title: (prefix ? prefix + " " : "") + label, test: p => base(p) && p.subcategory === subName }));
const sportLinks = (top, prefix, base, list) => sports(list).map(c => ({ label: c, top, title: prefix + " · " + c, test: p => base(p) && p.category === c }));
const brandNames = (shop.brands || []).map(b => b.name || b).filter(Boolean);
const brandCol = (top, prefix, base) => ({ title: "Shop By Brand", links: brandNames.map(b => ({ label: b, top, title: (prefix ? prefix + " " : "") + b, test: p => base(p) && p.brand === b })) });
const out = [];
const nw = { label: "New Arrival", key: "new", all: { top: "new", title: "New Arrivals", test: isNewP } };
nw.cols = [{ title: "New Arrivals", links: [{ label: "All New Arrivals", ...nw.all }, ...typeLinks("new", "New", isNewP)] }, brandCol("new", "New", isNewP)];
out.push(nw);
const gm = (g, title, list) => {
const base = g === "Unisex" ? p => p.gender === "Unisex" : forGender(g), m = { label: g, key: g.toLowerCase(), all: { top: g.toLowerCase(), title, test: base } };
m.cols = [{ title: "Shop By Type", links: [{ label: "All " + g, ...m.all }, ...typeLinks(m.key, title, base)] },
{ title: "Shop By Sport", links: sportLinks(m.key, title, base, list) }, brandCol(m.key, title, base)];
return m;
};
out.push(gm("Men", "Men's", ["Football/Soccer", "Golf", "Jordan", "Men's Training", "Training", "Running", "Sportswear"]));
out.push(gm("Women", "Women's", ["Golf", "Jordan", "Women's Training", "Training", "Running", "Sportswear"]));
out.push(gm("Unisex", "Unisex", cats.filter(c => !/^(Men's|Women's) /.test(c))));
const br = { label: "Brands", key: "brands", all: { top: "brands", title: "All brands", test: p => !!p.brand } };
const logoOf = b => { const x = (shop.brands || []).find(y => (y.name || y) === b); return x && x.logo || ""; };
br.cols = brandNames.map(b => { const base = p => p.brand === b, logo = logoOf(b);
return { title: b, logo, links: [{ label: "All " + b, top: "brands", title: b, logo, test: base }, ...typeLinks("brands", b, base).map(l => ({ ...l, logo })), { label: "Sale", top: "brands", title: b + " Sale", logo, sale: true, test: p => base(p) && onSale(p) }] }; });
if (br.cols.length) out.push(br);
out.push({ label: "Sale", key: "sale", all: { top: "sale", title: "Sale", test: onSale } });
return out;
}
let megaFor = "";
function openMega(m, btn){
const mega = $("mega"); if (!mega) return;
megaFor = m.key; mega.textContent = "";
const inner = el("div", "megain");
for (const c of m.cols){
const col = el("div", "megacol");
if (c.logo){
const lb = el("button", "megalogo"); lb.type = "button"; lb.setAttribute("aria-label", "All " + c.title);
const im = el("img"); im.src = c.logo; im.alt = c.title; im.onerror = () => { im.remove(); lb.textContent = c.title; };
lb.appendChild(im); lb.onclick = () => { closeMega(); openMenuView(c.links[0]); };
col.appendChild(lb);
} else col.appendChild(el("div", "megatitle", c.title));
for (const l of c.links){
const n = shop.products.filter(l.test).length;
const b = el("button", "megalink" + (/^All /.test(l.label) ? " mall" : "") + (l.sale ? " msale" : ""), l.label); b.type = "button";
if (!n) b.classList.add("empty");
b.onclick = () => { closeMega(); openMenuView(l); };
col.appendChild(b);
}
inner.appendChild(col);
}
mega.appendChild(inner);
mega.hidden = false;
document.querySelectorAll(".hlink[aria-expanded]").forEach(x => x.setAttribute("aria-expanded", String(x === btn)));
$("top").classList.add("megaopen");
}
function closeMega(){
const mega = $("mega"); if (!mega || mega.hidden) return;
mega.hidden = true; megaFor = "";
document.querySelectorAll(".hlink[aria-expanded]").forEach(x => x.setAttribute("aria-expanded", "false"));
$("top").classList.remove("megaopen");
}
function openMenuView(v){ toCatalog(); resetFilters(); menuView = v; renderChips(); renderGrid(); scrollTop(); markNav(); }
function renderMenuView(){
const grid = $("grid"); grid.textContent = ""; grid.classList.remove("home");
const bsec = $("brandSec"); if (bsec) bsec.hidden = true;
const list = shop.products.filter(p => menuView.test(p));
const head = el("div", "rhead");
if (menuView.logo){ const lg = el("span", "rlogo"); const im = el("img"); im.src = menuView.logo; im.alt = ""; im.onerror = () => lg.remove(); lg.appendChild(im); head.appendChild(lg); }
head.appendChild(el("h2", "rtitle", menuView.title));
head.appendChild(el("span", "rcount", list.length + (list.length === 1 ? " item" : " items")));
const clr = el("button", "seeall", "Clear"); clr.type = "button"; clr.onclick = goHome; head.appendChild(clr);
grid.appendChild(head);
if (!list.length) grid.appendChild(el("div", "empty", "No products here yet."));
list.forEach(p => grid.appendChild(cardFor(p)));
}
