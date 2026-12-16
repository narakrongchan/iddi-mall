// About Us page (company.aboutPage) and a "Why shop with us" trust strip on the home page.
function aboutData(){ return (shop && shop.company && shop.company.aboutPage) || null; }
const baseAbout21 = openAbout;
openAbout = function(help){
const a = aboutData();
if (help || !a) return baseAbout21(help);
baseAbout21(false);
const m = $("aboutModal"); if (!m) return;
m.classList.add("aboutmodal");
const sh = m.querySelector(".sheet"); sh.classList.add("aboutsheet");
const body = sh.querySelector(".mbody");
// keep the contact rows the base sheet built, drop its short text
const contacts = [...body.querySelectorAll(".arow")];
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
for (const p of a.intro || []) intro.appendChild(el("p", "", p));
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
if (contacts.length){ body.appendChild(el("h3", "abh", "Contact us")); contacts.forEach(r => body.appendChild(r)); }
const shopBtn = el("button", "abshop", "Shop Now");
shopBtn.type = "button"; shopBtn.onclick = () => { m.remove(); if (typeof goHome === "function") goHome(); };
body.appendChild(shopBtn);
};

function trustStrip(){
const a = aboutData(); if (!a || !(a.why || []).length) return null;
const sec = el("section", "trust");
const head = el("div", "trusthead");
const ht = el("div", "");
ht.appendChild(el("h2", "trusttitle", a.whyTitle || "Why Shop With Us?"));
if (a.tagline) ht.appendChild(el("p", "trustsub", a.tagline));
head.appendChild(ht);
const more = el("button", "trustmore", "About Us ›"); more.type = "button"; more.onclick = () => openAbout(false);
head.appendChild(more);
sec.appendChild(head);
const row = el("div", "trustrow");
a.why.forEach((w, i) => {
const c = el("button", "trustcard"); c.type = "button"; c.style.setProperty("--i", i);
c.onclick = () => openAbout(false);
c.append(el("span", "trusticon", w.icon || "✓"), el("strong", "", w.title), el("span", "trusttxt", w.text));
row.appendChild(c);
});
sec.appendChild(row);
if (a.closing) sec.appendChild(el("div", "trustclose", a.closing));
if ("IntersectionObserver" in window){
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ sec.classList.add("in"); io.disconnect(); } }), { threshold: .15 });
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
