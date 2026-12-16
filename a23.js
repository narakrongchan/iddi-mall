// Remember the open page in the link (#/...) so a refresh, or a shared link, opens the same page.
// #/p/<product id> · #/bag · #/m/<menu page title> · #/q/<search> · #/saved · #/about · #/policy/<tab> · #/account
(function(){
const enc = encodeURIComponent, dec = s => { try { return decodeURIComponent(s); } catch { return s; } };
function stateNow(){
const pol = $("policyModal"), ab = $("aboutModal"), acc = $("memberModal");
if (pol){ const on = pol.querySelector(".poltab.on"); return "policy/" + enc(on ? on.dataset.t || on.textContent : ""); }
if (ab) return "about";
if (acc) return "account";
if (typeof view === "undefined") return "";
if (view === "product" && current) return "p/" + enc(current);
if (view === "checkout") return "bag";
if (typeof menuView !== "undefined" && menuView && menuView.title) return "m/" + enc(menuView.title);
if (typeof savedMode !== "undefined" && savedMode) return "saved";
if (typeof query !== "undefined" && query) return "q/" + enc(query);
return "";
}
function findMenu(title){
for (const m of menuData()){
if (m.all && m.all.title === title) return m.all;
for (const c of m.cols || []) for (const l of c.links || []) if (l.title === title) return l;
}
return null;
}
let last = null, ready = false;
function save(){
if (!ready) return;
const s = stateNow();
if (s === last) return;
last = s;
const url = location.pathname + location.search + (s ? "#/" + s : "");
try { history.replaceState(history.state, "", url); } catch {}
}
function restore(){
const h = location.hash;
if (!h.startsWith("#/")) { ready = true; return; }
const [kind, ...rest] = h.slice(2).split("/"), arg = dec(rest.join("/"));
try {
if (kind === "p" && product(arg)) openProduct(arg);
else if (kind === "bag" && count()) { view = "checkout"; refresh(); }
else if (kind === "m"){ const v = findMenu(arg); if (v) openMenuView(v); }
else if (kind === "saved"){ const hb = $("hSaved"); if (hb) hb.click(); }
else if (kind === "q" && arg){ query = arg; const q = $("hSearch"); if (q) q.value = arg; toCatalog(); renderGrid(); }
else if (kind === "about") openAbout(false);
else if (kind === "policy") openPolicy(arg);
else if (kind === "account") openMember();
} catch (e) { console.log("restore failed", e); }
const y = Number(sessionStorage.getItem("scroll:" + h.slice(2)));
if (y) setTimeout(() => window.scrollTo(0, y), 300);
setTimeout(() => { ready = true; save(); }, 400);
}
function whenShop(){ if (typeof shop !== "undefined" && shop && shop.products && $("grid") && !/^Loading/.test($("grid").textContent.trim())) restore(); else setTimeout(whenShop, 150); }
whenShop();
setInterval(save, 400);
window.addEventListener("scroll", () => { if (ready && last != null) try { sessionStorage.setItem("scroll:" + last, String(Math.round(scrollY))); } catch {} }, { passive: true });
})();
