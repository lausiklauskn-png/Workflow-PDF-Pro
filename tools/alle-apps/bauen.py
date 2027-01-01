html=r'''<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Alle Apps im Überblick</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f4f5f7;color:#1b1f24;font:16px/1.5 system-ui,"Segoe UI",Roboto,sans-serif}
main{max-width:960px;margin:auto;padding:20px 16px 48px}h1{font-size:1.6rem;line-height:1.2;margin:0 0 10px}h2{font-size:1.15rem;margin:30px 0 10px}
.kopf{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}#lage{margin:0;color:#59616b;flex:1 1 220px}
button{font:inherit;font-weight:600;min-height:40px;padding:6px 16px;border:0;border-radius:8px;background:#9c1f1f;color:#fff;cursor:pointer}button:disabled{opacity:.6}
button:focus-visible,a:focus-visible,input:focus-visible{outline:3px solid #1d4f91;outline-offset:2px}
.gitter{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr))}
article{background:#fff;border:1px solid #dcdfe4;border-radius:10px;padding:12px 14px}article.neu{border:2px solid #1d4f91;padding:11px 13px}article.warte{border-color:#c58a1a}article.habe{border-color:#2f7d4a}article p{margin:6px 0 0;font-size:.94rem}
article{display:flex;flex-direction:column;gap:6px}article p{margin:0}.wege{margin-top:auto}
@supports(grid-template-rows:subgrid){article{display:grid;grid-row:span 5;grid-template-rows:subgrid;grid-template-columns:minmax(0,1fr);row-gap:6px}article>.hak{grid-row:1}article>.status{grid-row:2}article>.text{grid-row:3}article>.klein{grid-row:4}article>.wege{grid-row:5}}
.status{font-weight:600;color:#8a5a00}.neu .status{color:#1d4f91}.habe .status{color:#25683d}
.wege{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding-top:4px;align-self:end}.wege .ganz{grid-column:1/-1}.wege .windows{grid-column:2}.wege a{min-height:56px;display:flex;flex-direction:column;justify-content:center;text-align:center;padding:8px 2px;border:1px solid #1d4f91;border-radius:8px;color:#1d4f91;text-decoration:none;font-weight:600;line-height:1.3}
.neu .wege a{background:#1d4f91;color:#fff}.habe .wege a{border-color:#c9ced6;color:#59616b}.wege small{white-space:nowrap;display:block;font-weight:400}
.hak{display:flex;gap:10px;align-items:flex-start;cursor:pointer}.hak input{width:20px;height:20px;margin:2px 0 0;flex:none;accent-color:#2f7d4a}
ul{list-style:none;padding:12px 14px;margin:0;background:#fff;border:1px solid #dcdfe4;border-radius:10px}li{padding:5px 0}.punkte{list-style:disc;padding-left:32px}ol.punkte{list-style:decimal;margin:0;padding:12px 14px 12px 36px;background:#fff;border:1px solid #dcdfe4;border-radius:10px}#zahl{font-weight:600;margin:14px 0 4px}.klein{color:#59616b;font-size:.9rem}
@media print{body{background:#fff}button{display:none}article,ul{break-inside:avoid}}
</style></head><body><main>
<h1>Alle Apps im Überblick</h1>
<div class="kopf"><p id="lage" role="status">Sieht nach …</p><button id="neu" type="button">Aktualisieren</button></div>
<p id="zahl" role="status"></p><p class="klein">Blau heißt: neu, bitte laden. Tippst du auf einen Knopf, gilt die App hier als geladen und das Blau geht weg. Kommt später eine neuere Fassung, wird sie wieder blau. Mit dem Haken stellst du es von Hand um. Das merkt sich jedes Gerät für sich.</p>
<h2>Apps</h2><div class="gitter" id="apps"></div>
<h2>Im Browser</h2><div class="gitter" id="web"></div>
<p class="klein">Die ersten vier stehen auch auf <a href="https://family-projekt.de/markt.html">family-projekt.de</a> und <a href="https://pwa-toolpoint.de/">PWA Toolpoint</a>.</p>
<h2>Gut zu wissen</h2><ul class="punkte"><li>Android fragt beim ersten Mal, ob du Apps aus dieser Quelle installieren möchtest.</li><li>Windows kann beim ersten Start warnen, weil die Programme kein Zertifikat haben: „Weitere Informationen“ › „Trotzdem ausführen“.</li><li>Am besten im WLAN laden.</li><li>Vor dem Aktualisieren in der App einmal sichern.</li></ul><ul id="tun" hidden></ul>
<p class="klein">Diese Seite fragt beim Öffnen direkt bei GitHub nach, welche Fassung veröffentlicht ist. Dafür braucht sie Internet.</p>
</main><script>
var G='lausiklauskn-png/';
var APPS=[
 {n:'Workflow PDF Pro',r:'Workflow-PDF-Pro',z:'1.0.42',w:'',t:'Text ändern repariert, Schutz vor falschen Beträgen am Scan, Vergrößern mit Strg + Mausrad'},
 {n:'BookLedgerPro',r:'BookLedgerPro',z:'0.1.41',w:'',t:'Gleicht mit dem Portemonnaie ab, fragt bei doppelten Zahlungen nach',win:'https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-Windows-{v}-x64-setup.exe',winMB:119},
 {n:'Familienakte',r:'Meine-Familienakte',z:'2.28.161',w:'',t:'Hält ohne WLAN an, Briefe wandern im Hintergrund, Kalender-Fehler behoben'},
 {n:'Privatakte',r:'Private-Akte',z:'0.9.86',w:'',t:'Schriftgröße mit „A··A“, Kalender waagerecht, Backup macht nach Abbruch weiter'},
 {n:'Private Brain',r:'Privat-Brain-Pro',z:'1.0.87',w:'',t:'Diagnosen in Mails verdeckt, kein Absturz beim Schließen'},
 {n:'Datei-Organizer',r:'Datei-Organizer',z:'0.4.68',w:'',t:'Darlehensverträge heißen nicht mehr Gehaltsabrechnung'},
 {n:'Familienbüro',r:'Familienbuero-Pro',z:'0.1.21',w:'',t:'Namen in Listen besser verdeckt'},
 {n:'PseudoDoc',r:'PseudoDoc',z:'0.2.3',w:'',t:'Tabellen, Nummern und Diagnosen besser verdeckt'},
 {n:'Mein Rezeptbuch',r:'Mein-Rezeptbuch',z:'0.60.0',w:'',t:'Geräte mit vier Ziffern verbinden, Einkaufsliste mit Zahlen, Prospekt-Apps mit Suche'},
 {n:'Mein Mixarium',r:'Mein-Mixarium',z:'10.0.92',w:'',t:'Gemeinsame Bücher auf dem Server'},
 {n:'Notizblock',r:'Notizblock',z:'1.0.2',w:'',t:'Ganz neu: Notizen, Kalender, Einkaufszettel und Portemonnaie in einer App'}];
var WEB=[
 {n:'Workflow PDF',u:'https://lausiklauskn-png.github.io/Workflow-PDF/',pruef:1,t:'PDF bearbeiten im Browser'},
 {n:'BookLedger Basic',u:'https://lausiklauskn-png.github.io/BookLedger-Basic/',pruef:1,t:'BookLedgerPro im Browser'},
 {n:'Workflow Calculate',u:'https://lausiklauskn-png.github.io/Workflow-Calculate/',t:'Feld „Diese Angaben auch verdecken“'},
 {n:'Workflow Needs',u:'https://lausiklauskn-png.github.io/Workflow-Needs/',t:'Bauauftrag für die KI ohne Namen'},
 {n:'Notizblock',u:'https://lausiklauskn-png.github.io/Notizblock/',t:'Der Notizblock im Browser'}];
var TUN=[];
function $(i){return document.getElementById(i)}
function lies(k){try{return localStorage.getItem('apps-'+k)}catch(e){return null}} function merk(k,v){try{localStorage.setItem('apps-'+k,v)}catch(e){}}
function el(t,k,x){var e=document.createElement(t);if(k)e.className=k;if(x!=null)e.textContent=x;return e}
function zahl(s){var m=/(\d+)\.(\d+)\.(\d+)/.exec(s||'');return m?[+m[1],+m[2],+m[3]]:null}
function cmp(a,b){a=zahl(a)||[0,0,0];b=zahl(b)||[0,0,0];for(var i=0;i<3;i++)if(a[i]!==b[i])return a[i]-b[i];return 0}
function hak(text,k,fett){var l=el('label','hak'),i=el('input'),s=el(fett?'b':'span','',text);i.type='checkbox';i.checked=lies(k)==='1';i.onchange=function(){merk(k,i.checked?'1':'0')};l.append(i,s);return l}
function link(u,t,k){var a=el('a','',t);a.href=u;if(!/^https:\/\//.test(u))a.removeAttribute('href');a.rel='noopener';if(k)a.append(el('small','',k));return a}
function karte(a){a.k=el('article');a.s=el('p','status','Sieht nach …');a.l=el('div','wege');a.h=hak(a.n,'x',1);var i=a.h.firstChild;i.checked=false;i.title='Habe ich schon';i.onchange=function(){if(!a.hoch)return;merk('habe-'+a.n,i.checked?a.hoch:'');zeige(a,a.r2);stand()};if(!a.r)a.h=el('b','hak',a.n);a.k.append(a.h,a.s,el('p','text',a.t),a.l);return a.k}
/* Je Gerät die höchste veröffentlichte Fassung. Entwürfe zählen nicht. */
function neueste(liste){var r={};liste.forEach(function(x){if(x.draft)return;var v=(zahl(x.tag_name)||[]).join('.');if(!v)return;(x.assets||[]).forEach(function(d){var p=/\.apk$/i.test(d.name)?'android':/\.exe$/i.test(d.name)?'windows':'';if(p&&(!r[p]||cmp(v,r[p].v)>0))r[p]={v:v,u:d.browser_download_url,g:Math.round(d.size/1e6)}})});return r}
function zeige(a,r){a.r2=r;var A=r.android,W=r.windows;if(a.win&&A)W={v:A.v,u:a.win.replace('{v}',A.v),g:A.v===a.z?a.winMB:0};
 a.hoch=[A,W].filter(Boolean).map(function(x){return x.v}).sort(cmp).pop();if(!a.hoch){a.s.textContent='Noch nichts veröffentlicht';return}
 var habe=lies('habe-'+a.n)||'',hat=habe&&cmp(habe,a.hoch)>=0,raus=cmp(a.hoch,a.z)>=0,beide=A&&W&&cmp(A.v,W.v)===0;
 a.fertig=!!(raus&&beide);a.stand=!raus?'warte':hat?'habe':'neu';a.k.className=a.stand;a.h.firstChild.checked=!!hat;
 a.s.textContent=!raus?'Warte noch: '+a.z+' kommt'+(a.w?' '+a.w:' bald'):hat?'✓ '+a.hoch+' hast du schon':(habe?'Neu: '+a.hoch+' laden (du hast '+habe+')':'Neu: '+a.hoch+' laden');
 if(raus&&!hat&&!beide)a.s.textContent+=' · '+(A&&A.v===a.hoch?'Windows':'Android')+' folgt';
 a.l.textContent='';[['Android',A],['Windows',W]].forEach(function(x){if(x[1]){var b=link(x[1].u,x[0],x[1].v+(x[1].g?' · '+x[1].g+' MB':''));b.className=x[0].toLowerCase();b.addEventListener('click',function(){merk('habe-'+a.n,x[1].v);setTimeout(function(){zeige(a,a.r2);stand()},400)});a.l.append(b)}})}
function stand(){var n={neu:0,warte:0,habe:0};APPS.forEach(function(a){if(a.stand)n[a.stand]++});$('zahl').textContent=n.neu+' neu zum Laden · '+n.warte+' kommen bald neu · '+n.habe+' hast du schon'}
function hole(a,zwingend){var alt=null;try{alt=JSON.parse(lies('rel-'+a.r))}catch(e){}
 if(alt&&alt.r)zeige(a,alt.r);
 /* GitHub erlaubt ohne Anmeldung 60 Abfragen je Stunde: Fertiges nur stündlich, Offenes höchstens alle 2 Minuten */
 if(alt&&Date.now()-alt.t<(a.fertig?36e5:zwingend?6e4:12e4))return Promise.resolve();
 return fetch('https://api.github.com/repos/'+G+a.r+'/releases?per_page=10',{headers:{Accept:'application/vnd.github+json'}}).then(function(x){if(!x.ok)throw new Error(x.status===403||x.status===429?'zuviel':'netz');return x.json()}).then(function(j){var r=neueste(j);zeige(a,r);merk('rel-'+a.r,JSON.stringify({t:Date.now(),r:r}))}).catch(function(e){if(!alt)a.s.textContent=a.z+(a.w?' · '+a.w:'')+' (Stand unbekannt)';throw e})}
function web(a){a.l.textContent='';var o=link(a.u,'Öffnen');o.className='ganz';a.l.append(o);a.k.className='habe';a.s.textContent='✓ ist online';if(!a.pruef)return Promise.resolve();
 return fetch(a.u+'version.json?t='+Date.now(),{cache:'no-store'}).then(function(x){return x.ok?x.json():{}}).then(function(j){if(j.version)a.s.textContent='✓ '+j.version+' ist online'}).catch(function(){})}
function alles(zwingend){var b=$('neu');b.disabled=true;$('lage').textContent='Sieht nach …';
 Promise.allSettled(APPS.map(function(a){return hole(a,zwingend)}).concat(WEB.map(web))).then(function(e){var f=e.filter(function(x){return x.status==='rejected'}),z=new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
  stand();$('lage').textContent=(!f.length?'Nachgesehen um '+z+' Uhr.':f.some(function(x){return x.reason&&x.reason.message==='zuviel'})?'GitHub lässt gerade keine weiteren Abfragen zu. Bitte in einer Stunde noch einmal.':'Nicht alles war erreichbar. Bitte Internet prüfen und noch einmal versuchen.');b.disabled=false})}
APPS.forEach(function(a){$('apps').append(karte(a))});WEB.forEach(function(a){$('web').append(karte(a))});TUN.forEach(function(t,i){var l=el('li');l.append(hak(t,'tun-'+i));$('tun').append(l)});
$('neu').onclick=function(){alles(true)};alles(false);
</script></body></html>'''
open('Alle-Apps.html','w').write(html)
