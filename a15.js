// Product page in a big-brand store layout: photo grid on the left (swipe gallery on
// phones), a sticky panel on the right with name, price, size grid, quantity,
// "Add to Bag" and a heart, then fold-out Description / Details / Delivery panels.
let pdpQty = 1, pdpFor = "";

renderProduct = function(){
const p = product(current), box = $("product"); box.textContent = "";
if (!p) return;
if (pdpFor !== p.id){ pdpFor = p.id; pdpQty = 1; }
const imgs = photos(p);
const wrap = el("div", "pdp");

// Photos
const gal = el("div", "pdpgal");
const track = el("div", "pdptrack");
(imgs.length ? imgs : [""]).forEach((src, i) => {
const f = el("div", "pdpimg");
if (src){ const im = el("img"); im.src = src; im.alt = i ? "" : p.name; im.loading = i > 1 ? "lazy" : "eager"; im.onerror = () => im.remove(); f.appendChild(im); }
else f.appendChild(el("span", "naemoji", p.emoji || "•"));
track.appendChild(f);
});
gal.appendChild(track);
if (imgs.length > 1){
const dots = el("div", "pdpdots");
imgs.forEach(() => dots.appendChild(el("span", "nadot")));
const sync = () => { const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); [...dots.children].forEach((d, k) => d.classList.toggle("on", k === i)); };
track.addEventListener("scroll", () => requestAnimationFrame(sync), { passive: true });
gal.appendChild(dots); requestAnimationFrame(sync);
}
wrap.appendChild(gal);

// Buy panel
const info = el("div", "pdpinfo");
const tag = p.tag || (p.isNew ? "New" : "") || (onSale(p) ? "Sale" : "");
if (tag) info.appendChild(el("div", "pdptag", tag));
if (p.brand) info.appendChild(el("div", "pdpbrand", p.brand));
info.appendChild(el("h1", "pdpname", p.name));
const sub = typeof subtitleOf === "function" ? subtitleOf(p) : "";
if (sub) info.appendChild(el("div", "pdpsub", sub));
const code = skuFor(p, chosen);
if (code) info.appendChild(el("div", "pdpcode", "Product code: " + code));
else if (p.variants && p.variants.length > 1) info.appendChild(el("div", "pdpcode", "Choose an option to see the product code"));
const pr = priceTag(p); pr.classList.add("pdpprice");
if (onSale(p)) pr.appendChild(el("span", "pdpoff", Math.round((1 - p.discountPrice / p.price) * 100) + "% off"));
info.appendChild(pr);
if (isUsed(p)) info.appendChild(el("div", "pcond", "♻️ Second hand · " + p.condition));

for (const k of optNames(p)){
const g = el("div", "pdpopt");
const lab = el("div", "pdpoptlabel");
lab.appendChild(el("span", "", k));
lab.appendChild(el("span", "pdpchosen", chosen[k] ? chosen[k] : "Select " + k));
g.appendChild(lab);
const row = el("div", "pdpsizes");
for (const v of p.options[k]){
const b = el("button", "pdpsize", v); b.type = "button";
b.setAttribute("aria-pressed", String(chosen[k] === v));
b.onclick = () => { chosen[k] = v; const e = $("optErr"); if (e) e.hidden = true; renderProduct(); };
row.appendChild(b);
}
g.appendChild(row); info.appendChild(g);
}
const err = el("p", "err"); err.id = "optErr"; err.hidden = true; info.appendChild(err);

if (!p.inStock) info.appendChild(el("div", "pdpstock out", "Sold out"));
else if (typeof p.stock === "number" && p.stock <= 5) info.appendChild(el("div", "pdpstock low", "Only " + p.stock + " left"));

if (p.inStock){
const buy = el("div", "pdpbuy");
const q = el("div", "pdpqty");
const minus = el("button", "", "−"), plus = el("button", "", "+"), n = el("span", "", String(pdpQty));
minus.type = plus.type = "button"; minus.setAttribute("aria-label", "Less"); plus.setAttribute("aria-label", "More");
const max = typeof p.stock === "number" ? Math.max(1, p.stock) : 20;
minus.onclick = () => { pdpQty = Math.max(1, pdpQty - 1); n.textContent = pdpQty; };
plus.onclick = () => { pdpQty = Math.min(max, pdpQty + 1); n.textContent = pdpQty; };
q.append(minus, n, plus);
const add = el("button", "pdpadd", "Add to Bag"); add.type = "button";
add.onclick = () => {
const miss = optNames(p).filter(k => !chosen[k]);
if (miss.length){ err.textContent = "Please choose " + miss.join(" and ").toLowerCase() + "."; err.hidden = false; err.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
if (addToCart(p.id, chosen, pdpQty) === false) return;
try { tg && tg.HapticFeedback.notificationOccurred("success"); } catch {}
pdpQty = 1; refresh();
toast("Added to bag · View order ›", goCheckout);
};
buy.append(q, add);
info.appendChild(buy);
}
if (typeof toggleSaved === "function"){
const h = el("button", "pdpsave"); h.type = "button";
const paint = () => { const on = isSaved(p.id); h.classList.toggle("on", on); h.textContent = on ? "♥  Saved" : "♡  Save to Wishlist"; h.setAttribute("aria-pressed", String(on)); };
h.onclick = () => { toggleSaved(p.id); paint(); };
paint(); info.appendChild(h);
}

const c = shop.company || {};
const pol = t => ((c.policies || []).find(x => x.title === t) || {}).text;
const perks = el("ul", "pdpperks");
for (const t of ["Official NIKE · Under Armour · On distributor", pol("Payment") ? "Cash on delivery or bank transfer" : "", "Order confirmed with you on Telegram"].filter(Boolean)) perks.appendChild(el("li", "", t));
info.appendChild(perks);

const fold = (title, body, open) => {
const d = el("details", "pdpfold"); if (open) d.open = true;
d.appendChild(el("summary", "", title));
const b = el("div", "pdpfoldbody");
if (typeof body === "string") b.appendChild(el("p", "", body)); else b.appendChild(body);
d.appendChild(b); return d;
};
if (p.description) info.appendChild(fold("Description", p.description, true));
const specs = el("dl", "pdpspecs");
for (const [k, v] of [["Brand", p.brand], ["Sport", p.category], ["Type", (typeof TYPE_LABEL === "object" && TYPE_LABEL[p.subcategory]) || p.subcategory], ["For", p.gender], ["Product code", skuFor(p, chosen)]]){
if (!v) continue; specs.append(el("dt", "", k), el("dd", "", v));
}
if (specs.childElementCount) info.appendChild(fold("Details", specs));
const del = [shop.deliveryNote || pol("Delivery"), pol("Payment"), pol("How to order")].filter(Boolean).join(" ");
if (del) info.appendChild(fold("Delivery & Payment", del));

wrap.appendChild(info);
box.appendChild(wrap);

const vv = variantFor(p, chosen), vi = vv && vv.image ? imgs.indexOf(vv.image) : -1;
if (vi > 0) requestAnimationFrame(() => { track.scrollLeft = vi * track.clientWidth; });

let rel = shop.products.filter(x => x.id !== p.id && x.category === p.category);
if (rel.length < 4) rel = rel.concat(shop.products.filter(x => x.id !== p.id && !rel.includes(x) && x.gender === p.gender));
if (rel.length < 4) rel = rel.concat(shop.products.filter(x => x.id !== p.id && !rel.includes(x)));
if (rel.length && typeof newArrivals === "function") box.appendChild(newArrivals(rel.slice(0, 12), "You May Also Like"));
};

// Keep the shop header (menu, search, bag) on the product page.
const baseRefresh15 = refresh;
refresh = function(){ baseRefresh15(); if (view === "product") $("top").hidden = false; };
// Outside Telegram the page has its own "Add to Bag" button, so the bottom bar only keeps "Back".
const baseMain15 = mainButton;
mainButton = function(){ baseMain15(); if (!inTelegram && view === "product") $("fallBtn").hidden = true; };
