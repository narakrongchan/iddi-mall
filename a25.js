// "Build Your Outfit" on the home page: a men's or women's mannequin with four slots
// (Top, Bottom, Shoes, Accessory). Customers pick a product for each slot, see it on the
// figure, choose sizes and add the whole outfit to the bag in one tap.
// Products are sorted into slots by type: Footwear → Shoes, Equipment → Accessory,
// Apparel → Bottom when the subtitle/name says shorts, pants, leggings…, otherwise Top.
const OUT_KEY = "id-outfit";
const OUT_SLOTS = [
{ k: "acc", label: "Accessory", km: "គ្រឿងបន្លាស់" },
{ k: "top", label: "Top", km: "អាវ" },
{ k: "bottom", label: "Bottom", km: "ខោ / សំពត់" },
{ k: "shoes", label: "Shoes", km: "ស្បែកជើង" }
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
return (shop.products || []).filter(p => p.inStock !== false && p.price > 0 && photos(p)[0] && outFits(p, g) && outSlotOf(p) === slot);
}
function outSizes(p){ return (p.options && Array.isArray(p.options.Size)) ? p.options.Size : []; }

// Mannequin drawn in SVG (our own artwork). Proportions differ for men and women.
function outFigure(g){
const w = g === "Women", c = 100, sh = w ? 40 : 50, wa = w ? 25 : 34, hip = w ? 42 : 40, ch = w ? 39 : 47;
const L = x => c - x, R = x => c + x, ko = hip - 14, ki = hip - 34, ao = hip - 22, ai = hip - 34;
const body = `M${L(8)} 80 Q${L(9)} 94 ${L(12)} 100 Q${L(sh-6)} 102 ${L(sh)} 114 Q${L(sh+4)} 124 ${L(sh)} 142 Q${L(ch)} 178 ${L(wa)} 232 Q${L(wa+1)} 262 ${L(hip)} 302 Q${L(hip+2)} 332 ${L(hip-4)} 362 L${L(ko)} 452 Q${L(ko+1)} 470 ${L(ko-2)} 490 L${L(ao)} 584 Q${L(ao+6)} 604 ${L(ao-8)} 606 Q${L(ai-2)} 604 ${L(ai)} 586 L${L(ki)} 490 Q${L(ki-1)} 470 ${L(ki)} 452 L${L(4)} 342 Q${c} 336 ${R(4)} 342 L${R(ki)} 452 Q${R(ki-1)} 470 ${R(ki)} 490 L${R(ai)} 586 Q${R(ai-2)} 604 ${R(ao-8)} 606 Q${R(ao+6)} 604 ${R(ao)} 584 L${R(ko-2)} 490 Q${R(ko+1)} 470 ${R(ko)} 452 L${R(hip-4)} 362 Q${R(hip+2)} 332 ${R(hip)} 302 Q${R(wa+1)} 262 ${R(wa)} 232 Q${R(ch)} 178 ${R(sh)} 142 Q${R(sh+4)} 124 ${R(sh)} 114 Q${R(sh-6)} 102 ${R(12)} 100 Q${R(9)} 94 ${R(8)} 80 Z`;
const arm = s => { const x = c + s * sh; return `M${x-s*6} 112 Q${x+s*12} 116 ${x+s*13} 150 L${x+s*18} 232 Q${x+s*21} 262 ${x+s*22} 300 Q${x+s*24} 320 ${x+s*19} 338 Q${x+s*13} 346 ${x+s*10} 334 Q${x+s*8} 318 ${x+s*8} 300 L${x+s*4} 238 Q${x} 200 ${x-s*4} 162 Z`; };
return `<svg viewBox="0 0 200 620" class="ofig" aria-hidden="true"><defs><linearGradient id="ofg${w ? "w" : "m"}" x1="0" x2="1"><stop offset="0" stop-color="#d6d6d6"/><stop offset=".5" stop-color="#f7f7f7"/><stop offset="1" stop-color="#cdcdcd"/></linearGradient></defs><g fill="url(#ofg${w ? "w" : "m"})" stroke="#b0b0b0" stroke-width="1.1" stroke-linejoin="round"><path d="${arm(-1)}"/><path d="${arm(1)}"/><path d="${body}"/><ellipse cx="100" cy="50" rx="22" ry="29"/></g></svg>`;
}
// Where each slot sits (percent of the stage). "on" = drawn on the figure (only for a
// see-through cut-out photo, p.cutout); "card" = photo card beside the figure, joined to
// the body part ("dot") by a thin line, so the mannequin always stays visible.
const OUT_POS = {
acc: { on: { x: 70, y: 36, w: 22 }, card: { x: 82, y: 15 }, dot: { x: 57, y: 22 } },
top: { on: { x: 50, y: 34, w: 36 }, card: { x: 18, y: 34 }, dot: { x: 50, y: 29 } },
bottom: { on: { x: 50, y: 63, w: 38 }, card: { x: 82, y: 60 }, dot: { x: 50, y: 60 } },
shoes: { on: { x: 50, y: 93, w: 34 }, card: { x: 18, y: 84 }, dot: { x: 50, y: 93 } }
};
const outCut = p => (p && typeof p.cutout === "string" && p.cutout) ? p.cutout : "";

function outfitBlock(){
if (!(shop.products || []).length || shop.outfitBuilder === false) return null;
const sec = el("section", "outfit");
const head = el("div", "ofhead");
const ht = el("div");
ht.append(el("h2", "oftitle", outT("Build Your Outfit", "រៀបចំឈុតរបស់អ្នក")), el("p", "ofsub", outT("Dress the mannequin head to toe, then add the whole outfit to your bag.", "ជ្រើសរើសសម្លៀកបំពាក់ពីក្បាលដល់ចុងជើង ហើយដាក់ឈុតទាំងមូលចូលកន្ត្រក។")));
const sw = el("div", "ofg");
["Women", "Men"].forEach(g => { const b = el("button", "ofgbtn", outT(g, g === "Men" ? "បុរស" : "នារី")); b.type = "button"; b.dataset.g = g; b.onclick = () => { outState.g = g; outSave(); paint(); }; sw.appendChild(b); });
head.append(ht, sw);
const body = el("div", "ofbody");
const stage = el("div", "ofstage");
const list = el("div", "oflist");
body.append(stage, list);
sec.append(head, body);

function chosen(){ const m = outState.pick[outState.g] || (outState.pick[outState.g] = {}); return m; }
function chosenProduct(k){ const id = chosen()[k]; const p = id && product(id); return p && p.inStock !== false && outFits(p, outState.g) ? p : null; }
function sizeKey(k){ return outState.g + ":" + k; }

function paint(){
[...sw.children].forEach(b => b.classList.toggle("on", b.dataset.g === outState.g));
stage.innerHTML = outFigure(outState.g);
const lines = document.createElementNS("http://www.w3.org/2000/svg", "svg");
lines.setAttribute("class", "oflines"); lines.setAttribute("viewBox", "0 0 100 100"); lines.setAttribute("preserveAspectRatio", "none");
stage.appendChild(lines);
OUT_SLOTS.forEach(s => {
const p = chosenProduct(s.k), pos = OUT_POS[s.k], cut = outCut(p);
if (cut){
const on = el("button", "ofon " + s.k); on.type = "button";
Object.assign(on.style, { left: pos.on.x + "%", top: pos.on.y + "%", width: pos.on.w + "%" });
on.setAttribute("aria-label", "Change " + s.label);
const im = el("img"); im.src = cut; im.alt = p.name; on.appendChild(im); on.onclick = () => pick(s);
stage.appendChild(on);
return;
}
const ln = document.createElementNS("http://www.w3.org/2000/svg", "line");
ln.setAttribute("x1", pos.dot.x); ln.setAttribute("y1", pos.dot.y); ln.setAttribute("x2", pos.card.x); ln.setAttribute("y2", pos.card.y);
ln.setAttribute("vector-effect", "non-scaling-stroke"); if (!p) ln.setAttribute("stroke-dasharray", "3 3");
lines.appendChild(ln);
const dot = el("span", "ofdot" + (p ? " has" : "")); Object.assign(dot.style, { left: pos.dot.x + "%", top: pos.dot.y + "%" });
stage.appendChild(dot);
const b = el("button", "ofspot " + s.k + (p ? " has" : "")); b.type = "button";
Object.assign(b.style, { left: pos.card.x + "%", top: pos.card.y + "%" });
b.setAttribute("aria-label", (p ? "Change " : "Choose ") + s.label);
if (p){ const im = el("img"); im.src = photos(p)[0]; im.alt = p.name; im.loading = "lazy"; b.append(im, el("span", "oftag", outT(s.label, s.km))); }
else { b.append(el("span", "ofplus", "+"), el("span", "oflab", outT(s.label, s.km))); }
b.onclick = () => pick(s);
stage.appendChild(b);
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
if (p){ const x = el("button", "ofx", "×"); x.type = "button"; x.setAttribute("aria-label", "Remove"); x.onclick = () => { delete chosen()[s.k]; outSave(); paint(); }; row.appendChild(x); }
list.appendChild(row);
});
const foot = el("div", "offoot");
const tot = el("div", "oftotal");
tot.append(el("span", "", outT("Outfit total", "តម្លៃសរុបឈុត") + (count ? " · " + count + " " + (count === 1 ? "piece" : "pieces") : "")));
const tv = el("b", "", money(total)); if (was > total + .001) tv.appendChild(el("s", "", money(was)));
tot.appendChild(tv);
const add = el("button", "ofadd", outT("Add outfit to bag", "ដាក់ឈុតចូលកន្ត្រក")); add.type = "button"; add.disabled = !count;
add.onclick = addOutfit;
foot.append(tot, add);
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
const img = stage.querySelector(".ofspot." + x.s.k + " img");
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
