// Home page: no category rows under Trending; "Our Shop Locations" row of tall photo/video cards.
// Stores come from products.json "stores": [{ name, address, hours, phone, map, photo, video }].
function storeList(){ return (shop.stores || []).filter(s => s && s.name); }
function storeLink(s){
if (s.map) return s.map;
if (s.address) return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(s.name + ", " + s.address);
const tg = (shop.company || {}).telegram; return tg ? "https://t.me/" + tg : "";
}
function storesBlock(){
const list = storeList(); if (!list.length) return null;
const sec = el("section", "stores");
const head = el("div", "storehead");
head.appendChild(el("h2", "storetitle", shop.storesTitle || "Our Shop Locations"));
const nav = el("div", "storenav");
const row = el("div", "storerow");
for (const [t, d] of [["‹", -1], ["›", 1]]){
const a = el("button", "storearrow", t); a.type = "button"; a.setAttribute("aria-label", d < 0 ? "Previous" : "Next");
a.onclick = () => row.scrollBy({ left: d * row.clientWidth * 0.9, behavior: "smooth" });
nav.appendChild(a);
}
head.appendChild(nav); sec.appendChild(head);
for (const s of list){
const card = el("div", "store");
if (s.video){
const v = el("video", "storemedia"); v.src = s.video; v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true;
v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); if (s.photo) v.poster = s.photo;
card.appendChild(v);
} else if (s.photo){ const im = el("img", "storemedia"); im.src = s.photo; im.alt = ""; im.loading = "lazy"; im.onerror = () => im.remove(); card.appendChild(im); }
const txt = el("div", "storetxt");
if (s.city) txt.appendChild(el("div", "storecity", s.city));
txt.appendChild(el("div", "storename", s.name));
if (s.address) txt.appendChild(el("div", "storeline", "📍 " + s.address));
if (s.hours) txt.appendChild(el("div", "storeline", "🕘 " + s.hours));
if (s.phone) txt.appendChild(el("div", "storeline", "📞 " + s.phone));
const href = storeLink(s);
if (href){
const a = el("a", "storebtn", s.address || s.map ? "Get Directions" : "Ask for Directions");
a.href = href; a.target = "_blank"; a.rel = "noopener";
a.onclick = e => { if (window.Telegram && Telegram.WebApp && Telegram.WebApp.openLink && !href.startsWith("https://t.me/")){ e.preventDefault(); Telegram.WebApp.openLink(href); } };
txt.appendChild(a);
}
card.appendChild(txt);
row.appendChild(card);
}
sec.appendChild(row);
return sec;
}
const baseGrid16 = renderGrid;
renderGrid = function(){
baseGrid16();
const grid = $("grid");
if (!grid.classList.contains("home")) return;
grid.querySelectorAll(".shelf:not(.deals)").forEach(n => n.remove());
const st = storesBlock();
if (st){
const after = grid.querySelector(".posters") || grid.querySelector(".promo");
if (after) after.after(st); else grid.insertBefore(st, grid.querySelector(".reviews") || grid.querySelector(".browseall"));
}
};
