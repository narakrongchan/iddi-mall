// Accounts + membership: Log In / Create Account / Forgot Password / My Account.
// Accounts live in the bot worker (POST /api/account). Passwords are hashed there; the shop only keeps a session token.
// Membership: paid orders add up; at $250 the account becomes a member with 10% off full-price items (never on sale items).
const ACCT_KEY = "acctSess";
let ACCT = null, ACCT_ORDERS = [];
window.acctSession = (() => { try { return localStorage.getItem(ACCT_KEY) || sessionStorage.getItem(ACCT_KEY) || null; } catch { return null; } })();
try { ACCT = JSON.parse(localStorage.getItem("acctCache") || "null"); } catch {}
if (!window.acctSession && !inTelegram) ACCT = null;

function memRules(){ const m = shop.membership || {}, pv = m.pointValue || {}; return { on: m.enabled !== false, threshold: Number(m.threshold) || 250, percent: Number(m.percent) || 10, perDollar: Number(m.pointsPerDollar) || 1, block: Number(pv.points) || 100, blockValue: Number(pv.value) || 5 }; }
window.acctUsePoints = false;
function acctApi(){ return shop.orderApi ? shop.orderApi.replace(/\/api\/order$/, "/api/account") : ""; }
function memActive(){ return !!(ACCT && ACCT.status === "active" && memRules().on); }
const isKmUI = () => document.documentElement.lang === "km";
function saveSession(token, remember){
window.acctSession = token || null;
try { localStorage.removeItem(ACCT_KEY); sessionStorage.removeItem(ACCT_KEY); if (token) (remember ? localStorage : sessionStorage).setItem(ACCT_KEY, token); } catch {}
}
function setAcct(a, orders){
ACCT = a || null; if (orders) ACCT_ORDERS = orders;
try { if (ACCT) localStorage.setItem("acctCache", JSON.stringify(ACCT)); else localStorage.removeItem("acctCache"); } catch {}
acctButton(); fillCheckout();
if (typeof renderCheckout === "function" && $("lines") && view === "checkout") renderCheckout();
}
async function acctCall(body){
const url = acctApi();
if (!url) throw new Error("Accounts are not available right now.");
const payload = { lang: isKmUI() ? "km" : "en", session: window.acctSession || undefined, ...(inTelegram && tg.initData ? { initData: tg.initData } : {}), ...body };
const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
const j = await r.json().catch(() => ({}));
if (!r.ok || !j.ok){ const e = new Error(j.error || "Something went wrong. Please try again."); e.status = r.status; throw e; }
return j;
}
async function acctRefresh(){
if (!shop){ setTimeout(acctRefresh, 400); return; }
if (!window.acctSession && !(inTelegram && tg.initData)) { setAcct(null); return; }
try { const j = await acctCall({ action: "me" }); setAcct(j.account, j.orders); }
catch (e){ if (e.status === 401){ saveSession(null); setAcct(null); } }
}

// Header button: "Log In" or the first name.
function acctButton(){
const b = $("memberBtn"); if (!b) return;
const lab = b.querySelector(".mlabel2");
if (lab) lab.textContent = ACCT ? (ACCT.firstName || "Account") : "Log In";
b.classList.toggle("isin", !!ACCT); b.classList.toggle("ismem", memActive());
b.onclick = () => openMember();
}
// Checkout: fill name / phone / email from the account.
function fillCheckout(){
if (!ACCT) return;
const set = (id, v) => { const i = $(id); if (i && !i.value && v) i.value = v; };
set("fName", [ACCT.firstName, ACCT.lastName].filter(Boolean).join(" ")); set("fPhone", ACCT.phone); set("fEmail", ACCT.email);
}

// Member discount estimate in the bag (the bot applies the real one).
function memDiscount(){
if (!memActive()) return 0;
const full = lines().reduce((s, l) => { const p = product(l.id); return p && !onSale(p) ? s + unitPrice(p) * l.qty : s; }, 0);
return Math.round(full * memRules().percent) / 100;
}
// Member discount + points chosen, for the Place Order button.
function acctDiscounts(){ const d = memDiscount(); return d + (window.acctUsePoints ? pointsUse(d).value : 0); }
// Points that can be used on this bag: whole blocks (100 pts = $5), not more than the goods total.
function pointsUse(afterMember){
if (!ACCT || !memRules().on) return { blocks: 0, value: 0, pts: 0 };
const r = memRules(), pts = ACCT.points || 0;
const blocks = Math.min(Math.floor(pts / r.block), Math.floor(Math.max(0, itemsTotal() - afterMember) / r.blockValue));
return { blocks, value: blocks * r.blockValue, pts: blocks * r.block };
}
const baseCheckout22 = renderCheckout;
renderCheckout = function(){
baseCheckout22(); fillCheckout(); setTimeout(() => { if (typeof mainButton === "function") mainButton(); }, 0);
const sums = $("sums"); if (!sums) return;
const d = memDiscount(), pu = pointsUse(d);
if (!pu.blocks) window.acctUsePoints = false;
const used = window.acctUsePoints ? pu.value : 0;
const first = sums.querySelector(".sum");
const addRow = (cls, k, v) => { const r = el("div", "sum " + cls); r.append(el("span", "", k), el("span", "", v)); (sums.querySelector(".memsum,.ptsum") || first) ? (sums.querySelector(".ptsum") || sums.querySelector(".memsum") || first).after(r) : sums.appendChild(r); };
if (d) addRow("memsum", "⭐ Member " + memRules().percent + "% (full-price items)", "−" + money(d));
if (used) addRow("ptsum", "🎁 " + pu.pts + " points", "−" + money(used));
if (pu.blocks){
const box = el("label", "ptuse");
const c = el("input"); c.type = "checkbox"; c.checked = !!window.acctUsePoints;
c.onchange = () => { window.acctUsePoints = c.checked; renderCheckout(); if (typeof mainButton === "function") mainButton(); };
const t = el("span", "ptuset"); t.append(el("strong", "", "Use my points"), el("small", "", "You have " + (ACCT.points || 0) + " points. Use " + pu.pts + " for " + money(pu.value) + " off."));
box.append(c, el("span", "acsw"), t);
sums.appendChild(box);
}
const g = $("grand"); if (g && (d || used)){ const m = g.textContent.match(/^([^\d]*)([\d.,]+)(.*)$/); if (m) g.textContent = money(Math.max(0, parseFloat(m[2].replace(/,/g, "")) - d - used)) + m[3]; }
};

// ---------- Sheet frame (full-screen, Snipes-style) ----------
// "‹ Home" in the top-left of full-page sheets: closes the sheet and goes to the home page.
function homeBtn(close){
const b = el("button", "homebtn"); b.type = "button"; b.setAttribute("aria-label", "Home");
b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 3 2 11.5h3V21h5.5v-6h3v6H19v-9.5h3z"/></svg>';
b.appendChild(el("span", "", "Home"));
b.onclick = () => { close(); if (typeof goHome === "function") goHome(); else window.scrollTo(0, 0); };
return b;
}
function acctSheet(title){
const old = $("memberModal"); if (old) old.remove();
const m = el("div", "modal aboutmodal"); m.id = "memberModal";
const sh = el("div", "sheet msheet aboutsheet acsheet"); sh.setAttribute("role", "dialog"); sh.setAttribute("aria-modal", "true");
const head = el("div", "mhead achead"); head.appendChild(el("strong", "", title));
const x = el("button", "mclose", "✕"); x.type = "button"; x.setAttribute("aria-label", "Close"); x.onclick = () => m.remove();
head.appendChild(x); head.prepend(homeBtn(() => m.remove())); sh.appendChild(head);
const body = el("div", "mbody acbody"), foot = el("div", "acfoot");
sh.append(body, foot); m.appendChild(sh);
m.onclick = e => { if (e.target === m) m.remove(); };
document.body.appendChild(m);
return { m, sh, body, foot, close: () => m.remove() };
}
function acField(form, label, name, type, opts = {}){
const w = el("label", "acf");
const top = el("span", "acl"); top.appendChild(el("span", "", label + (opts.req ? "*" : "")));
if (opts.extra) top.appendChild(opts.extra);
w.appendChild(top);
const box = el("span", "acbox");
const i = el("input"); i.name = name; i.type = type; if (opts.req) i.required = true; if (opts.value) i.value = opts.value;
if (opts.auto) i.autocomplete = opts.auto; if (type === "tel") i.inputMode = "tel";
box.appendChild(i);
if (type === "password"){
const eye = el("button", "aceye"); eye.type = "button"; eye.setAttribute("aria-label", "Show password");
eye.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M12 5C6.5 5 2.7 9.1 1.5 12c1.2 2.9 5 7 10.5 7s9.3-4.1 10.5-7C21.3 9.1 17.5 5 12 5zm0 11.2A4.2 4.2 0 1 1 12 7.8a4.2 4.2 0 0 1 0 8.4zm0-6.4a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z"/></svg>';
eye.onclick = () => { i.type = i.type === "password" ? "text" : "password"; eye.classList.toggle("on", i.type === "text"); };
box.appendChild(eye);
}
w.appendChild(box); form.appendChild(w);
return i;
}
function acToggle(form, label, on, sub){
const w = el("label", "actog");
const c = el("input"); c.type = "checkbox"; c.checked = !!on;
const sw = el("span", "acsw");
const txt = el("span", "actogt"); txt.appendChild(el("span", "", label)); if (sub) txt.appendChild(el("small", "", sub));
w.append(c, sw, txt); form.appendChild(w);
return c;
}
const acErr = form => { const p = el("p", "acerr"); p.setAttribute("role", "alert"); form.appendChild(p); return p; };
function busy(btn, on, text){ btn.disabled = on; if (on){ btn.dataset.t = btn.textContent; btn.textContent = "…"; } else btn.textContent = text || btn.dataset.t || btn.textContent; }
function acLinks(foot, items){
const p = el("p", "aclinks");
items.forEach((it, i) => {
if (i) p.appendChild(el("span", "acsep", "|"));
if (it.text) p.appendChild(el("span", "", it.text));
if (it.link){ const a = el("button", "aclink", it.link); a.type = "button"; a.onclick = it.go; p.appendChild(a); }
});
foot.appendChild(p);
}
function trackOrder(){
if (ACCT){ openMember("orders"); return; }
if (botName()) openUrl("https://t.me/" + botName());
}
function needServer(body){
if (acctApi()) return false;
body.appendChild(el("p", "mnote", "Accounts are not available right now. Please contact us on Telegram."));
return true;
}

// ---------- Log In ----------
function openLogin(prefill){
const S = acctSheet("Log In");
if (needServer(S.body)) return;
const f = el("form", "acform"); f.noValidate = true;
const em = acField(f, "Email", "email", "email", { auto: "email", value: prefill || "" });
const pw = acField(f, "Password", "password", "password", { auto: "current-password" });
const row = el("div", "acrow");
const rem = acToggle(row, "Remember me", true);
const fg = el("button", "aclink", "Forgot Password"); fg.type = "button"; fg.onclick = () => openForgot(em.value.trim());
row.appendChild(fg); f.appendChild(row);
const err = acErr(f);
S.body.appendChild(f);
const go = el("button", "acgo", "LOG IN"); go.type = "button";
const ready = () => { go.classList.toggle("ready", !!(em.value.trim() && pw.value)); };
em.oninput = pw.oninput = ready; ready();
go.onclick = async () => {
err.textContent = "";
if (!em.value.trim() || !pw.value){ err.textContent = isKmUI() ? "សូមបញ្ចូលអ៊ីមែល និងពាក្យសម្ងាត់។" : "Please enter your email and password."; return; }
busy(go, true);
try { const j = await acctCall({ action: "login", email: em.value.trim(), password: pw.value, remember: rem.checked }); saveSession(j.session, rem.checked); setAcct(j.account, j.orders); openMember(); }
catch (e){ err.textContent = e.message; busy(go, false); }
};
f.onsubmit = e => { e.preventDefault(); go.click(); };
S.foot.appendChild(go);
acLinks(S.foot, [{ text: "Don't have an account?", link: "Create Account", go: openRegister }, { link: "Track Order", go: trackOrder }]);
setTimeout(() => (prefill ? pw : em).focus(), 50);
}

// ---------- Create Account ----------
function openRegister(){
const S = acctSheet("Create Account");
if (needServer(S.body)) return;
const u = (inTelegram && tg.initDataUnsafe && tg.initDataUnsafe.user) || {};
const f = el("form", "acform"); f.noValidate = true;
const fn = acField(f, "First Name", "firstName", "text", { req: true, auto: "given-name", value: u.first_name || "" });
const ln = acField(f, "Last Name", "lastName", "text", { req: true, auto: "family-name", value: u.last_name || "" });
const ph = acField(f, "Phone", "phone", "tel", { req: true, auto: "tel" });
const em = acField(f, "Email", "email", "email", { req: true, auto: "email" });
const reqBtn = el("button", "aclink acreq", "Requirements"); reqBtn.type = "button";
const pw = acField(f, "Password", "password", "password", { req: true, auto: "new-password", extra: reqBtn });
const hint = el("ul", "achint"); hint.hidden = true;
const rules = [["len", "At least 8 characters"], ["let", "At least 1 letter"], ["num", "At least 1 number"]];
for (const [k, t] of rules){ const li = el("li", "", t); li.dataset.k = k; hint.appendChild(li); }
pw.closest(".acf").appendChild(hint);
reqBtn.onclick = e => { e.preventDefault(); hint.hidden = !hint.hidden; };
pw.oninput = () => {
const v = pw.value, okk = { len: v.length >= 8, let: /[A-Za-z]/.test(v), num: /\d/.test(v) };
hint.querySelectorAll("li").forEach(li => li.classList.toggle("ok", okk[li.dataset.k]));
if (v && !Object.values(okk).every(Boolean)) hint.hidden = false;
};
const news = acToggle(f, "Sign Up for ID Mall News", true, "Receive updates about new releases, promotions, events, and more.");
f.appendChild(el("p", "acprivacy", "ID Mall does not share or sell personal information."));
const err = acErr(f);
S.body.appendChild(f);
const go = el("button", "acgo ready", "CREATE ACCOUNT"); go.type = "button";
go.onclick = async () => {
err.textContent = "";
busy(go, true);
try {
const j = await acctCall({ action: "register", firstName: fn.value, lastName: ln.value, phone: ph.value, email: em.value, password: pw.value, news: news.checked });
saveSession(j.session, true); setAcct(j.account, j.orders); openMember("welcome");
} catch (e){ err.textContent = e.message; busy(go, false); }
};
f.onsubmit = e => { e.preventDefault(); go.click(); };
S.foot.appendChild(go);
acLinks(S.foot, [{ text: "Already have an account?", link: "Log In", go: () => openLogin(em.value.trim()) }]);
setTimeout(() => (fn.value ? ph : fn).focus(), 50);
}

// ---------- Forgot Password ----------
function openForgot(prefill){
const S = acctSheet("Forgot Password");
if (needServer(S.body)) return;
const f = el("form", "acform"); f.noValidate = true;
f.appendChild(el("p", "acnote", "Enter your account email. If your account is linked to Telegram, we'll send a 6-digit code to your Telegram chat with our bot. If not, our team will contact you."));
const em = acField(f, "Email", "email", "email", { req: true, auto: "email", value: prefill || "" });
const step2 = el("div", "acstep2"); step2.hidden = true; f.appendChild(step2);
const code = acField(step2, "Code", "code", "text", { req: true, auto: "one-time-code" }); code.inputMode = "numeric"; code.maxLength = 6;
const pw = acField(step2, "New Password", "password", "password", { req: true, auto: "new-password" });
step2.appendChild(el("p", "acnote small", "At least 8 characters, with letters and numbers."));
const err = acErr(f);
S.body.appendChild(f);
const go = el("button", "acgo ready", "SEND CODE"); go.type = "button";
go.onclick = async () => {
err.textContent = "";
if (step2.hidden){
if (!em.value.trim()){ err.textContent = isKmUI() ? "សូមបញ្ចូលអ៊ីមែល។" : "Please enter your email."; return; }
busy(go, true);
try { await acctCall({ action: "forgot", email: em.value.trim() }); step2.hidden = false; em.readOnly = true; busy(go, false, "RESET PASSWORD"); code.focus(); }
catch (e){ err.textContent = e.message; busy(go, false); }
return;
}
busy(go, true);
try { const j = await acctCall({ action: "reset", email: em.value.trim(), code: code.value.trim(), password: pw.value }); saveSession(j.session, true); setAcct(j.account, j.orders); openMember(); }
catch (e){ err.textContent = e.message; busy(go, false); }
};
f.onsubmit = e => { e.preventDefault(); go.click(); };
S.foot.appendChild(go);
acLinks(S.foot, [{ text: "Remembered it?", link: "Log In", go: () => openLogin(em.value.trim()) }]);
}

// ---------- My Account (member card, progress, orders, details) ----------
function memCard(a){
const r = memRules(), on = a && a.status === "active", card = el("div", "memcard" + (on ? " on" : ""));
card.appendChild(el("div", "memlogo", "ID MALL"));
card.appendChild(el("div", "memkind", on ? "MEMBER" : "MEMBERSHIP"));
if (a && a.cardNo){ const cn = el("div", "memno"); cn.append(el("small", "", "CARD NO."), el("span", "", a.cardNo)); card.appendChild(cn); }
card.appendChild(el("div", "memname", a ? [a.firstName, a.lastName].filter(Boolean).join(" ") : "Your name"));
const foot = el("div", "memfoot");
foot.appendChild(el("span", "", a && a.memberNo ? "No. " + String(a.memberNo).padStart(5, "0") : "Signed up"));
foot.appendChild(el("span", "", on ? r.percent + "% OFF FULL PRICE" : (a ? (a.points || 0) : 0) + " POINTS"));
card.appendChild(foot);
return card;
}
function memProgress(a){
const r = memRules(), pts = a ? a.points || 0 : 0, on = a && a.status === "active";
const box = el("div", "memprog");
const top = el("div", "memprogtop"); top.append(el("strong", "", String(pts)), el("span", "", "points"));
const worth = Math.floor(pts / r.block) * r.blockValue;
top.appendChild(el("em", "ptworth", worth ? "= " + money(worth) + " off" : ""));
box.appendChild(top);
const bar = el("div", "membar"), fill = el("i", ""); bar.appendChild(fill);
const toNext = r.block - (pts % r.block);
requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = ((pts % r.block) / r.block * 100) + "%"; }));
box.appendChild(bar);
box.appendChild(el("p", "memleft", toNext + " more points to your next " + money(r.blockValue) + " off."));
box.appendChild(el("p", "memrule", on ? "⭐ You're a member: " + r.percent + "% off full-price items on every order." : "⭐ Spend " + money(r.threshold) + " or more on one order to become a member with " + r.percent + "% off full-price items."));
return box;
}
function memTerms(){
const m = shop.membership || {}, wrap = el("div", "memterms"), r = memRules();
wrap.appendChild(el("h3", "memh", "Member benefits"));
const ben = el("div", "membens");
for (const [ic, t, s] of [["%", r.percent + "% off", "for members, full-price items"], ["$", "$" + r.threshold, "on one order to become a member"], ["★", r.block + " pts", "= " + money(r.blockValue) + " off"]]){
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
const ST = { new: "New", confirmed: "Confirmed", shipped: "On the way", delivered: "Delivered", cancelled: "Cancelled" };
function ordersBlock(){
const w = el("div", "acorders"); w.id = "acOrders";
w.appendChild(el("h3", "memh", "My orders"));
if (!ACCT_ORDERS.length){ w.appendChild(el("p", "acnote", "No orders yet. Orders you place while logged in show here.")); return w; }
for (const o of ACCT_ORDERS){
const r = el("div", "acord");
const d = o.at ? new Date(o.at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
const left = el("div", ""); left.append(el("strong", "", "#" + o.id), el("span", "", d + " · " + o.items + (o.items === 1 ? " item" : " items")));
const right = el("div", "acordr"); right.append(el("strong", "", money(o.total)), el("span", "acst st-" + o.status, (ST[o.status] || o.status) + (o.paid ? " · Paid" : "")));
r.append(left, right); w.appendChild(r);
}
return w;
}
function detailsBlock(){
const w = el("div", "acdetails");
w.appendChild(el("h3", "memh", "My details"));
const f = el("form", "acform"); f.noValidate = true;
const fn = acField(f, "First Name", "firstName", "text", { value: ACCT.firstName });
const ln = acField(f, "Last Name", "lastName", "text", { value: ACCT.lastName });
const ph = acField(f, "Phone", "phone", "tel", { value: ACCT.phone });
const em = acField(f, "Email", "email", "email", { value: ACCT.email }); em.readOnly = true;
const news = acToggle(f, "Sign Up for ID Mall News", ACCT.news);
const err = acErr(f);
const save = el("button", "acgo ready acsave", "SAVE"); save.type = "button";
save.onclick = async () => {
err.textContent = ""; busy(save, true);
try { const j = await acctCall({ action: "update", firstName: fn.value, lastName: ln.value, phone: ph.value, news: news.checked }); setAcct(j.account, j.orders); busy(save, false, "SAVED ✓"); setTimeout(() => { save.textContent = "SAVE"; }, 1500); }
catch (e){ err.textContent = e.message; busy(save, false); }
};
f.appendChild(save); w.appendChild(f);
return w;
}
openMember = function(focus){
if (typeof focus !== "string") focus = "";
if (!ACCT) return openLogin();
const S = acctSheet("My Account");
const hero = el("div", "memhero");
hero.appendChild(el("h2", "memtitle", (focus === "welcome" ? "Welcome, " : "Hi, ") + (ACCT.firstName || "")));
hero.appendChild(el("p", "memintro", (shop.membership && shop.membership.intro) || ""));
S.body.append(hero, memCard(ACCT), memProgress(ACCT), ordersBlock(), memTerms(), detailsBlock());
const out = el("button", "acgo acout", "LOG OUT"); out.type = "button";
out.onclick = async () => { busy(out, true); try { await acctCall({ action: "logout" }); } catch {} saveSession(null); setAcct(null); S.close(); };
S.foot.appendChild(out);
if (focus === "orders") setTimeout(() => $("acOrders") && $("acOrders").scrollIntoView({ behavior: "smooth" }), 200);
acctCall({ action: "me" }).then(j => { setAcct(j.account, j.orders); if (!document.body.contains(S.m)) return;
const oc = S.body.querySelector(".memcard"); if (oc) oc.replaceWith(memCard(ACCT));
const op = S.body.querySelector(".memprog"); if (op) op.replaceWith(memProgress(ACCT));
const oo = $("acOrders"); if (oo) oo.replaceWith(ordersBlock());
}).catch(e => { if (e.status === 401){ saveSession(null); setAcct(null); S.close(); openLogin(); } });
};
document.addEventListener("DOMContentLoaded", () => setTimeout(() => { acctButton(); acctRefresh(); }, 700));
if (document.readyState !== "loading") setTimeout(() => { acctButton(); acctRefresh(); }, 700);
