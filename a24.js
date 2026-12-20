// "Try the Look" on the home page: styled looks (a model photo with pins, or the
// pieces laid out together when there is no photo). Customers tap a pin or a piece,
// pick sizes and add one piece or the whole look to the bag.
// Data: products.json looks[] = { title, photo?, pieces: [{ product, x?, y? }] },
// looksTitle, looksText (edited in the admin "Home page" tab).
const LOOK_SLOTS = {
1: [{ x: 50, y: 50, w: 62 }],
2: [{ x: 31, y: 46, w: 48 }, { x: 70, y: 62, w: 42 }],
3: [{ x: 30, y: 40, w: 44 }, { x: 72, y: 32, w: 34 }, { x: 66, y: 76, w: 36 }],
4: [{ x: 29, y: 38, w: 40 }, { x: 72, y: 27, w: 30 }, { x: 71, y: 70, w: 33 }, { x: 30, y: 81, w: 25 }],
5: [{ x: 28, y: 36, w: 36 }, { x: 70, y: 24, w: 27 }, { x: 74, y: 62, w: 28 }, { x: 28, y: 80, w: 24 }, { x: 50, y: 64, w: 20 }],
6: [{ x: 27, y: 34, w: 34 }, { x: 69, y: 22, w: 26 }, { x: 76, y: 56, w: 24 }, { x: 25, y: 80, w: 22 }, { x: 52, y: 66, w: 20 }, { x: 76, y: 86, w: 20 }]
};
const lookPad = n => String(n).padStart(2, "0");
// Kept between home page re-draws (language switch, filters) so choices aren't lost.
const lookState = { idx: 0, sizes: {}, touched: false };
function lookList(){
return (shop.looks || []).map(l => {
// Only sale pieces show (so every look is a deal), unless looksSaleOnly is false.
const saleOnly = shop.looksSaleOnly !== false;
const pieces = (l.pieces || []).map(x => ({ ...x, p: product(x.product) }))
.filter(x => x.p && x.p.inStock !== false && x.p.price > 0 && (!saleOnly || onSale(x.p)) && (l.photo || photos(x.p)[0]));
// A model photo only makes sense if one of the pieces left has a pin on it; otherwise lay out the pieces.
const photo = l.photo && pieces.some(x => x.x >= 0 && x.y >= 0) ? l.photo : "";
return { ...l, photo, pieces: photo ? pieces : pieces.filter(x => photos(x.p)[0]) };
}).filter(l => l.pieces.length && (l.photo || l.pieces.length));
}
function flyToBag(from){
const bag = $("hCart"); if (!from || !bag) return;
const a = from.getBoundingClientRect(), b = bag.getBoundingClientRect();
if (!a.width || !b.width) return;
const f = from.cloneNode(true); f.className = "lkfly";
Object.assign(f.style, { left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height + "px" });
document.body.appendChild(f);
const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
const anim = f.animate([
{ transform: "translate(0,0) scale(1)", opacity: 1 },
{ transform: `translate(${dx * .5}px,${dy - 80}px) scale(.55)`, opacity: 1, offset: .55 },
{ transform: `translate(${dx}px,${dy}px) scale(.12)`, opacity: .2 }
], { duration: 750, easing: "cubic-bezier(.5,0,.3,1)" });
anim.onfinish = () => { f.remove(); bag.classList.remove("lkbump"); void bag.offsetWidth; bag.classList.add("lkbump"); };
}
function looksBlock(){
const looks = lookList();
if (!looks.length) return null;
const sec = el("section", "looks");
const head = el("div", "lkhead");
const ht = el("div", "lkht");
ht.appendChild(el("h2", "lktitle", shop.looksTitle || "Try the Look"));
ht.appendChild(el("p", "lksub", shop.looksText || "Sale pieces styled together. Get the whole set for less."));
head.appendChild(ht);
sec.appendChild(head);

const body = el("div", "lkbody");
const stageWrap = el("div", "lkstagewrap");
const stage = el("div", "lkstage");
const cursor = el("div", "lkcursor", "View"); cursor.setAttribute("aria-hidden", "true");
stage.appendChild(cursor);
stageWrap.appendChild(stage);

// Timeline 01 02 03 … under the stage, with play/pause and arrows.
const bar = el("div", "lkbar");
const segs = el("div", "lksegs");
const play = el("button", "lkplay"); play.type = "button";
const prev = el("button", "lkarrow", "←"); prev.type = "button"; prev.setAttribute("aria-label", "Previous look");
const next = el("button", "lkarrow", "→"); next.type = "button"; next.setAttribute("aria-label", "Next look");
const ctr = el("div", "lkctrl"); ctr.append(play, prev, next);
bar.append(segs, ctr);
stageWrap.appendChild(bar);

const panel = el("aside", "lkpanel");
body.append(stageWrap, panel);
sec.appendChild(body);

const st = lookState; let idx = Math.min(st.idx, looks.length - 1), chosenSizes = st.sizes, playing = !st.touched, touched = false, timer = 0, visible = false;
const PLAY_MS = 7000;
looks.forEach((l, i) => {
const s = el("button", "lkseg"); s.type = "button";
s.appendChild(el("span", "lksegfill"));
const lab = el("span", "lkseglab"); lab.append(el("span", "lksegn", lookPad(i + 1)), el("span", "lksegt", l.title || ""));
s.appendChild(lab);
s.setAttribute("aria-label", "Look " + (i + 1) + (l.title ? ": " + l.title : ""));
s.onclick = () => { stopAuto(); show(i); };
segs.appendChild(s);
});
if (looks.length < 2){ bar.classList.add("one"); }

function setPlayIcon(){
play.innerHTML = playing
? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h3v14H8zM13 5h3v14h-3z" fill="currentColor"/></svg>'
: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg>';
play.setAttribute("aria-label", playing ? "Pause" : "Play");
sec.classList.toggle("paused", !playing);
}
function arm(){
clearTimeout(timer);
[...segs.children].forEach((s, i) => { const f = s.firstChild; f.style.transition = "none"; f.style.width = i < idx ? "100%" : "0"; });
if (!playing || !visible || looks.length < 2) return;
const f = segs.children[idx].firstChild; void f.offsetWidth;
f.style.transition = "width " + PLAY_MS + "ms linear"; f.style.width = "100%";
timer = setTimeout(() => show((idx + 1) % looks.length, 1), PLAY_MS);
}
function stopAuto(){ touched = st.touched = true; playing = false; setPlayIcon(); arm(); }
play.onclick = () => { playing = !playing; touched = !playing; setPlayIcon(); arm(); };
prev.onclick = () => { stopAuto(); show((idx - 1 + looks.length) % looks.length, -1); };
next.onclick = () => { stopAuto(); show((idx + 1) % looks.length, 1); };

function focusPiece(i, scroll){
stage.querySelectorAll(".lkpin,.lkpiece").forEach(x => x.classList.toggle("on", +x.dataset.i === i));
panel.querySelectorAll(".lkitem").forEach(x => x.classList.toggle("on", +x.dataset.i === i));
const it = panel.querySelector('.lkitem[data-i="' + i + '"]');
if (it && scroll){
const list = it.parentElement;
if (list.scrollWidth > list.clientWidth + 4) list.scrollTo({ left: it.offsetLeft - 16, behavior: "smooth" });
else if (list.scrollHeight > list.clientHeight + 4) list.scrollTo({ top: it.offsetTop - list.offsetTop - 8, behavior: "smooth" });
it.classList.remove("flash"); void it.offsetWidth; it.classList.add("flash");
}
}

function paintStage(l, dir){
const old = stage.querySelector(".lkscene");
const scene = el("div", "lkscene" + (l.photo ? " photo" : " flat"));
if (l.photo){
const fr = el("div", "lkframe");
const im = el("img", "lkphoto"); im.src = l.photo; im.alt = l.title || ""; im.decoding = "async";
fr.appendChild(im);
l.pieces.forEach((x, i) => {
if (!(x.x >= 0 && x.y >= 0)) return;
const pin = el("button", "lkpin"); pin.type = "button"; pin.dataset.i = i;
pin.style.left = x.x + "%"; pin.style.top = x.y + "%";
pin.setAttribute("aria-label", x.p.name);
pin.appendChild(el("span", "lkpinn", String(i + 1)));
const tip = el("span", "lktip"); tip.append(el("b", "", x.p.name), el("span", "", money(unitPrice(x.p))));
pin.appendChild(tip);
pin.onclick = e => { e.stopPropagation(); stopAuto(); focusPiece(i, true); };
fr.appendChild(pin);
});
scene.appendChild(fr);
} else {
const slots = LOOK_SLOTS[Math.min(6, l.pieces.length)];
l.pieces.slice(0, 6).forEach((x, i) => {
const s = slots[i];
const pc = el("button", "lkpiece"); pc.type = "button"; pc.dataset.i = i;
pc.style.left = s.x + "%"; pc.style.top = s.y + "%"; pc.style.width = s.w + "%";
pc.style.setProperty("--r", ((i % 2 ? 1 : -1) * (2 + (i * 7) % 5)) + "deg");
pc.style.setProperty("--d", (i * 70) + "ms");
pc.setAttribute("aria-label", x.p.name);
const im = el("img"); im.src = photos(x.p)[0]; im.alt = ""; im.decoding = "async"; im.onerror = () => pc.remove();
pc.appendChild(im);
pc.onclick = () => { stopAuto(); focusPiece(i, true); };
scene.appendChild(pc);
});
}
const saveAmt = l.pieces.reduce((s, x) => s + x.p.price - unitPrice(x.p), 0);
if (saveAmt > 0.004){ const tag = el("div", "lkstick"); tag.append(el("span", "", "Set price"), el("b", "", "Save " + money(saveAmt))); scene.appendChild(tag); }
scene.querySelectorAll(".lkpin,.lkpiece").forEach(n => { if (onSale(l.pieces[+n.dataset.i].p)) n.classList.add("sale"); });
scene.classList.add(dir < 0 ? "from-l" : "from-r");
stage.appendChild(scene);
void scene.offsetWidth; // commit the start position so the slide-in animates
scene.classList.remove("from-l", "from-r");
if (old){ old.classList.add(dir < 0 ? "to-r" : "to-l"); setTimeout(() => old.remove(), 650); }
}

// A piece shows "Added" while it is in the bag.
const lookInBag = (l, i) => qtyOf(l.pieces[i].p.id) > 0;
function sizeList(p){ return (p.options && Array.isArray(p.options.Size)) ? p.options.Size : []; }
function paintPanel(l){
panel.textContent = "";
const top = el("div", "lkptop");
const k = el("div", "lkkick"); k.append(el("span", "", "Look"), document.createTextNode(" " + lookPad(idx + 1) + " / " + lookPad(looks.length)));
const nm = el("div", "lkpname", l.title || "");
const cnt = el("div", "lkcount"); cnt.append(document.createTextNode(l.pieces.length + " "), el("span", "", l.pieces.length === 1 ? "piece" : "pieces"));
const tl = el("div", "lkptl"); tl.append(k, nm);
top.append(tl, cnt);
panel.appendChild(top);
// Set price: what the whole look costs, with the saving when pieces are on sale.
const full = l.pieces.reduce((s, x) => s + x.p.price, 0), total = l.pieces.reduce((s, x) => s + unitPrice(x.p), 0);
const setRow = el("div", "lkset" + (full - total > 0.004 ? " save" : ""));
setRow.appendChild(el("span", "lksetl", "Set price"));
const sp = el("span", "lksetp");
if (full - total > 0.004) sp.appendChild(el("s", "", money(full)));
sp.appendChild(el("b", "", money(total)));
setRow.appendChild(sp);
if (full - total > 0.004){ const sv = el("span", "lksave"); sv.append(el("span", "", "Save"), document.createTextNode(" " + money(full - total))); setRow.appendChild(sv); }
panel.appendChild(setRow);
panel.appendChild(el("div", "lkin", "In this look"));
const list = el("div", "lklist");
l.pieces.forEach((x, i) => {
const p = x.p, key = idx + ":" + i;
const it = el("div", "lkitem"); it.dataset.i = i;
const pic = el("button", "lkthumb"); pic.type = "button"; pic.setAttribute("aria-label", p.name);
const src = photos(p)[0];
if (src){ const im = el("img"); im.src = src; im.alt = ""; im.loading = "lazy"; im.onerror = () => im.remove(); pic.appendChild(im); }
pic.onclick = () => openProduct(p.id);
if (onSale(p)) pic.appendChild(el("span", "lksale", "Sale"));
const info = el("div", "lkinfo");
const n = el("button", "lkname", p.name); n.type = "button"; n.onclick = () => openProduct(p.id);
info.appendChild(n);
const sub = [p.subtitle, p.colorName].filter(Boolean)[0];
if (sub) info.appendChild(el("div", "lkmeta", sub));
info.appendChild(priceTag(p));
const sizes = sizeList(p);
const sz = el("div", "lksizes");
if (sizes.length){
sizes.forEach(v => {
const b = el("button", "lksz" + (chosenSizes[key] === v ? " on" : ""), v); b.type = "button";
b.onclick = () => { chosenSizes[key] = v; sz.querySelectorAll(".lksz").forEach(y => y.classList.toggle("on", y === b)); it.classList.remove("need"); stopAuto(); };
sz.appendChild(b);
});
info.appendChild(sz);
}
info.appendChild(el("div", "lkneed", "Choose a size"));
const add = el("button", "lkadd"); add.type = "button";
const setAdd = () => { add.textContent = ""; if (lookInBag(l, i)){ add.classList.add("done"); add.append(el("span", "", "✓ "), el("span", "", "Added")); } else { add.classList.remove("done"); add.append(el("span", "", "Add"), el("span", "", " +")); } };
setAdd();
add.onclick = () => { stopAuto(); if (addPiece(l, i, pic)){ setAdd(); afterAdd(p, i); } };
info.appendChild(add);
it.append(pic, info);
it.onmouseenter = () => focusPiece(i, false);
list.appendChild(it);
});
panel.appendChild(list);
const all = el("button", "lkall"); all.type = "button";
const allDone = l.pieces.every((x, i) => lookInBag(l, i));
if (allDone){ all.classList.add("done"); all.append(el("span", "", "✓ "), el("span", "", "Full look added")); }
else { const ap = el("span", "lkallp"); if (full - total > 0.004) ap.appendChild(el("s", "", money(full))); ap.appendChild(document.createTextNode(money(total))); all.append(el("span", "", "Add the full look"), ap); }
all.onclick = () => addAll(l);
panel.appendChild(all);
const note = el("div", "lknote");
if (allDone){
note.append(el("span", "", "All " + l.pieces.length + " pieces added."), document.createTextNode(" "));
const vb = el("button", "lkview", "View bag"); vb.type = "button"; vb.onclick = () => goCheckout(); note.appendChild(vb);
}
panel.appendChild(note);
}
function addPiece(l, i, from){
const x = l.pieces[i], key = idx + ":" + i, sizes = sizeList(x.p);
const it = panel.querySelector('.lkitem[data-i="' + i + '"]');
if (sizes.length && !chosenSizes[key]){
if (it){ it.classList.remove("need"); void it.offsetWidth; it.classList.add("need"); }
focusPiece(i, true);
return false;
}
const opts = sizes.length ? { Size: chosenSizes[key] } : {};
if (addToCart(x.p.id, opts, 1) === false) return false;
// Update the bag badge without re-drawing the home page (keeps the chosen look and sizes).
if (typeof updateBadges === "function") updateBadges(); else refresh();
if (typeof mainButton === "function") mainButton();
if (from) flyToBag(from.querySelector("img") || from);
return true;
}
function afterAdd(p, i){
try { tg && tg.HapticFeedback.notificationOccurred("success"); } catch {}
const l = looks[idx], key = idx + ":" + i;
if (typeof showAdded === "function") showAdded(p, { Size: chosenSizes[key] }, 1);
if (l.pieces.every((x, j) => lookInBag(l, j))) paintPanel(l);
}
function addAll(l){
stopAuto();
const missing = l.pieces.map((x, i) => i).filter(i => !lookInBag(l, i) && sizeList(l.pieces[i].p).length && !chosenSizes[idx + ":" + i]);
if (missing.length){
missing.forEach(i => { const it = panel.querySelector('.lkitem[data-i="' + i + '"]'); if (it){ it.classList.remove("need"); void it.offsetWidth; it.classList.add("need"); } });
focusPiece(missing[0], true);
toast(missing.length === 1 ? "Choose a size first" : "Choose a size for each piece first");
return;
}
let n = 0;
l.pieces.forEach((x, i) => {
if (lookInBag(l, i)) return;
const it = panel.querySelector('.lkitem[data-i="' + i + '"] .lkthumb');
setTimeout(() => it && flyToBag(it.querySelector("img") || it), n * 120);
if (addPiece(l, i, null)) n++;
});
try { tg && tg.HapticFeedback.notificationOccurred("success"); } catch {}
paintPanel(l);
if (n) toast(n + (n === 1 ? " piece" : " pieces") + " added · View bag ›", goCheckout);
}
function show(i, dir){
const first = !stage.querySelector(".lkscene");
const d = first ? 0 : dir || (i > idx ? 1 : -1);
idx = st.idx = i;
const l = looks[i];
paintStage(l, d);
paintPanel(l);
[...segs.children].forEach((s, j) => s.classList.toggle("on", j === i));
arm();
}

// Desktop "View" cursor that follows the mouse over pins and pieces.
stage.addEventListener("mousemove", e => {
const t = e.target.closest(".lkpin,.lkpiece");
const r = stage.getBoundingClientRect();
cursor.style.transform = "translate(" + (e.clientX - r.left) + "px," + (e.clientY - r.top) + "px)";
cursor.classList.toggle("show", !!t && !t.classList.contains("lkpin"));
if (t) focusPiece(+t.dataset.i, false);
});
stage.addEventListener("mouseleave", () => cursor.classList.remove("show"));
// Swipe between looks on phones.
let sx = 0, sy = 0;
stage.addEventListener("touchstart", e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
stage.addEventListener("touchend", e => {
const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4 && looks.length > 1){ stopAuto(); show((idx + (dx < 0 ? 1 : looks.length - 1)) % looks.length, dx < 0 ? 1 : -1); }
}, { passive: true });
sec.addEventListener("focusin", e => { if (e.target.closest(".lkpanel")) { if (playing && !touched) stopAuto(); } });

// Keep the whole look (photo + timeline) on screen under the sticky shop header.
const fit = () => {
const top = $("top"), h = top && getComputedStyle(top).position === "sticky" ? top.getBoundingClientRect().height : 0;
sec.style.setProperty("--lkfit", Math.max(300, Math.round(window.innerHeight - h - 104)) + "px");
};
fit(); addEventListener("resize", fit);
setPlayIcon();
show(idx, 0);
if ("IntersectionObserver" in window){
const io = new IntersectionObserver(es => es.forEach(e => {
visible = e.isIntersecting && e.intersectionRatio > .35;
sec.classList.toggle("in", e.isIntersecting || sec.classList.contains("in"));
if (!sec.isConnected){ io.disconnect(); clearTimeout(timer); return; }
arm();
}), { threshold: [0, .35, .6] });
io.observe(sec);
} else { visible = true; sec.classList.add("in"); arm(); }
return sec;
}

const baseGrid24 = renderGrid;
renderGrid = function(){
baseGrid24();
const grid = $("grid");
if (!grid || !grid.classList.contains("home") || grid.querySelector(".looks")) return;
const s = looksBlock(); if (!s) return;
const na = grid.querySelector(".nawrap");
const before = na ? na.nextSibling : (grid.querySelector(".posters") || grid.querySelector(".browseall"));
if (before) grid.insertBefore(s, before); else grid.appendChild(s);
};
