// Season Sale row (Garmin style): a red promotion poster first, then the sale products as
// white cards with a red "Save $X" / "Just $Y" pill, big name and short description.
// Sits right under Hot Deals. Poster text comes from products.json "promo".
function saleRow(){
const p = shop.promo || {};
if (p.until && new Date(p.until + "T23:59:59") < new Date()) return null;
const live = shop.products.filter(x => x.inStock !== false && x.price > 0 && onSale(x) && (typeof genderOk !== "function" || genderOk(x)));
const off = x => (x.price - x.discountPrice) / x.price;
const list = live.sort((a, b) => off(b) - off(a)).slice(0, 12);
if (!list.length && !(p.title || p.text)) return null;
const sec = el("section", "srow");
const head = el("div", "srowhead");
head.appendChild(el("h2", "srowtitle", p.rowTitle || "Season Sale"));
const nav = el("div", "srownav");
const row = el("div", "srowtrack");
for (const [t, d] of [["‹", -1], ["›", 1]]){
const a = el("button", "srowarrow", t); a.type = "button"; a.setAttribute("aria-label", d < 0 ? "Previous" : "Next");
a.onclick = () => row.scrollBy({ left: d * row.clientWidth * 0.8, behavior: "smooth" });
nav.appendChild(a);
}
head.appendChild(nav); sec.appendChild(head);

// 1. Promotion poster
const saleM = typeof menuData === "function" && typeof openMenuView === "function" ? (menuData().find(m => m.key === "sale") || {}).all : null;
const go = (p.category === "Sale" && saleM) ? () => openMenuView(saleM) : posterTarget(p) || (() => { if (typeof pickCat === "function") pickCat(SALE); window.scrollTo({ top: 0, behavior: "smooth" }); });
const post = el("a", "spromo"); post.href = "#"; post.onclick = e => { e.preventDefault(); go(); };
if (p.photo){ const im = el("img", "spromoimg"); im.src = p.photo; im.alt = ""; im.loading = "lazy"; im.onerror = () => im.remove(); post.appendChild(im); }
const art = el("div", "spromoart"); art.setAttribute("aria-hidden", "true");
for (let i = 0; i < 6; i++){ const s = el("span", "spk spk" + i, i % 2 ? "✦" : "%"); art.appendChild(s); }
post.appendChild(art);
const tx = el("div", "spromotxt");
tx.appendChild(el("div", "spromokick", p.badge || "Sale"));
tx.appendChild(el("div", "spromoname", (p.title || "Season Sale") + "!"));
if (p.text) tx.appendChild(el("div", "spromosub", p.text));
tx.appendChild(el("span", "spromobtn", (p.button || "Shop").toUpperCase()));
post.appendChild(tx);
row.appendChild(post);

// 2+. Sale products
list.forEach(x => {
const c = el("a", "sitem"); c.href = "#"; c.onclick = e => { e.preventDefault(); openProduct(x.id); };
const save = x.price - x.discountPrice;
c.appendChild(el("span", "spill", off(x) >= 0.2 ? "Save " + money(save) : "Just " + money(x.discountPrice)));
const pic = el("div", "sitempic");
const src = photos(x)[0];
if (src){ const im = el("img"); im.src = src; im.alt = x.name; im.loading = "lazy"; im.onerror = () => { im.remove(); pic.textContent = x.emoji || "•"; }; pic.appendChild(im); }
else pic.textContent = x.emoji || "•";
c.appendChild(pic);
c.appendChild(el("div", "sitemname", x.name));
if (x.description){ const d = String(x.description).replace(/\s+/g, " ").trim(); c.appendChild(el("div", "sitemdesc", d.length > 120 ? d.slice(0, 117) + "…" : d)); }
const pr = el("div", "sitemprice");
pr.append(el("span", "sitemnow", money(x.discountPrice)), el("s", "sitemwas", money(x.price)));
c.appendChild(pr);
row.appendChild(c);
});
sec.appendChild(row);
// Cards rise in one after another when the row scrolls into view.
[...row.children].forEach((n, i) => n.style.setProperty("--i", i));
if ("IntersectionObserver" in window){
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ sec.classList.add("in"); io.disconnect(); } }), { threshold: 0.15 });
io.observe(sec);
} else sec.classList.add("in");
return sec;
}
const baseGrid18 = renderGrid;
renderGrid = function(){
baseGrid18();
const grid = $("grid");
if (!grid.classList.contains("home")) return;
grid.querySelectorAll(".promo").forEach(n => n.remove());
const sr = saleRow(); if (!sr) return;
const deals = grid.querySelector(".shelf.deals");
if (deals) deals.after(sr); else grid.insertBefore(sr, grid.firstChild);
};
