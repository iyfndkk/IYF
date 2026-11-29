// IYF — ana ekran widget'ı (Scriptable)
// Sadece programını gösterir. Şifre ve kartlara erişimi yoktur.
const C = { bg1:"#0d1a12", bg2:"#0a100c", text:"#ecf2ed", muted:"#8b9a90", faint:"#5b6a61", accent:"#86dba6", ok:"#5fd394" };
const GUN = ["Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi","Pazar"];
const AY = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];

const pad = n => String(n).padStart(2, "0");
// Scriptable üstü çizili yazıyı desteklemiyor; her harfe çizgi işareti (U+0336) eklenir.
const strike = s => [...String(s)].map(c => c + "\u0336").join("");
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;

const key = x => x.pos != null ? x.pos : (x.time ? (+x.time.slice(0,2)) * 60 + (+x.time.slice(3,5)) : 1e4);
function todayPlan(data, now){
  const wi = (now.getDay() + 6) % 7, ds = ymd(now);
  const items = [
    ...(data.weekly[wi] || []).map(w => ({ pos:w.pos, time:w.time||"", end:w.end||"", title:w.title, note:w.note||"", done:(w.done||[]).includes(ds), once:false })),
    ...(data.events || []).filter(e => e.date === ds).map(e => ({ pos:e.pos, time:e.time||"", end:e.end||"", title:e.title, note:e.note||"", done:!!e.done, once:true })),
  ].sort((a, b) => key(a) - key(b));
  const nowS = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const next = items.find(x => !x.done && (!x.time || (x.end || x.time) >= nowS));
  const wo = (data.workouts && data.workouts[wi]) || [];
  return { items, next, wo: wo.map(w => ({ name:w.name, meta:w.meta||"", done:w.doneOn === ds })) };
}

async function load(){
  const fm = FileManager.local(), path = fm.joinPath(fm.documentsDirectory(), "iyf-widget-cache.json");
  try {
    const r = new Request(`https://api.github.com/gists/${GIST}?t=${Date.now()}`);
    r.headers = { "Accept":"application/vnd.github+json" };
    const g = await r.loadJSON();
    const txt = g.files["iyf-widget.json"].content;
    fm.writeString(path, txt);
    return JSON.parse(txt);
  } catch (e) {
    if (fm.fileExists(path)) return JSON.parse(fm.readString(path));
    return null;
  }
}

function build(data){
  const fam = config.widgetFamily || "medium";
  const now = new Date();
  const w = new ListWidget();
  const g = new LinearGradient(); g.colors = [new Color(C.bg1), new Color(C.bg2)]; g.locations = [0, 1]; w.backgroundGradient = g;
  w.setPadding(14, 16, 12, 16);
  w.refreshAfterDate = new Date(Date.now() + 5 * 60 * 1000);

  const R = (k, s) => (typeof Font[k] === "function" ? Font[k](s) : Font.boldSystemFont(s));
  const head = w.addStack(); head.bottomAlignContent(); head.spacing = 6;
  const num = head.addText(String(now.getDate()));
  num.font = R("boldRoundedSystemFont", fam === "small" ? 24 : 26); num.textColor = new Color(C.text);
  const col = head.addStack(); col.layoutVertically(); col.spacing = 0;
  const dn = col.addText(GUN[(now.getDay()+6)%7].toUpperCase()); dn.font = R("semiboldRoundedSystemFont", 10); dn.textColor = new Color(C.accent);
  const mn = col.addText(AY[now.getMonth()]); mn.font = R("mediumRoundedSystemFont", 12); mn.textColor = new Color(C.muted);
  w.addSpacer(fam === "small" ? 6 : 9);

  if (!data){ const t = w.addText("Veri yok. IYF'de Ayarlar > Widget'ı aç."); t.font = Font.systemFont(12); t.textColor = new Color(C.muted); return w; }
  const plan = todayPlan(data, now);
  const max = fam === "large" ? 9 : fam === "small" ? 4 : 4;

  if (!plan.items.length){
    const t = w.addText("Bugün boş."); t.font = R("mediumRoundedSystemFont", 15); t.textColor = new Color(C.text); t.textOpacity = 0.8;
  }
  plan.items.slice(0, max).forEach(x => {
    const row = w.addStack(); row.centerAlignContent(); row.spacing = 7;
    const dot = row.addText(x.done ? "✓" : "●"); dot.font = Font.boldSystemFont(x.done ? 10 : 7);
    dot.textColor = new Color(x.done ? C.ok : (x === plan.next ? C.accent : C.faint));
    if (fam !== "small"){
      const tm = row.addText(x.time || "—"); tm.font = Font.regularMonospacedSystemFont(12);
      tm.textColor = new Color(x === plan.next ? C.accent : C.muted); tm.lineLimit = 1;
    }
    const label = fam === "small" && x.time ? `${x.time} ${x.title}` : x.title;
    const tt = row.addText(x.done ? strike(label) : label);
    tt.font = x === plan.next ? Font.semiboldSystemFont(13) : Font.systemFont(13);
    tt.textColor = new Color(C.text); tt.textOpacity = x.done ? 0.4 : 1; tt.lineLimit = 1;
    if (fam === "large" && x.note){ const n = row.addText(x.note); n.font = Font.systemFont(11); n.textColor = new Color(C.faint); n.lineLimit = 1; }
    w.addSpacer(fam === "small" ? 3 : 4);
  });
  if (plan.items.length > max){ const m = w.addText(`+${plan.items.length - max} daha`); m.font = Font.systemFont(11); m.textColor = new Color(C.faint); }

  if (fam === "large" && plan.wo.length){
    w.addSpacer(8);
    const h = w.addText("ANTRENMAN"); h.font = Font.semiboldSystemFont(10); h.textColor = new Color(C.faint);
    w.addSpacer(4);
    plan.wo.slice(0, 4).forEach(x => { const lbl = `${x.name}${x.meta ? "  ·  " + x.meta : ""}`; const t = w.addText(`${x.done ? "✓" : "○"}  ${x.done ? strike(lbl) : lbl}`); t.font = Font.systemFont(12); t.textColor = new Color(C.text); t.textOpacity = x.done ? 0.4 : 0.9; t.lineLimit = 1; });
  }
  w.addSpacer();
  return w;
}

const data = await load();
const widget = build(data);
if (config.runsInWidget) Script.setWidget(widget); else await widget.presentMedium();
