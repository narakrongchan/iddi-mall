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
if (s.address){ const ad = el("a", "storeline storelink", "📍 " + s.address); ad.href = s.map || storeLink(s); ad.target = "_blank"; ad.rel = "noopener"; txt.appendChild(ad); }
if (s.hours) txt.appendChild(el("div", "storeline", "🕘 " + s.hours));
if (s.phone){
const digits = String(s.phone).replace(/\D/g, "");
const intl = digits.startsWith("855") ? digits : "855" + digits.replace(/^0/, "");
const tg = s.telegram ? "https://t.me/" + String(s.telegram).replace(/^@/, "") : "https://t.me/+" + intl;
const ph = el("a", "storetg"); ph.href = tg; ph.target = "_blank"; ph.rel = "noopener"; ph.setAttribute("aria-label", "Chat with " + s.name + " on Telegram");
ph.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/></svg>';
ph.appendChild(el("span", "", s.phone));
ph.onclick = e => { if (window.Telegram && Telegram.WebApp && Telegram.WebApp.openTelegramLink){ e.preventDefault(); Telegram.WebApp.openTelegramLink(tg); } };
txt.appendChild(ph);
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
