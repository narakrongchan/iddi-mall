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
if (tag && /^sale$/i.test(tag) && typeof saleTagEl === "function") gal.appendChild(saleTagEl("pdptagbig"));
else if (tag){ const rb = el("div", "ribbon"); { const sp = el("span", "", tag); sp.dataset.t = tag; rb.appendChild(sp); } gal.appendChild(rb); }
if (p.brand) info.appendChild(el("div", "pdpbrand", p.brand));
info.appendChild(el("h1", "pdpname", p.name));
const sub = typeof subtitleOf === "function" ? subtitleOf(p) : "";
if (sub) info.appendChild(el("div", "pdpsub", sub));
const code = skuFor(p, chosen);
if (code) info.appendChild(el("div", "pdpcode", "SKU: " + code));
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
const qtyAdded = pdpQty;
if (addToCart(p.id, chosen, pdpQty) === false) return;
try { tg && tg.HapticFeedback.notificationOccurred("success"); } catch {}
pdpQty = 1; refresh();
if (typeof showAdded === "function") showAdded(p, chosen, qtyAdded); else toast("Added to bag · View order ›", goCheckout);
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
for (const t of ["Official NIKE · Under Armour · On distributor", pol("Payment") ? "Pay by ABA, KHQR or bank transfer" : "", "Order confirmed with you on Telegram"].filter(Boolean)) perks.appendChild(el("li", "", t));
info.appendChild(perks);

const fold = (title, body, open, extra) => {
const d = el("details", "pdpfold"); if (open) d.open = true;
const sm = el("summary", "");
const t = el("span", "pdpfoldt"); t.appendChild(el("span", "", title));
if (extra && extra.count != null) t.appendChild(el("span", "pdpfoldn", "(" + extra.count + ")"));
sm.appendChild(t);
if (extra && extra.rating) sm.appendChild(stars(extra.rating));
d.appendChild(sm);
const b = el("div", "pdpfoldbody");
if (typeof body === "string") body.split(/\n+/).filter(Boolean).forEach(line => b.appendChild(el("p", "", line))); else b.appendChild(body);
d.appendChild(b); return d;
};
const tgUrl = (() => { const t = tgsOf(c)[0]; return t ? "https://t.me/" + tgUser(t) : ""; })();
const askBtn = label => { const a = el("button", "pdpask", label); a.type = "button"; a.onclick = () => tgUrl && openUrl(tgUrl); return a; };
const folds = el("div", "pdpfolds");
// Product Details
folds.appendChild(fold("Product Details", p.description || "Details coming soon.", true));
// Size & Fit
const sizes = (p.options || {}).Size || [];
const fit = el("div", "");
if (p.sizeFit) p.sizeFit.split(/\n+/).filter(Boolean).forEach(line => fit.appendChild(el("p", "", line)));
if (sizes.length) fit.appendChild(el("p", "", "Available sizes: " + sizes.join(", ")));
fit.appendChild(el("p", "pdpmuted", "Not sure about your size? Message us on Telegram and we'll help you choose."));
if (tgUrl) fit.appendChild(askBtn("Ask about sizing"));
folds.appendChild(fold("Size & Fit", fit));
// Specs & Care
const sc = el("div", "");
const specs = el("dl", "pdpspecs");
for (const [k, v] of [["Brand", p.brand], ["Sport", p.category], ["Type", (typeof TYPE_LABEL === "object" && TYPE_LABEL[p.subcategory]) || p.subcategory], ["For", p.gender], ["SKU", skuFor(p, chosen)]]){
if (!v) continue; specs.append(el("dt", "", k), el("dd", "", v));
}
sc.appendChild(specs);
if (p.care){ const cw = el("div", "pdpcare"); p.care.split(/\n+/).filter(Boolean).forEach(line => cw.appendChild(el("p", "", line))); sc.appendChild(cw); }
folds.appendChild(fold("Specs & Care", sc));
// Reviews
const revs = (p.reviews || []).filter(r => r && r.text);
const rated = revs.filter(r => r.rating > 0);
const avg = rated.length ? rated.reduce((a, r) => a + Number(r.rating), 0) / rated.length : 0;
const rv = el("div", "");
if (revs.length){
if (avg){ const top = el("div", "pdprevtop"); top.append(el("strong", "", avg.toFixed(1)), stars(avg), el("span", "pdpmuted", revs.length + (revs.length === 1 ? " review" : " reviews"))); rv.appendChild(top); }
for (const r of revs){
const it = el("div", "pdprev");
if (r.rating) it.appendChild(stars(r.rating));
it.appendChild(el("p", "", r.text));
if (r.name) it.appendChild(el("div", "pdpmuted", "— " + r.name));
rv.appendChild(it);
}
} else rv.appendChild(el("p", "pdpmuted", "No reviews yet. Bought this item? We'd love to hear what you think."));
if (tgUrl) rv.appendChild(askBtn("Send us your review"));
folds.appendChild(fold("Reviews", rv, false, { count: revs.length, rating: avg }));
// Q&A
const qa = (p.qa || []).filter(x => x && x.q);
const qv = el("div", "");
if (qa.length) for (const x of qa){ const it = el("div", "pdpqa"); it.append(el("p", "pdpq", "Q: " + x.q)); if (x.a) it.append(el("p", "", "A: " + x.a)); qv.appendChild(it); }
else qv.appendChild(el("p", "pdpmuted", "No questions yet."));
if (tgUrl) qv.appendChild(askBtn("Ask a question"));
folds.appendChild(fold("Q&A", qv, false, { count: qa.length }));
// Delivery & Payment
const del = [pol("Delivery") || shop.deliveryNote, pol("Payment"), pol("Return, Exchange & Refund")].filter(Boolean).join("\n").split("\n").map(l => l.replace(/^# /, "")).join("\n");
if (del) folds.appendChild(fold("Delivery & Payment", del));
info.appendChild(folds);

wrap.appendChild(info);
box.appendChild(wrap);

const vv = variantFor(p, chosen), vi = vv && vv.image ? imgs.indexOf(vv.image) : -1;
if (vi > 0) requestAnimationFrame(() => { track.scrollLeft = vi * track.clientWidth; });

let rel = shop.products.filter(x => x.id !== p.id && x.category === p.category);
if (rel.length < 4) rel = rel.concat(shop.products.filter(x => x.id !== p.id && !rel.includes(x) && x.gender === p.gender));
if (rel.length < 4) rel = rel.concat(shop.products.filter(x => x.id !== p.id && !rel.includes(x)));
if (rel.length && typeof newArrivals === "function") box.appendChild(newArrivals(rel.slice(0, 12), "You May Also Like"));
};

function stars(n){
const w = el("span", "pdpstars"); w.setAttribute("aria-label", Number(n).toFixed(1) + " out of 5");
for (let i = 1; i <= 5; i++) w.appendChild(el("span", n >= i - 0.25 ? "on" : n >= i - 0.75 ? "half" : "", "★"));
return w;
}

// Keep the shop header (menu, search, bag) on the product page.
const baseRefresh15 = refresh;
refresh = function(){ baseRefresh15(); if (view === "product") $("top").hidden = false; };
// Outside Telegram the page has its own "Add to Bag" button, so the bottom bar only keeps "Back".
const baseMain15 = mainButton;
mainButton = function(){ baseMain15(); if (!inTelegram && view === "product") $("fallBtn").hidden = true; };
