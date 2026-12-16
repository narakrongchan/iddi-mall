// Membership: sign up from "Log In", progress to $250, member card, 10% off full-price items at checkout.
// The bot worker keeps the records (POST /api/member with Telegram initData).
let MEM = null;
try { MEM = JSON.parse(localStorage.getItem("member") || "null"); } catch {}
function memRules(){ const m = shop.membership || {}; return { on: m.enabled !== false, threshold: Number(m.threshold) || 250, percent: Number(m.percent) || 10 }; }
function memApi(){ return shop.orderApi ? shop.orderApi.replace(/\/api\/order$/, "/api/member") : ""; }
function memActive(){ return !!(MEM && MEM.status === "active" && memRules().on); }
async function memCall(body){
const url = memApi();
if (!url || !inTelegram || !tg.initData) throw new Error("Please open the shop inside Telegram to use membership.");
const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ initData: tg.initData, lang: document.documentElement.lang === "km" ? "km" : "en", ...body }) });
const j = await r.json().catch(() => ({}));
if (!r.ok || !j.ok) throw new Error(j.error || "Membership is not available right now.");
MEM = j.member; try { localStorage.setItem("member", JSON.stringify(MEM)); } catch {}
return MEM;
}
function memRefresh(){ if (!shop){ setTimeout(memRefresh, 500); return; } if (inTelegram && tg.initData && memApi()) memCall({ action: "get" }).then(() => { if (typeof renderCheckout === "function" && $("lines")) renderCheckout(); }).catch(() => {}); }

// Member discount estimate in the bag (the bot applies the real one).
function memDiscount(){
if (!memActive()) return 0;
const full = lines().reduce((s, l) => { const p = product(l.id); return p && !onSale(p) ? s + unitPrice(p) * l.qty : s; }, 0);
return Math.round(full * memRules().percent) / 100;
}
const baseCheckout22 = renderCheckout;
renderCheckout = function(){
baseCheckout22();
const d = memDiscount(); if (!d) return;
const sums = $("sums"); if (!sums) return;
const r = el("div", "sum memsum"); r.append(el("span", "", "⭐ Member " + memRules().percent + "% (full-price items)"), el("span", "", "−" + money(d)));
const rows = sums.querySelectorAll(".sum"); (rows[0] || sums.firstChild) ? rows[0].after(r) : sums.appendChild(r);
const g = $("grand"); if (g){ const m = g.textContent.match(/^([^\d]*)([\d.,]+)(.*)$/); if (m){ const v = parseFloat(m[2].replace(/,/g, "")) - d; g.textContent = money(Math.max(0, v)) + m[3]; } }
};

function memCard(mb){
const r = memRules(), card = el("div", "memcard" + (mb && mb.status === "active" ? " on" : ""));
card.appendChild(el("div", "memlogo", "ID MALL"));
card.appendChild(el("div", "memkind", mb && mb.status === "active" ? "MEMBER" : "MEMBERSHIP"));
const nm = (mb && mb.name) || (memberUser() ? [memberUser().first_name, memberUser().last_name].filter(Boolean).join(" ") : "");
card.appendChild(el("div", "memname", nm || "Your name"));
const foot = el("div", "memfoot");
foot.appendChild(el("span", "", mb && mb.memberNo ? "No. " + String(mb.memberNo).padStart(5, "0") : (mb && mb.joined ? "Signed up" : "Not signed up")));
foot.appendChild(el("span", "", mb && mb.status === "active" ? r.percent + "% OFF FULL PRICE" : "$" + r.threshold + " TO UNLOCK"));
card.appendChild(foot);
return card;
}
function memProgress(mb){
const r = memRules(), spent = mb ? mb.spent || 0 : 0, pct = Math.min(100, spent / r.threshold * 100);
const box = el("div", "memprog");
const top = el("div", "memprogtop");
top.append(el("strong", "", money(spent)), el("span", "", "of " + money(r.threshold)));
const bar = el("div", "membar"), fill = el("i", ""); bar.appendChild(fill);
requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = pct + "%"; }));
box.append(top, bar);
const left = Math.max(0, r.threshold - spent);
box.appendChild(el("p", "memleft", mb && mb.status === "active" ? "You're a member. Enjoy " + r.percent + "% off full-price items." : left > 0 ? "Spend " + money(left) + " more to become a member." : "You've reached " + money(r.threshold) + "!"));
return box;
}
function memTerms(){
const m = shop.membership || {}, wrap = el("div", "memterms");
const r = memRules();
wrap.appendChild(el("h3", "memh", "Member benefits"));
const ben = el("div", "membens");
for (const [ic, t, s] of [["%", r.percent + "% off", "all full-price items"], ["$", "$" + r.threshold, "total purchases to join"], ["★", "Free", "sign up with Telegram"]]){
const b = el("div", "memben"); b.append(el("span", "memic", ic), el("strong", "", t), el("span", "", s)); ben.appendChild(b);
}
wrap.appendChild(ben);
if ((m.terms || []).length){
const d = el("details", "memtc"); d.appendChild(el("summary", "", "Membership terms"));
const ul = el("ul", "pollist"); for (const t of m.terms) ul.appendChild(el("li", "", t)); d.appendChild(ul);
wrap.appendChild(d);
}
return wrap;
}
function memForm(body, sh){
const f = el("form", "memform");
f.appendChild(el("h3", "memh", "Sign up"));
const u = memberUser() || {};
const fld = (label, name, type, val, req) => { const l = el("label", "memf"); l.appendChild(el("span", "", label + (req ? " *" : ""))); const i = el("input"); i.name = name; i.type = type; i.value = val || ""; if (req) i.required = true; if (type === "tel") i.inputMode = "tel"; l.appendChild(i); f.appendChild(l); return i; };
fld("Full name", "name", "text", (MEM && MEM.name) || [u.first_name, u.last_name].filter(Boolean).join(" "), true);
fld("Phone number", "phone", "tel", (MEM && MEM.phone) || "", true);
fld("Birthday", "dob", "date", (MEM && MEM.dob) || "", false);
fld("Email", "email", "email", (MEM && MEM.email) || "", false);
const ag = el("label", "memagree"); const cb = el("input"); cb.type = "checkbox"; cb.required = true; ag.append(cb, el("span", "", "I agree to the membership terms")); f.appendChild(ag);
const err = el("p", "memerr"); f.appendChild(err);
const go = el("button", "fmain memgo", "Join ID Mall Membership"); go.type = "submit"; f.appendChild(go);
f.onsubmit = async e => {
e.preventDefault(); err.textContent = ""; go.disabled = true; go.textContent = "…";
const v = Object.fromEntries(new FormData(f).entries());
try { await memCall({ action: "join", name: v.name, phone: v.phone, dob: v.dob, email: v.email }); openMember(memberUser()); }
catch (x){ err.textContent = x.message; go.disabled = false; go.textContent = "Join ID Mall Membership"; }
};
return f;
}
openMember = function(u){
const old = $("memberModal"); if (old) old.remove();
const m = el("div", "modal aboutmodal"); m.id = "memberModal";
const sh = el("div", "sheet msheet aboutsheet memsheet"); sh.setAttribute("role", "dialog"); sh.setAttribute("aria-modal", "true");
const head = el("div", "mhead"); head.appendChild(el("strong", "", u ? "My membership" : "Log In"));
const x = el("button", "mclose", "✕"); x.type = "button"; x.setAttribute("aria-label", "Close"); x.onclick = () => m.remove();
head.appendChild(x); sh.appendChild(head);
const body = el("div", "mbody");
const hero = el("div", "memhero");
hero.appendChild(el("h2", "memtitle", (shop.membership && shop.membership.title) || "ID Mall Membership"));
if (shop.membership && shop.membership.intro) hero.appendChild(el("p", "memintro", shop.membership.intro));
body.appendChild(hero);
body.appendChild(memCard(u ? MEM : null));
if (u){
body.appendChild(memProgress(MEM));
if (!MEM || !MEM.joined) body.appendChild(memForm(body, sh));
else {
const info = el("div", "memdone");
info.appendChild(el("p", "", MEM.status === "active" ? "⭐ Your " + memRules().percent + "% member discount is applied automatically to full-price items when you order in Telegram." : "✓ You're signed up. Every paid order counts toward your membership."));
const ed = el("button", "memedit", "Edit my details"); ed.type = "button";
ed.onclick = () => { info.replaceWith(memForm(body, sh)); };
info.appendChild(ed); body.appendChild(info);
}
} else {
body.appendChild(el("p", "mnote", "Membership uses your Telegram account. Open ID Mall in our Telegram bot to sign up and track your purchases: no password needed."));
if (botName()){ const go = el("button", "fmain", "Open in Telegram"); go.type = "button"; go.onclick = () => openUrl("https://t.me/" + botName()); body.appendChild(go); }
}
body.appendChild(memTerms());
sh.appendChild(body); m.appendChild(sh);
m.onclick = e => { if (e.target === m) m.remove(); };
document.body.appendChild(m); x.focus();
if (u && memApi()) memCall({ action: "get" }).then(mb => {
if (!document.body.contains(m)) return;
const nc = memCard(mb), oc = body.querySelector(".memcard"); if (oc) oc.replaceWith(nc);
const np = memProgress(mb), op = body.querySelector(".memprog"); if (op) op.replaceWith(np);
if (mb.joined && body.querySelector(".memform") && !body.querySelector(".memdone")) openMember(u);
}).catch(() => {});
};
document.addEventListener("DOMContentLoaded", () => setTimeout(memRefresh, 800));
if (document.readyState !== "loading") setTimeout(memRefresh, 800);
