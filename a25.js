// "Build Your Outfit" on the home page: a men's or women's mannequin with four slots
// (Top, Bottom, Shoes, Accessory). Customers pick a product for each slot, see it on the
// figure, choose sizes and add the whole outfit to the bag in one tap.
// Products are sorted into slots by type: Footwear → Shoes, Equipment → Accessory,
// Apparel → Bottom when the subtitle/name says shorts, pants, leggings…, otherwise Top.
const OUT_KEY = "id-outfit";
const OUT_SLOTS = [
{ k: "top", label: "Top", km: "អាវ" },
{ k: "bottom", label: "Bottom", km: "ខោ / សំពត់" },
{ k: "shoes", label: "Shoes", km: "ស្បែកជើង" },
{ k: "acc", label: "Accessory", km: "គ្រឿងបន្លាស់" }
];
const outState = (() => { try { return JSON.parse(localStorage.getItem(OUT_KEY)) || {}; } catch { return {}; } })();
outState.g = outState.g === "Women" ? "Women" : "Men";
outState.pick = outState.pick || { Men: {}, Women: {} };
outState.size = outState.size || {};
const outSave = () => { try { localStorage.setItem(OUT_KEY, JSON.stringify(outState)); } catch {} };
const outT = (en, km) => (window.shopLang === "km" && km) ? km : en;

function outSlotOf(p){
const t = (p.subcategory || "").toLowerCase(), s = ((p.subtitle || "") + " " + (p.name || "")).toLowerCase();
if (t === "footwear") return "shoes";
if (t === "equipment") return "acc";
if (/short|pant|trouser|legging|tight|skirt|jogger|skort|bottom/.test(s)) return "bottom";
return "top";
}
function outFits(p, g){ const pg = p.gender || "Unisex"; return pg === g || pg === "Unisex"; }
function outCandidates(slot, g){
return (shop.products || []).filter(p => p.inStock !== false && p.price > 0 && photos(p)[0] && outFits(p, g) && outSlotOf(p) === slot)
.sort((a, b) => outRank(a) - outRank(b));
}
function outSizes(p){ return (p.options && Array.isArray(p.options.Size)) ? p.options.Size : []; }

// Best first: sale items, then best sellers, then new arrivals.
const outRank = p => (onSale(p) ? 0 : 4) + (p.bestSeller ? 0 : 2) + (p.isNew ? 0 : 1);
const outPct = p => onSale(p) ? Math.round((1 - unitPrice(p) / p.price) * 100) : 0;

function outfitBlock(){
if (!(shop.products || []).length || shop.outfitBuilder === false) return null;
const sec = el("section", "outfit");
const head = el("div", "ofhead");
const ht = el("div");
ht.append(el("h2", "oftitle", outT("Build Your Outfit", "រៀបចំឈុតរបស់អ្នក")), el("p", "ofsub", outT("Swipe ‹ › to mix pieces, pick your sizes and add the whole outfit in one tap.", "ចុច ‹ › ដើម្បីប្តូរ ជ្រើសរើសទំហំ ហើយដាក់ឈុតទាំងមូលចូលកន្ត្រក។")));
const sw = el("div", "ofg");
["Women", "Men"].forEach(g => { const b = el("button", "ofgbtn", outT(g, g === "Men" ? "បុរស" : "នារី")); b.type = "button"; b.dataset.g = g; b.onclick = () => { outState.g = g; outSave(); paint(); }; sw.appendChild(b); });
head.append(ht, sw);
const body = el("div", "ofbody");
const stage = el("div", "ofgridx");
const list = el("div", "oflist");
body.append(stage, list);
sec.append(head, body);

function chosen(){ const m = outState.pick[outState.g] || (outState.pick[outState.g] = {}); return m; }
function chosenProduct(k){
const m = chosen(); if (m[k] === "") return null; // the customer removed this piece
const id = m[k], p = id && product(id);
if (p && p.inStock !== false && outFits(p, outState.g)) return p;
const first = outCandidates(k, outState.g)[0]; // start every slot with a suggestion
return first || null;
}
function step(s, d){
const c = outCandidates(s.k, outState.g); if (!c.length) return;
const cur = chosenProduct(s.k), i = cur ? c.findIndex(p => p.id === cur.id) : -1;
chosen()[s.k] = c[(i + d + c.length) % c.length].id; delete outState.size[sizeKey(s.k)]; outSave(); paint();
}
function sizeKey(k){ return outState.g + ":" + k; }

function paint(){
[...sw.children].forEach(b => b.classList.toggle("on", b.dataset.g === outState.g));
stage.textContent = "";
OUT_SLOTS.forEach(s => {
const p = chosenProduct(s.k), n = outCandidates(s.k, outState.g).length;
const t = el("div", "oftile " + s.k + (p ? "" : " none"));
t.appendChild(el("span", "ofslotlab", outT(s.label, s.km)));
if (p){
const ph = el("button", "ofph"); ph.type = "button"; ph.setAttribute("aria-label", "Change " + s.label); ph.onclick = () => pick(s);
const im = el("img"); im.src = photos(p)[0]; im.alt = p.name; im.loading = "lazy"; ph.appendChild(im);
if (outPct(p)) ph.appendChild(el("span", "ofoff", "-" + outPct(p) + "%"));
t.appendChild(ph);
const cap = el("div", "ofcap");
cap.appendChild(el("div", "ofcapn", p.name));
const pr = el("div", "ofcapp" + (onSale(p) ? " sale" : ""), money(unitPrice(p))); if (onSale(p)) pr.appendChild(el("s", "", money(p.price)));
cap.appendChild(pr);
t.appendChild(cap);
if (n > 1){
[["‹", -1, "prev"], ["›", 1, "next"]].forEach(([c, d, cls]) => { const b = el("button", "ofarr " + cls, c); b.type = "button"; b.setAttribute("aria-label", d < 0 ? "Previous" : "Next"); b.onclick = () => step(s, d); t.appendChild(b); });
t.appendChild(el("span", "ofcount", (outCandidates(s.k, outState.g).findIndex(x => x.id === p.id) + 1) + " / " + n));
}
} else {
const b = el("button", "ofadd1"); b.type = "button"; b.disabled = !n;
b.append(el("span", "ofplus", n ? "+" : "…"), el("span", "", n ? outT("Add " + s.label.toLowerCase(), "បន្ថែម" + s.km) : outT("Coming soon", "នឹងមកដល់ឆាប់ៗ")));
b.onclick = () => pick(s);
t.appendChild(b);
}
stage.appendChild(t);
});
paintList();
}

function paintList(){
list.textContent = "";
let total = 0, count = 0, was = 0;
OUT_SLOTS.forEach(s => {
const p = chosenProduct(s.k);
const row = el("div", "ofrow" + (p ? "" : " empty")); row.dataset.k = s.k;
const th = el("button", "ofth"); th.type = "button"; th.onclick = () => pick(s);
if (p){ const im = el("img"); im.src = photos(p)[0]; im.alt = ""; th.appendChild(im); } else th.appendChild(el("span", "", "+"));
const info = el("div", "ofinfo");
info.appendChild(el("div", "ofslot", outT(s.label, s.km)));
if (p){
total += unitPrice(p); was += p.price; count++;
info.appendChild(el("div", "ofname", p.name));
const pr = el("div", "ofprice", money(unitPrice(p)));
if (onSale(p)) pr.appendChild(el("s", "", money(p.price)));
info.appendChild(pr);
const sizes = outSizes(p);
if (sizes.length){
const chips = el("div", "ofsizes");
sizes.forEach(z => { const c = el("button", "ofsz" + (outState.size[sizeKey(s.k)] === z ? " on" : ""), z); c.type = "button"; c.onclick = () => { outState.size[sizeKey(s.k)] = z; outSave(); row.classList.remove("need"); paintList(); }; chips.appendChild(c); });
info.appendChild(chips);
}
} else {
const n = outCandidates(s.k, outState.g).length;
info.appendChild(el("div", "ofempty", n ? outT("Tap to choose", "ចុចដើម្បីជ្រើសរើស") : outT("Coming soon", "នឹងមកដល់ឆាប់ៗ")));
}
row.append(th, info);
if (p){ const x = el("button", "ofx", "×"); x.type = "button"; x.setAttribute("aria-label", "Remove"); x.onclick = () => { chosen()[s.k] = ""; outSave(); paint(); }; row.appendChild(x); }
list.appendChild(row);
});
const foot = el("div", "offoot");
const tot = el("div", "oftotal");
tot.append(el("span", "", outT("Outfit total", "តម្លៃសរុបឈុត") + (count ? " · " + count + " " + (count === 1 ? "piece" : "pieces") : "")));
const tv = el("b", "", money(total)); if (was > total + .001) tv.appendChild(el("s", "", money(was)));
tot.appendChild(tv);
if (was > total + .001) foot.appendChild(el("div", "ofsave", outT("You save " + money(was - total) + " on this outfit", "សន្សំបាន " + money(was - total) + " លើឈុតនេះ")));
const add = el("button", "ofadd", outT("Add outfit to bag", "ដាក់ឈុតចូលកន្ត្រក")); add.type = "button"; add.disabled = !count;
add.onclick = addOutfit;
foot.prepend(tot); foot.append(add);
list.appendChild(foot);
}

function addOutfit(){
const items = OUT_SLOTS.map(s => ({ s, p: chosenProduct(s.k) })).filter(x => x.p);
const missing = items.filter(x => outSizes(x.p).length && !outState.size[sizeKey(x.s.k)]);
if (missing.length){
missing.forEach(x => { const r = list.querySelector('.ofrow[data-k="' + x.s.k + '"]'); if (r){ r.classList.remove("need"); void r.offsetWidth; r.classList.add("need"); } });
toast(missing.length === 1 ? "Choose a size first" : "Choose a size for each piece first");
return;
}
let n = 0;
items.forEach((x, i) => {
const opts = outSizes(x.p).length ? { Size: outState.size[sizeKey(x.s.k)] } : {};
if (addToCart(x.p.id, opts, 1) !== false){
n++;
const img = stage.querySelector(".oftile." + x.s.k + " img");
if (img && typeof flyToBag === "function") setTimeout(() => flyToBag(img), i * 120);
}
});
if (typeof updateBadges === "function") updateBadges(); else refresh();
if (typeof mainButton === "function") mainButton();
try { tg && tg.HapticFeedback.notificationOccurred("success"); } catch {}
if (n) toast(n + (n === 1 ? " piece" : " pieces") + " added · View bag ›", goCheckout);
}

function pick(s){
const items = outCandidates(s.k, outState.g);
const old = $("ofPicker"); if (old) old.remove();
const m = el("div", "ofmodal"); m.id = "ofPicker";
const sh = el("div", "ofsheet"); sh.setAttribute("role", "dialog"); sh.setAttribute("aria-modal", "true");
const hd = el("div", "ofshead");
hd.appendChild(el("b", "", outT("Choose ", "ជ្រើសរើស ") + outT(s.label, s.km).toLowerCase()));
const cl = el("button", "ofclose", "×"); cl.type = "button"; cl.setAttribute("aria-label", "Close"); cl.onclick = () => m.remove();
hd.appendChild(cl);
sh.appendChild(hd);
const g = el("div", "ofgrid");
if (!items.length) g.appendChild(el("p", "ofnone", outT("No products for this yet. New arrivals are coming soon.", "មិនទាន់មានទំនិញសម្រាប់ផ្នែកនេះទេ។")));
items.forEach(p => {
const c = el("button", "ofcard" + (chosen()[s.k] === p.id ? " on" : "")); c.type = "button";
const im = el("img"); im.src = photos(p)[0]; im.alt = ""; im.loading = "lazy";
const pr = el("div", "ofcp", money(unitPrice(p))); if (onSale(p)) pr.appendChild(el("s", "", money(p.price)));
c.append(im, el("div", "ofcn", p.name), el("div", "ofcs", p.colorName || p.subtitle || ""), pr);
c.onclick = () => { chosen()[s.k] = p.id; delete outState.size[sizeKey(s.k)]; outSave(); m.remove(); paint(); };
g.appendChild(c);
});
sh.appendChild(g);
m.appendChild(sh);
m.onclick = e => { if (e.target === m) m.remove(); };
document.body.appendChild(m);
}

paint();
return sec;
}

const baseGrid25 = renderGrid;
renderGrid = function(){
baseGrid25();
const grid = $("grid");
if (!grid || !grid.classList.contains("home") || grid.querySelector(".outfit")) return;
const s = outfitBlock(); if (!s) return;
const looks = grid.querySelector(".looks");
const before = looks ? looks.nextSibling : (grid.querySelector(".posters") || grid.querySelector(".browseall"));
if (before) grid.insertBefore(s, before); else grid.appendChild(s);
};
