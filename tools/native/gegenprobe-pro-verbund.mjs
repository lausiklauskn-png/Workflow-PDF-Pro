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
 ['renewed section looks like a cut off table','native-tresor-befund.js',"h.art === 'schluessel' ? 'schluessel' : ","",'unreadable table of contents is always shown, whoever asked; repeated until closed; Windows too'],
 ['cut off and changed look the same','native-tresor-befund.js',"h.art === 'veraendert' ? 'veraendert' : 'abgeschnitten'","'abgeschnitten'",'unreadable table of contents is always shown, whoever asked; repeated until closed; Windows too'],
 ['foreign file offered','native-tresor-befund.js',"const auftrag = ausgang.find(x => x.vertrag.id === name && ","const auftrag = ausgang.find(x => ",'files without entry are only named; sending again needs the own outbox'],
 ['library scope ignored','native-pro-transfers.js',"if(!proof||proof.scope!==ctx.scope)throw Error('PRO_LIBRARY_CHANGED');", "if(!proof)throw Error('PRO_LIBRARY_CHANGED');",'changing library after preparing output cannot assign it to the new scope']
];
const temp=await mkdtemp(join(tmpdir(),'wfp-pro-counter-'));let missed=0;
function run(bundle,name){return spawnSync(process.execPath,['--test','--test-reporter=spec',resolve(root,'tools/native/test-pro-verbund.mjs')],{env:{...process.env,WFP_TEST_BUNDLE:bundle,NUR_FALL:name},encoding:'utf8',timeout:90000});}
try{
  for(const [title,file,anchor,replacement,test] of cases){
    const original=await readFile(join(root,'www/native',file),'utf8');if(original.split(anchor).length!==2)throw Error('Missing/ambiguous anchor: '+title);
    const baseline=run(join(root,'www'),test),before=baseline.stdout+baseline.stderr;
    if(baseline.status!==0||!before.includes('✔ '+test))throw Error('Baseline not executed/passed: '+title+'\n'+before);
    const bundle=join(temp,'bundle');await rm(bundle,{recursive:true,force:true});await cp(join(root,'www'),bundle,{recursive:true});
    await writeFile(join(bundle,'native',file),original.replace(anchor,replacement));
    const result=run(bundle,test),output=result.stdout+result.stderr;
    const caught=result.status!==null&&result.status!==0&&output.includes('✖ '+test)&&output.includes('AssertionError');
    console.log((caught?'PASS caught ':'FAIL missed or wrong reason ')+title);if(!caught){missed++;console.log(result.status===null?'(Zeitgrenze)':'',output.slice(-7000));}
  }
  if(missed)process.exitCode=1;
}finally{await rm(temp,{recursive:true,force:true});}
