// Colours: each colour of a style is its own product (own photos, sizes, stock, price),
// linked by products.json "style". The product page shows the colours as photo swatches
// (like underarmour.com); cards show the subtitle and "N Colours".
const colorsOf = p => p && p.style ? shop.products.filter(x => x.style === p.style) : [];
const baseSubtitle19 = typeof subtitleOf === "function" ? subtitleOf : null;
subtitleOf = function(p){ return p.subtitle || (baseSubtitle19 ? baseSubtitle19(p) : ""); };

const baseCard19 = cardFor;
cardFor = function(p){
const c = baseCard19(p);
const nm = c.querySelector(".info .name");
if (nm){
if (p.subtitle) nm.after(el("div", "cardsub", p.subtitle));
const n = colorsOf(p).length;
if (n > 1) (c.querySelector(".cardsub") || nm).after(el("div", "cardcolors", n + " Colours"));
}
return c;
};

const baseProduct19 = renderProduct;
renderProduct = function(){
baseProduct19();
const p = product(current); if (!p) return;
const box = $("product");
const info = box.querySelector(".pdpinfo"); if (!info) return;
const sub = info.querySelector(".pdpsub"); if (sub && p.subtitle) sub.textContent = p.subtitle;
const list = colorsOf(p);
if (!p.colorName && list.length < 2) return;
const g = el("div", "pdpcolors");
const lab = el("div", "pdpoptlabel");
lab.appendChild(el("span", "", "Colour"));
lab.appendChild(el("span", "pdpchosen", [p.colorName, p.colorCode].filter(Boolean).join(" - ")));
g.appendChild(lab);
if (list.length > 1){
const row = el("div", "pdpswatches");
for (const x of list){
const b = el("button", "pdpswatch" + (x.inStock === false ? " out" : "")); b.type = "button";
b.setAttribute("aria-pressed", String(x.id === p.id));
b.setAttribute("aria-label", x.colorName || x.name); b.title = x.colorName || "";
const src = photos(x)[0];
if (src){ const im = el("img"); im.src = src; im.alt = ""; im.loading = "lazy"; im.onerror = () => { im.remove(); b.textContent = x.emoji || "•"; }; b.appendChild(im); }
else b.textContent = x.emoji || "•";
if (x.id !== p.id) b.onclick = () => openProduct(x.id);
row.appendChild(b);
}
g.appendChild(row);
}
const at = info.querySelector(".pdpopt") || info.querySelector(".err") || info.querySelector(".pdpstock") || info.querySelector(".pdpbuy");
if (at) info.insertBefore(g, at); else info.appendChild(g);
};
