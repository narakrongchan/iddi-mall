// IDDI Mall Telegram bot (@IDDI_Mall_bot) — Cloudflare Worker iddi-mall-bot.
// Settings in Cloudflare: BOT_TOKEN, WEBHOOK_SECRET (secrets), ORDER_GROUP_ID, SELLER_CHAT_ID,
// WEBAPP_URL, optional BANK_DETAILS / PAYMENT_PROVIDER_TOKEN / REPORT_CHAT_ID, and the KV binding ORDERS.
// Daily sales report: add a Cron trigger "0 15 * * *" (10 PM Cambodia time). It goes to REPORT_CHAT_ID,
// or SELLER_CHAT_ID if that isn't set. Staff can also type /report in the order group or the seller chat.
// Accounts & membership: the shop calls POST /api/account (email + password); /members lists them for staff.
// Order workflow: each new order is given to a shop in turn (queue, by brand) and the group follows the steps
// Accept → Photo checked → Payment received (+ reference) → Shipped → Customer received → Delivered.
// Add a second Cron trigger "*/30 * * * *" for the 3-hour delay alerts (quiet 10 PM – 8 AM).
// Shop staff are mentioned by the "telegram" field of each store in products.json (e.g. "@dara @sok").
// /performance [today|yesterday|month|2026-12] = team & shop performance report.
// Offline Order group (OFFLINE_GROUP_ID): staff record shop sales with /sold, /return, /stock, /iam, /undo;
// they come off the website stock, and the 10 PM report (REPORT_CHAT_ID) includes them.
const STATUS = { new: "🆕 New", confirmed: "✅ Confirmed", shipped: "🚚 On the way", delivered: "📦 Delivered", cancelled: "❌ Cancelled" };
const PAY_LABEL = { cod: "Cash on delivery", transfer: "Bank transfer", card: "Card in Telegram" };
// Khmer wording for customers who ordered with the shop set to ខ្មែរ (order.lang === "km").
const STATUS_KM = { new: "🆕 ថ្មី", confirmed: "✅ បានបញ្ជាក់", shipped: "🚚 កំពុងដឹកជញ្ជូន", delivered: "📦 បានប្រគល់ជូន", cancelled: "❌ បានលុបចោល" };
const PAY_KM = { cod: "បង់ប្រាក់ពេលទទួលទំនិញ", transfer: "ផ្ទេរតាមធនាគារ", card: "កាតក្នុង Telegram" };
const isKm = (o) => !!o && o.lang === "km";
const tr = (o, en, km) => isKm(o) ? km : en;
const WEB_LIMIT = 5;
const WEB_WINDOW = 10 * 60;
const LOG_MAX = 20;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const money = (shop, n) => (shop.currencySymbol || "") + n.toFixed(2);
const round2 = (n) => Math.round(n * 100) / 100;
const round6 = (n) => Math.round(n * 1e6) / 1e6;
const mapLink = (loc) => `https://maps.google.com/?q=${loc.lat},${loc.lng}`;
const lineName = (l) => l.opts ? `${l.name} (${Object.entries(l.opts).map(([k, v]) => `${k}: ${v}`).join(", ")})` : l.name;

function fmtDate(shop, iso, opts) {
  const d = iso ? new Date(iso) : null;
  if (!d || isNaN(d)) return "";
  try {
    return new Intl.DateTimeFormat("en-GB", { timeZone: shop.timeZone || "Asia/Phnom_Penh", hour12: false, ...opts }).format(d);
  } catch {
    return d.toISOString().slice(0, 16).replace("T", " ");
  }
}
function orderDate(shop, iso) {
  return fmtDate(shop, iso, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
const logDate = (shop, iso) => fmtDate(shop, iso, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...headers } });

function buildOrder(shop, raw, cardEnabled) {
  let data;
  try {
    data = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    return { error: "Your order couldn't be read. Please open the shop and try again." };
  }
  if (!data || data.v !== 1 || !Array.isArray(data.items) || !data.items.length)
    return { error: data && data.lang === "km" ? "កន្ត្រករបស់អ្នកទទេ។ សូមបន្ថែមទំនិញ ហើយព្យាយាមម្តងទៀត។" : "Your cart was empty. Please add something and try again." };
  const K = data.lang === "km";
  const E = (en, km) => ({ error: K ? km : en });
  const lines = [];
  for (const it of data.items.slice(0, 50)) {
    const [id, qty, rawOpts] = Array.isArray(it) ? it : [];
    const p = shop.products.find((x) => x.id === id);
    if (!p) return E("One of the products is no longer available. Please open the shop again.", "ទំនិញមួយមិនមានលក់ទៀតទេ។ សូមបើកហាងម្តងទៀត។");
    if (!p.inStock) return E(`Sorry, ${p.name} just sold out. Please remove it and order again.`, `សូមអភ័យទោស ${p.name} ទើបតែអស់ពីស្តុក។ សូមដកវាចេញ ហើយកម្មង់ម្តងទៀត។`);
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) return E("A quantity in your order wasn't valid. Please try again.", "ចំនួនទំនិញក្នុងការកម្មង់មិនត្រឹមត្រូវ។ សូមព្យាយាមម្តងទៀត។");
    if (typeof p.stock === "number" && qty > p.stock) return E(`Sorry, only ${p.stock} of ${p.name} left. Please change the quantity and order again.`, `សូមអភ័យទោស ${p.name} នៅសល់តែ ${p.stock} ប៉ុណ្ណោះ។ សូមកែចំនួន ហើយកម្មង់ម្តងទៀត។`);
    const opts = {};
    const given = rawOpts && typeof rawOpts === "object" ? rawOpts : {};
    for (const [k, choices] of Object.entries(p.options || {})) {
      if (!Array.isArray(choices) || !choices.length) continue;
      if (!choices.includes(given[k])) return E(`Please choose a ${k.toLowerCase()} for ${p.name} and order again.`, `សូមជ្រើសរើស ${k} សម្រាប់ ${p.name} ហើយកម្មង់ម្តងទៀត។`);
      opts[k] = given[k];
    }
    const sale = typeof p.discountPrice === "number" && p.discountPrice > 0 && p.discountPrice < p.price;
    lines.push({
      id: p.id,
      name: p.name,
      price: sale ? p.discountPrice : p.price,
      qty,
      ...Object.keys(opts).length ? { opts } : {},
      ...sale ? { was: p.price } : {},
      ...p.season ? { season: p.season } : {}
    });
  }
  const str = (v, max) => typeof v === "string" ? v.trim().slice(0, max) : "";
  const name = str(data.name, 80), phone = str(data.phone, 30), address = str(data.address, 300);
  if (!name || !phone || !address) return E("Your name, phone number and address are needed to deliver the order.", "យើងត្រូវការឈ្មោះ លេខទូរស័ព្ទ និងអាសយដ្ឋានរបស់អ្នក ដើម្បីដឹកជញ្ជូន។");
  let pay = ["cod", "transfer", "card"].includes(data.pay) ? data.pay : "cod";
  if (pay === "card" && !cardEnabled) pay = "cod";
  const items = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const delivery = typeof shop.deliveryFee === "number" ? shop.deliveryFee : null;
  let email = str(data.email, 120);
  if (email && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) email = "";
  let loc = null;
  const L = data.loc;
  if (L && Number.isFinite(L.lat) && Number.isFinite(L.lng) && Math.abs(L.lat) <= 90 && Math.abs(L.lng) <= 180) {
    loc = { lat: round6(L.lat), lng: round6(L.lng), label: str(L.label, 30) || "Pin" };
  }
  return { order: {
    lines, name, phone, address,
    note: str(data.note, 200),
    pay,
    ...email ? { email } : {},
    ...loc ? { loc } : {},
    items: round2(items),
    delivery: delivery == null ? null : round2(delivery),
    total: round2(items + (delivery || 0)),
    currency: shop.currency || "USD",
    status: "new",
    paid: false,
    ...K ? { lang: "km" } : {}
  } };
}

// Discount lines: member 10%, points used, and any extra discount from staff.
function discLines(shop, o, km) {
  const md = typeof o.memberDisc === "number" ? o.memberDisc : 0, pd = o.pointsDisc || 0;
  const other = round2((o.discount || 0) - md - pd);
  let t = "";
  if (md > 0) t += `${km ? "⭐ សមាជិក (ទំនិញតម្លៃពេញ)" : "⭐ Member discount (full-price items)"} — −${money(shop, md)}\n`;
  if (pd > 0) t += `${km ? `🎁 ប្រើ ${o.pointsUsed} ពិន្ទុ` : `🎁 ${o.pointsUsed} points used`} — −${money(shop, pd)}\n`;
  if (other > 0.004) t += `${km ? "បញ្ចុះតម្លៃ" : "Discount"} — −${money(shop, other)}\n`;
  return t;
}

function lineCode(shop, l) {
  try { const p = (shop.products || []).find((x) => x.id === l.id); return p ? skuOf(p, l.opts) : ""; } catch { return ""; }
}

function orderText(shop, o, forSeller) {
  const rows = o.lines.map((l) => `• ${esc(lineName(l))} × ${l.qty} — ${money(shop, l.price * l.qty)}${l.was ? ` <s>${money(shop, l.was * l.qty)}</s>` : ""}` +
    (forSeller && lineCode(shop, l) ? `\n   🏷 <i>Code: ${esc(lineCode(shop, l))}</i>` : "") +
    (forSeller && l.sn ? `\n   🔢 <i>S/N: ${esc(l.sn)}</i>` : "")).join("\n");
  const pending = o.delivery == null;
  const when = orderDate(shop, o.createdAt);
  if (!forSeller && isKm(o)) {
    return `<b>ការកម្មង់ #${o.id}</b> · ${STATUS_KM[o.status]}${o.paid ? " · 💳 បានបង់ប្រាក់" : ""}\n` +
      (when ? `🕒 ${when}\n` : "") +
      `\n${rows}\n` +
      (o.discount ? discLines(shop, o, true) : "") +
      (pending ? `ថ្លៃដឹកជញ្ជូន — <i>នឹងបញ្ជាក់ជូន (អាស្រ័យលើទីតាំង)</i>\n<b>សរុប — ${money(shop, o.total)} + ថ្លៃដឹកជញ្ជូន</b>\n`
        : `ថ្លៃដឹកជញ្ជូន — ${money(shop, o.delivery)}\n<b>សរុប — ${money(shop, o.total)}</b>\n`) +
      `\nការបង់ប្រាក់៖ ${PAY_KM[o.pay]}\nដឹកជូន៖ ${esc(o.name)}, ${esc(o.address)}`;
  }
  if (forSeller) return staffOrderText(shop, o, rows, when, pending);
  let t = `<b>Order #${o.id}</b> · ${STATUS[o.status]}${o.paid ? " · 💳 Paid" : ""}\n` +
    (when ? `🕒 ${when}\n` : "") +
    `\n${rows}\n` +
    (o.discount ? discLines(shop, o, false) : "") +
    (pending ? `Delivery — <i>to be confirmed (depends on location)</i>\n<b>Total — ${money(shop, o.total)} + delivery</b>\n`
      : `Delivery — ${money(shop, o.delivery)}\n<b>Total — ${money(shop, o.total)}</b>\n`) +
    `\nPayment: ${PAY_LABEL[o.pay]}\n`;
  if (forSeller) {
    if (o.wf) {
      t += `\n🏬 <b>Shop: ${esc(o.wf.shop || "no shop has stock — owner please decide")}</b>${o.wf.mention ? " " + esc(o.wf.mention) : ""}\n`;
      const n = nextStep(o);
      if (n) t += `➡️ Next step: ${n.btn}\n`;
    }
    t += `\n👤 ${esc(o.name)}${o.member ? " ⭐ <b>Member</b>" : ""}\n📞 ${esc(o.phone)}\n`;
    if (isKm(o)) t += `🇰🇭 Customer uses Khmer (bot replies to them in Khmer)\n`;
    if (o.email) t += `✉️ ${esc(o.email)}\n`;
    if (o.acct) t += `🔐 Account: ${esc(o.acct)}${o.member ? ` · ⭐ Member #${String(o.member).padStart(5, "0")}` : ""}\n`;
    t += `🏠 ${esc(o.address)}\n`;
    if (o.loc) t += `📍 <a href="${mapLink(o.loc)}">Open map (${esc(o.loc.label)})</a>\n`;
    if (o.note) t += `📝 ${esc(o.note)}\n`;
    if (o.source === "web") t += `🌐 Ordered on the website — contact the customer by phone${o.email ? " or email" : ""}`;
    else t += `Telegram: ${o.username ? "@" + esc(o.username) : `<a href="tg://user?id=${o.customerId}">open chat</a>`}`;
    if (o.invoiceNo) t += `\n🧾 E-Receipt ${receiptNo(o)}`;
    if (Array.isArray(o.log) && o.log.length) {
      t += `\n\n📋 <b>Team activity</b>\n` + o.log.map((e) => `${logDate(shop, e.t)} · ${esc(e.a)} — <b>${esc(e.by)}</b>`).join("\n");
    }
  } else {
    t += `Deliver to: ${esc(o.name)}, ${esc(o.address)}`;
  }
  return t;
}

// "5 h 12 min", "25 min", "1 day 3 h"
function durText(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (d) return `${d} day${d > 1 ? "s" : ""}${h % 24 ? ` ${h % 24} h` : ""}`;
  return `${h} h${m % 60 ? ` ${m % 60} min` : ""}`;
}
// Summary of a closed case: total time, same day or not, late steps, who did the work.
function closeSummary(shop, o) {
  const st = wfSteps(o), d = st.delivered;
  const start = Date.parse(o.createdAt), end = Date.parse(d ? d.t : o.updatedAt) || Date.now();
  const sameDay = fmtDate(shop, new Date(start).toISOString(), { year: "numeric", month: "numeric", day: "numeric" }) === fmtDate(shop, new Date(end).toISOString(), { year: "numeric", month: "numeric", day: "numeric" });
  let prev = start, late = 0;
  const who = new Map();
  for (const x of WF) { const v = st[x.k]; if (!v) continue; const t = Date.parse(v.t); if (t - prev > STEP_ALERT_MS) late++; prev = t; if (!/^Customer/.test(v.by)) who.set(v.by, (who.get(v.by) || 0) + 1); }
  return { took: durText(end - start), sameDay, late, who: [...who].map(([n, c]) => `${n} (${c})`).join(", ") };
}

// Staff copy of an order: clear blocks (items, money, customer, shop + step tracker, history).
// The long rule line also makes Telegram draw the message wider.
const RULE = "━━━━━━━━━━━━━━━━━━━━━━";
function staffOrderText(shop, o, _rows, when, pending) {
  const L = [];
  const closed = o.status === "delivered";
  if (closed) {
    const c = closeSummary(shop, o);
    L.push(`✅ <b>CASE CLOSED  ·  ORDER #${o.id}</b>`);
    L.push(`📦 Delivered${o.paid ? "  ·  💳 Paid" : ""}${o.invoiceNo ? `  ·  🧾 E-Receipt ${receiptNo(o)}` : ""}`);
    L.push(`⏱ Done in <b>${c.took}</b>  ·  ${c.sameDay ? "✅ same day" : "⚠️ not same day"}${c.late ? `  ·  ⏰ ${c.late} late step${c.late > 1 ? "s" : ""}` : ""}`);
    if (c.who) L.push(`👥 Team: ${esc(c.who)}`);
    if (when) L.push(`🕒 Ordered ${when}`);
  } else if (o.status === "cancelled") {
    const x = [...(o.log || [])].reverse().find((e) => e.a === STATUS.cancelled);
    L.push(`❌ <b>CANCELLED  ·  ORDER #${o.id}</b>`);
    if (x) L.push(`by <b>${esc(x.by)}</b>, ${logDate(shop, x.t)}`);
    if (when) L.push(`🕒 Ordered ${when}`);
  } else {
    L.push(`🛍 <b>ORDER #${o.id}</b>  ·  ${STATUS[o.status]}${o.paid ? "  ·  💳 <b>PAID</b>" : ""}`);
    if (when) L.push(`🕒 ${when}`);
  }
  L.push(RULE, `📦 <b>ITEMS (${o.lines.reduce((a, l) => a + l.qty, 0)})</b>`);
  o.lines.forEach((l, i) => {
    const opts = l.opts ? Object.entries(l.opts).map(([k, v]) => `${esc(k)} ${esc(v)}`).join("  ·  ") : "";
    L.push(`<b>${i + 1}. ${esc(l.name)}</b>`);
    L.push(`      <b>${opts ? opts + "  ·  " : ""}Qty ${l.qty}  ·  ${money(shop, l.price * l.qty)}</b>${l.was ? `  <s>${money(shop, l.was * l.qty)}</s>` : ""}`);
    const code = lineCode(shop, l);
    if (code) L.push(`      🏷 <b><code>${esc(code)}</code></b>`);
    if (l.sn) L.push(`      🔢 S/N: ${esc(l.sn)}`);
  });
  L.push(RULE);
  const disc = o.discount ? discLines(shop, o, false).trim() : "";
  if (disc) L.push(disc);
  L.push(`🚚 Delivery:  ${pending ? "<i>to be confirmed</i>" : money(shop, o.delivery)}`);
  L.push(`💰 <b>TOTAL:  ${money(shop, o.total)}${pending ? " + delivery" : ""}</b>`);
  L.push(`💳 Payment:  ${PAY_LABEL[o.pay]}`);
  L.push(RULE, `👤 <b>CUSTOMER</b>`);
  L.push(`${esc(o.name)}${o.member ? `  ⭐ <b>Member${o.member ? " #" + String(o.member).padStart(5, "0") : ""}</b>` : ""}`);
  L.push(`📞 ${esc(o.phone)}`);
  if (o.email) L.push(`✉️ ${esc(o.email)}`);
  if (o.acct) L.push(`🔐 Account: ${esc(o.acct)}`);
  L.push(`🏠 ${esc(o.address)}`);
  if (o.loc) L.push(`📍 <a href="${mapLink(o.loc)}">Open map (${esc(o.loc.label)})</a>`);
  if (o.note) L.push(`📝 <i>${esc(o.note)}</i>`);
  if (isKm(o)) L.push(`🇰🇭 Speaks Khmer (bot replies in Khmer)`);
  L.push(o.source === "web" ? `🌐 Website order — call the customer${o.email ? " or email" : ""}`
    : `💬 Telegram: ${o.username ? "@" + esc(o.username) : `<a href="tg://user?id=${o.customerId}">open chat</a>`}`);
  if (o.invoiceNo && !closed) L.push(`🧾 E-Receipt ${receiptNo(o)}`);
  if (o.wf) {
    L.push(RULE, `🏬 <b>SHOP:  ${esc(o.wf.shop || "no shop has stock — owner please decide")}</b>${o.wf.mention ? " " + esc(o.wf.mention) : ""}`);
    L.push(`<b>${closed ? "STEPS" : "PROGRESS"}</b>`);
    const st = wfSteps(o), n = nextStep(o), cancelled = o.status === "cancelled";
    let prevT = Date.parse(o.createdAt);
    WF.forEach((x, i) => {
      const d = st[x.k];
      const label = x.done.replace(/^\S+\s/, "").replace(/ — case closed$/, "");
      if (d) {
        const t = Date.parse(d.t), gap = t - prevT; prevT = t;
        L.push(`✅ ${i + 1}. ${esc(label)}\n      — <b>${esc(d.by)}</b>, ${logDate(shop, d.t)}${closed ? `  (+${durText(gap)}${gap > STEP_ALERT_MS ? " ⏰" : ""})` : ""}${d.ref ? ` · ref <code>${esc(d.ref)}</code>` : ""}`);
      }
      else if (!cancelled && n && n.k === x.k) L.push(`👉 <b>${i + 1}. ${esc(x.btn.replace(/^\S+\s/, "").replace(/ →.*$/, ""))}  ← NEXT</b>`);
      else L.push(`▫️ ${i + 1}. ${esc(label.replace(/ — case closed$/, ""))}`);
    });
    if (cancelled) L.push(`❌ <b>Order cancelled</b>`);
  }
  // Step entries are already in the checklist above, so history keeps only the other changes.
  const stepNames = new Set([...WF.map((x) => x.done), ...(o.wf ? Object.values(STATUS) : [])]);
  const other = (o.log || []).filter((e) => !stepNames.has(e.a) && !(o.wf && /^💰 Payment received/.test(e.a)));
  if (other.length) {
    L.push(RULE, `📋 <b>HISTORY</b>`);
    other.forEach((e) => L.push(`${logDate(shop, e.t)} · ${esc(e.a)} — <b>${esc(e.by)}</b>`));
  }
  return L.join("\n");
}

function payAsk(shop, o, details) {
  return tr(o, `🏦 Please transfer <b>${money(shop, o.total)}</b> to:\n${details}\n\nAdd <b>#${o.id}</b> as the reference, then send a photo of the receipt here.`,
    `🏦 សូមផ្ទេរប្រាក់ <b>${money(shop, o.total)}</b> ទៅ៖\n${details}\n\nសូមសរសេរ <b>#${o.id}</b> ក្នុងចំណាំ (reference) រួចផ្ញើរូបថតបង្កាន់ដៃមកទីនេះ។`);
}

// ---------- Order workflow (order group) ----------
const WF = [
  { k: "accept", btn: "🙋 Accept order (we have stock)", done: "🙋 Accepted the order" },
  { k: "photo", btn: "📸 Photo checked with customer", done: "📸 Photo checked with customer" },
  { k: "paid", btn: "💰 Payment received → send reference", done: "💰 Payment received" },
  { k: "shipped", btn: "🚚 Shipped", done: "🚚 Shipped" },
  { k: "received", btn: "📬 Customer received it", done: "📬 Customer received the parcel" },
  { k: "delivered", btn: "📦 Delivered → close case", done: "📦 Delivered — case closed" }
];
const STEP_ALERT_MS = 3 * 3600e3, DAY_MS = 24 * 3600e3;
const wfSteps = (o) => (o.wf && o.wf.steps) || {};
const nextStep = (o) => ["cancelled", "delivered"].includes(o.status) ? null : WF.find((x) => !wfSteps(o)[x.k]) || null;
const lastStepAt = (o) => Math.max(Date.parse(o.createdAt) || 0, Date.parse(o.wf && o.wf.at) || 0, ...Object.values(wfSteps(o)).map((x) => Date.parse(x.t) || 0));
function stepDone(o, k, user, extra, noLog) {
  o.wf = o.wf || { tried: [], steps: {} };
  o.wf.steps = o.wf.steps || {};
  const by = typeof user === "string" ? user : whoName(user);
  o.wf.steps[k] = { t: new Date().toISOString(), by, ...(user && user.id ? { uid: user.id } : {}), ...(extra || {}) };
  o.wf.alertAt = null;
  if (!noLog) { o.log = o.log || []; o.log.push({ a: (WF.find((x) => x.k === k) || {}).done || k, by, t: o.wf.steps[k].t }); if (o.log.length > LOG_MAX) o.log = o.log.slice(-LOG_MAX); }
}

function sellerButtons(o) {
  if (o.status === "cancelled" || o.status === "delivered") return { inline_keyboard: [] };
  const n = nextStep(o), rows = [];
  if (n) rows.push([{ text: "➡️ " + n.btn, callback_data: `wf:${o.id}:${n.k}` }]);
  if (!o.paid && !wfSteps(o).shipped) rows.push([{ text: "↪️ No stock here → next shop", callback_data: `nx:${o.id}` }]);
  rows.push([{ text: o.delivery == null ? "💲 Set delivery fee" : `💲 Delivery: change (${o.delivery})`, callback_data: `df:${o.id}` }]);
  if (!o.paid && o.delivery != null) rows.push([{ text: o.receiptSentAt ? "🧾 Resend UNPAID E-Receipt" : "🧾 Send UNPAID E-Receipt (with QR)", callback_data: `rc:${o.id}` }]);
  if (!o.paid) rows.push([{ text: o.discount ? `🏷 Discount: change (${o.discount})` : "🏷 Add discount", callback_data: `dc:${o.id}` }]);
  rows.push([{ text: "❌ Cancel order", callback_data: `st:${o.id}:cancelled` }]);
  return { inline_keyboard: rows };
}

// Team performance from the workflow steps of these orders.
function perfStats(orders) {
  const people = new Map(), shops = new Map(), rows = [];
  const shopOf = (name) => { if (!shops.has(name)) shops.set(name, { name, orders: 0, done: 0, sameDay: 0, late: 0, passed: 0, hours: 0 }); return shops.get(name); };
  for (const o of orders) {
    if (!o.wf) continue;
    const S = shopOf(o.wf.shop || "(no shop)");
    S.orders++;
    if (o.wf.alerts) S.late++;
    for (const name of (o.wf.tried || []).slice(0, -1)) shopOf(name).passed++;
    const steps = WF.map((x) => [x, wfSteps(o)[x.k]]).filter(([, v]) => v).sort((a, b) => Date.parse(a[1].t) - Date.parse(b[1].t));
    let prev = Date.parse(o.createdAt);
    for (const [x, v] of steps) {
      const t = Date.parse(v.t), mins = Math.max(0, Math.round((t - prev) / 60000));
      prev = t;
      rows.push({ id: o.id, shop: o.wf.shop || "", step: x.done, by: v.by, t: v.t, mins, late: mins > 180, ref: v.ref || v.note || "" });
      if (/^Customer/.test(v.by)) continue;
      const P = people.get(v.by) || { name: v.by, steps: 0, mins: 0, late: 0 };
      P.steps++; P.mins += mins; if (mins > 180) P.late++;
      people.set(v.by, P);
    }
    const d = wfSteps(o).delivered;
    if (o.status === "delivered" && d) {
      const hrs = (Date.parse(d.t) - Date.parse(o.createdAt)) / 3600e3;
      S.done++; S.hours += hrs; if (hrs <= 24) S.sameDay++;
    }
  }
  return { people: [...people.values()].sort((a, b) => b.steps - a.steps), shops: [...shops.values()].sort((a, b) => b.orders - a.orders), rows };
}
function perfText(r, p, shop) {
  let t = `👥 <b>Team performance — ${esc(r.title.replace(/^\w+ sales — /, ""))}</b>\n<i>${esc(r.range)}</i>\n`;
  if (!p.rows.length) return t + "\nNo workflow steps in this period.";
  // Every shop is listed, also those that got no online order (Nike orders only go to Nike shops, UA orders to UA shops).
  const shops = [...p.shops];
  for (const st of (shop && shop.stores) || []) if (st.name && !shops.some((S) => S.name === st.name)) shops.push({ name: st.name, orders: 0, done: 0 });
  t += `\n🏬 <b>Shops</b>\n` + shops.map((S) => `• ${esc(S.name)}: ${S.orders} order(s) · ${S.done} closed${S.done ? ` (${S.sameDay} same day, avg ${(S.hours / S.done).toFixed(1)} h)` : ""}${S.late ? ` · ⏰ ${S.late} delayed` : ""}${S.passed ? ` · ↪️ ${S.passed} passed on (no stock)` : ""}`).join("\n");
  t += `\n\n👤 <b>People</b>\n` + p.people.map((P) => `• ${esc(P.name)}: ${P.steps} step(s) · avg ${Math.round(P.mins / P.steps)} min${P.late ? ` · ⏰ ${P.late} over 3 h` : ""}`).join("\n");
  return t + `\n\n<i>Times are counted from the step before. Every step is in the "Team steps" sheet of the Excel report.</i>`;
}

function feeButtons(shop, o) {
  const fees = Array.isArray(shop.deliveryFees) && shop.deliveryFees.length ? shop.deliveryFees : [1, 1.5, 2, 3, 5];
  const btn = (f) => ({ text: money(shop, f), callback_data: `dv:${o.id}:${Math.round(f * 100)}` });
  const rows = [];
  for (let i = 0; i < fees.length; i += 3) rows.push(fees.slice(i, i + 3).map(btn));
  rows.push([{ text: "🆓 Free", callback_data: `dv:${o.id}:0` }, { text: "✏️ Other amount", callback_data: `do:${o.id}` }]);
  rows.push([{ text: "« Back", callback_data: `bk:${o.id}` }]);
  return { inline_keyboard: rows };
}

function snButtons(o) {
  const rows = o.lines.map((l, i) => [{ text: `${l.sn ? "✏️" : "🔢"} ${i + 1}. ${lineName(l)}`.slice(0, 60), callback_data: `sx:${o.id}:${i}` }]);
  rows.push([{ text: "« Back", callback_data: `bk:${o.id}` }]);
  return { inline_keyboard: rows };
}

function discButtons(shop, o) {
  const amts = Array.isArray(shop.discountAmounts) && shop.discountAmounts.length ? shop.discountAmounts : [5, 10, 20, 50];
  const btn = (a) => ({ text: "−" + money(shop, a), callback_data: `dz:${o.id}:${Math.round(a * 100)}` });
  const rows = [];
  for (let i = 0; i < amts.length; i += 2) rows.push(amts.slice(i, i + 2).map(btn));
  rows.push([{ text: "🚫 No discount", callback_data: `dz:${o.id}:0` }, { text: "✏️ Other amount", callback_data: `dx:${o.id}` }]);
  rows.push([{ text: "« Back", callback_data: `bk:${o.id}` }]);
  return { inline_keyboard: rows };
}

const skuOf = (p, opts) => {
  if (!p) return "";
  if (Array.isArray(p.variants) && p.variants.length) {
    const v = p.variants.find((v) => Object.entries(v.opts || {}).every(([k, x]) => (opts || {})[k] === x));
    return v ? v.sku : p.variants.length === 1 ? p.variants[0].sku : "";
  }
  return p.sku || "";
};

// Receipt number shown to customers and staff, e.g. IDMALL26-00012 (year of the receipt + running number).
const receiptNo = (o) => `IDMALL${new Date(Date.parse(o.invoicedAt || o.paidAt || Date.now()) + 7 * 3600e3).toISOString().slice(2, 4)}-${String(o.invoiceNo).padStart(5, "0")}`;
// E-Receipt item row: [name, partNumber, normalPrice, qty, salePrice|null, serial|null, brand, unit]
function invoiceUrl(shop, o, base) {
  const items = o.lines.map((l) => {
    const p = shop.products.find((x) => x.id === l.id);
    const nm = l.name + (l.opts ? " · " + Object.values(l.opts).join(" / ") : "");
    const unit = p && p.subcategory === "Footwear" ? "PAIRS" : "PCS";
    return [nm, skuOf(p, l.opts), l.was || l.price, l.qty, l.was ? l.price : null, l.sn || null, (p && p.brand) || "", unit];
  });
  const when = o.paidAt || o.invoicedAt || new Date().toISOString();
  const acc = o.wf && o.wf.steps && o.wf.steps.accept;
  const d = { n: String(o.invoiceNo).padStart(6, "0"), no: receiptNo(o), t: when, name: o.name, phone: o.phone, addr: o.address, by: acc ? acc.by : "",
    items, fee: o.delivery, disc: o.discount || 0, pay: o.pay, paid: !!o.paid, rate: Number(shop.khrRate) || 4150 };
  const bytes = new TextEncoder().encode(JSON.stringify(d));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return base + "invoice.html#" + btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const whoName = (u) => {
  if (!u) return "Team";
  const n = [u.first_name, u.last_name].filter(Boolean).join(" ").trim();
  return (n || (u.username ? "@" + u.username : "Team")).slice(0, 40);
};

// ---------- Sales reports (daily message at 10 PM + Excel file) ----------
const TZ_OFFSET_MS = 7 * 3600e3; // Cambodia time (UTC+7, no daylight saving)
const CUTOFF_HOUR = 22; // a "sales day" runs from 10 PM the day before to 10 PM

const ymd = (ms) => new Date(ms + TZ_OFFSET_MS).toISOString().slice(0, 10);
const shortDay = (ms) => new Date(ms + TZ_OFFSET_MS).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
// UTC time of 10 PM Cambodia time on the given Cambodia date ("2026-12-15").
const cutoffOn = (day) => Date.parse(day + "T00:00:00Z") - TZ_OFFSET_MS + CUTOFF_HOUR * 3600e3;

// The sales day that ends at the next 10 PM after `now` (or at `now` if it is exactly 10 PM).
function salesDay(now) {
  let end = cutoffOn(ymd(now));
  if (end < now - 60e3) end += 864e5;
  return { from: end - 864e5, to: end, title: `Daily sales — ${shortDay(end - 3600e3)}`,
    range: `10 PM ${shortDay(end - 864e5)} → 10 PM ${shortDay(end)}`, file: `ID Mall sales ${ymd(end - 3600e3)}` };
}
function monthRange(y, m) {
  const from = Date.parse(`${y}-${String(m).padStart(2, "0")}-01T00:00:00Z`) - TZ_OFFSET_MS;
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  const to = Date.parse(`${next}-01T00:00:00Z`) - TZ_OFFSET_MS;
  const name = new Date(from + TZ_OFFSET_MS).toLocaleDateString("en-GB", { timeZone: "UTC", month: "long", year: "numeric" });
  return { from, to, title: `Monthly sales — ${name}`, range: `1 – ${shortDay(to - 1)}`, file: `ID Mall sales ${y}-${String(m).padStart(2, "0")}` };
}
function yearRange(y) {
  const from = Date.parse(`${y}-01-01T00:00:00Z`) - TZ_OFFSET_MS, to = Date.parse(`${y + 1}-01-01T00:00:00Z`) - TZ_OFFSET_MS;
  return { from, to, title: `Yearly sales — ${y}`, range: `1 Jan – ${shortDay(to - 1)}`, file: `ID Mall sales ${y}` };
}
// Season code like "SU26": the part before the year (SP, SU, FA, HO) and the 2-digit year.
const seasonParts = (s) => { const m = String(s || "").toUpperCase().match(/^([A-Z]+)\s*-?\s*(?:20)?(\d{2})$/); return m ? { kind: m[1], yy: +m[2] } : null; };
const SEASON_ORDER = { SP: 1, SU: 2, FA: 3, HO: 4 };
// Sales per season (online paid orders + offline net), with the same season one year earlier beside it.
function seasonRows(shop, orders, offline) {
  const map = new Map();
  const get = (s) => map.get(s) || (map.set(s, { season: s, oq: 0, oa: 0, fq: 0, fa: 0 }), map.get(s));
  const seasonOf = (l) => l.season || ((shop.products || []).find((p) => p.id === l.id) || {}).season || "(no season)";
  for (const o of orders) if (o.status !== "cancelled" && o.paid) for (const l of o.lines || []) { const x = get(seasonOf(l)); x.oq += l.qty; x.oa = round2(x.oa + l.price * l.qty); }
  for (const r of offline || []) if (!r.undone) { const x = get(seasonOf(r)); x.fq += r.qty; x.fa = round2(x.fa + r.total); }
  const list = [...map.values()].map((x) => ({ ...x, q: x.oq + x.fq, a: round2(x.oa + x.fa) }));
  const key = (s) => { const p = seasonParts(s); return p ? p.yy * 10 + (SEASON_ORDER[p.kind] || 9) : 9999; };
  list.sort((a, b) => key(a.season) - key(b.season) || a.season.localeCompare(b.season));
  return list.map((x) => {
    const p = seasonParts(x.season);
    const prev = p && list.find((y) => { const q = seasonParts(y.season); return q && q.kind === p.kind && q.yy === p.yy - 1; });
    return { ...x, prev: prev ? prev.season : "", pq: prev ? prev.q : null, pa: prev ? prev.a : null, ch: prev && prev.a ? round2((x.a - prev.a) / prev.a) : null };
  });
}

// "/report" text after the command → a time range, or null if not understood.
function reportRange(arg, now) {
  const a = String(arg || "").trim().toLowerCase();
  if (!a || a === "today") return salesDay(now);
  if (a === "yesterday") return salesDay(salesDay(now).from - 1);
  let m = a.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    const day = `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
    return isNaN(Date.parse(day)) ? null : salesDay(cutoffOn(day));
  }
  if (a === "month") { const d = ymd(now); return monthRange(+d.slice(0, 4), +d.slice(5, 7)); }
  if (a === "lastmonth" || a === "last month") { const d = ymd(now); const y = +d.slice(0, 4), mo = +d.slice(5, 7); return mo === 1 ? monthRange(y - 1, 12) : monthRange(y, mo - 1); }
  m = a.match(/^(\d{4})-(\d{1,2})$/);
  if (m && +m[2] >= 1 && +m[2] <= 12) return monthRange(+m[1], +m[2]);
  if (a === "year") return yearRange(+ymd(now).slice(0, 4));
  if (a === "lastyear" || a === "last year") return yearRange(+ymd(now).slice(0, 4) - 1);
  m = a.match(/^(\d{4})$/);
  if (m && +m[1] >= 2020 && +m[1] <= 2100) return yearRange(+m[1]);
  return null;
}

function summarize(orders) {
  const live = orders.filter((o) => o.status !== "cancelled");
  const sum = (list, f) => round2(list.reduce((s, o) => s + (Number(f(o)) || 0), 0));
  const products = new Map();
  for (const o of live) for (const l of o.lines || []) {
    const p = products.get(l.name) || { name: l.name, qty: 0, amount: 0 };
    p.qty += l.qty; p.amount = round2(p.amount + l.price * l.qty);
    products.set(l.name, p);
  }
  const byStatus = {};
  for (const o of orders) byStatus[o.status] = (byStatus[o.status] || 0) + 1;
  return {
    count: orders.length, live: live.length, cancelled: orders.length - live.length,
    total: sum(live, (o) => o.total), items: sum(live, (o) => o.items), delivery: sum(live, (o) => o.delivery), discount: sum(live, (o) => o.discount),
    paid: sum(live.filter((o) => o.paid), (o) => o.total), unpaid: sum(live.filter((o) => !o.paid), (o) => o.total),
    pendingDelivery: live.filter((o) => o.delivery == null).length,
    web: orders.filter((o) => o.source === "web").length, byStatus,
    top: [...products.values()].sort((a, b) => b.amount - a.amount || b.qty - a.qty)
  };
}

function reportText(shop, r, s) {
  const $ = (n) => money(shop, n);
  let t = `📊 <b>${esc(r.title)}</b>\n<i>${esc(r.range)}</i>\n\n`;
  if (!s.count) return t + "No orders in this period.";
  t += `🧾 Orders: <b>${s.count}</b>${s.cancelled ? ` (${s.cancelled} cancelled)` : ""}${s.web ? ` · ${s.web} from website` : ""}\n` +
    `💵 Sales: <b>${$(s.total)}</b>\n` +
    `   Items ${$(s.items)}${s.discount ? ` · Discounts −${$(s.discount)}` : ""} · Delivery ${$(s.delivery)}\n` +
    `💰 Paid: <b>${$(s.paid)}</b>\n⏳ Not paid yet: <b>${$(s.unpaid)}</b>\n`;
  if (s.pendingDelivery) t += `🚚 ${s.pendingDelivery} order(s) still need a delivery fee\n`;
  const st = Object.entries(s.byStatus).map(([k, n]) => `${STATUS[k] || k} ${n}`).join(" · ");
  if (st) t += `\n${st}\n`;
  if (s.top.length) t += `\n🏆 <b>Top products</b>\n` + s.top.slice(0, 5).map((p, i) => `${i + 1}. ${esc(p.name)} × ${p.qty} — ${$(p.amount)}`).join("\n") + "\n";
  return t + `\n📎 Full details are in the Excel file below.`;
}

// ---------- Tiny Excel (.xlsx) writer: no libraries needed ----------
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function zip(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = enc.encode(f.data), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
    h.setUint16(12, 0x21, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const cdSize = central.reduce((s, p) => s + p.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cdSize, true); e.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(e.buffer)];
  const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
  let p = 0; for (const a of all) { out.set(a, p); p += a.length; }
  return out;
}

// sheets: [{ name, widths: [..], rows: [[cell, ...], ...] }]
// cell: string | number | null | { v, s } where s = "b" bold, "m" money, "d" date (ms timestamp), "bm" bold money
function xlsx(sheets) {
  const x = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const col = (i) => { let s = ""; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
  const STYLE = { b: 1, m: 2, d: 3, bm: 4 };
  const cell = (v, ref) => {
    let s = 0;
    if (v && typeof v === "object") { s = STYLE[v.s] || 0; if (v.s === "d") v = v.v == null ? null : (v.v + TZ_OFFSET_MS) / 864e5 + 25569; else v = v.v; }
    if (v == null || v === "") return s ? `<c r="${ref}" s="${s}"/>` : "";
    if (typeof v === "number" && isFinite(v)) return `<c r="${ref}"${s ? ` s="${s}"` : ""}><v>${v}</v></c>`;
    return `<c r="${ref}" t="inlineStr"${s ? ` s="${s}"` : ""}><is><t xml:space="preserve">${x(v)}</t></is></c>`;
  };
  const sheetXml = (sh) => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    (sh.freeze ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' : "") +
    (sh.widths ? "<cols>" + sh.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("") + "</cols>" : "") +
    "<sheetData>" + sh.rows.map((r, ri) => `<row r="${ri + 1}">` + r.map((v, ci) => cell(v, col(ci) + (ri + 1))).join("") + "</row>").join("") + "</sheetData>" +
    (sh.filter && sh.rows.length > 1 ? `<autoFilter ref="A1:${col(sh.rows[0].length - 1)}${sh.rows.length}"/>` : "") +
    "</worksheet>";
  const files = [
    { name: "[Content_Types].xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("") + "</Types>" },
    { name: "_rels/.rels", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: "xl/workbook.xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
      sheets.map((s, i) => `<sheet name="${x(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("") + "</sheets></workbook>" },
    { name: "xl/_rels/workbook.xml.rels", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("") +
      `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { name: "xl/styles.xml", data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/><numFmt numFmtId="165" formatCode="dd mmm yyyy hh:mm"/></numFmts>' +
      '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
      '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
      '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
      '<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/></cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' },
    ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXml(s) }))
  ];
  return zip(files);
}

// Online orders (paid, not cancelled) + offline sales → totals per person and per shop.
function salesByPerson(orders, offline) {
  const map = new Map();
  const add = (person, shopName, kind, amt, qty) => {
    const k = person + "|" + shopName;
    const x = map.get(k) || { person, shop: shopName, online: 0, onlineN: 0, offline: 0, offlineN: 0, qty: 0 };
    if (kind === "online") { x.online = round2(x.online + amt); x.onlineN++; } else { x.offline = round2(x.offline + amt); x.offlineN += Math.sign(amt) || 1; }
    x.qty += qty; map.set(k, x);
  };
  for (const o of orders) {
    if (o.status === "cancelled" || !o.paid) continue;
    const acc = o.wf && o.wf.steps && o.wf.steps.accept;
    add(acc ? acc.by : "(not accepted)", (o.wf && o.wf.shop) || "", "online", round2(o.items - (o.discount || 0)), (o.lines || []).reduce((n, l) => n + l.qty, 0));
  }
  for (const x of offline || []) if (!x.undone) add(x.by, x.shop || "", "offline", x.total, x.qty);
  return [...map.values()].map((x) => ({ ...x, total: round2(x.online + x.offline) })).sort((a, b) => b.total - a.total);
}

function reportWorkbook(shop, r, orders, s, offline) {
  offline = offline || [];
  const M = (v) => ({ v: v == null ? null : Number(v), s: "m" });
  const D = (iso) => ({ v: iso ? Date.parse(iso) : null, s: "d" });
  const B = (v) => ({ v, s: "b" });
  const BM = (v) => ({ v, s: "bm" });
  const summary = [
    [B(r.title)], [r.range], [],
    [B("Orders"), s.count], ["Cancelled", s.cancelled], ["From website", s.web],
    [B("Sales total"), BM(s.total)], ["Items", M(s.items)], ["Discounts", M(-s.discount)], ["Delivery fees", M(s.delivery)],
    [B("Paid"), BM(s.paid)], [B("Not paid yet"), BM(s.unpaid)], [],
    [B("Product"), B("Qty"), B("Amount")], ...s.top.map((p) => [p.name, p.qty, M(p.amount)])
  ];
  const head = ["Order #", "Date & time", "Source", "Status", "Paid", "Payment", "Customer", "Phone", "Telegram", "Address", "Products", "Items", "Discount", "Delivery", "Total", "E-Receipt #", "Paid at", "Note", "Shop", "Salesperson"];
  const ordersRows = [head.map(B), ...orders.map((o) => [
    o.id, D(o.createdAt), o.source === "web" ? "Website" : "Telegram", (STATUS[o.status] || o.status).replace(/^\S+\s/, ""),
    o.paid ? "Yes" : "No", PAY_LABEL[o.pay] || o.pay, o.name, o.phone, o.username ? "@" + o.username : o.customerId ? String(o.customerId) : "",
    o.address, (o.lines || []).map((l) => `${lineName(l)} ×${l.qty}`).join("; "),
    M(o.items), M(o.discount || 0), M(o.delivery), M(o.total),
    o.invoiceNo ? receiptNo(o) : "", D(o.paidAt), o.note || "",
    (o.wf && o.wf.shop) || "", (o.wf && o.wf.steps && o.wf.steps.accept && o.wf.steps.accept.by) || ""
  ])];
  const itemHead = ["Order #", "Date & time", "Status", "Paid", "Product", "Options", "SKU", "Category", "Type", "Gender", "Season", "Qty", "Unit price", "Normal price", "Line total"];
  const itemRows = [itemHead.map(B)];
  for (const o of orders) for (const l of o.lines || []) {
    const p = (shop.products || []).find((x) => x.id === l.id);
    itemRows.push([o.id, D(o.createdAt), (STATUS[o.status] || o.status).replace(/^\S+\s/, ""), o.paid ? "Yes" : "No", l.name,
      l.opts ? Object.entries(l.opts).map(([k, v]) => `${k}: ${v}`).join(", ") : "", skuOf(p, l.opts), (p && p.category) || "", (p && p.subcategory) || "", (p && p.gender) || "", l.season || (p && p.season) || "", l.qty, M(l.price), M(l.was || l.price), M(round2(l.price * l.qty))]);
  }
  const perf = perfStats(orders);
  const teamRows = [["Order #", "Shop", "Step", "Done by", "Done at", "Minutes since previous step", "Over 3 h", "Reference / note"].map(B),
    ...perf.rows.map((x) => [x.id, x.shop, x.step, x.by, D(x.t), x.mins, x.late ? "Yes" : "", x.ref])];
  return xlsx([
    { name: "Summary", widths: [34, 10, 14], rows: summary },
    { name: "Orders", widths: [9, 18, 10, 12, 6, 16, 20, 14, 16, 36, 50, 11, 10, 10, 11, 11, 18, 30, 22, 18], rows: ordersRows, freeze: true, filter: true },
    { name: "Items", widths: [9, 18, 12, 6, 40, 24, 14, 18, 12, 10, 9, 6, 11, 12, 11], rows: itemRows, freeze: true, filter: true },
    { name: "Team steps", widths: [9, 22, 30, 20, 18, 12, 8, 30], rows: teamRows, freeze: true, filter: true },
    { name: "Offline sales", widths: [9, 18, 8, 22, 18, 16, 40, 9, 8, 6, 11, 11], freeze: true, filter: true, rows: [
      ["Sale #", "Date & time", "Type", "Shop", "Salesperson", "Code", "Product", "Season", "Size", "Qty", "Unit price", "Total"].map(B),
      ...offline.map((x) => [x.n, D(x.t), x.undone ? "Undone" : x.qty < 0 ? "Return" : "Sale", x.shop || "", x.by, x.code, x.name, x.season || (((shop.products || []).find((p) => p.id === x.id) || {}).season) || "", x.size || "", x.qty, M(x.price), M(x.undone ? 0 : x.total)])] },
    { name: "By season", widths: [12, 10, 12, 10, 12, 10, 12, 14, 10, 12, 10], freeze: true, rows: [
      ["Season", "Online qty", "Online amount", "Offline qty", "Offline amount", "Total qty", "Total amount", "Same season last year", "Last year qty", "Last year amount", "Change"].map(B),
      ...seasonRows(shop, orders, offline).map((x) => [x.season, x.oq, M(x.oa), x.fq, M(x.fa), x.q, BM(x.a), x.prev, x.pq, x.pa == null ? "" : M(x.pa), x.ch == null ? "" : (x.ch >= 0 ? "+" : "") + Math.round(x.ch * 100) + "%"])] },
    { name: "Sales by person", widths: [22, 24, 10, 12, 10, 12, 8, 12], freeze: true, rows: [
      ["Salesperson", "Shop", "Online orders", "Online amount", "Offline sales (net)", "Offline amount", "Items", "Total"].map(B),
      ...salesByPerson(orders, offline).map((x) => [x.person, x.shop, x.onlineN, M(x.online), x.offlineN, M(x.offline), x.qty, BM(x.total)])] }
  ]);
}

function makeApp(env) {
  const BOT_TOKEN = env.BOT_TOKEN || "";
  const WEBAPP_URL = (env.WEBAPP_URL || "").replace(/\/?$/, "/");
  const SELLER_CHAT_ID = String(env.SELLER_CHAT_ID || "");
  const ORDER_GROUP_ID = String(env.ORDER_GROUP_ID || "");
  const STAFF_CHATS = [...new Set([ORDER_GROUP_ID, SELLER_CHAT_ID].filter(Boolean))];
  const OFFLINE_GROUP_ID = String(env.OFFLINE_GROUP_ID || "");
  const REPORT_CHAT = String(env.REPORT_CHAT_ID || SELLER_CHAT_ID || "");
  const CARD = env.PAYMENT_PROVIDER_TOKEN || "";
  const KV = env.ORDERS;

  async function api(method, body) {
    const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {})
    });
    const j = await r.json();
    if (!j.ok) throw new Error(`${method}: ${j.description}`);
    return j.result;
  }
  const say = (chat_id, text, extra) => api("sendMessage", { chat_id, text, parse_mode: "HTML", disable_web_page_preview: true, ...extra });

  async function notifyStaff(fn) {
    for (const c of STAFF_CHATS) {
      try {
        await fn(c);
      } catch (e) {
        console.log(`Could not post to ${c}: ${e.message}`);
      }
    }
  }

  let shopCache = null;
  async function loadShop() {
    if (shopCache) return shopCache;
    const r = await fetch(WEBAPP_URL + "products.json", { cf: { cacheTtl: 60 } });
    if (!r.ok) throw new Error("products.json could not be loaded");
    return shopCache = await r.json();
  }

  function bankText(shop, html = true) {
    const e = html ? esc : (s) => s;
    if (env.BANK_DETAILS) return e(env.BANK_DETAILS);
    const b = shop.bank;
    if (!b || !b.accountNumber) return "";
    return html ? `<b>${esc(b.name || "Bank")}</b>\n${b.accountName ? esc(b.accountName) + "\n" : ""}<code>${esc(b.accountNumber)}</code>`
      : [b.name || "Bank", b.accountName, b.accountNumber].filter(Boolean).join("\n");
  }

  const shopUrl = () => WEBAPP_URL + "?v=" + Math.floor(Date.now() / 36e5).toString(36) + (CARD ? "&pay=1" : "");
  const shopKeyboard = () => ({ keyboard: [[{ text: "🛍 Open shop", web_app: { url: shopUrl() } }]], resize_keyboard: true, is_persistent: true });
  const getOrder = async (id) => KV.get("order:" + id, "json");
  const putOrder = (o) => KV.put("order:" + o.id, JSON.stringify(o));

  // ---------- Accounts & membership ----------
  // Customers create an account (email + password, PBKDF2-hashed) in the shop, or sign in.
  // Inside Telegram the account is linked to their Telegram id. Paid orders add to the account's
  // total; at shop.membership.threshold ($250) the account becomes a member and gets percent (10%)
  // off full-price items. Sale items never get the extra member discount.
  // KV: acct:<email> · tg:<telegram id> → email · sess:<token> → email · memberNext · rlacct:<ip>
  const memberRules = (shop) => {
    const m = shop.membership || {}, pv = m.pointValue || {};
    return { threshold: Number(m.threshold) || 250, percent: Number(m.percent) || 10, on: m.enabled !== false,
      perDollar: Number(m.pointsPerDollar) || 1, block: Number(pv.points) || 100, blockValue: Number(pv.value) || 5,
      expireDays: Number(m.pointsExpireDays) || 365 };
  };
  // Points run out when there has been no purchase for expireDays.
  const livePoints = (shop, a) => a && a.points > 0 && !(a.pointsAt && Date.now() - Date.parse(a.pointsAt) > memberRules(shop).expireDays * 864e5) ? a.points : 0;
  const normEmail = (e) => String(e || "").trim().toLowerCase().slice(0, 120);
  const okEmail = (e) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(e);
  const getAcct = async (email) => email ? KV.get("acct:" + email, "json") : null;
  const putAcct = (a) => KV.put("acct:" + a.email, JSON.stringify(a));
  const isActive = (a) => !!a && a.status === "active";
  // Card number for every account: random, e.g. ID 4827 1936, so it doesn't show how many accounts exist.
  // Old sequential numbers (ID26-000001) are replaced the next time the account is used.
  async function ensureCard(a) {
    if (a.cardNo && /^ID \d{4} \d{4}$/.test(a.cardNo)) return false;
    for (let i = 0; i < 20; i++) {
      const n = String(10000000 + crypto.getRandomValues(new Uint32Array(1))[0] % 90000000);
      const no = `ID ${n.slice(0, 4)} ${n.slice(4)}`;
      if (await KV.get("card:" + no)) continue;
      await KV.put("card:" + no, a.email);
      a.cardNo = no;
      return true;
    }
    return false;
  }
  const b64 = (u8) => btoa(String.fromCharCode(...u8));
  const randHex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
  async function hashPw(pw, saltB64) {
    const salt = saltB64 ? Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0)) : crypto.getRandomValues(new Uint8Array(16));
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 }, key, 256);
    return { salt: b64(salt), hash: b64(new Uint8Array(bits)) };
  }
  const pwRule = (pw) => typeof pw === "string" && pw.length >= 8 && pw.length <= 100 && /[A-Za-z]/.test(pw) && /\d/.test(pw);
  async function newSession(email, remember) {
    const token = randHex(24);
    await KV.put("sess:" + token, email + "|" + Date.now(), { expirationTtl: remember ? 30 * 86400 : 86400 });
    return token;
  }
  // A session stops working once the password is changed after it was made.
  async function sessionAcct(token) {
    if (typeof token !== "string" || !/^[0-9a-f]{48}$/.test(token)) return null;
    const v = await KV.get("sess:" + token); if (!v) return null;
    const [email, at] = v.split("|");
    const a = await getAcct(email);
    return a && !(a.pwAt && Number(at) < a.pwAt) ? a : null;
  }
  async function verifyInitData(initData) {
    if (!initData || typeof initData !== "string" || !BOT_TOKEN) return null;
    const params = new URLSearchParams(initData);
    const hash = params.get("hash"); if (!hash) return null;
    params.delete("hash");
    const check = [...params.entries()].sort(([a], [b]) => a < b ? -1 : 1).map(([k, v]) => `${k}=${v}`).join("\n");
    const enc = new TextEncoder();
    const hmac = async (keyBytes, msg) => new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), enc.encode(msg)));
    const secret = await hmac(enc.encode("WebAppData"), BOT_TOKEN);
    const sig = [...await hmac(secret, check)].map((b) => b.toString(16).padStart(2, "0")).join("");
    if (sig !== hash) return null;
    if (Date.now() / 1000 - (Number(params.get("auth_date")) || 0) > 7 * 86400) return null;
    try { return JSON.parse(params.get("user") || "null"); } catch { return null; }
  }
  function acctView(shop, a) {
    const r = memberRules(shop);
    return { cardNo: a.cardNo || "", email: a.email, firstName: a.firstName || "", lastName: a.lastName || "", phone: a.phone || "", news: !!a.news,
      status: a.status || "pending", spent: round2(a.spent || 0), threshold: r.threshold, percent: r.percent,
      memberNo: a.memberNo || null, since: a.activeAt || null, telegram: !!a.tgId, joinedAt: a.joinedAt,
      points: livePoints(shop, a), block: r.block, blockValue: r.blockValue, perDollar: r.perDollar, pointsAt: a.pointsAt || null };
  }
  async function acctOrders(a) {
    const out = [];
    for (const id of (a.orders || []).slice(-10).reverse()) {
      const o = await getOrder(id);
      if (o) out.push({ id: o.id, status: o.status, paid: !!o.paid, total: o.total, at: o.createdAt, items: o.lines.reduce((s, l) => s + l.qty, 0) });
    }
    return out;
  }
  // Membership: one paid invoice of threshold ($250) or more (goods after discounts, no delivery).
  async function activateIfDue(shop, a, lang, amt, orderId) {
    const r = memberRules(shop);
    if (!r.on || isActive(a) || !(amt >= r.threshold)) return false;
    a.memberOrder = orderId;
    a.status = "active";
    a.activeAt = new Date().toISOString();
    a.memberNo = Number(await KV.get("memberNext")) || 1;
    await KV.put("memberNext", String(a.memberNo + 1));
    await putAcct(a);
    const no = String(a.memberNo).padStart(5, "0");
    if (!a.cardNo) await ensureCard(a);
    if (a.tgId) await say(a.tgId, lang === "km"
      ? `🎉 <b>សូមអបអរសាទរ!</b> អ្នកឥឡូវជាសមាជិក <b>${esc(shop.shopName)}</b> ហើយ (កាត ${esc(a.cardNo || "")})។\n⭐ អ្នកទទួលបានការបញ្ចុះតម្លៃ <b>${r.percent}%</b> លើទំនិញតម្លៃពេញ ក្នុងរាល់ការកម្មង់។\nទំនិញបញ្ចុះតម្លៃ (Sale) មិនទទួលបានការបញ្ចុះតម្លៃបន្ថែមទេ។`
      : `🎉 <b>Congratulations!</b> You're now an <b>${esc(shop.shopName)}</b> member (card ${esc(a.cardNo || "")}).\n⭐ You get <b>${r.percent}% off full-price items</b> on every order.\nSale items don't get an extra member discount.`).catch(() => {});
    await notifyStaff((c) => say(c, `⭐ New member ${a.cardNo || "#" + no}: ${esc([a.firstName, a.lastName].join(" "))} · ${esc(a.phone || "")} · ${esc(a.email)} (order #${orderId}, ${money(shop, amt)})`));
    return true;
  }
  // Which account an order belongs to: the signed-in session, else the linked Telegram id.
  async function acctFor(session, tgId) {
    const a = await sessionAcct(session);
    if (a || !tgId) return a;
    const email = await KV.get("tg:" + tgId);
    return email ? getAcct(email) : null;
  }
  // Member discount: percent off lines that are not on sale.
  async function applyMember(shop, o, session, usePoints) {
    const a = await acctFor(session, o.customerId);
    if (!a) return;
    o.acct = a.email;
    a.orders = [...(a.orders || []).filter((x) => x !== o.id), o.id].slice(-100);
    const r = memberRules(shop);
    let disc = 0;
    if (r.on && isActive(a)) {
      o.member = a.memberNo || true;
      const full = o.lines.filter((l) => !l.was).reduce((s, l) => s + l.price * l.qty, 0);
      const d = round2(full * r.percent / 100);
      if (d > 0) { disc += d; o.memberDisc = d; }
    }
    // Points: whole blocks (100 pts = $5), never more than the goods left to pay.
    const pts = livePoints(shop, a);
    if (r.on && usePoints && pts >= r.block) {
      const room = Math.max(0, o.items - disc);
      const blocks = Math.min(Math.floor(pts / r.block), Math.floor(room / r.blockValue));
      if (blocks > 0) {
        o.pointsUsed = blocks * r.block; o.pointsDisc = round2(blocks * r.blockValue);
        a.points = pts - o.pointsUsed;
        disc += o.pointsDisc;
      }
    }
    await putAcct(a);
    if (disc > 0) { o.discount = round2(disc); o.total = round2(o.items + (o.delivery || 0) - o.discount); }
  }
  // A paid order adds its goods total (after discounts, without delivery) once; a cancel takes it off.
  // One invoice of $250+ makes the account a member; smaller invoices from non-members earn points.
  async function countSpend(shop, o, sign) {
    if (sign > 0 && o.counted) return;
    if (!o.acct && o.customerId) o.acct = await KV.get("tg:" + o.customerId);
    const a = await getAcct(o.acct);
    if (!a) return;
    const r = memberRules(shop);
    if (sign < 0) {
      // Cancelled: give back points used on it, take back points earned and money counted.
      if (o.pointsUsed && !o.pointsBack) { a.points = livePoints(shop, a) + o.pointsUsed; o.pointsBack = true; }
      if (o.counted) {
        a.spent = round2(Math.max(0, (a.spent || 0) - round2(Math.max(0, (o.items || 0) - (o.discount || 0)))));
        if (o.pointsEarned) a.points = Math.max(0, (a.points || 0) - o.pointsEarned);
        if (a.memberOrder === o.id && isActive(a)) { a.status = "pending"; a.memberNo = null; a.activeAt = null; a.memberOrder = null; }
        o.counted = false;
      }
      await putAcct(a); await putOrder(o);
      return;
    }
    const amt = round2(Math.max(0, (o.items || 0) - (o.discount || 0)));
    a.spent = round2((a.spent || 0) + amt);
    a.orders = [...(a.orders || []).filter((x) => x !== o.id), o.id].slice(-100);
    o.counted = true;
    let earned = 0;
    const wasMember = isActive(a);
    if (r.on && !wasMember && amt < r.threshold) {
      earned = Math.floor(amt * r.perDollar);
      if (earned > 0) { a.points = livePoints(shop, a) + earned; a.pointsAt = new Date().toISOString(); o.pointsEarned = earned; }
    }
    await putAcct(a);
    await putOrder(o);
    if (await activateIfDue(shop, a, o.lang, amt, o.id)) return;
    if (earned > 0 && a.tgId) {
      const bal = a.points, worth = Math.floor(bal / r.block) * r.blockValue;
      await say(a.tgId, tr(o, `🎁 You earned <b>${earned} points</b> on order #${o.id}. Balance: <b>${bal} points</b>${worth ? ` (worth ${money(shop, worth)} off)` : ""}.\n${r.block} points = ${money(shop, r.blockValue)} off your next order. Spend ${money(shop, r.threshold)} on one order to become a member with ${r.percent}% off full-price items.`,
        `🎁 អ្នកទទួលបាន <b>${earned} ពិន្ទុ</b> ពីការកម្មង់ #${o.id}។ សមតុល្យ៖ <b>${bal} ពិន្ទុ</b>${worth ? ` (ស្មើនឹងបញ្ចុះ ${money(shop, worth)})` : ""}។\n${r.block} ពិន្ទុ = បញ្ចុះ ${money(shop, r.blockValue)} លើការកម្មង់បន្ទាប់។ ទិញ ${money(shop, r.threshold)} ក្នុងការកម្មង់មួយ ដើម្បីក្លាយជាសមាជិក និងទទួលបានការបញ្ចុះ ${r.percent}% លើទំនិញតម្លៃពេញ។`)).catch(() => {});
    }
  }
  async function onAccountApi(body, ip) {
    const shop = await loadShop();
    const K = body && body.lang === "km";
    const fail = (en, km, status = 400) => ({ status, data: { ok: false, error: K ? km : en } });
    const ok = async (a, extra) => { if (a && await ensureCard(a)) await putAcct(a); return ok2(a, extra); };
    const ok2 = async (a, extra) => ({ status: 200, data: { ok: true, account: a ? acctView(shop, a) : null, orders: a ? await acctOrders(a) : [], ...extra } });
    const str = (v, max) => typeof v === "string" ? v.trim().slice(0, max) : "";
    const act = body && body.action;
    // Simple brute-force guard for log-in, sign-up and reset.
    if (["login", "register", "forgot", "reset"].includes(act)) {
      const rk = "rlacct:" + ip, used = Number(await KV.get(rk)) || 0;
      if (used >= 15) return fail("Too many tries. Please wait 15 minutes and try again.", "ព្យាយាមច្រើនដងពេក។ សូមរង់ចាំ ១៥ នាទី ហើយព្យាយាមម្តងទៀត។", 429);
      await KV.put(rk, String(used + 1), { expirationTtl: 900 });
    }
    const tgUserObj = body && body.initData ? await verifyInitData(body.initData) : null;
    const linkTg = async (a) => {
      if (!tgUserObj || !tgUserObj.id || a.tgId === tgUserObj.id) return;
      const prev = await KV.get("tg:" + tgUserObj.id);
      if (prev && prev !== a.email) return;
      a.tgId = tgUserObj.id; a.tgUser = tgUserObj.username || "";
      await KV.put("tg:" + tgUserObj.id, a.email);
      await putAcct(a);
    };
    if (act === "register") {
      const email = normEmail(body.email), first = str(body.firstName, 40), last = str(body.lastName, 40), phone = str(body.phone, 30);
      if (!first || !last) return fail("Please enter your first and last name.", "សូមបញ្ចូលនាមខ្លួន និងនាមត្រកូល។");
      if (!/\d{6,}/.test(phone.replace(/\D/g, ""))) return fail("Please enter a valid phone number.", "សូមបញ្ចូលលេខទូរស័ព្ទត្រឹមត្រូវ។");
      if (!okEmail(email)) return fail("Please enter a valid email.", "សូមបញ្ចូលអ៊ីមែលត្រឹមត្រូវ។");
      if (!pwRule(body.password)) return fail("Password needs at least 8 characters, with letters and numbers.", "ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៨ តួ មានទាំងអក្សរ និងលេខ។");
      if (await getAcct(email)) return fail("An account with this email already exists. Please log in.", "មានគណនីប្រើអ៊ីមែលនេះរួចហើយ។ សូមចូលគណនី។");
      const a = { email, firstName: first, lastName: last, phone, news: !!body.news, pw: await hashPw(body.password), status: "pending", spent: 0, orders: [], joinedAt: new Date().toISOString() };
      await ensureCard(a);
      await putAcct(a);
      await linkTg(a);
      await notifyStaff((c) => say(c, `📝 New account ${a.cardNo}: ${esc(first + " " + last)} · ${esc(phone)} · ${esc(email)}${a.tgUser ? " · @" + esc(a.tgUser) : ""}`));
      return ok(a, { session: await newSession(email, true) });
    }
    if (act === "login") {
      const email = normEmail(body.email), a = await getAcct(email);
      const bad = () => fail("Email or password is not correct.", "អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ។", 401);
      if (!a || typeof body.password !== "string") return bad();
      const h = await hashPw(body.password, a.pw.salt);
      if (h.hash !== a.pw.hash) return bad();
      await linkTg(a);
      return ok(a, { session: await newSession(email, !!body.remember) });
    }
    if (act === "forgot") {
      const email = normEmail(body.email), a = await getAcct(email);
      // Same answer whether or not the email exists.
      if (a && a.tgId) {
        const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
        await KV.put("reset:" + email, JSON.stringify({ code, tries: 0 }), { expirationTtl: 900 });
        await say(a.tgId, K ? `🔑 លេខកូដប្តូរពាក្យសម្ងាត់ ${esc(shop.shopName)} របស់អ្នក៖ <b>${code}</b>\nមានសុពលភាព ១៥ នាទី។ កុំចែករំលែកវាជាមួយនរណាម្នាក់។`
          : `🔑 Your ${esc(shop.shopName)} password reset code: <b>${code}</b>\nIt works for 15 minutes. Don't share it with anyone.`).catch(() => {});
      } else if (a) {
        await notifyStaff((c) => say(c, `🔑 Password help requested: ${esc([a.firstName, a.lastName].join(" "))} · ${esc(a.phone || "")} · ${esc(email)}. This account isn't linked to Telegram, so please contact the customer.`));
      }
      return { status: 200, data: { ok: true } };
    }
    if (act === "reset") {
      const email = normEmail(body.email), raw = await KV.get("reset:" + email, "json"), a = await getAcct(email);
      if (!raw || !a) return fail("This code has expired. Please ask for a new one.", "លេខកូដនេះផុតកំណត់ហើយ។ សូមស្នើសុំលេខកូដថ្មី។");
      if (String(body.code || "").trim() !== raw.code) {
        raw.tries++; if (raw.tries >= 5) await KV.delete("reset:" + email); else await KV.put("reset:" + email, JSON.stringify(raw), { expirationTtl: 900 });
        return fail("That code is not correct.", "លេខកូដមិនត្រឹមត្រូវ។");
      }
      if (!pwRule(body.password)) return fail("Password needs at least 8 characters, with letters and numbers.", "ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៨ តួ មានទាំងអក្សរ និងលេខ។");
      a.pw = await hashPw(body.password);
      a.pwAt = Date.now();
      await putAcct(a);
      await KV.delete("reset:" + email);
      return ok(a, { session: await newSession(email, true) });
    }
    // Everything else needs a signed-in session (or a linked Telegram account).
    let a = await acctFor(body && body.session, null);
    if (!a && tgUserObj && tgUserObj.id) { const e = await KV.get("tg:" + tgUserObj.id); a = e ? await getAcct(e) : null; }
    if (act === "logout") { if (body.session && /^[0-9a-f]{48}$/.test(body.session)) await KV.delete("sess:" + body.session); return { status: 200, data: { ok: true } }; }
    if (!a) return fail("Please log in again.", "សូមចូលគណនីម្តងទៀត។", 401);
    if (act === "update") {
      const first = str(body.firstName, 40), last = str(body.lastName, 40), phone = str(body.phone, 30);
      if (first) a.firstName = first; if (last) a.lastName = last;
      if (/\d{6,}/.test(phone.replace(/\D/g, ""))) a.phone = phone;
      if (typeof body.news === "boolean") a.news = body.news;
      await putAcct(a);
    }
    await linkTg(a);
    return ok(a);
  }
  // /draw — random winner(s) from all accounts. "/draw members" = members only, "/draw 3" = three winners.
  async function luckyDraw(shop, args) {
    const all = [];
    let cursor;
    do {
      const page = await KV.list({ prefix: "acct:", cursor });
      for (const k of page.keys) {
        const a = await KV.get(k.name, "json");
        if (!a) continue;
        if (await ensureCard(a)) await putAcct(a);
        all.push(a);
      }
      cursor = page.list_complete ? null : page.cursor;
    } while (cursor);
    const onlyMembers = args.some((x) => /^member/i.test(x));
    const n = Math.min(20, Math.max(1, Number(args.find((x) => /^\d+$/.test(x))) || 1));
    const pool = onlyMembers ? all.filter(isActive) : all;
    if (!pool.length) return "🎲 No accounts to draw from yet.";
    const picked = [];
    while (picked.length < Math.min(n, pool.length)) {
      const i = crypto.getRandomValues(new Uint32Array(1))[0] % pool.length;
      picked.push(pool.splice(i, 1)[0]);
    }
    return `🎉 <b>Lucky draw</b> (${onlyMembers ? "members" : "all accounts"}, ${picked.length} of ${picked.length + pool.length})\n` +
      picked.map((a, i) => `${i + 1}. <code>${a.cardNo}</code> — ${esc([a.firstName, a.lastName].join(" "))} · ${esc(a.phone || "")}`).join("\n");
  }
  async function membersText(shop) {
    const all = [];
    let cursor;
    do {
      const page = await KV.list({ prefix: "acct:", cursor });
      for (const k of page.keys) { const a = await KV.get(k.name, "json"); if (a) all.push(a); }
      cursor = page.list_complete ? null : page.cursor;
    } while (cursor);
    const act = all.filter(isActive).sort((x, y) => (x.memberNo || 0) - (y.memberNo || 0));
    const pend = all.filter((x) => !isActive(x)).sort((x, y) => (y.spent || 0) - (x.spent || 0));
    const row = (x) => `• ${x.cardNo ? "<code>" + x.cardNo + "</code> " : ""}${x.memberNo ? "#" + String(x.memberNo).padStart(5, "0") + " " : ""}${esc([x.firstName, x.lastName].join(" "))} · ${esc(x.phone || "")} · ${esc(x.email)} — ${money(shop, x.spent || 0)}${livePoints(shop, x) ? ` · 🎁 ${livePoints(shop, x)} pts` : ""}`;
    return `⭐ <b>Members</b> (${act.length})\n${act.slice(0, 50).map(row).join("\n") || "—"}\n\n📝 <b>Accounts (not members yet)</b> (${pend.length})\n${pend.slice(0, 50).map(row).join("\n") || "—"}`;
  }


  async function newOrderId() {
    let id = Number(await KV.get("next")) || 1001;
    while (await KV.get("order:" + id)) id++;
    await KV.put("next", String(id + 1));
    return id;
  }

  async function openOrders() {
    const out = [];
    let cursor;
    do {
      const page = await KV.list({ prefix: "order:", cursor });
      for (const k of page.keys) {
        const o = await KV.get(k.name, "json");
        if (o && !["delivered", "cancelled"].includes(o.status)) out.push(o);
      }
      cursor = page.list_complete ? null : page.cursor;
    } while (cursor);
    return out.sort((a, b) => a.id - b.id);
  }

  async function ordersBetween(from, to) {
    const out = [];
    let cursor;
    do {
      const page = await KV.list({ prefix: "order:", cursor });
      for (const k of page.keys) {
        const o = await KV.get(k.name, "json");
        const t = o && Date.parse(o.createdAt);
        if (t >= from && t < to) out.push(o);
      }
      cursor = page.list_complete ? null : page.cursor;
    } while (cursor);
    return out.sort((a, b) => a.id - b.id);
  }

  // Sends the sales summary for a time range, with the Excel file when there are orders.
  // ---------- Offline sales (Offline Order group) ----------
  async function offlineBetween(from, to) {
    const out = [];
    let cursor;
    do {
      const page = await KV.list({ prefix: "off:", cursor });
      for (const k of page.keys) { const x = await KV.get(k.name, "json"); const t = x && Date.parse(x.t); if (t >= from && t < to) out.push(x); }
      cursor = page.list_complete ? null : page.cursor;
    } while (cursor);
    return out.sort((a, b) => a.n - b.n);
  }
  function offlineText(shop, r, list) {
    const live = list.filter((x) => !x.undone);
    let t = `🏬 <b>Offline sales — ${esc(r.title.replace(/^\w+ sales — /, ""))}</b>\n<i>${esc(r.range)}</i>\n`;
    if (!live.length) return t + "\nNo offline sales in this period.";
    const sum = round2(live.reduce((a, x) => a + x.total, 0)), qty = live.reduce((a, x) => a + x.qty, 0);
    t += `\n💵 Total: <b>${money(shop, sum)}</b> · ${qty} item(s) · ${live.filter((x) => x.qty > 0).length} sale(s)${live.some((x) => x.qty < 0) ? ` · ${live.filter((x) => x.qty < 0).length} return(s)` : ""}\n`;
    const by = (key) => { const m = new Map(); for (const x of live) m.set(x[key] || "(no shop)", round2((m.get(x[key] || "(no shop)") || 0) + x.total)); return [...m].sort((a, b) => b[1] - a[1]); };
    t += `\n🏬 <b>By shop</b>\n` + by("shop").map(([k, v]) => `• ${esc(k)}: ${money(shop, v)}`).join("\n");
    t += `\n\n👤 <b>By salesperson</b>\n` + by("by").map(([k, v]) => `• ${esc(k)}: ${money(shop, v)}`).join("\n");
    return t;
  }
  function findStore(shop, text) {
    const words = String(text || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
    if (!words.length) return null;
    const stores = (shop.stores || []).filter((x) => x && x.name);
    return stores.find((x) => x.name.toLowerCase() === words.join(" ")) || stores.find((x) => words.every((w) => x.name.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).includes(w))) || null;
  }
  // "/sold IB6200-381 M 2 $75" → sale lines. Several lines = several items.
  function parseSale(shop, line) {
    const parts = line.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return { error: "Write the product code, e.g. IB6200-381 M 1" };
    const code = parts.shift().toUpperCase();
    const p = (shop.products || []).find((x) => x.id === code.toLowerCase() || (x.sku || "").toUpperCase() === code);
    if (!p) return { error: `Product code ${code} not found` };
    let qty = 1, price = null, size = "";
    const sizes = (p.options && p.options.Size) || [];
    for (const w of parts) {
      if (/^\$\d+(\.\d{1,2})?$/.test(w) || /^\d+\.\d{1,2}\$?$/.test(w) || /^\d+\$$/.test(w)) price = Number(w.replace(/\$/g, ""));
      else if (!size && sizes.some((z) => z.toLowerCase() === w.toLowerCase())) size = sizes.find((z) => z.toLowerCase() === w.toLowerCase());
      else if (/^x?\d{1,3}$/i.test(w) && (size || !sizes.length || !sizes.includes(w))) qty = Number(w.replace(/x/i, ""));
      else return { error: `"${w}" is not a size of ${code} (sizes: ${sizes.join(", ") || "none"})` };
    }
    if (sizes.length && !size) return { error: `Add the size for ${code} (sizes: ${sizes.join(", ")})` };
    if (!(qty >= 1 && qty <= 999)) return { error: "Quantity must be 1 to 999" };
    if (price == null) price = p.discountPrice || p.price;
    return { p, code, size, qty, price: round2(price) };
  }
  async function onOffline(m, cmd, text, shop) {
    const chat = m.chat.id, uid = String(m.from && m.from.id), me = whoName(m.from);
    const args = text.split("\n")[0].split(/\s+/).slice(1).join(" ");
    const myShop = await KV.get("staffshop:" + uid);
    if (cmd === "/iam") {
      const st = findStore(shop, args);
      if (!st) return say(chat, `🏬 Which shop do you work at? Type one of these:\n` + (shop.stores || []).map((x) => `<code>/iam ${esc(x.name)}</code>`).join("\n") + (myShop ? `\n\nNow: <b>${esc(myShop)}</b>` : ""), { reply_to_message_id: m.message_id });
      await KV.put("staffshop:" + uid, st.name);
      return say(chat, `✅ ${esc(me)} → <b>${esc(st.name)}</b>. Your sales will be counted for this shop.`, { reply_to_message_id: m.message_id });
    }
    if (cmd === "/stock") {
      const c = (args.split(/\s+/)[0] || "").toUpperCase();
      const r = { p: c && (shop.products || []).find((x) => x.id === c.toLowerCase() || (x.sku || "").toUpperCase() === c) };
      if (!r.p) return say(chat, "📦 Type <code>/stock IB6200-381</code>", { reply_to_message_id: m.message_id });
      const p = r.p;
      return say(chat, `📦 <b>${esc(p.name)}</b> ${esc(p.colorName || "")}\nCode ${esc((p.sku || p.id).toUpperCase())} · ${money(shop, p.discountPrice || p.price)}\nStock on the website: <b>${typeof p.stock === "number" ? p.stock : "not counted"}</b>${(p.options && p.options.Size) ? `\nSizes: ${esc(p.options.Size.join(", "))}` : ""}\n<i>(updates within ~1 minute after a sale)</i>`, { reply_to_message_id: m.message_id });
    }
    if (cmd === "/undo") {
      const n = Number(args.replace(/\D/g, ""));
      const x = n ? await KV.get("off:" + String(n).padStart(6, "0"), "json") : null;
      if (!x) return say(chat, "↩️ Type <code>/undo 12</code> with the sale number to undo it.", { reply_to_message_id: m.message_id });
      if (x.undone) return say(chat, `Sale #${n} was already undone.`);
      if (x.uid !== uid && uid !== SELLER_CHAT_ID) return say(chat, `Only ${esc(x.by)} (or the owner) can undo sale #${n}.`);
      if (Date.now() - Date.parse(x.t) > DAY_MS) return say(chat, `Sale #${n} is over 1 day old. Use /return instead.`);
      x.undone = true; x.undoneBy = me;
      await KV.put("off:" + String(n).padStart(6, "0"), JSON.stringify(x));
      await adjustStock([{ id: x.id, delta: x.qty }], `Offline sale #${n} undone`);
      return say(chat, `↩️ Sale #${n} undone (${esc(x.name)}${x.size ? " " + esc(x.size) : ""} × ${Math.abs(x.qty)}). Stock put back.`, { reply_to_message_id: m.message_id });
    }
    // /sold or /return
    const sign = cmd === "/return" ? -1 : 1;
    const lines = [args, ...text.split("\n").slice(1)].map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return say(chat, `🧾 <b>Record a shop sale</b>\n<code>/sold IB6200-381 M 1</code> — code, size, qty\n<code>/sold IB6200-381 M 1 $75</code> — with the price you sold at\nOne item per line for several items.\n\n<code>/return IB6200-381 M 1</code> — customer returned it\n<code>/undo 12</code> — undo your sale #12\n<code>/stock IB6200-381</code> — check stock\n<code>/iam Nike Store AEON 1</code> — set your shop`, { reply_to_message_id: m.message_id });
    if (!myShop) return say(chat, `🏬 First tell me your shop, e.g. <code>/iam Nike Store AEON 1</code>`, { reply_to_message_id: m.message_id });
    const items = lines.map((l) => parseSale(shop, l));
    const bad = items.find((x) => x.error);
    if (bad) return say(chat, "⚠️ " + esc(bad.error) + "\nNothing was recorded. Fix it and send again.", { reply_to_message_id: m.message_id });
    const out = [];
    const stockRes = await adjustStock(items.map((x) => ({ id: x.p.id, delta: -sign * x.qty })), `Offline ${sign > 0 ? "sale" : "return"} by ${me} (${myShop})`);
    for (const x of items) {
      const n = (Number(await KV.get("offNext")) || 0) + 1;
      await KV.put("offNext", String(n));
      const rec = { n, t: new Date().toISOString(), by: me, uid, shop: myShop, id: x.p.id, code: (x.p.sku || x.code).toUpperCase(), name: x.p.name, ...(x.p.season ? { season: x.p.season } : {}), size: x.size, qty: sign * x.qty, price: x.price, total: round2(sign * x.qty * x.price) };
      await KV.put("off:" + String(n).padStart(6, "0"), JSON.stringify(rec));
      const left = (stockRes || []).find((r) => r.id === x.p.id);
      out.push(`#${n} ${esc(x.p.name)}${x.size ? " " + esc(x.size) : ""} × ${x.qty} — ${money(shop, x.qty * x.price)}${left ? ` · stock now ${left.stock}${left.stock === 0 ? " ⚠️ SOLD OUT" : ""}` : ""}`);
    }
    return say(chat, `${sign > 0 ? "✅ Sale recorded" : "↩️ Return recorded"} — ${esc(me)} (${esc(myShop)})\n` + out.join("\n") + (stockRes === null ? "\n<i>⚠️ Website stock not updated (stock service not connected)</i>" : ""), { reply_to_message_id: m.message_id });
  }
  async function adjustStock(changes, message) {
    if (!env.STOCK || typeof env.STOCK.adjust !== "function") return null;
    try { return await env.STOCK.adjust(changes, message); } catch (e) { console.log("Stock update failed: " + e.message); return null; }
  }

  async function sendReport(chat, r) {
    const shop = await loadShop();
    const orders = await ordersBetween(r.from, r.to);
    const offline = await offlineBetween(r.from, r.to);
    const s = summarize(orders);
    await say(chat, reportText(shop, r, s));
    if (offline.length) await say(chat, offlineText(shop, r, offline));
    if (!orders.length && !offline.length) return;
    const form = new FormData();
    form.append("chat_id", String(chat));
    form.append("caption", `${r.title} (${orders.length} online orders, ${offline.length} offline sales)`);
    form.append("document", new Blob([reportWorkbook(shop, r, orders, s, offline)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), r.file + ".xlsx");
    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendDocument`, { method: "POST", body: form });
    const j = await res.json().catch(() => ({}));
    if (!j.ok) throw new Error("sendDocument: " + (j.description || res.status));
  }

  // Called by the Cloudflare cron trigger every night at 10 PM Cambodia time.
  async function dailyReport(now) {
    const chat = REPORT_CHAT;
    if (!chat) return console.log("Daily report: no REPORT_CHAT_ID or SELLER_CHAT_ID set");
    if (OFFLINE_GROUP_ID) await say(OFFLINE_GROUP_ID, offlineText(await loadShop(), salesDay(now), await offlineBetween(salesDay(now).from, salesDay(now).to))).catch(() => {});
    await sendReport(chat, salesDay(now));
    await sendPerformance(chat, salesDay(now)).catch((e) => console.log("Performance report failed: " + e.message));
  }

  // ---------- Workflow: shop queue + delay alerts ----------
  const storeBrands = (st) => Array.isArray(st.brands) && st.brands.length ? st.brands.map((x) => String(x).toLowerCase())
    : [/nike/i.test(st.name) && "nike", /under armour|\bua\b/i.test(st.name) && "under armour", /\bon\b/i.test(st.name) && "on"].filter(Boolean);
  // Give the order to the next shop in the queue that sells its brands (skipping shops that said "no stock").
  async function assignShop(shop, o) {
    o.wf = o.wf || { tried: [], steps: {} };
    o.wf.tried = o.wf.tried || [];
    const stores = (shop.stores || []).filter((st) => st && st.name);
    const brands = [...new Set(o.lines.map((l) => ((shop.products || []).find((p) => p.id === l.id) || {}).brand).filter(Boolean).map((b) => b.toLowerCase()))];
    let pool = stores.filter((st) => brands.length && brands.every((b) => storeBrands(st).includes(b)));
    if (!pool.length) pool = stores;
    o.wf.at = new Date().toISOString();
    o.wf.alertAt = null;
    o.wf.shop = ""; o.wf.mention = "";
    if (!pool.length) return;
    const key = "queue:" + pool.map((st) => st.name).join("|").slice(0, 400);
    const start = Number(await KV.get(key)) || 0;
    for (let n = 0; n < pool.length; n++) {
      const st = pool[(start + n) % pool.length];
      if (o.wf.tried.includes(st.name)) continue;
      await KV.put(key, String((start + n + 1) % pool.length));
      o.wf.shop = st.name; o.wf.mention = String(st.telegram || "").trim().slice(0, 200); o.wf.tried.push(st.name);
      return;
    }
  }
  const replyTo = (o) => {
    const m = (o.msgs || []).find((x) => String(x.chat) === ORDER_GROUP_ID);
    return m ? { reply_to_message_id: m.message_id, allow_sending_without_reply: true } : {};
  };
  // Cron every 30 minutes: remind the group about orders stuck on a step for 3 hours, or older than 1 day.
  async function checkDelays(now) {
    const chat = ORDER_GROUP_ID || SELLER_CHAT_ID;
    if (!chat) return;
    const hour = new Date(now + TZ_OFFSET_MS).getUTCHours();
    if (hour < 8 || hour >= 22) return; // quiet at night; waiting orders are reminded at 8 AM
    for (const o of await openOrders()) {
      if (!o.wf) continue;
      const n = nextStep(o);
      if (!n) continue;
      const idle = now - lastStepAt(o), age = now - Date.parse(o.createdAt);
      const since = o.wf.alertAt ? now - Date.parse(o.wf.alertAt) : Infinity;
      const overDay = age >= DAY_MS && !o.wf.lateDay;
      if (!overDay && (idle < STEP_ALERT_MS || since < STEP_ALERT_MS)) continue;
      o.wf.alertAt = new Date(now).toISOString();
      o.wf.alerts = (o.wf.alerts || 0) + 1;
      if (overDay) o.wf.lateDay = true;
      const who = o.wf.shop ? `<b>${esc(o.wf.shop)}</b>${o.wf.mention ? " " + esc(o.wf.mention) : ""}` : "<b>Team</b>";
      await say(chat, overDay
        ? `🔴 <b>Order #${o.id} is over 1 day old</b> and not finished yet.\n➡️ Waiting for: ${n.btn}\n${who}, please finish it today.`
        : `⏰ <b>Order #${o.id}</b> has waited ${Math.floor(idle / 3600e3)}+ hours for: ${n.btn}\n${who}, please respond.`, replyTo(o)).catch(() => {});
      await putOrder(o);
    }
  }
  async function sendPerformance(chat, r) {
    await say(chat, perfText(r, perfStats(await ordersBetween(r.from, r.to)), await loadShop().catch(() => null)));
  }

  // Remember every staff copy of an order so all of them stay up to date.
  function rememberMsg(o, chat, message_id) {
    o.msgs = (o.msgs || []).filter((m) => !(String(m.chat) === String(chat) && m.message_id === message_id));
    o.msgs.push({ chat, message_id });
    if (o.msgs.length > 6) o.msgs = o.msgs.slice(-6);
  }
  function addLog(o, action, user) {
    o.log = o.log || [];
    o.log.push({ a: action, by: typeof user === "string" ? user : whoName(user), t: new Date().toISOString() });
    if (o.log.length > LOG_MAX) o.log = o.log.slice(-LOG_MAX);
  }
  async function refreshStaff(shop, o, where, markup) {
    const targets = [...(o.msgs || [])];
    if (where && !targets.some((m) => String(m.chat) === String(where.chat) && m.message_id === where.message_id)) targets.push(where);
    for (const m of targets) {
      const isHere = where && String(m.chat) === String(where.chat) && m.message_id === where.message_id;
      await api("editMessageText", {
        chat_id: m.chat, message_id: m.message_id, text: orderText(shop, o, true), parse_mode: "HTML",
        disable_web_page_preview: true, reply_markup: isHere && markup ? markup : sellerButtons(o)
      }).catch(() => {});
    }
  }

  async function postToStaff(shop, o, title) {
    if (!o.wf) await assignShop(shop, o);
    await notifyStaff(async (c) => {
      const sent = await say(c, title + "\n\n" + orderText(shop, o, true), { reply_markup: sellerButtons(o) });
      rememberMsg(o, c, sent.message_id);
      if (o.loc)
        await api("sendLocation", { chat_id: c, latitude: o.loc.lat, longitude: o.loc.lng, reply_to_message_id: sent.message_id }).catch(() => {});
    });
    await putOrder(o);
  }

  async function onMessage(m) {
    const chat = m.chat.id;
    if (m.web_app_data) return onOrder(m, await loadShop());
    if (m.successful_payment) {
      const shop2 = await loadShop();
      const o = await getOrder(m.successful_payment.invoice_payload);
      if (!o) return;
      o.paid = true;
      if (o.status === "new") o.status = "confirmed";
      o.paidAt = new Date().toISOString();
      addLog(o, "💳 Paid by card", "Customer");
      stepDone(o, "paid", "Customer (card)", { ref: "card" }, true);
      await putOrder(o);
      await syncStock(o);
      await countSpend(shop2, o, 1);
      await say(chat, tr(o, `💳 Payment received for order #${o.id}. Thank you! We're preparing it now.`, `💳 យើងបានទទួលការបង់ប្រាក់សម្រាប់ការកម្មង់ #${o.id}។ អរគុណ! យើងកំពុងរៀបចំទំនិញឥឡូវនេះ។`));
      await refreshStaff(shop2, o, null);
      await sendInvoiceToCustomer(shop2, o, "card");
      return;
    }
    const text = (m.text || "").trim();
    if (m.reply_to_message) {
      const askRaw = await KV.get(`ask:${chat}:${m.reply_to_message.message_id}`);
      if (askRaw) {
        const okChat = STAFF_CHATS.includes(String(chat)) || String(m.from && m.from.id) === SELLER_CHAT_ID;
        if (!okChat) return;
        const ask = JSON.parse(askRaw);
        const shop2 = await loadShop();
        const o = await getOrder(ask.id);
        if (!o) return say(chat, "Order not found.");
        if (ask.kind === "wfphoto" || ask.kind === "wfpay") {
          const big = m.photo && m.photo.length ? m.photo[m.photo.length - 1].file_id : m.document ? m.document.file_id : "";
          const note = String(m.caption || text || "").replace(/\s+/g, " ").trim().slice(0, 200);
          if (!big && !note) return say(chat, "⚠️ Please reply with a photo or a short text.", { reply_to_message_id: m.message_id });
          if (["cancelled", "delivered"].includes(o.status)) return say(chat, `Order #${o.id} is ${o.status}.`);
          await KV.delete(`ask:${chat}:${m.reply_to_message.message_id}`);
          if (ask.kind === "wfphoto") {
            if (wfSteps(o).photo) return say(chat, `Order #${o.id}: the photo check is already done.`);
            stepDone(o, "photo", m.from, { ...(big ? { photo: big } : {}), ...(note ? { note } : {}) });
            await putOrder(o);
            await refreshStaff(shop2, o, ask.where);
            return say(chat, `✅ Order #${o.id}: photo checked — ${esc(whoName(m.from))}.`, { reply_to_message_id: m.message_id });
          }
          if (o.paid) return say(chat, `Order #${o.id} is already marked paid.`);
          if (o.delivery == null) return say(chat, "Set the delivery fee first (tap Free for pick-up), then tap Payment received again.");
          await markPaid(shop2, o, ask.where, m.from, { ref: note || "receipt photo", ...(big ? { photo: big } : {}) });
          return say(chat, `✅ Order #${o.id}: payment ${money(shop2, o.total)} received — ref <b>${esc(note || "receipt photo")}</b> (${esc(whoName(m.from))}).\n🧾 PAID E-Receipt ${o.customerId ? "sent to the customer automatically." : "is above — website order, please send it to the customer."}`, { reply_to_message_id: m.message_id });
        }
        if (ask.kind === "sn") {
          const sn = text.replace(/\s+/g, " ").replace(/^s\s*\/?\s*n\b\s*[:#.-]?\s*/i, "").slice(0, 200) || (text.trim() === "-" ? "-" : "");
          if (!sn) return say(chat, "⚠️ Please reply with the serial number (and where it comes from, if you like).", { reply_to_message_id: m.message_id });
          const l = o.lines[ask.idx];
          if (!l) return say(chat, "That item is no longer in the order.");
          const clear = sn === "-";
          if (clear) delete l.sn; else l.sn = sn;
          addLog(o, clear ? `🔢 S/N removed (item ${ask.idx + 1})` : `🔢 S/N item ${ask.idx + 1}: ${sn}`, m.from);
          await putOrder(o);
          await KV.delete(`ask:${chat}:${m.reply_to_message.message_id}`);
          await refreshStaff(shop2, o, ask.where);
          let note = "";
          if (o.invoiceNo) {
            await sendInvoiceToCustomer(shop2, o, "update");
            note = o.customerId ? " Updated E-Receipt sent to the customer." : " Updated E-Receipt posted above.";
          }
          return say(chat, `✅ Order #${o.id}, item ${ask.idx + 1}: ${clear ? "serial number removed" : "S/N saved"}.${note}`);
        }
        const fee = parseFee(text);
        if (fee == null)
          return say(chat, "⚠️ Please reply with just the amount, for example <code>1.75</code>.", { reply_to_message_id: m.message_id });
        const note = ask.kind === "disc" ? await setDiscount(shop2, o, fee, ask.where, m.from) : await setFee(shop2, o, fee, ask.where, m.from);
        await KV.delete(`ask:${chat}:${m.reply_to_message.message_id}`);
        return say(chat, `✅ Order #${o.id}: ${ask.kind === "disc" ? "discount " + money(shop2, fee) : "delivery " + (fee ? money(shop2, fee) : "free")}. ${esc(note)}`);
      }
    }
    const cmd = text.split(/\s+/)[0].replace(/@\w+$/, "").toLowerCase();
    const isGroup = m.chat.type === "group" || m.chat.type === "supergroup";
    if (["/sold", "/return", "/stock", "/iam", "/undo"].includes(cmd) && OFFLINE_GROUP_ID && (String(chat) === OFFLINE_GROUP_ID || String(m.from && m.from.id) === SELLER_CHAT_ID)) {
      return onOffline(m, cmd, text, await loadShop());
    }
    if (cmd === "/myid") {
      return say(chat, isGroup ? `This group's ID is <code>${chat}</code>.\nPut it in the Worker settings as ORDER_GROUP_ID (online orders), OFFLINE_GROUP_ID (shop sales) or REPORT_CHAT_ID (reports).`
        : `Your chat ID is <code>${chat}</code>.\nPut it in the Worker settings as SELLER_CHAT_ID to receive orders here.`);
    }
    if (cmd === "/orders" && STAFF_CHATS.includes(String(chat))) {
      const shop2 = await loadShop();
      const open = await openOrders();
      if (!open.length) return say(chat, "No open orders right now.");
      for (const o of open.slice(-20)) {
        const sent = await say(chat, orderText(shop2, o, true), { reply_markup: sellerButtons(o) });
        rememberMsg(o, chat, sent.message_id);
        await putOrder(o);
      }
      return;
    }
    if (cmd === "/draw" && (STAFF_CHATS.includes(String(chat)) || String(m.from && m.from.id) === SELLER_CHAT_ID)) {
      return say(chat, await luckyDraw(await loadShop(), text.split(/\s+/).slice(1)));
    }
    if (cmd === "/members" && (STAFF_CHATS.includes(String(chat)) || String(m.from && m.from.id) === SELLER_CHAT_ID)) {
      return say(chat, await membersText(await loadShop()));
    }
    if ((cmd === "/performance" || cmd === "/team") && ([...STAFF_CHATS, REPORT_CHAT].includes(String(chat)) || String(m.from && m.from.id) === SELLER_CHAT_ID)) {
      const r = reportRange(text.split(/\s+/).slice(1).join(" "), Date.now());
      if (!r) return say(chat, "👥 <b>Team performance</b>\n/performance — today\n/performance yesterday\n/performance month\n/performance 2026-12");
      return sendPerformance(chat, r);
    }
    if (cmd === "/report" && ([...STAFF_CHATS, REPORT_CHAT].includes(String(chat)) || String(m.from && m.from.id) === SELLER_CHAT_ID)) {
      const r = reportRange(text.split(/\s+/).slice(1).join(" "), Date.now());
      if (!r) return say(chat, "📊 <b>Sales report</b>\n/report — today (since 10 PM yesterday)\n/report yesterday\n/report 2026-12-15 — that day\n/report month — this month so far\n/report lastmonth\n/report 2026-12 — that month\n/report year — this year\n/report 2025 — that year\n(The Excel has a \"By season\" sheet: each season beside the same season a year earlier.)");
      return sendReport(chat, r);
    }
    if (m.chat.type !== "private") return;
    const shop = await loadShop();
    if ((m.photo || m.document) && STAFF_CHATS.length) {
      const who = esc([m.from && m.from.first_name, m.from && m.from.last_name].filter(Boolean).join(" ") || "Customer") + (m.from && m.from.username ? ` (@${esc(m.from.username)})` : "");
      const lastId = await KV.get("cust:" + chat);
      const last = lastId ? await getOrder(lastId) : null;
      const about = last ? ` for order <b>#${last.id}</b> (${money(shop, last.total)})` : "";
      await notifyStaff(async (c) => {
        await say(c, `🧾 Receipt from ${who}${about}:`);
        await api("forwardMessage", { chat_id: c, from_chat_id: chat, message_id: m.message_id });
      });
      return say(chat, tr(last, "🧾 Thanks! We got your receipt and will confirm your order soon.", "🧾 អរគុណ! យើងបានទទួលបង្កាន់ដៃរបស់អ្នក ហើយនឹងបញ្ជាក់ការកម្មង់ឆាប់ៗនេះ។"));
    }
    return say(chat, `👋 សូមស្វាគមន៍មកកាន់ <b>${esc(shop.shopName)}</b>!\nចុច <b>🛍 Open shop</b> ខាងក្រោម ដើម្បីមើល និងកម្មង់ទំនិញ។\n\n👋 Welcome to <b>${esc(shop.shopName)}</b>!\nTap <b>🛍 Open shop</b> below to browse and order.`, { reply_markup: shopKeyboard() });
  }

  async function onOrder(m, shop) {
    const chat = m.chat.id;
    const res = buildOrder(shop, m.web_app_data.data, !!CARD);
    if (res.error) return say(chat, "⚠️ " + esc(res.error), { reply_markup: shopKeyboard() });
    const o = { id: await newOrderId(), ...res.order, source: "telegram", customerId: chat, username: m.from && m.from.username || "", createdAt: new Date().toISOString() };
    let raw = {}; try { raw = JSON.parse(m.web_app_data.data) || {}; } catch {}
    await applyMember(shop, o, raw.session, raw.usePoints === true);
    await putOrder(o);
    await KV.put("cust:" + chat, String(o.id));
    await say(chat, tr(o, "🎉 Thanks! We got your order.", "🎉 អរគុណ! យើងបានទទួលការកម្មង់របស់អ្នកហើយ។") + "\n\n" + orderText(shop, o, false), { reply_markup: shopKeyboard() });
    if (o.delivery == null) {
      await say(chat, tr(o, `🚚 We'll check your location and message you the delivery fee and final total for order <b>#${o.id}</b> shortly.`, `🚚 យើងនឹងពិនិត្យទីតាំងរបស់អ្នក ហើយផ្ញើថ្លៃដឹកជញ្ជូន និងតម្លៃសរុបសម្រាប់ការកម្មង់ <b>#${o.id}</b> ឆាប់ៗនេះ។`));
    } else if (o.pay === "card") {
      await sendCardInvoice(shop, o);
    } else if (o.pay === "transfer") {
      const details = bankText(shop);
      await say(chat, details ? payAsk(shop, o, details)
        : tr(o, `🏦 Our team will confirm your order and send you the ABA / KHQR payment QR code for <b>${money(shop, o.total)}</b> shortly.`, `🏦 ក្រុមការងាររបស់យើងនឹងបញ្ជាក់ការកម្មង់ ហើយផ្ញើ QR កូដ ABA / KHQR សម្រាប់បង់ប្រាក់ <b>${money(shop, o.total)}</b> ជូនអ្នកឆាប់ៗនេះ។`));
    }
    await postToStaff(shop, o, "🛒 <b>New order!</b>");
  }

  async function sendCardInvoice(shop, o) {
    const minor = (n) => Math.round(n * 100);
    const prices = o.lines.map((l) => ({ label: `${lineName(l)} × ${l.qty}`.slice(0, 64), amount: minor(l.price * l.qty) }));
    if (o.delivery) prices.push({ label: tr(o, "Delivery", "ថ្លៃដឹកជញ្ជូន"), amount: minor(o.delivery) });
    await api("sendInvoice", {
      chat_id: o.customerId,
      title: tr(o, `Order #${o.id}`, `ការកម្មង់ #${o.id}`),
      description: `${shop.shopName} — ${o.lines.length} item(s)`.slice(0, 255),
      payload: String(o.id),
      provider_token: CARD,
      currency: o.currency,
      prices
    });
  }

  async function setFee(shop, o, fee, where, user) {
    const first = o.delivery == null;
    o.delivery = round2(fee);
    o.total = round2(o.items + o.delivery - (o.discount || 0));
    addLog(o, `💲 Delivery ${o.delivery ? money(shop, o.delivery) : "free"}`, user);
    await putOrder(o);
    await refreshStaff(shop, o, where);
    if (o.customerId) {
      let t = tr(o, `🚚 Delivery fee for order <b>#${o.id}</b>: <b>${o.delivery ? money(shop, o.delivery) : "free"}</b>\nYour total is <b>${money(shop, o.total)}</b>.`,
        `🚚 ថ្លៃដឹកជញ្ជូនសម្រាប់ការកម្មង់ <b>#${o.id}</b>៖ <b>${o.delivery ? money(shop, o.delivery) : "ឥតគិតថ្លៃ"}</b>\nតម្លៃសរុបរបស់អ្នកគឺ <b>${money(shop, o.total)}</b>។`);
      if (o.pay === "transfer" && !o.paid) {
        const details = bankText(shop);
        if (details) t += "\n\n" + payAsk(shop, o, details);
      }
      await say(o.customerId, t).catch(() => {});
      if (o.pay === "card" && !o.paid && first) await sendCardInvoice(shop, o).catch(() => {});
      return `Customer told: total ${money(shop, o.total)}`;
    }
    return `Website order: call ${o.name} on ${o.phone} — total ${money(shop, o.total)}`;
  }

  async function setDiscount(shop, o, amt, where, user) {
    if (o.paid) return `Order #${o.id} is already paid — discount not changed.`;
    // Staff discount comes on top of the member discount and points already on the order.
    const auto = round2((typeof o.memberDisc === "number" ? o.memberDisc : 0) + (o.pointsDisc || 0));
    if (amt + auto > o.items) return `Discount can't be more than the items total (${money(shop, o.items)}).`;
    o.discount = round2(amt + auto);
    o.total = round2(o.items + (o.delivery || 0) - o.discount);
    addLog(o, amt ? `🏷 Discount −${money(shop, amt)}` : "🏷 Discount removed", user);
    await putOrder(o);
    await refreshStaff(shop, o, where);
    if (o.customerId) {
      const pending = o.delivery == null;
      let t = isKm(o) ? (o.discount ? `🏷 ដំណឹងល្អ! ការកម្មង់ <b>#${o.id}</b> ទទួលបានការបញ្ចុះតម្លៃ <b>${money(shop, o.discount)}</b>។\nតម្លៃសរុបថ្មីគឺ <b>${money(shop, o.total)}</b>${pending ? " + ថ្លៃដឹកជញ្ជូន" : ""}។`
          : `🏷 ការបញ្ចុះតម្លៃលើការកម្មង់ <b>#${o.id}</b> ត្រូវបានដកចេញ។ តម្លៃសរុបគឺ <b>${money(shop, o.total)}</b>${pending ? " + ថ្លៃដឹកជញ្ជូន" : ""}។`)
        : o.discount ? `🏷 Good news! A discount of <b>${money(shop, o.discount)}</b> was applied to order <b>#${o.id}</b>.\nYour new total is <b>${money(shop, o.total)}</b>${pending ? " + delivery" : ""}.`
        : `🏷 The discount on order <b>#${o.id}</b> was removed. Your total is <b>${money(shop, o.total)}</b>${pending ? " + delivery" : ""}.`;
      if (o.pay === "transfer" && !pending) {
        const details = bankText(shop);
        if (details) t += "\n\n" + payAsk(shop, o, details);
      }
      await say(o.customerId, t).catch(() => {});
      return `Customer told: total ${money(shop, o.total)}`;
    }
    return `Website order: call ${o.name} on ${o.phone} — total ${money(shop, o.total)}`;
  }

  async function issueInvoiceNo(o) {
    if (o.invoiceNo) return;
    o.invoiceNo = Number(await KV.get("inv")) || 1;
    await KV.put("inv", String(o.invoiceNo + 1));
    o.invoicedAt = new Date().toISOString();
  }

  // Sends the E-Receipt straight to the customer's Telegram chat (and a copy to the team).
  // why: "confirm"/"unpaid" (UNPAID until paid), "paid", "card", "update" (serial number changed).
  async function sendInvoiceToCustomer(shop, o, why) {
    await issueInvoiceNo(o);
    await putOrder(o);
    const no = receiptNo(o);
    const url = invoiceUrl(shop, o, WEBAPP_URL);
    const extra = url.length <= 2e3 ? { reply_markup: { inline_keyboard: [[{ text: "🧾 View E-Receipt", url }]] } } : {};
    const extraCust = url.length <= 2e3 ? { reply_markup: { inline_keyboard: [[{ text: tr(o, "🧾 View E-Receipt", "🧾 មើលបង្កាន់ដៃ (E-Receipt)"), url }]] } } : {};
    const state = o.paid ? "PAID" : "UNPAID";
    const head = {
      confirm: `✅ Your order <b>#${o.id}</b> is confirmed. We're preparing it now.`,
      unpaid: `🧾 Here is the E-Receipt for your order <b>#${o.id}</b>. Please pay by ABA / KHQR and send us a photo of your payment slip. Your receipt will then show PAID.`,
      paid: `💳 Payment received for order <b>#${o.id}</b>. Thank you!`,
      card: `💳 Thank you for your card payment for order <b>#${o.id}</b>.`,
      update: `🧾 Your E-Receipt for order <b>#${o.id}</b> was updated.`
    }[why] || "";
    const headKm = {
      confirm: `✅ ការកម្មង់ <b>#${o.id}</b> របស់អ្នកត្រូវបានបញ្ជាក់។ យើងកំពុងរៀបចំទំនិញឥឡូវនេះ។`,
      unpaid: `🧾 នេះជាបង្កាន់ដៃ (E-Receipt) សម្រាប់ការកម្មង់ <b>#${o.id}</b>។ សូមបង់ប្រាក់តាម ABA / KHQR ហើយផ្ញើរូបភាពបង្កាន់ដៃបង់ប្រាក់មកយើង។ បន្ទាប់មក បង្កាន់ដៃរបស់អ្នកនឹងបង្ហាញថា បានបង់ប្រាក់ (PAID)។`,
      paid: `💳 យើងបានទទួលការបង់ប្រាក់សម្រាប់ការកម្មង់ <b>#${o.id}</b>។ អរគុណ!`,
      card: `💳 អរគុណសម្រាប់ការបង់ប្រាក់តាមកាតសម្រាប់ការកម្មង់ <b>#${o.id}</b>។`,
      update: `🧾 បង្កាន់ដៃ (E-Receipt) សម្រាប់ការកម្មង់ <b>#${o.id}</b> ត្រូវបានកែប្រែ។`
    }[why] || "";
    const custText = isKm(o)
      ? `${headKm}\n\n🧾 <b>បង្កាន់ដៃ ${no}</b> — សរុប <b>${money(shop, o.total)}</b> · ${o.paid ? "បានបង់ប្រាក់ (PAID)" : "មិនទាន់បង់ (UNPAID)"}\nចុចខាងក្រោម ដើម្បីមើល ឬរក្សាទុកបង្កាន់ដៃ។`
      : `${head}\n\n🧾 <b>E-Receipt ${no}</b> — Total <b>${money(shop, o.total)}</b> · ${state}\nTap below to view or save your receipt.`;
    let sentToCustomer = false;
    if (o.customerId) {
      sentToCustomer = await say(o.customerId, custText, extraCust).then(() => true, () => false);
    }
    const staffNote = sentToCustomer ? "was sent to the customer ✅"
      : o.customerId ? "could not be sent (customer blocked the bot?) — please forward it"
      : "— website order: forward this receipt to the customer";
    await notifyStaff((c) => say(c, `🧾 E-Receipt <b>${no}</b> (${state}) for order <b>#${o.id}</b> (${money(shop, o.total)}) ${staffNote}.`, extra));
  }

  // Stock (needs the STOCK service binding to iddi-mall-admin, entrypoint StockService):
  // items leave stock once, when the order is confirmed, paid or shipped, and go back if it's cancelled.
  async function syncStock(o) {
    const sold = o.paid || ["confirmed", "shipped", "delivered"].includes(o.status);
    if (sold && !o.stockTaken) return moveStock(o, -1);
    if (o.status === "cancelled" && o.stockTaken) return moveStock(o, 1);
  }
  async function moveStock(o, sign) {
    if (!env.STOCK || typeof env.STOCK.adjust !== "function") return;
    try {
      const res = await env.STOCK.adjust(o.lines.map((l) => ({ id: l.id, delta: sign * l.qty })), `Stock ${sign < 0 ? "sold" : "returned"}: order #${o.id}`);
      o.stockTaken = sign < 0;
      const out = (res || []).filter((r) => r.stock === 0).map((r) => r.name);
      addLog(o, sign < 0 ? "📦 Stock updated" + (out.length ? ` — SOLD OUT: ${out.join(", ")}` : "") : "📦 Stock put back", "Shop");
    } catch (e) {
      console.log("Stock update failed: " + e.message);
      addLog(o, "⚠️ Stock not updated — please change it in admin", "Shop");
    }
    await putOrder(o);
  }

  async function markPaid(shop, o, where, user, extra) {
    o.paid = true;
    if (o.status === "new") o.status = "confirmed";
    o.paidAt = new Date().toISOString();
    addLog(o, `💰 Payment received ${money(shop, o.total)}${extra && extra.ref ? " · ref " + extra.ref : ""}`, user);
    if (!wfSteps(o).paid) stepDone(o, "paid", user, extra || {}, true);
    await syncStock(o);
    await countSpend(shop, o, 1);
    await sendInvoiceToCustomer(shop, o, "paid");
    await refreshStaff(shop, o, where);
  }

  const canManage = (q) => String(q.from.id) === SELLER_CHAT_ID || !!ORDER_GROUP_ID && !!q.message && String(q.message.chat.id) === ORDER_GROUP_ID;
  const parseFee = (s) => {
    const m = String(s || "").replace(",", ".").match(/^\s*\$?\s*(\d{1,4}(?:\.\d{1,2})?)\s*\$?\s*$/);
    return m ? Number(m[1]) : null;
  };

  async function askReply(askChat, text, placeholder, data) {
    const ask = await say(askChat, text, { reply_markup: { force_reply: true, selective: true, input_field_placeholder: placeholder } });
    await KV.put(`ask:${askChat}:${ask.message_id}`, JSON.stringify(data), { expirationTtl: 86400 });
  }

  async function onCallback(q) {
    const [kind, id, st] = String(q.data || "").split(":");
    const answer = (text) => api("answerCallbackQuery", { callback_query_id: q.id, text });
    if (!canManage(q) || !["st", "df", "dv", "do", "bk", "pd", "dc", "dz", "dx", "sn", "sx", "wf", "nx", "rc"].includes(kind))
      return answer("Only the shop team can do that.");
    const o = await getOrder(id);
    if (!o) return answer("Order not found.");
    const shop = await loadShop();
    const here = q.message ? { chat: q.message.chat.id, message_id: q.message.message_id } : null;
    const editKeys = (markup) => here ? api("editMessageReplyMarkup", { chat_id: here.chat, message_id: here.message_id, reply_markup: markup }).catch(() => {}) : null;
    const shown = q.message && (q.message.text || q.message.caption || "");
    if (shown && o.phone && !shown.includes(o.phone)) {
      await editKeys({ inline_keyboard: [] });
      return answer("This message is out of date. Send /orders to see current orders.");
    }
    if (here && !(o.msgs || []).some((m) => String(m.chat) === String(here.chat) && m.message_id === here.message_id)) {
      rememberMsg(o, here.chat, here.message_id);
      await putOrder(o);
    }
    const askChat = here ? here.chat : q.from.id;
    if (["df", "dv", "do"].includes(kind) && ["cancelled", "delivered"].includes(o.status)) {
      await editKeys(sellerButtons(o));
      return answer(`Order #${o.id} is ${o.status} — the delivery fee can't be changed.`);
    }
    if (kind === "wf") {
      if (["cancelled", "delivered"].includes(o.status)) return answer(`Order #${o.id} is ${o.status}.`);
      const step = WF.find((x) => x.k === st), n = nextStep(o);
      if (!step) return answer("Unknown step.");
      if (wfSteps(o)[st] || !n || n.k !== st) {
        await editKeys(sellerButtons(o));
        return answer(wfSteps(o)[st] ? "This step is already done." : `Do this first: ${n ? n.btn : ""}`);
      }
      if (st === "photo") {
        await askReply(askChat, `📸 Order <b>#${o.id}</b>: reply to this message with the product photo you sent the customer to check (or a screenshot of their OK).`, "Reply with the photo", { id: o.id, where: here, kind: "wfphoto" });
        return answer("Reply with the photo");
      }
      if (st === "paid") {
        if (o.delivery == null) return answer("Set the delivery fee first (tap Free for pick-up).");
        await askReply(askChat, `💰 Order <b>#${o.id}</b> — ${money(shop, o.total)}\nReply to this message with the <b>payment reference</b> (transaction ID) or a photo of the payment receipt. The PAID E-Receipt then goes to the customer automatically.`, "Payment reference", { id: o.id, where: here, kind: "wfpay" });
        return answer("Reply with the payment reference");
      }
      if (st === "shipped" || st === "delivered") return setStatus(shop, o, st, here, q.from, answer);
      stepDone(o, st, q.from);
      await putOrder(o);
      await refreshStaff(shop, o, here);
      return answer(step.done);
    }
    if (kind === "nx") {
      if (o.paid || wfSteps(o).shipped || ["cancelled", "delivered"].includes(o.status)) return answer("This order can't be passed on any more.");
      const from = (o.wf && o.wf.shop) || "this shop";
      if (o.wf && o.wf.steps) { delete o.wf.steps.accept; delete o.wf.steps.photo; }
      await assignShop(shop, o);
      addLog(o, `↪️ No stock at ${from} → ${o.wf.shop || "no other shop"}`, q.from);
      await putOrder(o);
      await refreshStaff(shop, o, here);
      const chat = ORDER_GROUP_ID || askChat;
      await say(chat, o.wf.shop
        ? `↪️ Order <b>#${o.id}</b>: no stock at ${esc(from)}. Now <b>${esc(o.wf.shop)}</b>${o.wf.mention ? " " + esc(o.wf.mention) : ""}, please check your stock and tap Accept.`
        : `⚠️ Order <b>#${o.id}</b>: no shop has stock. Owner, please decide (cancel, or get stock).`, replyTo(o)).catch(() => {});
      return answer(o.wf.shop ? "Passed to " + o.wf.shop : "No other shop left");
    }
    if (kind === "sn" || kind === "sx") {
      if (o.status === "cancelled") return answer(`Order #${o.id} was cancelled.`);
      if (kind === "sn" && o.lines.length > 1) {
        await editKeys(snButtons(o));
        return answer("Choose the item");
      }
      const idx = kind === "sx" ? Number(st) : 0;
      const l = o.lines[idx];
      if (!l) return answer("Item not found.");
      if (kind === "sx") await editKeys(sellerButtons(o));
      await askReply(askChat,
        `🔢 Reply to this message with the <b>serial number</b> for order <b>#${o.id}</b>, item ${idx + 1}: <b>${esc(lineName(l))}</b>` +
        (l.qty > 1 ? ` (× ${l.qty} — put all serial numbers, separated by commas)` : "") +
        `.\nYou can add where it comes from too, e.g. <code>5K1234567 · Supplier name, Thailand</code>` +
        (l.sn ? `\nNow: <code>${esc(l.sn)}</code> — reply <code>-</code> to remove it.` : ""),
        "Serial number", { id: o.id, where: here, kind: "sn", idx });
      return answer("Type the serial number as a reply");
    }
    if (["dc", "dz", "dx"].includes(kind)) {
      if (o.paid || ["cancelled", "delivered"].includes(o.status))
        return answer(`Order #${o.id} is ${o.paid ? "already paid" : o.status} — the discount can't be changed.`);
      if (kind === "dc") {
        await editKeys(discButtons(shop, o));
        return answer("Choose the discount");
      }
      if (kind === "dz") {
        const amt = Number(st) / 100;
        if (!Number.isFinite(amt) || amt < 0) return answer("That discount isn't valid.");
        return answer(await setDiscount(shop, o, amt, here, q.from));
      }
      await askReply(askChat, `🏷 Reply to this message with the discount for order <b>#${o.id}</b> in $ (for example <code>15</code>).`, "Discount in $, e.g. 15", { id: o.id, where: here, kind: "disc" });
      return answer("Type the discount as a reply");
    }
    if (kind === "pd") {
      if (o.paid) return answer(`Order #${o.id} is already marked paid.`);
      if (o.status === "cancelled") return answer(`Order #${o.id} was cancelled.`);
      if (o.delivery == null) return answer("Set the delivery fee first (tap Free for pick-up), then tap Payment received.");
      await markPaid(shop, o, here, q.from);
      return answer(`Order #${o.id} paid — E-Receipt sent.`);
    }
    if (kind === "rc") {
      // Staff send the UNPAID E-Receipt when they send the ABA/KHQR QR code; the PAID one follows automatically at the payment step.
      if (o.paid) return answer("Already paid — the PAID E-Receipt was sent.");
      if (o.delivery == null) return answer("Set the delivery fee first, so the E-Receipt has the final total.");
      o.receiptSentAt = new Date().toISOString();
      addLog(o, "🧾 UNPAID E-Receipt sent", q.from);
      await sendInvoiceToCustomer(shop, o, "unpaid");
      await refreshStaff(shop, o, here);
      return answer("UNPAID E-Receipt sent");
    }
    if (kind === "df" || kind === "bk") {
      await editKeys(kind === "df" ? feeButtons(shop, o) : sellerButtons(o));
      return answer(kind === "df" ? "Choose the delivery fee" : "");
    }
    if (kind === "dv") {
      const fee = Number(st) / 100;
      if (!Number.isFinite(fee) || fee < 0) return answer("That fee isn't valid.");
      return answer(await setFee(shop, o, fee, here, q.from));
    }
    if (kind === "do") {
      await askReply(askChat, `✏️ Reply to this message with the delivery fee for order <b>#${o.id}</b> (for example <code>1.75</code>).`, "Delivery fee, e.g. 1.75", { id: o.id, where: here });
      return answer("Type the fee as a reply");
    }
    if (!STATUS[st]) return answer("Only the shop team can do that.");
    if (st === "confirmed" && o.delivery == null) return answer("Set the delivery fee first (tap Free for pick-up), then Confirm — the E-Receipt needs the final total.");
    if (st === o.status) return answer(`Order #${o.id} is already ${STATUS[st]}.`);
    return setStatus(shop, o, st, here, q.from, answer);
  }

  async function setStatus(shop, o, st, here, user, answer) {
    const wasNew = o.status === "new";
    o.status = st;
    addLog(o, STATUS[st], user);
    if ((st === "shipped" || st === "delivered") && !wfSteps(o)[st]) stepDone(o, st, user, null, true);
    await putOrder(o);
    await syncStock(o);
    if (st === "cancelled") await countSpend(shop, o, -1);
    await answer(`Order #${o.id}: ${STATUS[st]}`);
    if (st === "confirmed" && wasNew) {
      await sendInvoiceToCustomer(shop, o, "confirm");
      await refreshStaff(shop, o, here);
      return;
    }
    await refreshStaff(shop, o, here);
    if (st === "delivered") {
      const c = closeSummary(shop, o), g = (o.msgs || []).find((m) => String(m.chat) === ORDER_GROUP_ID);
      if (g) await say(g.chat, `🎉 <b>Order #${o.id} closed</b> by ${esc(typeof user === "string" ? user : whoName(user))}\n⏱ Done in <b>${c.took}</b> · ${c.sameDay ? "✅ same day" : "⚠️ not same day"}${c.late ? ` · ⏰ ${c.late} late step${c.late > 1 ? "s" : ""}` : ""}\n👥 ${esc(c.who)}`, { reply_to_message_id: g.message_id }).catch(() => {});
    }
    const msg = {
      confirmed: `✅ Your order #${o.id} is confirmed. We're preparing it now.`,
      shipped: `🚚 Your order #${o.id} is on the way!`,
      delivered: `📦 Your order #${o.id} was delivered. Enjoy, and thanks for shopping with us!`,
      cancelled: `❌ Your order #${o.id} was cancelled. Message us here if you have questions.`
    }[st];
    const msgKm = {
      confirmed: `✅ ការកម្មង់ #${o.id} របស់អ្នកត្រូវបានបញ្ជាក់។ យើងកំពុងរៀបចំទំនិញឥឡូវនេះ។`,
      shipped: `🚚 ការកម្មង់ #${o.id} របស់អ្នកកំពុងដឹកជញ្ជូនមក!`,
      delivered: `📦 ការកម្មង់ #${o.id} របស់អ្នកបានប្រគល់ជូនហើយ។ អរគុណដែលបានទិញទំនិញជាមួយយើង!`,
      cancelled: `❌ ការកម្មង់ #${o.id} របស់អ្នកត្រូវបានលុបចោល។ សូមផ្ញើសារមកទីនេះ ប្រសិនបើមានសំណួរ។`
    }[st];
    if (msg && o.customerId) await say(o.customerId, isKm(o) ? msgKm : msg).catch(() => {});
  }

  async function onPreCheckout(q) {
    const o = await getOrder(q.invoice_payload);
    const ok = !!o && !o.paid && o.status !== "cancelled" && Math.round(o.total * 100) === q.total_amount;
    await api("answerPreCheckoutQuery", ok ? { pre_checkout_query_id: q.id, ok: true }
      : { pre_checkout_query_id: q.id, ok: false, error_message: "This order can't be paid anymore. Please place a new order." });
  }

  async function onUpdate(u) {
    if (u.message) return onMessage(u.message);
    if (u.callback_query) return onCallback(u.callback_query);
    if (u.pre_checkout_query) return onPreCheckout(u.pre_checkout_query);
  }

  async function onWebOrder(body, ip) {
    if (body && body.website) return { status: 200, data: { ok: true, id: 0 } };
    const rlKey = "rl:" + ip;
    const used = Number(await KV.get(rlKey)) || 0;
    if (used >= WEB_LIMIT) return { status: 429, data: { ok: false, error: "Too many orders from this device. Please wait a few minutes or contact us." } };
    const shop = await loadShop();
    const res = buildOrder(shop, body, false);
    if (res.error) return { status: 400, data: { ok: false, error: res.error } };
    await KV.put(rlKey, String(used + 1), { expirationTtl: WEB_WINDOW });
    const o = { id: await newOrderId(), ...res.order, source: "web", customerId: null, createdAt: new Date().toISOString() };
    await applyMember(shop, o, body.session, body.usePoints === true);
    await putOrder(o);
    await postToStaff(shop, o, "🌐 <b>New website order!</b>");
    return { status: 200, data: { ok: true, id: o.id, total: o.total, pay: o.pay, deliveryPending: o.delivery == null, bank: o.pay === "transfer" ? bankText(shop, false) : "" } };
  }

  return { api, onUpdate, onWebOrder, onAccountApi, onMessage, onCallback, dailyReport, sendReport, checkDelays };
}

export default {
  // Cron trigger (Cloudflare → iddi-mall-bot → Settings → Trigger events): "0 15 * * *" = 10 PM Cambodia time.
  async scheduled(event, env, ctx) {
    const now = event.scheduledTime || Date.now(), app = makeApp(env);
    if (event.cron && event.cron !== "0 15 * * *") return ctx.waitUntil(app.checkDelays(now).catch((e) => console.log("Delay check failed: " + e.message)));
    ctx.waitUntil(app.dailyReport(now).catch((e) => console.log("Daily report failed: " + e.message)));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    const app = makeApp(env);
    const site = (env.WEBAPP_URL || "").match(/^https?:\/\/[^/]+/);
    const cors = { "Access-Control-Allow-Origin": site ? site[0] : "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" };
    if (url.pathname === "/telegram" && request.method === "POST") {
      if (!env.WEBHOOK_SECRET || request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.WEBHOOK_SECRET)
        return new Response("forbidden", { status: 403 });
      try {
        await app.onUpdate(await request.json());
      } catch (e) {
        console.log("Update failed: " + e.message);
      }
      return new Response("ok");
    }
    if (url.pathname === "/api/account") {
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      if (request.method !== "POST") return json({ ok: false, error: "Use POST" }, 405, cors);
      try {
        const r = await app.onAccountApi(await request.json(), request.headers.get("CF-Connecting-IP") || "unknown");
        return json(r.data, r.status, cors);
      } catch (e) {
        console.log("Member API failed: " + e.message);
        return json({ ok: false, error: "Membership is not available right now. Please try again." }, 500, cors);
      }
    }
    if (url.pathname === "/api/order") {
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      if (request.method !== "POST") return json({ ok: false, error: "Use POST" }, 405, cors);
      let body;
      try {
        body = await request.json();
      } catch {
        return json({ ok: false, error: "Your order couldn't be read. Please try again." }, 400, cors);
      }
      try {
        const r = await app.onWebOrder(body, request.headers.get("CF-Connecting-IP") || "unknown");
        return json(r.data, r.status, cors);
      } catch (e) {
        console.log("Web order failed: " + e.message);
        return json({ ok: false, error: "We couldn't take your order right now. Please try again or contact us." }, 500, cors);
      }
    }
    if (url.pathname === "/setup") {
      if (!env.WEBHOOK_SECRET || url.searchParams.get("key") !== env.WEBHOOK_SECRET)
        return new Response("Wrong or missing key.", { status: 403 });
      try {
        const me = await app.api("getMe");
        const hook = await app.api("getWebhookInfo");
        const target = url.origin + "/telegram";
        if (hook.url && hook.url !== target && url.searchParams.get("force") !== "1") {
          return json({ ok: false, bot: "@" + me.username, problem: `This bot is already connected to another service (${new URL(hook.url).host}). Connecting the shop would disconnect it. Use a separate bot, or add &force=1 to take it over.` });
        }
        await app.api("setWebhook", { url: target, secret_token: env.WEBHOOK_SECRET, allowed_updates: ["message", "callback_query", "pre_checkout_query"] });
        await app.api("setMyCommands", { commands: [{ command: "start", description: "Open the shop" }, { command: "myid", description: "Show my chat ID" }] });
        return json({ ok: true, bot: "@" + me.username, webhook: target, ordersGoTo: env.ORDER_GROUP_ID || "(not set)", websiteOrders: url.origin + "/api/order" });
      } catch (e) {
        return json({ ok: false, error: e.message }, 500);
      }
    }
    return new Response("Shop bot is running.", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
};

export { buildOrder, makeApp, orderDate, orderText, reportRange, salesDay, summarize, reportWorkbook, reportText };
