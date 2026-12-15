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
["All Products", () => { if (view !== "catalog"){ view = "catalog"; refresh(); } cat = "All"; sub = "All"; brand = "All"; renderChips(); showAll = true; renderGrid(); window.scrollTo({ top: 0, behavior: "smooth" }); }],
["New Arrivals", () => goShelf("newin")],
["Sale", () => { pickCat(SALE); window.scrollTo({ top: 0, behavior: "smooth" }); }],
["About Us", openAbout]
];
for (const [label, fn] of links){
const a = el("button", "hlink", label); a.type = "button"; a.onclick = fn; nav.appendChild(a);
}
const right = el("div", "hright");
// Thin row above the bar: running messages on the left, Log In and language on the right.
const util = el("div", "hutil");
const tk2 = head.querySelector(".ticker"); if (tk2) util.appendChild(tk2); else util.appendChild(el("div", "ticker empty"));
const ur = el("div", "uright");
const mb = $("memberBtn"); if (mb){ mb.style.right = ""; ur.appendChild(mb); }
const ls = $("langBtn"); if (ls) ur.appendChild(ls);
util.appendChild(ur);
head.insertBefore(util, head.firstChild);
const cartB = el("button", "hcart"); cartB.id = "hCart"; cartB.type = "button";
cartB.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7h12l-1 13H7z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M9 9V6a3 3 0 0 1 6 0v3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg><span class="hcount"></span>';
cartB.onclick = () => { if (count()) goCheckout(); else { const t = $("toast"); if (t){ t.textContent = "Your cart is empty"; t.hidden = false; setTimeout(() => t.hidden = true, 1800); } } };
right.appendChild(cartB);
bar.append(nav, right);
updateCartBadge();
}

function updateCartBadge(){
const b = $("hCart"); if (!b) return;
const n = count();
b.querySelector(".hcount").textContent = String(n);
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
const ls = $("langBtn"), r = document.querySelector(".uright");
if (ls && r && !r.contains(ls)) r.appendChild(ls);
}, 0));

function openAbout(){
const c = shop.company || {};
const old = $("aboutModal"); if (old) old.remove();
const m = el("div", "modal"); m.id = "aboutModal";
const sh = el("div", "sheet msheet"); sh.setAttribute("role", "dialog"); sh.setAttribute("aria-modal", "true");
const head = el("div", "mhead"); head.appendChild(el("strong", "", "About Us"));
const x = el("button", "mclose", "✕"); x.type = "button"; x.setAttribute("aria-label", "Close"); x.onclick = () => m.remove();
head.appendChild(x); sh.appendChild(head);
const body = el("div", "mbody");
body.appendChild(el("div", "aname", c.name || shop.shopName || ""));
if (c.tagline) body.appendChild(el("div", "atag", c.tagline));
if (c.about) body.appendChild(el("p", "mnote", c.about));
const rows = [];
for (const p of phonesOf(c)) rows.push(["Phone", p.number, telHref(p.number)]);
for (const t of tgsOf(c)) rows.push(["Telegram", "@" + tgUser(t), "https://t.me/" + tgUser(t)]);
if (c.email) rows.push(["Email", c.email, "mailto:" + c.email]);
for (const f of fbsOf(c)) rows.push(["Facebook", f.label || "Facebook", f.url]);
if (c.address) rows.push(["Address", c.address, c.map || ""]);
if (c.hours) rows.push(["Hours", c.hours, ""]);
for (const [k, v, href] of rows){
const r = href ? el("a", "arow") : el("div", "arow");
if (href){ r.href = href; if (/^https:/.test(href)) r.onclick = e => { e.preventDefault(); openUrl(href); }; }
r.append(el("span", "ak", k), el("span", "av", v));
body.appendChild(r);
}
sh.appendChild(body); m.appendChild(sh);
m.onclick = e => { if (e.target === m) m.remove(); };
document.body.appendChild(m); x.focus();
}
