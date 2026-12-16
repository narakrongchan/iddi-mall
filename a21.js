// About Us page (company.aboutPage) and a "Why shop with us" trust strip on the home page.
function aboutData(){ return (shop && shop.company && shop.company.aboutPage) || null; }
function coName(text, cls){
const p = el("p", cls || ""), name = "ID DISTRIBUTION & INVESTMENT Co., Ltd.";
const i = String(text).indexOf(name);
if (i < 0){ p.textContent = text; return p; }
p.append(document.createTextNode(text.slice(0, i)), el("strong", "coname", name), document.createTextNode(text.slice(i + name.length)));
return p;
}
const baseAbout21 = openAbout;
openAbout = function(help){
const a = aboutData();
if (help || !a) return baseAbout21(help);
baseAbout21(false);
const m = $("aboutModal"); if (!m) return;
m.classList.add("aboutmodal");
const sh = m.querySelector(".sheet"); sh.classList.add("aboutsheet");
const hd = sh.querySelector(".mhead"); if (hd && typeof homeBtn === "function") hd.prepend(homeBtn(() => m.remove()));
const body = sh.querySelector(".mbody");
// keep the contact rows the base sheet built, drop its short text
body.textContent = "";
const hero = el("div", "abhero");
hero.appendChild(el("div", "abkicker", "ID DISTRIBUTION & INVESTMENT Co., Ltd."));
hero.appendChild(el("h2", "abtitle", a.title || "About Us"));
if (a.tagline) hero.appendChild(el("p", "abtag", a.tagline));
const facts = el("div", "abfacts");
for (const [n, t] of [["2022", "Established"], ["100%", "Authentic"], ["Official", "Nike & Under Armour distributor"]]){
const f = el("div", "abfact"); f.append(el("strong", "", n), el("span", "", t)); facts.appendChild(f);
}
hero.appendChild(facts);
body.appendChild(hero);
const intro = el("div", "abintro");
for (const p of a.intro || []) intro.appendChild(coName(p));
body.appendChild(intro);
if ((a.why || []).length){
body.appendChild(el("h3", "abh", a.whyTitle || "Why Shop With Us?"));
const g = el("div", "abwhy");
a.why.forEach((w, i) => {
const c = el("div", "abcard"); c.style.setProperty("--i", i);
c.append(el("span", "abicon", w.icon || "✓"), el("strong", "", w.title), el("p", "", w.text));
g.appendChild(c);
});
body.appendChild(g);
}
if (a.localTitle){
const band = el("div", "abband");
band.appendChild(el("h3", "", a.localTitle));
for (const p of a.local || []) band.appendChild(el("p", "", p));
body.appendChild(band);
}
if (a.closing) body.appendChild(el("p", "abclose", a.closing));
const c = shop.company || {}, tgs = tgsOf(c), rows = [];
const ph = phonesOf(c)[0]; if (ph) rows.push(["Contact Us", ph.number, telHref(ph.number)]);
if (tgs[0]) rows.push(["Telegram Group", "@" + tgUser(tgs[0]), "https://t.me/" + tgUser(tgs[0])]);
if (tgs[1]) rows.push(["Need Help", "@" + tgUser(tgs[1]), "https://t.me/" + tgUser(tgs[1])]);
if (c.email) rows.push(["Email", c.email, "mailto:" + c.email]);
if (rows.length){
body.appendChild(el("h3", "abh", "Get In Touch"));
for (const [k, v, href] of rows){
const r = el("a", "arow"); r.href = href;
if (/^https:/.test(href)) r.onclick = e => { e.preventDefault(); openUrl(href); };
r.append(el("span", "ak", k), el("span", "av", v)); body.appendChild(r);
}
}
// scroll-reveal animation inside the About page
[...body.children].forEach(n => n.classList.add("rv"));
body.querySelectorAll(".abfact strong").forEach(n => {
const m = n.textContent.match(/^(\d+)(%?)$/); if (!m) return;
const end = +m[1], suf = m[2], from = end > 1000 ? end - 30 : 0, t0 = performance.now();
const tick = t => { const k = Math.min(1, (t - t0) / 1200); n.textContent = Math.round(from + (end - from) * (1 - Math.pow(1 - k, 3))) + suf; if (k < 1) requestAnimationFrame(tick); };
requestAnimationFrame(tick);
});
const ioA = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ e.target.classList.add("in"); ioA.unobserve(e.target); } }), { root: sh, threshold: .12 }) : null;
setTimeout(() => [...body.querySelectorAll(".rv")].forEach(n => ioA ? ioA.observe(n) : n.classList.add("in")), 0);
const shopBtn = el("button", "abshop rv", "Shop Now");
shopBtn.type = "button"; shopBtn.onclick = () => { m.remove(); if (typeof goHome === "function") goHome(); };
body.appendChild(shopBtn); if (ioA) ioA.observe(shopBtn); else shopBtn.classList.add("in");
};

function trustStrip(){
const a = aboutData(); if (!a || !(a.why || []).length) return null;
const sec = el("section", "trust homeabout");
// black hero
const hero = el("div", "habhero");
hero.appendChild(el("div", "habmark", "ID"));
const hin = el("div", "habin");
hin.appendChild(el("div", "habkick", "ID DISTRIBUTION & INVESTMENT Co., Ltd."));
hin.appendChild(el("h2", "habtitle", a.title || "About Us"));
if (a.tagline) hin.appendChild(el("p", "habtag", a.tagline));
if ((a.intro || [])[0]) hin.appendChild(coName(a.intro[0], "habintro"));
const facts = el("div", "habfacts");
for (const [n, t] of [["2022", "Established"], ["100%", "Authentic"], ["Official", "Nike & Under Armour distributor"]]){
const f = el("div", "habfact"); f.append(el("strong", "", n), el("span", "", t)); facts.appendChild(f);
}
hin.appendChild(facts);
const more = el("button", "habbtn", "Read Our Story ›"); more.type = "button"; more.onclick = () => openAbout(false);
hin.appendChild(more);
hero.appendChild(hin);
sec.appendChild(hero);
// why cards, alternating black / white
const why = el("div", "habwhy");
why.appendChild(el("h2", "trusttitle", a.whyTitle || "Why Shop With Us?"));
const row = el("div", "trustrow");
a.why.forEach((w, i) => {
const c = el("button", "trustcard" + (i % 2 ? "" : " dark")); c.type = "button"; c.style.setProperty("--i", i);
c.onclick = () => openAbout(false);
c.append(el("span", "trustno", String(i + 1).padStart(2, "0")), el("span", "trusticon", w.icon || "✓"), el("strong", "", w.title), el("span", "trusttxt", w.text));
row.appendChild(c);
});
why.appendChild(row);
sec.appendChild(why);
// support local band
if (a.localTitle){
const band = el("div", "habband");
band.appendChild(el("h3", "", a.localTitle));
if ((a.local || [])[0]) band.appendChild(el("p", "", a.local[0]));
sec.appendChild(band);
}
if (a.closing){
const cl = el("div", "trustclose"); const tr = el("div", "trusttrack");
for (let k = 0; k < 4; k++) tr.append(el("span", "", a.closing), el("span", "trstar", "✦"));
cl.appendChild(tr); sec.appendChild(cl);
}
if ("IntersectionObserver" in window){
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ sec.classList.add("in"); io.disconnect(); } }), { threshold: .1 });
io.observe(sec);
} else sec.classList.add("in");
return sec;
}
const baseGrid21 = renderGrid;
renderGrid = function(){
baseGrid21();
const grid = $("grid");
if (!grid || !grid.classList.contains("home") || grid.querySelector(".trust")) return;
const t = trustStrip(); if (!t) return;
const before = grid.querySelector(".stores") || grid.querySelector(".reviews") || grid.querySelector(".browseall");
if (before) grid.insertBefore(t, before); else grid.appendChild(t);
};

// Footer Policy links open a clean, readable policy page with tabs.
const POL_ICON = { "Delivery": "🚚", "Payment": "💳", "Return, Exchange & Refund": "↺", "How to order": "🛍" };
function openPolicy(title){
const pol = ((shop.company || {}).policies || []).filter(p => p && p.title && p.text);
if (!pol.length) return;
let idx = Math.max(0, pol.findIndex(p => p.title === title));
const old = $("policyModal"); if (old) old.remove();
const m = el("div", "modal aboutmodal"); m.id = "policyModal";
const sh = el("div", "sheet msheet aboutsheet polsheet"); sh.setAttribute("role", "dialog"); sh.setAttribute("aria-modal", "true");
const head = el("div", "mhead"); head.appendChild(el("strong", "", "Policy"));
const x = el("button", "mclose", "✕"); x.type = "button"; x.setAttribute("aria-label", "Close"); x.onclick = () => m.remove();
head.appendChild(x); if (typeof homeBtn === "function") head.prepend(homeBtn(() => m.remove())); sh.appendChild(head);
const tabs = el("div", "poltabs");
const body = el("div", "mbody polbody");
function show(i){
idx = i;
[...tabs.children].forEach((b, j) => b.classList.toggle("on", j === i));
const on = tabs.children[i]; if (on) tabs.scrollTo({ left: on.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2, behavior: "smooth" });
const p = pol[i]; body.textContent = "";
const hero = el("div", "polhero");
hero.append(el("span", "policon", POL_ICON[p.title] || "ⓘ"), el("h2", "poltitle", p.title));
body.appendChild(hero);
let list = null, card = null;
const newCard = h => { card = el("div", "polcard"); if (h) card.appendChild(el("h3", "polh", h)); body.appendChild(card); list = null; };
for (const line of String(p.text).split(/\n+/).map(s => s.trim()).filter(Boolean)){
if (line.startsWith("# ")){ newCard(line.slice(2)); continue; }
if (!card) newCard("");
const step = line.match(/^(\d+)[.)]\s*(.*)$/);
if (!list || (step ? list.tagName !== "OL" : list.tagName !== "UL")){ list = el(step ? "ol" : "ul", step ? "polsteps" : "pollist"); card.appendChild(list); }
const li = el("li", "");
if (step){ li.append(el("span", "polnum", step[1]), el("span", "", step[2])); } else li.textContent = line;
list.appendChild(li);
}
const help = el("div", "polhelp");
help.appendChild(el("span", "", "Questions? Our online team is happy to help."));
const tg = tgsOf(shop.company || {})[0];
if (tg){ const a = el("a", "polcta", "Chat on Telegram"); a.href = "https://t.me/" + tgUser(tg); a.target = "_blank"; a.rel = "noopener"; a.onclick = e => { if (window.Telegram && Telegram.WebApp && Telegram.WebApp.openTelegramLink){ e.preventDefault(); Telegram.WebApp.openTelegramLink(a.href); } }; help.appendChild(a); }
body.appendChild(help);
sh.scrollTop = 0;
}
pol.forEach((p, i) => { const b = el("button", "poltab", p.title); b.dataset.t = p.title; b.type = "button"; b.onclick = () => show(i); tabs.appendChild(b); });
sh.append(tabs, body); m.appendChild(sh);
m.onclick = e => { if (e.target === m) m.remove(); };
document.body.appendChild(m); show(idx); x.focus();
}
document.addEventListener("click", e => {
const s = e.target.closest && e.target.closest(".bfpol summary");
if (!s) return;
e.preventDefault(); openPolicy(s.textContent.trim());
}, true);
