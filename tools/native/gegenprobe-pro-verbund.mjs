// Each isolated fault must be caught by a concrete assertion after an unchanged
// passing baseline. Only disposable copies of the generated bundle are edited.
import {mkdtemp,cp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {root} from './prepare-web.mjs';
const cases=[
 ['Windows system share bypasses Pro target','native-files.js',"if(await window.WFPProVerbund?.offer(data.files))return;", "if(await window.WFPWindowsShare?.(data))return;if(await window.WFPProVerbund?.offer(data.files))return;",'Windows system sharing cannot bypass the Pro target and preserves explicit OS fallback'],
 ['partially ready dialog exposes incoming controls','native-pro-verbund.js',"const content=el('div'),z=await T.state(),path=z.pfad||z.ordner||'';", "const content=body;content.replaceChildren();const z=await T.state(),path=z.pfad||z.ordner||'';",'incoming controls appear only when the whole dialog is ready'],
 ['ack before ordinary import','native-pro-transfers.js','const saved=await WFPDurableImport.take','const saved=WFPDurableImport.take','only selected incoming file is acknowledged after ordinary PDF and original are committed'],
 ['no durable outbox before native send','native-pro-transfers.js','await ctx.repo.put(row);return row;','return row;','normal prepared PDF retains its selected source when another editor document becomes current'],
 ['current editor replaces selected output source','native-pro-transfers.js','const receipt=await ctx.repo.get(proof.receipts[0]);',"const receipt=await ctx.repo.get(window.__wfpdf?.S.doc?.proEingang?.receipt||'pro-transfer-'+'0'.repeat(64));",'normal prepared PDF retains its selected source when another editor document becomes current'],
 ['send alone confirms receipt','native-pro-transfers.js',"if(answer.bestaetigt&&row.stand!=='im-eingang')", "if(row.stand!=='im-eingang')",'normal prepared PDF retains its selected source when another editor document becomes current'],
 ['pending output omitted from backup','native-sicherung.js','ausgaenge=store.pendingPayloads(quittungen);','ausgaenge=[];','pending outgoing bytes survive encrypted backup and partial backup never accepts a receipt'],
 ['untick locks the vault (old forget)','native-pro-verbund.js',"await api.tresorEntsperrtLassen({an:box.checked});","await (box.checked?api.tresorEntsperrtLassen({an:true}):api.tresorSperren({vergessen:true}));",'Klaus 08.12.: one tick „Entsperrt lassen“ at the same place, open and locked; no forget button; untick never locks'],
 ['tick only while open','native-pro-verbund.js',"if(z.gewaehlt&&typeof api.tresorEntsperrtLassen==='function'){","if(z.offen&&typeof api.tresorEntsperrtLassen==='function'){",'Klaus 08.12.: one tick „Entsperrt lassen“ at the same place, open and locked; no forget button; untick never locks'],
 ['explanation as extra line','native-pro-verbund.js',"if(window.ProBedienung){const info=ProBedienung.info('pro-keep',t('keepInfo'));row.append(info.knopf);content.append(info.inhalt);}","content.append(el('p',t('keepInfo')));",'Klaus 08.12.: one tick „Entsperrt lassen“ at the same place, open and locked; no forget button; untick never locks'],
 ['notice lost when the caller drops the answer','native-tresor-befund.js',"p.then(melden)","p",'unreadable table of contents is always shown, whoever asked; repeated until closed; Windows too'],
 ['remembered before it was closed','native-tresor-befund.js',"      gezeigt.add(h.schluessel);","      gezeigt.add(h.schluessel);geschlossen([h.schluessel]);",'unreadable table of contents is always shown, whoever asked; repeated until closed; Windows too'],
 ['notice asks on its own','native-tresor-befund.js',"      if (r.offen === true) kennung = r.kennung;","      if (r.offen === true) { if (!kennung) setTimeout(() => api.tresorUebergabe({ vaultId: r.kennung, aktion: 'eingang' }), 0); kennung = r.kennung; }",'unreadable table of contents is always shown, whoever asked; repeated until closed; Windows too'],
 ['window at every start','native-tresor-befund.js'," && !gesehen().includes(h.schluessel));",");",'unreadable table of contents is always shown, whoever asked; repeated until closed; Windows too'],
 ['no line after the window','native-tresor-befund.js',"    box.hidden = !soll.length;","    box.replaceChildren();",'unreadable table of contents is always shown, whoever asked; repeated until closed; Windows too'],
 ['notice lost in the closing window','native-tresor-befund.js',"if (alt?.open) return alt;","if (alt) return alt;",'unreadable table of contents is always shown, whoever asked; repeated until closed; Windows too'],
 ['cut off and changed look the same','native-tresor-befund.js',"h.art === 'veraendert' ? 'veraendert' : 'abgeschnitten'","'abgeschnitten'",'unreadable table of contents is always shown, whoever asked; repeated until closed; Windows too'],
 ['foreign file offered','native-tresor-befund.js',"const auftrag = ausgang.find(x => x.vertrag.id === name && ","const auftrag = ausgang.find(x => ",'files without entry are only named; sending again needs the own outbox'],
 ['library scope ignored','native-pro-transfers.js',"if(!proof||proof.scope!==ctx.scope)throw Error('PRO_LIBRARY_CHANGED');", "if(!proof)throw Error('PRO_LIBRARY_CHANGED');",'changing library after preparing output cannot assign it to the new scope'],
 ["several files: one call per file", "native-pro-transfers.js", "const PACK=50;", "const PACK=1;", "several files go out in packs, each with its own result; only the rest is repeated"],
 ["several files: not in the outbox first", "native-pro-transfers.js", "rows.push(await prepare(ctx,z.kennung,file,target));", "rows.push(await prepare({...ctx,repo:{...ctx.repo,put:async()=>{}}},z.kennung,file,target));", "several files go out in packs, each with its own result; only the rest is repeated"],
 ["several files: one failure hides the others", "native-pro-transfers.js", "if(item?.stand!=='offen'||item.grund)failed(row,Error(item?.grund||'PRO_SEND_UNCONFIRMED'));continue;}", "throw Error(item?.grund||'PRO_SEND_UNCONFIRMED');}", "several files go out in packs, each with its own result; only the rest is repeated"],
 ["several files: unconfirmed entry counts as sent", "native-pro-transfers.js", "          checkSent(row,item.eintrag);\n          const done", "          const done", "several files go out in packs, each with its own result; only the rest is repeated"],
 ["several files: reason of a failed pack lost", "native-pro-transfers.js", "catch(error){for(const x of pack)failed(x.row,error);break;}\n      let stop", "catch(error){items=pack.map(()=>({stand:'offen'}));}\n      let stop", "several files go out in packs, each with its own result; only the rest is repeated"],
 ["several files: repeat sends everything again", "native-pro-verbund.js", "const now=rest.get(target)||files,", "const now=files,", "several files go out in packs, each with its own result; only the rest is repeated"],
 ["several files: partial success closes the window", "native-pro-verbund.js", "if(left.length){rest.set(target,left);note.replaceChildren(summary(rows,gone,'sent'));return;}", "if(left.length)rest.set(target,left);", "several files go out in packs, each with its own result; only the rest is repeated"],
 ["several files: reasons missing", "native-pro-verbund.js", "(row.fehler?reason(row.fehler):t('notTried'))", "t('notTried')", "several files go out in packs, each with its own result; only the rest is repeated"],
 ["packs: no size limit", "native-pro-transfers.js", "(!pack.length||size+open[i].vertrag.groesse<=PACK_BYTES)", "true", "packs stay below one bridge call; progress is visible; stop keeps the rest in the outbox"],
 ["packs: Android as big as Windows", "native-pro-transfers.js", "Capacitor.getPlatform?.()==='windows'?C.MAX:6*1024*1024", "C.MAX", "packs stay below one bridge call; progress is visible; stop keeps the rest in the outbox"],
 ["packs: Windows as small as Android", "native-pro-transfers.js", "Capacitor.getPlatform?.()==='windows'?C.MAX:6*1024*1024", "6*1024*1024", "packs stay below one bridge call; progress is visible; stop keeps the rest in the outbox"],
 ["packs: progress not shown", "native-pro-verbund.js", "text.textContent=line+' ';task?.stand", "task?.stand", "packs stay below one bridge call; progress is visible; stop keeps the rest in the outbox"],
 ["packs: stop has no effect", "native-pro-verbund.js", "if(halt)return false;const line", "const line", "packs stay below one bridge call; progress is visible; stop keeps the rest in the outbox"],
 ["packs: send all again missing", "native-pro-verbund.js", "if(waiting.length>1)", "if(false)", "packs stay below one bridge call; progress is visible; stop keeps the rest in the outbox"],
 ["already there: receipt ignored", "native-pro-transfers.js", "const done=item.bestaetigt===true,", "const done=false,", "already there: receipt of the target app is shown and releases the bytes"],
 ["already there: flag lost in the outbox", "pro-transfer-store.js", "...(row.stand==='im-eingang'&&row.schonDa===true?{schonDa:true}:{})", "", "already there: receipt of the target app is shown and releases the bytes"],
 ["already there: flag lost when asking later", "native-pro-transfers.js", "stand:'im-eingang',...(answer.schonDa===true?{schonDa:true}:{})", "stand:'im-eingang'", "already there: receipt of the target app is shown and releases the bytes"],
 ["already there: bytes stay", "native-pro-transfers.js", "if(confirmed)await releaseConfirmed", "if(false)await releaseConfirmed", "already there: receipt of the target app is shown and releases the bytes"],
 ["already there: not named", "native-pro-verbund.js", "+(row.stand==='im-eingang'&&row.schonDa?' · '+t('alreadyThere'):'')", "", "already there: receipt of the target app is shown and releases the bytes"],
 ["several incoming: receipt before saving", "native-pro-transfers.js", "try{const {sha256}=await store.run(ctx=>takeIn(ctx,vaultId,entries[i]));waiting.push({row:out[i],sha256});}", "try{waiting.push({row:out[i],sha256:entries[i].vertrag.sha256});if(waiting.length>=20)await ack();await store.run(ctx=>takeIn(ctx,vaultId,entries[i]));}", "several incoming files: receipts in groups, only after saving; the rest stays and can be repeated"],
 ["several incoming: one receipt each", "native-pro-transfers.js", "if(waiting.length>=20)await ack();", "await ack();", "several incoming files: receipts in groups, only after saving; the rest stays and can be repeated"],
 ["several incoming: missing receipt counts as done", "native-pro-transfers.js", "if(item?.stand==='quittiert')x.row.stand", "if(item)x.row.stand", "several incoming files: receipts in groups, only after saving; the rest stays and can be repeated"],
 ["several incoming: broken file stops the rest", "native-pro-transfers.js", "out[i].fehler=codeOf(error);if(!await alive(vaultId))break;}", "out[i].fehler=codeOf(error);break;}", "several incoming files: receipts in groups, only after saving; the rest stays and can be repeated"],
 ["several incoming: reported as already there", "native-pro-transfers.js", "sha256:x.sha256,schonDa:false}))", "sha256:x.sha256,schonDa:true}))", "several incoming files: receipts in groups, only after saving; the rest stays and can be repeated"]
];
const temp=await mkdtemp(join(tmpdir(),'wfp-pro-counter-'));let missed=0;
// TEIL=0/4 … 3/4: Teile, die nebeneinander laufen können. Ohne Angabe alle.
const [teil,teile]=(process.env.TEIL||'0/1').split('/').map(Number),grün=new Map();
function run(bundle,name){return spawnSync(process.execPath,['--test','--test-reporter=spec',resolve(root,'tools/native/test-pro-verbund.mjs')],{env:{...process.env,WFP_TEST_BUNDLE:bundle,NUR_FALL:name},encoding:'utf8',timeout:120000});}
try{
  for(const [title,file,anchor,replacement,test] of cases.filter(c=>!process.env.NUR_GEGEN||c[0].includes(process.env.NUR_GEGEN)).filter((_,i)=>i%teile===teil)){
    const original=await readFile(join(root,'www/native',file),'utf8');if(original.split(anchor).length!==2)throw Error('Missing/ambiguous anchor: '+title);
    if(!grün.has(test))grün.set(test,run(join(root,'www'),test));const baseline=grün.get(test),before=baseline.stdout+baseline.stderr;
    if(baseline.status!==0||!before.includes('✔ '+test))throw Error('Baseline not executed/passed: '+title+'\n'+before);
    const bundle=join(temp,'bundle');await rm(bundle,{recursive:true,force:true});await cp(join(root,'www'),bundle,{recursive:true});
    await writeFile(join(bundle,'native',file),original.replace(anchor,replacement));
    const result=run(bundle,test),output=result.stdout+result.stderr;
    const caught=result.status!==null&&result.status!==0&&output.includes('✖ '+test)&&output.includes('AssertionError');
    console.log((caught?'PASS caught ':'FAIL missed or wrong reason ')+title);if(!caught){missed++;console.log(result.status===null?'(Zeitgrenze)':'',output.slice(-7000));}
  }
  if(missed)process.exitCode=1;
}finally{await rm(temp,{recursive:true,force:true});}
