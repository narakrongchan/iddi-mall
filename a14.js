// Premium header: one rounded bar with the shop mark, menu links (wide screens),
// the member Log In button, the language switch and a cart counter.
let hbarDone = false;

function goHome(){ showAll = false; cat = "All"; sub = "All"; brand = "All"; const s = $("brandSel"); if (s) s.value = "All"; renderChips(); renderGrid(); window.scrollTo({ top: 0, behavior: "smooth" }); }
function goShelf(cls){
if (view !== "catalog"){ view = "catalog"; refresh(); }
if (!document.querySelector(".shelf." + cls)) goHome();
setTimeout(() => {
const s = document.querySelector(".shelf." + cls); if (!s) return;
const top = s.getBoundingClientRect().top + window.scrollY - ($("top").offsetHeight + 8);
window.scrollTo({ top, behavior: "smooth" });
}, 60);
}

function buildHeaderBar(){
const head = $("top");
let bar = head.querySelector(".titlebar");
if (!bar){ bar = el("div", "titlebar"); $("shopName").before(bar); bar.appendChild($("shopName")); }
bar.classList.add("hbar");
head.classList.add("hbarred");
head.style.paddingRight = "";
const tk = head.querySelector(".ticker"); if (tk) tk.style.marginRight = "";

const h1 = $("shopName");
h1.setAttribute("role", "button"); h1.tabIndex = 0;
h1.onclick = e => { if (e.target.closest(".cinfo")) return; goHome(); };

const nav = el("nav", "hnav"); nav.setAttribute("aria-label", "Shop menu");
const links = [
["All Products", () => { cat = "All"; sub = "All"; brand = "All"; renderChips(); showAll = true; renderGrid(); window.scrollTo({ top: 0, behavior: "smooth" }); }],
["New Arrivals", () => goShelf("newin")],
["Best Sellers", () => goShelf("best")],
["Sale", () => { pickCat(SALE); window.scrollTo({ top: 0, behavior: "smooth" }); }],
["Brands", () => { const b = $("brandSec"); if (!b) return; if (b.hidden) goHome(); setTimeout(() => window.scrollTo({ top: b.getBoundingClientRect().top + window.scrollY - $("top").offsetHeight - 8, behavior: "smooth" }), 60); }]
];
for (const [label, fn] of links){
const a = el("button", "hlink", label); a.type = "button"; a.onclick = fn; nav.appendChild(a);
}
const right = el("div", "hright");
const mb = $("memberBtn"); if (mb){ mb.style.right = ""; right.appendChild(mb); }
const ls = $("langBtn"); if (ls) right.appendChild(ls);
const cartB = el("button", "hcart"); cartB.id = "hCart"; cartB.type = "button";
cartB.onclick = () => { if (count()) goCheckout(); else { const t = $("toast"); if (t){ t.textContent = "Your cart is empty"; t.hidden = false; setTimeout(() => t.hidden = true, 1800); } } };
right.appendChild(cartB);
bar.append(nav, right);
updateCartBadge();
}

function updateCartBadge(){
const b = $("hCart"); if (!b) return;
const n = count();
b.textContent = String(n);
b.setAttribute("aria-label", n ? "Cart, " + n + " item" + (n > 1 ? "s" : "") : "Cart is empty");
b.classList.toggle("has", n > 0);
}

const baseRefresh14 = refresh;
refresh = function(){ baseRefresh14(); updateCartBadge(); };

const baseChips14 = renderChips;
renderChips = function(){
baseChips14();
if (!hbarDone){ hbarDone = true; buildHeaderBar(); }
};
// The language switch may be added after the bar is built.
document.addEventListener("DOMContentLoaded", () => setTimeout(() => {
const ls = $("langBtn"), r = document.querySelector(".hright");
if (ls && r && !r.contains(ls)) r.insertBefore(ls, $("hCart"));
}, 0));
