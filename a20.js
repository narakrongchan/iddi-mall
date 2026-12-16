// Size finder: shoes from foot length (cm), clothing from height + weight + fit preference.
// Charts follow Nike's size guides; "fits small" products add half a size. Nothing is sent anywhere;
// the customer's numbers are only kept in this browser (localStorage) to fill the form next time.
const SF_SHOE = {
Men:   [[25,"7"],[25.5,"7.5"],[26,"8"],[26.5,"8.5"],[27,"9"],[27.5,"9.5"],[28,"10"],[28.5,"10.5"],[29,"11"],[29.5,"11.5"],[30,"12"],[31,"13"]],
Women: [[22,"5"],[22.5,"5.5"],[23,"6"],[23.5,"6.5"],[24,"7"],[24.5,"7.5"],[25,"8"],[25.5,"8.5"],[26,"9"],[26.5,"9.5"],[27,"10"],[27.5,"10.5"],[28,"11"]]
};
const SF_WEAR = { Men: [55,65,75,85,95,105], Women: [48,55,63,72,82,92] }; // upper weight (kg) for XS,S,M,L,XL,2XL
const SF_NAMES = ["XS","S","M","L","XL","2XL","3XL"];
let sfOpen = false;
const sfLoad = () => { try { return JSON.parse(localStorage.getItem("sizeFinder") || "{}"); } catch(e){ return {}; } };
const sfSave = v => { try { localStorage.setItem("sizeFinder", JSON.stringify(v)); } catch(e){} };
const sfKind = p => p.subcategory === "Footwear" ? "shoe" : p.subcategory === "Apparel" ? "wear" : "";
const sfGender = p => p.gender === "Women" ? "Women" : "Men";
function sfNearest(want, avail){
if (!avail.length) return want;
if (avail.includes(want)) return want;
const num = parseFloat(want);
if (!isNaN(num)){ const nums = avail.map(a => [a, parseFloat(a)]).filter(x => !isNaN(x[1])).sort((a, b) => a[1] - b[1]); const up = nums.find(x => x[1] >= num); return up ? up[0] : nums[nums.length - 1][0]; }
const i = SF_NAMES.indexOf(want); for (let k = i; k < SF_NAMES.length; k++) if (avail.includes(SF_NAMES[k])) return SF_NAMES[k];
return avail[avail.length - 1];
}
function sfRecommend(p, v){
const avail = (p.options || {}).Size || [];
const g = v.gender || sfGender(p);
if (sfKind(p) === "shoe"){
let cm = parseFloat(String(v.foot).replace(",", ".")); if (cm > 150 && cm < 350) cm /= 10; // typed in mm
if (!(cm > 15 && cm < 35)) return { err: "Enter your foot length in cm (for example 26.5)." };
const chart = SF_SHOE[g] || SF_SHOE.Men;
let idx = chart.findIndex(([len]) => len >= cm - 0.2); if (idx < 0) idx = chart.length - 1;
let note = "";
if (/half size up/i.test(p.sizeFit || "") && idx < chart.length - 1){ idx++; note = "This shoe fits small, so we added half a size."; }
const size = sfNearest(chart[idx][1], avail);
return { size, note: (note + (size !== chart[idx][1] ? " Closest size in stock." : "")).trim() };
}
let h = parseFloat(String(v.height).replace(",", ".")), w = parseFloat(String(v.weight).replace(",", "."));
if (h > 1 && h < 2.5) h *= 100; // typed in metres, e.g. 1.75
if (!(h > 100 && h < 230) || !(w > 25 && w < 200)) return { err: "Enter your height (cm) and weight (kg)." };
const lim = SF_WEAR[g] || SF_WEAR.Men;
let i = lim.findIndex(x => w <= x); if (i < 0) i = lim.length;
const tall = g === "Women" ? 175 : 185, short = g === "Women" ? 152 : 163;
if (h >= tall) i++; else if (h < short && i > 0) i--;
i += v.fit === "loose" ? 1 : v.fit === "tight" ? -1 : 0;
i = Math.max(0, Math.min(SF_NAMES.length - 1, i));
const want = SF_NAMES[i], size = sfNearest(want, avail);
let note = /tight fit/i.test(p.sizeFit || "") ? "This item has a tight, body-hugging fit." : "";
if (size !== want) note += (note ? " " : "") + "Closest size in stock.";
return { size, note };
}

const baseProduct20 = renderProduct;
renderProduct = function(){
baseProduct20();
const p = product(current); if (!p) return;
const kind = sfKind(p); const sizes = (p.options || {}).Size || [];
if (!kind || sizes.length < 2 || p.gender === "Kids") return;
const opt = [...$("product").querySelectorAll(".pdpopt")].find(g => /size/i.test(g.querySelector(".pdpoptlabel span")?.textContent || ""));
if (!opt) return;
const link = el("button", "sflink", "📏 Find my size"); link.type = "button";
const lab = opt.querySelector(".pdpoptlabel"); lab.after(link);
const panel = el("div", "sfpanel"); panel.hidden = !sfOpen;
link.onclick = () => { sfOpen = !sfOpen; panel.hidden = !sfOpen; };
const v = sfLoad();
const field = (name, label, ph, unit) => { const w = el("label", "sffield"); w.appendChild(el("span", "", label)); const i = el("input"); i.type = "number"; i.inputMode = "decimal"; i.step = "0.5"; i.placeholder = ph; i.min = "0"; i.name = name; i.value = v[name] || ""; const u = el("div", "sfin"); u.append(i, el("em", "", unit)); w.appendChild(u); return w; };
const form = el("div", "sfform");
if (kind === "shoe"){
form.appendChild(field("foot", "Foot length", "26.5", "cm"));
form.appendChild(el("p", "sfhelp", "Stand on paper, mark your heel and longest toe, and measure the distance. Measure both feet and use the longer one."));
} else {
form.append(field("height", "Height", "170", "cm"), field("weight", "Weight", "65", "kg"));
const fw = el("label", "sffield"); fw.appendChild(el("span", "", "I like my fit"));
const sel = el("select"); sel.name = "fit";
for (const [val, t] of [["regular","Regular"],["tight","Tighter"],["loose","Looser"]]){ const o = el("option", "", t); o.value = val; sel.appendChild(o); }
sel.value = v.fit || "regular"; fw.appendChild(sel); form.appendChild(fw);
}
panel.appendChild(form);
const res = el("div", "sfres");
const go = el("button", "sfgo", "Show my size"); go.type = "button";
go.onclick = () => {
const vals = { ...sfLoad() }; panel.querySelectorAll("input,select").forEach(i => vals[i.name] = i.value); sfSave(vals);
const r = sfRecommend(p, vals);
res.textContent = "";
if (r.err){ res.appendChild(el("p", "sferr", r.err)); return; }
res.appendChild(el("p", "sfbig", "We recommend size " + r.size));
if (r.note) res.appendChild(el("p", "sfnote", r.note));
const pick = el("button", "sfpick", "Select size " + r.size); pick.type = "button";
pick.onclick = () => { chosen.Size = r.size; renderProduct(); };
res.appendChild(pick);
res.appendChild(el("p", "sfnote", "This is a guide. Not sure? Message us on Telegram and we'll help."));
};
panel.append(go, res);
opt.appendChild(panel);
};
