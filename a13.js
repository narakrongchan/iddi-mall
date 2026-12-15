// Home page extras: running message banner, member (Telegram log-in) button,
// Best Sellers, New Arrivals, a Promotion block and a customer Reviews section.
// Everything is set in products.json (ticker, promo, reviews, bot) and per product
// (bestSeller, isNew), and can be changed in the admin page.
let homeExtrasDone = false;

// ---------- Running banner ----------
function renderTicker(){
const msgs = (shop.ticker || []).map(s => String(s || "").trim()).filter(Boolean);
if (!msgs.length || document.querySelector(".ticker")) return;
const bar = el("div", "ticker"); bar.setAttribute("role", "marquee"); bar.setAttribute("aria-label", msgs.join(" · "));
const track = el("div", "tktrack");
// The list is written twice so the loop joins up without a gap.
for (let copy = 0; copy < 2; copy++){
const half = el("div", "tkhalf"); if (copy) half.setAttribute("aria-hidden", "true");
// Repeat short lists so one half is always wider than the screen.
const reps = Math.max(1, Math.ceil(8 / msgs.length));
for (let r = 0; r < reps; r++) for (const m of msgs){ half.append(el("span", "tkmsg", m), el("span", "tksep", "|")); }
track.appendChild(half);
}
bar.appendChild(track);
const head = $("top");
head.insertBefore(bar, head.firstChild);
document.body.classList.add("hasticker");
// Speed: about 60 px a second, whatever the length.
requestAnimationFrame(() => { const w = track.firstChild.offsetWidth || 800; track.style.animationDuration = Math.round(w / 60) + "s"; });
}

// ---------- Member button ----------
const botName = () => String(shop.bot || "").replace(/^@/, "").replace(/^https?:\/\/t\.me\//, "");
function memberUser(){ return inTelegram && tg.initDataUnsafe && tg.initDataUnsafe.user || null; }
function renderMember(){
if ($("memberBtn")) return;
const u = memberUser();
const b = el("button", "memberbtn"); b.id = "memberBtn"; b.type = "button";
const av = el("span", "mavatar");
if (u){
const name = [u.first_name, u.last_name].filter(Boolean).join(" ");
av.textContent = (u.first_name || "?").trim().slice(0, 1).toUpperCase();
if (u.photo_url){ const img = el("img"); img.src = u.photo_url; img.alt = ""; img.onerror = () => img.remove(); av.appendChild(img); }
b.setAttribute("aria-label", "Member: " + name);
b.append(av);
b.onclick = () => openMember(u);
} else {
av.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4.2" fill="currentColor"/><path d="M3.5 21c.8-4.4 4.2-7 8.5-7s7.7 2.6 8.5 7z" fill="currentColor"/></svg>';
b.append(av, el("span", "mlabel2", "Log In"));
b.setAttribute("aria-label", "Log in as member");
b.onclick = () => openMember(null);
}
document.body.appendChild(b);
placeMember();
window.addEventListener("resize", placeMember);
// The language switch is built a moment later on some phones.
setTimeout(placeMember, 300); setTimeout(placeMember, 1200);
}
function placeMember(){
const b = $("memberBtn"); if (!b || b.closest(".hbar")) return;
const sw = $("langBtn");
const right = sw ? sw.getBoundingClientRect().width + 16 : 10;
b.style.right = right + "px";
// Keep the shop name clear of the two buttons; the running banner still spans the full width.
const pad = right + b.getBoundingClientRect().width + 6;
$("top").style.paddingRight = pad + "px";
const tk = document.querySelector(".ticker"); if (tk) tk.style.marginRight = -pad + "px";
}
function openMember(u){
const old = $("memberModal"); if (old) old.remove();
const m = el("div", "modal"); m.id = "memberModal";
const sh = el("div", "sheet msheet"); sh.setAttribute("role", "dialog"); sh.setAttribute("aria-modal", "true");
const head = el("div", "mhead"); head.appendChild(el("strong", "", u ? "My account" : "Log In"));
const x = el("button", "mclose", "✕"); x.type = "button"; x.setAttribute("aria-label", "Close"); x.onclick = () => m.remove();
head.appendChild(x); sh.appendChild(head);
const body = el("div", "mbody");
if (u){
const top = el("div", "mtop");
const av = el("span", "mavatar big", (u.first_name || "?").slice(0, 1).toUpperCase());
if (u.photo_url){ const img = el("img"); img.src = u.photo_url; img.alt = ""; img.onerror = () => img.remove(); av.appendChild(img); }
const who = el("div", "mwho");
who.appendChild(el("div", "mname", [u.first_name, u.last_name].filter(Boolean).join(" ")));
if (u.username) who.appendChild(el("div", "muser", "@" + u.username));
who.appendChild(el("div", "mbadge", "★ " + (shop.shopName || "") + " member"));
top.append(av, who); body.appendChild(top);
body.appendChild(el("p", "mnote", "You're logged in with your Telegram account. Your name fills in at checkout, and order updates come to you in this chat."));
} else {
body.appendChild(el("p", "mnote", "Members log in with Telegram. Open the shop in our Telegram bot and you're logged in automatically: no password needed."));
if (botName()){
const go = el("button", "fmain", "Log in with Telegram"); go.type = "button";
go.onclick = () => openUrl("https://t.me/" + botName());
body.appendChild(go);
}
}
sh.appendChild(body); m.appendChild(sh);
m.onclick = e => { if (e.target === m) m.remove(); };
document.body.appendChild(m);
x.focus();
}

// ---------- Promotion ----------
function posterList(){
const today = new Date();
const live = x => x && (x.title || x.kicker) && !(x.until && new Date(x.until + "T23:59:59") < today);
if (Array.isArray(shop.posters)) return shop.posters.filter(live);
const p = shop.promo; // older single promotion block
return p && live({ kicker: p.badge, title: p.title }) ? [{ kicker: p.badge, title: p.title, button: p.button, photo: p.photo, category: p.category, product: p.product, until: p.until }] : [];
}
function posterTarget(p){
if (p.product && product(p.product)) return () => openProduct(p.product);
if (p.category) return () => { pickCat(p.category === "Sale" ? SALE : p.category); window.scrollTo({ top: 0, behavior: "smooth" }); };
return null;
}
function promoBlock(){
const list = posterList(); if (!list.length) return null;
const sec = el("section", "posters");
const head = el("div", "posterhead");
head.appendChild(el("h2", "postertitle", shop.postersTitle || "Trending"));
const nav = el("div", "posternav");
const row = el("div", "posterrow");
for (const [t, d] of [["‹", -1], ["›", 1]]){
const a = el("button", "posterarrow", t); a.type = "button"; a.setAttribute("aria-label", d < 0 ? "Previous" : "Next");
a.onclick = () => row.scrollBy({ left: d * row.clientWidth * 0.9, behavior: "smooth" });
nav.appendChild(a);
}
head.appendChild(nav); sec.appendChild(head);
for (const p of list){
const go = posterTarget(p);
const card = el(go ? "a" : "div", "poster");
if (go){ card.href = "#"; card.onclick = e => { e.preventDefault(); go(); }; }
if (p.photo){ const img = el("img", "posterimg"); img.src = p.photo; img.alt = ""; img.loading = "lazy"; img.onerror = () => img.remove(); card.appendChild(img); }
const txt = el("div", "postertxt");
if (p.kicker) txt.appendChild(el("div", "posterkick", p.kicker));
if (p.title) txt.appendChild(el("div", "postername", p.title));
if (go) txt.appendChild(el("span", "postershop", p.button || "Shop"));
card.appendChild(txt);
row.appendChild(card);
}
sec.appendChild(row);
return sec;
}

// ---------- Season Sale banner (picture or video) ----------
function saleHero(){
const p = shop.promo;
if (!p || !(p.title || p.text)) return null;
if (p.until && new Date(p.until + "T23:59:59") < new Date()) return null;
const sec = el("section", "promo" + (p.photo || p.video ? " hasphoto" : ""));
if (p.video){
const v = el("video", "promophoto");
v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.setAttribute("muted", "");
v.preload = "metadata"; if (p.photo) v.poster = p.photo;
v.src = p.video; v.setAttribute("aria-hidden", "true");
v.onerror = () => { v.remove(); if (p.photo) addPic(); };
sec.appendChild(v);
if (matchMedia("(prefers-reduced-motion: reduce)").matches) v.autoplay = false; else v.play().catch(() => {});
} else if (p.photo) addPic();
function addPic(){ const img = el("img", "promophoto"); img.src = p.photo; img.alt = ""; img.loading = "lazy"; img.onerror = () => img.remove(); sec.insertBefore(img, sec.firstChild); }
const box = el("div", "promobox");
if (p.badge) box.appendChild(el("div", "promobadge", p.badge));
if (p.title) box.appendChild(el("h2", "promotitle", p.title));
if (p.text) box.appendChild(el("p", "promotext", p.text));
const go = posterTarget(p);
if (go){ const b = el("button", "promobtn", p.button || "Shop Now"); b.type = "button"; b.appendChild(el("span", "promodot")); b.onclick = go; box.appendChild(b); }
sec.appendChild(box);
return sec;
}

// ---------- New Arrivals: large cards with a heart, tag line and arrows ----------
const TYPE_LABEL = { Footwear: "Shoes", Apparel: "Clothing", Equipment: "Accessories & Equipment" };
function subtitleOf(p){
const g = p.gender === "Men" ? "Men's" : p.gender === "Women" ? "Women's" : p.gender === "Kids" ? "Kids'" : p.gender === "Unisex" ? "Unisex" : "";
const dup = /^(Men's|Women's)/.test(p.category || "") || (g === "Kids'" && p.category === "Young Athletes");
return [dup ? "" : g, p.category, TYPE_LABEL[p.subcategory] || p.subcategory].filter(Boolean).join(" ");
}
function newArrivals(list){
const sec = el("section", "nawrap");
sec.appendChild(el("h2", "natitle", "New Arrivals"));
const box = el("div", "nabox");
const row = el("div", "narow");
for (const p of list){
const c = el("div", "nacard"); c.setAttribute("role", "button"); c.tabIndex = 0; c.setAttribute("aria-label", "View " + p.name);
c.onclick = () => openProduct(p.id);
c.onkeydown = e => { if (e.key === "Enter"){ e.preventDefault(); openProduct(p.id); } };
const pic = el("div", "napic");
const src = photos(p)[0];
if (src){ const im = el("img"); im.src = src; im.alt = ""; im.loading = "lazy"; im.onerror = () => im.remove(); pic.appendChild(im); } else pic.appendChild(el("span", "naemoji", p.emoji || "•"));
const h = el("button", "naheart"); h.type = "button";
const paint = () => { const on = typeof isSaved === "function" && isSaved(p.id); h.classList.toggle("on", on); h.setAttribute("aria-pressed", String(on)); h.setAttribute("aria-label", on ? "Remove from saved items" : "Save this item"); };
h.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
h.onclick = e => { e.stopPropagation(); if (typeof toggleSaved === "function"){ toggleSaved(p.id); paint(); } };
paint(); pic.appendChild(h);
if (p.inStock === false) pic.appendChild(el("span", "nasold", "Sold out"));
c.appendChild(pic);
const info = el("div", "nainfo");
info.appendChild(el("div", "natag", p.tag || (onSale(p) ? "On sale" : "New")));
info.appendChild(el("div", "naname", p.name));
const sub = subtitleOf(p); if (sub) info.appendChild(el("div", "nasub", sub));
info.appendChild(priceTag(p));
c.appendChild(info);
row.appendChild(c);
}
const arrows = [["‹", -1, "naprev"], ["›", 1, "nanext"]].map(([t, d, cls]) => {
const a = el("button", "naarrow " + cls, t); a.type = "button"; a.setAttribute("aria-label", d < 0 ? "Previous" : "Next");
a.onclick = () => row.scrollBy({ left: d * row.clientWidth * 0.95, behavior: "smooth" });
return a;
});
const dots = el("div", "nadots");
const sync = () => {
const pages = Math.max(1, Math.ceil((row.scrollWidth - 2) / row.clientWidth));
const at = Math.min(pages - 1, Math.round(row.scrollLeft / Math.max(1, row.clientWidth)));
if (dots.childElementCount !== pages){ dots.textContent = ""; for (let i = 0; i < pages; i++) dots.appendChild(el("span", "nadot")); }
[...dots.children].forEach((d, i) => d.classList.toggle("on", i === at));
dots.hidden = pages < 2;
arrows[0].hidden = row.scrollLeft < 4;
arrows[1].hidden = row.scrollLeft + row.clientWidth >= row.scrollWidth - 4;
};
row.addEventListener("scroll", () => requestAnimationFrame(sync), { passive: true });
window.addEventListener("resize", sync);
box.append(row, ...arrows);
sec.append(box, dots);
requestAnimationFrame(sync); setTimeout(sync, 400);
return sec;
}

// ---------- Reviews ----------
function reviewsBlock(){
const list = (shop.reviews || []).filter(r => r && r.text);
if (!list.length) return null;
const sec = el("section", "reviews");
sec.appendChild(el("h2", "revtitle", "What our customers say"));
const rated = list.filter(r => r.rating > 0);
if (rated.length){
const avg = rated.reduce((s, r) => s + Number(r.rating), 0) / rated.length;
sec.appendChild(el("div", "revavg", "★ " + avg.toFixed(1) + " / 5"));
}
const row = el("div", "revrow");
list.forEach((r, i) => {
const c = el("figure", "revcard s" + (i % 3));
if (r.rating > 0) c.appendChild(el("div", "revrate", Number(r.rating).toFixed(1) + " / 5"));
c.appendChild(el("blockquote", "revtext", "“" + r.text + "”"));
c.appendChild(el("figcaption", "revname", r.name || ""));
row.appendChild(c);
});
sec.appendChild(row);
return sec;
}

// ---------- Home page rows ----------
const baseGrid13 = renderGrid;
renderGrid = function(){
baseGrid13();
const grid = $("grid");
if (!grid.classList.contains("home")) return;
const live = shop.products.filter(p => p.inStock !== false && p.price > 0 && genderOk(p));
const best = live.filter(p => p.bestSeller);
let fresh = live.filter(p => p.isNew);
// No product marked "New arrival"? Show the most recently added ones.
if (!fresh.length) fresh = live.slice(-8).reverse();
const deals = grid.querySelector(".shelf.deals");
let at = deals ? deals.nextSibling : grid.firstChild;
const put = node => { if (node) grid.insertBefore(node, at); };
if (best.length) put(shelf("Best Sellers", best.slice(0, 10), best.length, null, "best"));
if (fresh.length) put(newArrivals(fresh.slice(0, 12)));
put(saleHero());
put(promoBlock());
const rv = reviewsBlock();
if (rv) grid.insertBefore(rv, grid.querySelector(".browseall"));
};

const baseChips13 = renderChips;
renderChips = function(){
baseChips13();
if (!homeExtrasDone){ homeExtrasDone = true; renderTicker(); renderMember(); }
};
