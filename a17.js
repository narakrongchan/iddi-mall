// Category page in the Under Armour layout: breadcrumb, big title, item count + sort,
// left side menu (type / sport / brand), feature tile, product grid.
// Clicking a top menu item (New Arrival, Men, Women, Unisex, Brands) opens this page;
// on wide screens hovering still shows the drop-down panel.
let plpSort = "trending";
const SORTS = [["trending", "Now Trending"], ["new", "Newest"], ["low", "Price: Low to High"], ["high", "Price: High to Low"], ["off", "Biggest Discount"]];
function sortList(list){
const pr = p => unitPrice(p), offOf = p => onSale(p) ? (p.price - p.discountPrice) / p.price : 0;
const a = [...list];
if (plpSort === "new") a.sort((x, y) => (!!y.isNew - !!x.isNew) || (shop.products.indexOf(y) - shop.products.indexOf(x)));
else if (plpSort === "low") a.sort((x, y) => pr(x) - pr(y));
else if (plpSort === "high") a.sort((x, y) => pr(y) - pr(x));
else if (plpSort === "off") a.sort((x, y) => offOf(y) - offOf(x));
else a.sort((x, y) => (!!y.bestSeller - !!x.bestSeller) || ((x.inStock === false) - (y.inStock === false)));
return a;
}
function featureFor(v, list){
const posters = (shop.posters || []).filter(x => x && x.photo);
if (!posters.length || list.length < 3) return null;
const cats = new Set(list.map(p => p.category));
const f = posters.find(x => cats.has(x.category)) || posters[0];
const tile = el("div", "plpfeat");
const pic = el("div", "plpfeatpic"); const im = el("img"); im.src = f.photo.replace(/w=\d+&h=\d+/, "w=1400&h=780"); im.alt = ""; im.loading = "lazy"; im.onerror = () => im.remove(); pic.appendChild(im);
tile.appendChild(pic);
tile.appendChild(el("h3", "plpfeath", f.title || v.title));
if (f.kicker) tile.appendChild(el("p", "plpfeatp", f.kicker + " — " + (f.text || "discover the latest gear from NIKE, Under Armour and On.")));
const go = typeof posterTarget === "function" ? posterTarget(f) : null;
if (go){ const b = el("button", "plpfeatbtn", f.button || "Shop Now"); b.type = "button"; b.onclick = go; tile.appendChild(b); }
return tile;
}
function renderMenuView(){
const grid = $("grid"); grid.textContent = ""; grid.classList.remove("home");
const bsec = $("brandSec"); if (bsec) bsec.hidden = true;
const v = menuView;
const top = menuData().find(m => m.key === v.top);
const list = sortList(shop.products.filter(p => v.test(p)));
const page = el("div", "plp");
// Breadcrumb
const bc = el("nav", "plpcrumb"); bc.setAttribute("aria-label", "Breadcrumb");
const home = el("button", "plpcrumbl", "Home"); home.type = "button"; home.onclick = goHome; bc.appendChild(home);
if (top){
bc.appendChild(el("span", "plpsep", "/"));
if (top.all.title !== v.title){ const t = el("button", "plpcrumbl", top.label); t.type = "button"; t.onclick = () => openMenuView(top.all); bc.appendChild(t); bc.appendChild(el("span", "plpsep", "/")); }
bc.appendChild(el("span", "plpcrumbon", v.title));
}
page.appendChild(bc);
const h = el("div", "plphead");
if (v.logo){ const lg = el("span", "rlogo"); const im = el("img"); im.src = v.logo; im.alt = ""; im.onerror = () => lg.remove(); lg.appendChild(im); h.appendChild(lg); }
h.appendChild(el("h1", "plptitle", v.title));
page.appendChild(h);
// Toolbar: count + sort
const bar = el("div", "plpbar");
bar.appendChild(el("span", "plpcount", list.length + (list.length === 1 ? " Item" : " Items")));
const sw = el("label", "plpsort"); sw.appendChild(el("span", "plpsortl", "Sort"));
const sel = el("select"); sel.setAttribute("aria-label", "Sort products");
for (const [k, t] of SORTS){ const o = el("option", "", t); o.value = k; if (k === plpSort) o.selected = true; sel.appendChild(o); }
sel.onchange = () => { plpSort = sel.value; renderMenuView(); };
sw.appendChild(sel); bar.appendChild(sw);
page.appendChild(bar);
// Body: side menu + products
const body = el("div", "plpbody");
const side = el("aside", "plpside");
if (top && top.cols){
for (const c of top.cols){
const links = c.links.filter(l => shop.products.some(l.test));
if (!links.length) continue;
const sec = el("div", "plpsec");
sec.appendChild(el("div", "plpsech", c.title));
for (const l of links){
const b = el("button", "plplink" + (l.title === v.title ? " on" : "") + (/^All /.test(l.label) ? " mall" : "") + (l.sale ? " msale" : ""), l.label); b.type = "button";
b.onclick = () => openMenuView(l);
sec.appendChild(b);
}
side.appendChild(sec);
}
}
if (side.childElementCount) body.appendChild(side); else body.classList.add("noside");
const g = el("div", "plpgrid");
const feat = v.top === "sale" || v.sale ? null : featureFor(v, list); if (feat) g.appendChild(feat);
if (!list.length) g.appendChild(el("div", "empty", "No products here yet."));
list.forEach(p => {
const c = cardFor(p);
const pic = c.querySelector(".pic");
const rt = onSale(p) ? "" : p.isNew ? "New" : "";
if (pic && onSale(p)) pic.appendChild(saleTagEl("cardtag"));
if (pic && rt){ const rb = el("div", "ribbon cardrib"); { const sp = el("span", "", rt); sp.dataset.t = rt; rb.appendChild(sp); } pic.appendChild(rb); }
const info = c.querySelector(".info");
if (info && p.description){ const d = String(p.description).replace(/\s+/g, " ").trim(); info.appendChild(el("div", "carddesc", d.length > 110 ? d.slice(0, 107) + "…" : d)); }
g.appendChild(c);
});
body.appendChild(g);
page.appendChild(body);
grid.appendChild(page);
}
// Top menu buttons open the page on click (hover still shows the drop-down on wide screens).
(function wireTopLinks(){
const go = () => {
const data = menuData();
document.querySelectorAll(".hlink[aria-haspopup]").forEach(a => {
const m = data.find(x => x.key === a.dataset.key); if (!m || a.dataset.plp) return;
a.dataset.plp = "1";
a.onclick = () => { closeMega(); openMenuView(m.all); };
});
};
if (document.querySelector(".hlink")) go();
const t = setInterval(() => { if (document.querySelector(".hlink[aria-haspopup]")){ go(); clearInterval(t); } }, 300);
setTimeout(() => clearInterval(t), 15000);
})();
// Running banner: its own full-width strip right under the menu row (above the search row).
(function moveTicker(){
const go = () => {
const bar = document.querySelector("#top .hbar"), tk = document.querySelector("#top .ticker:not(.empty)");
if (!bar || !tk || !document.querySelector("#top .hutil")) return false;
if (tk.parentElement !== bar){ tk.classList.add("tkstrip"); const s = bar.querySelector(".hsearch"); s ? s.before(tk) : bar.appendChild(tk); }
document.querySelector("#top")?.classList.add("tkmoved");
return true;
};
if (go()) return;
const t = setInterval(() => { if (go()) clearInterval(t); }, 300);
setTimeout(() => clearInterval(t), 15000);
})();
// Sale hang-tag label (our own drawing): used instead of the corner ribbon for sale items.
const SALE_TAG_SVG = '<svg viewBox="0 0 150 118" aria-hidden="true">'
+ '<g transform="rotate(8 90 40)"><path d="M48 14h72a6 6 0 0 1 6 6v34a6 6 0 0 1-6 6H48L32 37z" fill="#b3261e" stroke="#111" stroke-width="3" stroke-linejoin="round"/><text x="101" y="47" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="24" fill="#111" text-anchor="middle">%</text></g>'
+ '<path d="M4 22 L30 40" stroke="#111" stroke-width="3" stroke-linecap="round"/>'
+ '<g transform="rotate(22 70 60)"><path d="M40 38h84a6 6 0 0 1 6 6v34a6 6 0 0 1-6 6H40L22 61z" fill="#ec4b3f" stroke="#111" stroke-width="3" stroke-linejoin="round"/><circle cx="36" cy="61" r="5" fill="#fff" stroke="#111" stroke-width="3"/><text x="86" y="71" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="24" letter-spacing="2" fill="#fff" stroke="#111" stroke-width=".6" text-anchor="middle">SALE</text></g>'
+ '</svg>';
function saleTagEl(cls){ const t = el("div", "saletag" + (cls ? " " + cls : "")); t.innerHTML = SALE_TAG_SVG; t.setAttribute("role", "img"); t.setAttribute("aria-label", "Sale"); return t; }
// "Added to Bag" bar under the header (Garmin-style), after adding an item.
let addedTimer = 0;
function showAdded(p, opts, n){
document.querySelectorAll(".addedbar").forEach(x => x.remove());
const bar = el("div", "addedbar"); bar.setAttribute("role", "status");
const top = $("top"); const y = top ? Math.max(0, top.getBoundingClientRect().bottom) : 0;
bar.style.top = y + "px";
const inner = el("div", "addedin");
const pic = el("div", "addedpic"); const src = photos(p)[0];
if (src){ const im = el("img"); im.src = src; im.alt = ""; im.onerror = () => im.remove(); pic.appendChild(im); } else pic.appendChild(el("span", "", p.emoji || "•"));
const txt = el("div", "addedtxt");
const h = el("div", "addedh"); h.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
h.appendChild(el("span", "", "Added To Bag"));
const o = Object.entries(opts || {}).filter(([, v]) => v).map(([k, v]) => k + " " + v);
txt.append(h, el("div", "addedname", p.name + (o.length ? " – " + o.join(", ") : "") + (n > 1 ? " × " + n : "")));
const btns = el("div", "addedbtns");
const cont = el("button", "addedcont", "Continue Shopping"); cont.type = "button";
const view = el("button", "addedview"); view.type = "button";
view.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12l-1 12H7L6 8z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
view.appendChild(el("span", "", "View Bag (" + count() + ")"));
const close = () => { bar.classList.remove("show"); setTimeout(() => bar.remove(), 300); };
cont.onclick = close;
view.onclick = () => { close(); goCheckout(); };
btns.append(cont, view);
const x = el("button", "addedx", "✕"); x.type = "button"; x.setAttribute("aria-label", "Close");
x.onclick = close;
inner.append(pic, txt, btns, x);
bar.appendChild(inner);
document.body.appendChild(bar);
requestAnimationFrame(() => bar.classList.add("show"));
clearTimeout(addedTimer); addedTimer = setTimeout(close, 7000);
}
// Black 4-column footer (Shop / Our Stores / Policy / Customer Service), shown on every page except checkout.
const baseFooter17 = renderFooter;
renderFooter = function(c){
baseFooter17(c);
document.getElementById("blackfoot")?.remove();
const f = el("footer", "bfoot"); f.id = "blackfoot";
const cols = el("div", "bfcols");
const col = t => { const d = el("div", "bfcol"); d.appendChild(el("h3", "bfh", t)); cols.appendChild(d); return d; };
const go = href => e => { e.preventDefault(); openUrl(href); };
// Our stores
const stores = (shop.stores || []).filter(s => s && s.name);
if (stores.length){
const st = col("Our Stores");
for (const s of stores){
const box = el("div", "bfstore");
box.appendChild(el("div", "bfsname", s.name));
if (s.address){ const a = el("a", "bfline", s.address); a.href = s.map || storeLink(s); a.onclick = go(a.href); box.appendChild(a); }
if (s.hours) box.appendChild(el("div", "bfline", s.hours));
if (s.phone){ const d = String(s.phone).replace(/\D/g, ""); const intl = d.startsWith("855") ? d : "855" + d.replace(/^0/, ""); const a = el("a", "bfline", "Tel: " + s.phone); a.href = s.telegram ? "https://t.me/" + String(s.telegram).replace(/^@/, "") : "https://t.me/+" + intl; a.onclick = go(a.href); box.appendChild(a); }
st.appendChild(box);
}
}
// Policy
const pol = (Array.isArray(c.policies) ? c.policies : []).filter(p => p && p.title && p.text);
if (pol.length){
const pc = col("Policy");
for (const p of pol){ const d = el("details", "bfpol"); d.appendChild(el("summary", "", p.title)); const b = el("div", "bfpolbody"); let ul = null; for (const line of String(p.text).split(/\n+/).map(x => x.trim()).filter(Boolean)){ if (line.startsWith("# ")){ ul = null; b.appendChild(el("div", "bfpolh", line.slice(2))); continue; } if (!ul){ ul = el("ul", "bfpollist"); b.appendChild(ul); } ul.appendChild(el("li", "", line)); } d.appendChild(b); pc.appendChild(d); }
}
// Customer service
const cs = col("Customer Service");
for (const p of phonesOf(c)){ const a = el("a", "bfline", "Tel: " + p.number); a.href = telHref(p.number); cs.appendChild(a); }
for (const t of tgsOf(c)){ const a = el("a", "bfline", "Telegram: @" + tgUser(t)); a.href = "https://t.me/" + tgUser(t); a.onclick = go(a.href); cs.appendChild(a); }
if (c.email){ const a = el("a", "bfline", "Email: " + c.email); a.href = "mailto:" + c.email; cs.appendChild(a); }
const soc = el("div", "bfsoc");
const add = (ic, href, label) => { const a = el("a", "bfsocl s-" + ic); a.href = href; a.setAttribute("aria-label", label); a.appendChild(icon(ic)); a.onclick = go(href); soc.appendChild(a); };
const tg0 = tgsOf(c)[0]; if (tg0) add("tg", "https://t.me/" + tgUser(tg0), "Telegram");
for (const fb of fbsOf(c)) add("fb", fb.url, "Facebook");
const ig = (c.instagram || "").trim(); if (ig) add("ig", /^https?:/.test(ig) ? ig : "https://www.instagram.com/" + ig.replace(/^@/, ""), "Instagram");
const tt = (c.tiktok || "").trim(); if (tt) add("tiktok", /^https?:/.test(tt) ? tt : "https://www.tiktok.com/@" + tt.replace(/^@/, ""), "TikTok");
cs.appendChild(soc);
const name = c.name || shop.shopName || "ID Mall";
cs.appendChild(el("div", "bfcopy", "© " + new Date().getFullYear() + " by " + name + ". All rights reserved."));
f.appendChild(cols);
const mark = el("div", "bfmark"); mark.setAttribute("aria-hidden", "true");
for (const ch of String(name).toUpperCase()) mark.appendChild(el("span", ch === " " ? "bfsp" : "", ch === " " ? "\u00a0" : ch));
[...mark.children].forEach((sp, i) => sp.style.setProperty("--i", i));
f.appendChild(mark);
document.querySelector("main").after(f);
if ("IntersectionObserver" in window){ const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting){ mark.classList.add("in"); io.disconnect(); } }, { threshold: .3 }); io.observe(mark); } else mark.classList.add("in");
};
