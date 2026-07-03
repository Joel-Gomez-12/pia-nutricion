# Código del componente de Recordatorios — copia y pega

Bloques listos para integrar en un mockup del ecosistema (skill `piaitic-app-mockup`).
Asume que ya existen las variables CSS de la familia (`--tl`, `--tld`, `--gd`, `--bdr`, `--white`, `--ink`, `--mut`, `--sft`) y las clases de acento por categoría (`e-diet`, `e-ex`, `e-tx`). Si no existen, defínelas.

---

## 1) CSS — pégalo antes del `@media (max-width:500px)`

```css
/* ===== RECORDATORIOS / PUSH ===== */
.rem-intro{background:var(--tld);border-radius:15px;padding:15px;color:#fff;margin-bottom:14px;display:flex;gap:12px;align-items:center;}
.rem-intro .ri-e{font-size:24px;}
.rem-intro .ri-t{font-size:13.5px;font-weight:700;}
.rem-intro .ri-s{font-size:11.5px;opacity:.85;margin-top:2px;line-height:1.35;}
.try-btn{width:100%;background:var(--gd);color:#fff;border:none;border-radius:12px;padding:13px;font-size:13.5px;font-weight:700;cursor:pointer;margin-bottom:16px;display:flex;align-items:center;justify-content:center;gap:8px;}
.rem{background:var(--white);border:1px solid var(--bdr);border-radius:13px;padding:11px 12px;margin-bottom:8px;display:flex;align-items:center;gap:12px;}
.rem.off{opacity:.5;}
.rem-ic{width:38px;height:38px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0;}
.rem-n{font-size:13.5px;font-weight:600;color:var(--ink);line-height:1.2;}
.rem-b{font-size:11px;color:var(--mut);margin-top:1px;}
.rem-time{font-family:'Playfair Display',serif;font-weight:700;font-size:1rem;color:var(--tl);margin-left:auto;}
.sw{width:42px;height:25px;border-radius:50px;background:var(--bdr);position:relative;flex-shrink:0;cursor:pointer;transition:background .2s;}
.sw.on{background:var(--tl);}
.sw::after{content:'';position:absolute;top:2px;left:2px;width:21px;height:21px;border-radius:50%;background:#fff;transition:left .2s;box-shadow:0 1px 4px rgba(0,0,0,.25);}
.sw.on::after{left:19px;}
.push{position:absolute;top:10px;left:10px;right:10px;background:rgba(255,255,255,.97);backdrop-filter:blur(12px);border-radius:18px;padding:11px 13px;display:flex;gap:11px;align-items:flex-start;box-shadow:0 14px 38px rgba(0,0,0,.3);z-index:60;transform:translateY(-160%);transition:transform .45s cubic-bezier(.2,.9,.3,1.25);cursor:pointer;}
.push.show{transform:translateY(0);}
.push-ic{width:38px;height:38px;border-radius:10px;background:var(--tl);display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0;}
.push-b{flex:1;min-width:0;}
.push-hd{display:flex;justify-content:space-between;align-items:center;font-size:10px;color:var(--mut);margin-bottom:2px;}
.push-hd b{font-weight:700;color:var(--sft);letter-spacing:.02em;}
.push-t{font-size:13px;font-weight:700;color:var(--ink);line-height:1.2;}
.push-m{font-size:12px;color:var(--sft);margin-top:1px;line-height:1.3;}
```

---

## 2) HTML — entradas

Campana en la cabecera del Inicio:
```html
<div class="hi" onclick="openReminders()">🔔</div>
```

Banner clicable al principio del Inicio:
```html
<div class="rem-intro" onclick="openReminders()" style="cursor:pointer;">
  <span class="ri-e">🔔</span>
  <div style="flex:1;">
    <div class="ri-t" data-i18n="home.rem.t">Avisos activados</div>
    <div class="ri-s"><span data-i18n="home.rem.s">Próximo: Comida · 14:00</span></div>
  </div>
  <span style="opacity:.7;">›</span>
</div>
```

Fila en Ajustes/Perfil:
```html
<div class="row" onclick="openReminders()">
  <span class="rk"><span class="re">🔔</span><span data-i18n="prof.rem">Recordatorios y avisos</span></span>
  <span class="chev">›</span>
</div>
```

---

## 3) HTML — pantalla de gestión (dentro del contenedor de pantallas)

```html
<div class="sc" id="s-recordatorios">
  <div class="hdr"><div class="hd-top"><div>
    <div class="rd-back" style="opacity:.85;cursor:pointer;margin-bottom:8px;font-size:13px;" onclick="go('home')">‹ <span data-i18n="rd.home">Inicio</span></div>
    <div class="hl" data-i18n="rem.kicker">NO TE PIERDAS NADA</div>
    <div class="ht" data-i18n="rem.title">Recordatorios</div>
    <div class="hs" data-i18n="rem.subtitle">Comidas, ejercicio y tratamiento, a su hora</div>
  </div></div></div>
  <div class="pad">
    <div class="rem-intro">
      <span class="ri-e">🔔</span>
      <div><div class="ri-t" data-i18n="rem.intro.t">Tu plan, sin pensar</div>
      <div class="ri-s" data-i18n="rem.intro.s">Te avisamos cuando toca.</div></div>
    </div>
    <button class="try-btn" onclick="demoPush()">🔔 <span data-i18n="rem.try">Probar un aviso ahora</span></button>
    <div id="rem-list"></div>
    <div class="plan-foot" data-i18n="rem.foot" style="margin-top:8px;color:var(--mut);font-size:11px;text-align:center;line-height:1.5;">Los avisos llegan como notificación al móvil, aunque la app esté cerrada.</div>
  </div>
</div>
```

## 4) HTML — elemento push (junto al toast, dentro del `.phone`)

```html
<div class="push" id="push">
  <div class="push-ic" id="push-ic">🥗</div>
  <div class="push-b">
    <div class="push-hd"><b data-i18n="push.app">PIA NUTRICIÓN · CLÍNICA VITAL</b><span data-i18n="push.now">ahora</span></div>
    <div class="push-t" id="push-t">—</div>
    <div class="push-m" id="push-m">—</div>
  </div>
</div>
```

---

## 5) JS — datos + lógica

```js
// Cambia este array por las categorías de la app concreta.
let reminders=[
 {g:'comidas',ic:'🌅',c:'e-diet',n:{es:'Desayuno',en:'Breakfast'},time:'08:00',on:true,goto:'plan',sub:'dieta',body:{es:'Tostada con aguacate y huevo',en:'Avocado toast with egg'}},
 {g:'comidas',ic:'🥗',c:'e-diet',n:{es:'Comida',en:'Lunch'},time:'14:00',on:true,goto:'plan',sub:'dieta',body:{es:'Bowl de quinoa, pollo y aguacate',en:'Quinoa bowl with chicken & avocado'}},
 {g:'comidas',ic:'🌙',c:'e-diet',n:{es:'Cena',en:'Dinner'},time:'21:00',on:true,goto:'plan',sub:'dieta',body:{es:'Salmón con brócoli y boniato',en:'Salmon with broccoli & sweet potato'}},
 {g:'ejercicio',ic:'🏃',c:'e-ex',n:{es:'Rutina de ejercicio',en:'Workout'},time:'18:00',on:true,goto:'plan',sub:'ejercicio',body:{es:'Tren inferior + cardio · 35 min',en:'Lower body + cardio · 35 min'}},
 {g:'tratamiento',ic:'🐟',c:'e-tx',n:{es:'Omega-3',en:'Omega-3'},time:'08:30',on:true,goto:'plan',sub:'tratamiento',body:{es:'1 cápsula con el desayuno',en:'1 capsule with breakfast'}},
 {g:'agua',ic:'💧',c:'e-ex',n:{es:'Recordatorio de agua',en:'Water reminder'},time:'cada 2h',on:true,goto:'home',sub:null,body:{es:'Bebe un vaso de agua',en:'Drink a glass of water'}}
];

function renderReminders(){
  const box=document.getElementById('rem-list');if(!box)return;
  const groups=['comidas','ejercicio','tratamiento','agua']; // ajusta al orden de categorías de la app
  box.innerHTML=groups.map(g=>{
    const items=reminders.filter(r=>r.g===g);if(!items.length)return '';
    return `<div class="slbl" style="margin-top:6px;"><span>${t('rem.g.'+g)}</span></div>`+items.map(r=>{
      const idx=reminders.indexOf(r);
      return `<div class="rem ${r.on?'':'off'}"><div class="rem-ic ${r.c}">${r.ic}</div><div style="flex:1;min-width:0;"><div class="rem-n">${L(r.n)}</div><div class="rem-b">${L(r.body)}</div></div><div class="rem-time">${r.time}</div><div class="sw ${r.on?'on':''}" onclick="toggleRem(${idx})"></div></div>`;
    }).join('');
  }).join('');
}
function toggleRem(i){reminders[i].on=!reminders[i].on;renderReminders();if(reminders[i].on)pushNotif(reminders[i]);}

let remDemoed=false;
function openReminders(){go('recordatorios');renderReminders();if(!remDemoed){remDemoed=true;setTimeout(demoPush,1200);}}
function demoPush(){pushNotif(reminders.find(r=>r.on)||reminders[0]);}

let pushTimer;
function pushNotif(r){
  const p=document.getElementById('push');if(!p)return;
  document.getElementById('push-ic').textContent=r.ic;
  document.getElementById('push-t').textContent=t('push.title.'+r.g);
  document.getElementById('push-m').textContent=L(r.n)+(r.body?(' · '+L(r.body)):'');
  p.onclick=function(){hidePush();go(r.goto);if(r.sub){if(r.goto==='plan')setPlanSub(r.sub);else if(r.goto==='cocina')setSub(r.sub);}};
  p.classList.add('show');
  try{if(navigator.vibrate)navigator.vibrate(40);}catch(e){}
  clearTimeout(pushTimer);pushTimer=setTimeout(hidePush,4500);
  // <!-- BACKEND --> aquí se programaría/registraría la notificación real (push local o servidor)
}
function hidePush(){const p=document.getElementById('push');if(p)p.classList.remove('show');}
```

Y añade `renderReminders();` dentro de tu función `applyLang()` para que se re-renderice al cambiar de idioma.

---

## 6) i18n — claves (ES / EN)

```js
// ES
'home.rem.t':'Avisos activados','home.rem.s':'Próximo: Comida · 14:00',
'rem.kicker':'NO TE PIERDAS NADA','rem.title':'Recordatorios','rem.subtitle':'Comidas, ejercicio y tratamiento, a su hora',
'rem.intro.t':'Tu plan, sin pensar','rem.intro.s':'Te avisamos cuando toca. Comer 5 veces al día es fácil si la app te lo recuerda.',
'rem.try':'Probar un aviso ahora','rem.foot':'Los avisos llegan como notificación al móvil, aunque la app esté cerrada.',
'rem.g.comidas':'Comidas','rem.g.ejercicio':'Ejercicio','rem.g.tratamiento':'Tratamiento','rem.g.agua':'Hidratación',
'push.app':'PIA NUTRICIÓN · CLÍNICA VITAL','push.now':'ahora',
'push.title.comidas':'🍽 Es la hora de comer','push.title.ejercicio':'🏃 Toca moverse','push.title.tratamiento':'💊 Tu toma de ahora','push.title.agua':'💧 Bebe agua',
'prof.rem':'Recordatorios y avisos',

// EN
'home.rem.t':'Reminders on','home.rem.s':'Next: Lunch · 2:00 PM',
'rem.kicker':'NEVER MISS A THING','rem.title':'Reminders','rem.subtitle':'Meals, exercise and treatment, on time',
'rem.intro.t':'Your plan, on autopilot','rem.intro.s':'We nudge you when it\'s time.',
'rem.try':'Try a reminder now','rem.foot':'Reminders arrive as a push, even when the app is closed.',
'rem.g.comidas':'Meals','rem.g.ejercicio':'Exercise','rem.g.tratamiento':'Treatment','rem.g.agua':'Hydration',
'push.app':'PIA NUTRITION · VITAL CLINIC','push.now':'now',
'push.title.comidas':'🍽 Time to eat','push.title.ejercicio':'🏃 Time to move','push.title.tratamiento':'💊 Your dose now','push.title.agua':'💧 Drink water',
'prof.rem':'Reminders & alerts',
```

Para otra app cambia los grupos en `rem.g.*` y los títulos en `push.title.*` (p.ej. `push.title.medicacion`, `push.title.pausa`).
