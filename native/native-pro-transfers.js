/* Selected, ordinary core outputs. A committed outbox keeps the exact chosen
   bytes across restart; only the receiving app's durable mark means receipt. */
(() => {
  'use strict';
  if (window.WFPDemo?.aktiv) return; // Demo-Modus: nicht angeschlossen (native/native-demo.js)
  if(!window.Capacitor?.isNativePlatform?.())return;
  const api=Capacitor.Plugins.WorkflowVault,C=window.WFPProContract,store=window.WFPProTransferStore;
  if(typeof api?.tresorVerbinden!=='function'||typeof api.tresorUebergabe!=='function')return;
  const origins=new WeakMap();
  const encode=data=>{let s='';for(let i=0;i<data.length;i+=8192)s+=String.fromCharCode(...data.subarray(i,i+8192));return btoa(s);};
  function decode(data){
    if(typeof data!=='string'||data.length>Math.ceil(C.MAX/3)*4)throw Error('PRO_BYTES_INVALID');
    return Uint8Array.from(atob(data),c=>c.charCodeAt(0));
  }
  function capture(files){
    for(const file of files||[]){
      if(!(file instanceof Blob)||origins.has(file))continue;
      const ids=window.__wfpdf?.ausgabeHerkunft?.(file)||[],S=window.__wfpdf?.S;
      const docs=ids.map(id=>S?.doc?.id===id?S.doc:S?.docs?.find(d=>d.id===id));
      origins.set(file,{scope:window.WFPNativeVault?.aktiv?.()?.id||'internal',ids:[...ids],
        receipts:docs.map(d=>d?.proEingang?.receipt||null)});
    }
  }
  const state=()=>api.tresorZustand({});
  async function connected(expected){
    const z=await state();
    if(!z.offen||!C.entry(z.kennung))throw Error('TRESOR_GESPERRT');
    if(expected&&z.kennung!==expected)throw Error('PRO_VAULT_CHANGED');
    return z;
  }
  const call=(vaultId,aktion,args={})=>api.tresorUebergabe({...args,vaultId,aktion});
  async function inbox(vaultId){
    await connected(vaultId);const r=await call(vaultId,'eingang');
    if(!Array.isArray(r?.items))throw Error('PRO_CONTRACT_INVALID');
    return r.items.map(row=>{
      if(!C.entry(row?.entryId))throw Error('PRO_CONTRACT_INVALID');
      try {if(row.fehler)throw Error(row.fehler);return {entryId:row.entryId,vertrag:C.contract(row.vertrag,C.APP)};}
      catch(error){return {entryId:row.entryId,fehler:String(error.message)};}
    });
  }
  // Liest, prüft und speichert einen Brief dauerhaft. Quittiert wird erst danach, vom Aufrufer.
  async function takeIn(ctx,vaultId,entry){
      if(!C.entry(entry?.entryId))throw Error('PRO_CONTRACT_INVALID');
      const expected=C.contract(entry.vertrag,C.APP);
      await connected(vaultId);
      const read=await call(vaultId,'lesen',{entryId:entry.entryId}),m=C.contract(read?.vertrag,C.APP);
      if(read.entryId!==entry.entryId||JSON.stringify(m)!==JSON.stringify(expected))throw Error('PRO_IDENTITY_CONFLICT');
      const data=decode(read.dataBase64);
      if(data.length!==m.groesse||await store.hash(data)!==m.sha256)throw Error('PRO_BYTES_CHANGED');
      const saved=await WFPDurableImport.take(new File([data],m.name,{type:m.mime}),
        {kind:'pro',vaultId,source:m.quelle,transfer:m.id},{sha256:m.sha256,size:m.groesse,contract:m},ctx);
      return {saved,sha256:m.sha256};
  }
  // Diese App legt jeden übernommenen Brief als eigenes Dokument an und lässt nie einen als doppelt weg: schonDa ist immer false.
  const receive=(vaultId,entry)=>store.run(async ctx=>{
    const {saved,sha256}=await takeIn(ctx,vaultId,entry);
    const ack=await call(vaultId,'quittieren',{entryId:entry.entryId,sha256,schonDa:false});
    if(ack?.stand!=='im-eingang')throw Error('PRO_RECEIPT_UNCONFIRMED');
    return saved;
  });
  const codeOf=error=>String(error?.code||error?.message||'PRO_FAILED');
  // Geht der Tresor noch? Sonst scheiterte jeder weitere Brief genauso: aufhören, der Rest bleibt offen.
  const alive=async vaultId=>{try{await connected(vaultId);return true;}catch{return false;}};
  /** Mehrere übernehmen. Je Brief {entryId,name,stand:'uebernommen'|'fehler'|'offen',fehler?}. Quittiert wird in Gruppen, aber nur, was schon
      dauerhaft gespeichert ist; endet die App davor, steht der Brief noch im Eingang und wird beim nächsten Mal nur quittiert. */
  async function receiveMany(vaultId,entries,progress){
    const out=entries.map(e=>({entryId:e.entryId,name:e.vertrag?.name||'',stand:'offen'}));let waiting=[],go=true;
    const ack=async()=>{
      const group=waiting;waiting=[];if(!group.length)return;
      try{
        const r=await call(vaultId,'quittierenAlle',{quittungen:group.map(x=>({entryId:x.row.entryId,sha256:x.sha256,schonDa:false}))});
        if(!Array.isArray(r?.items))throw Error('PRO_RECEIPT_UNCONFIRMED');
        for(const x of group){
          const item=r.items.find(i=>i?.entryId===x.row.entryId);
          if(item?.stand==='quittiert')x.row.stand='uebernommen';
          else{x.row.stand='fehler';x.row.fehler=item?.grund||'PRO_RECEIPT_UNCONFIRMED';}
        }
      }catch(error){for(const x of group){x.row.stand='fehler';x.row.fehler=codeOf(error);}go=false;}
    };
    for(let i=0;i<entries.length&&go;i++){
      if(progress&&progress(i,entries.length)===false)break;
      try{const {sha256}=await store.run(ctx=>takeIn(ctx,vaultId,entries[i]));waiting.push({row:out[i],sha256});}
      catch(error){out[i].stand='fehler';out[i].fehler=codeOf(error);if(!await alive(vaultId))break;}
      if(waiting.length>=20)await ack();
    }
    await ack();
    return out;
  }
  async function sourceOf(file,ctx){
    const proof=origins.get(file);
    if(!proof||proof.scope!==ctx.scope)throw Error('PRO_LIBRARY_CHANGED');
    let origin=null;
    if(proof.ids.length===1&&proof.receipts[0]){
      const receipt=await ctx.repo.get(proof.receipts[0]);
      if(receipt){const checked=await store.validate(receipt);
        if(checked.kind==='eingang'&&checked.docId===proof.ids[0]&&checked.stand==='gespeichert')origin=checked.vertrag||null;
      }
    }
    return {proof,origin};
  }
  async function prepare(ctx,vaultId,file,target){
    const {proof,origin}=await sourceOf(file,ctx),sha256=await store.hash(file);
    const dokumentId=origin?.dokumentId||(proof.ids.length===1?proof.ids[0]:'export-'+sha256);
    let m={vertrag:'familienakte-uebergabe/1',id:'pending',quelle:C.APP,ziel:target,dokumentId,
      name:file.name||'Dokument.pdf',mime:file.type||'application/octet-stream',groesse:file.size,sha256,...(origin?{bezug:origin.id}:{})};
    const id=await store.key(C.outgoingIdentity(vaultId,m));m=C.contract({...m,id:'wfp-'+id.slice('pro-transfer-'.length)},target);
    const old=await ctx.repo.get(id);
    if(old){const checked=await store.validate(old);if(checked.kind!=='ausgang'||JSON.stringify(checked.vertrag)!==JSON.stringify(m))throw Error('PRO_IDENTITY_CONFLICT');return checked;}
    const row={id,kind:'ausgang',vaultId,vertrag:m,payloadId:C.payloadId(sha256),stand:'vorbereitet',at:new Date().toISOString()};
    await store.writePayload(ctx,{payloadId:row.payloadId,sha256,groesse:file.size},file);
    await ctx.repo.put(row);return row;
  }
  async function releaseConfirmed(ctx,rows){
    const needed=new Set(rows.filter(r=>r.kind==='ausgang'&&r.stand!=='im-eingang').map(r=>r.payloadId));
    const done=new Set(rows.filter(r=>r.kind==='ausgang'&&r.stand==='im-eingang').map(r=>r.payloadId));let changed=false;
    for(const id of done)if(!needed.has(id)&&await ctx.db.get('files',id)){await ctx.db.del('files',id);changed=true;}
    if(changed)await ctx.flush();
  }
  async function confirmIn(ctx,row){
    if(!row.entryId)return row;
    const answer=await call(row.vaultId,'stand',{ziel:row.vertrag.ziel,entryId:row.entryId});
    if(typeof answer?.bestaetigt!=='boolean')throw Error('PRO_RECEIPT_UNCONFIRMED');
    if(answer.bestaetigt&&row.stand!=='im-eingang'){
      row={...row,stand:'im-eingang',...(answer.schonDa===true?{schonDa:true}:{})};await ctx.repo.put(row);
    }
    if(row.stand==='im-eingang'){
      await releaseConfirmed(ctx,await store.snapshotIn(ctx));
    }
    return row;
  }
  async function sendIn(ctx,row){
    await connected(row.vaultId);
    if(row.stand==='im-eingang')return row;
    const m=row.vertrag,data=await store.readPayload(ctx,{payloadId:row.payloadId,sha256:m.sha256,groesse:m.groesse});
    const result=await call(row.vaultId,'senden',{vertrag:m,dataBase64:encode(data)});
    checkSent(row,result);
    row={...row,entryId:result.id,stand:'weitergegeben'};await ctx.repo.put(row);
    return confirmIn(ctx,row);
  }
  function checkSent(row,result){
    const m=row.vertrag;
    if(!C.entry(result?.id)||result.sha256!==m.sha256||result.groesse!==m.groesse||result.name!==m.name||result.art!==m.mime||
      result.schreiber!==C.APP||result.verschluesselung!=='fpt1'||typeof result.verweis!=='string'||!result.verweis.startsWith('Uebergaben/'+m.id+'/')||
      row.entryId&&row.entryId!==result.id)throw Error('PRO_SEND_UNCONFIRMED');
  }
  /** Mehrere vorbereitete Ausgaben an EIN Ziel, in Päckchen (ein Verzeichnis-Stand je Päckchen; höchstens so viel, wie durch einen Aufruf der
      Windows-Brücke passt). Antwort je Zeile: die Zeile mit ihrem neuen Stand, dazu `fehler`, wenn sie nicht hinausging. Ein gestörter Brief
      hält die anderen nicht auf; geht der Tresor nicht mehr oder wird angehalten, bleibt der Rest „vorbereitet“ und steht im Ausgang. */
  const PACK=50;
  // Android wandelt eine Anfrage mehrfach um: 20 MiB brauchten gemessen 128 bis 160 MB Heap. Darum dort kleinere Päckchen; eine einzelne größere Datei geht allein.
  const PACK_BYTES=Capacitor.getPlatform?.()==='windows'?C.MAX:6*1024*1024;
  async function sendRows(ctx,rows,progress){
    const state=new Map(rows.map(r=>[r.id,r])),open=[...state.values()].filter(r=>r.stand!=='im-eingang');let i=0,confirmed=false;
    const failed=(row,error)=>state.set(row.id,{...row,fehler:codeOf(error)});
    while(i<open.length){
      if(progress&&progress(i,open.length)===false)break;
      const pack=[];let size=0;
      for(;i<open.length&&pack.length<PACK&&(!pack.length||size+open[i].vertrag.groesse<=PACK_BYTES);i++){
        const row=open[i],m=row.vertrag;
        try{pack.push({row,dataBase64:encode(await store.readPayload(ctx,{payloadId:row.payloadId,sha256:m.sha256,groesse:m.groesse}))});size+=m.groesse;}
        catch(error){failed(row,error);}
      }
      if(!pack.length)continue;
      let items;
      try{
        await connected(pack[0].row.vaultId);
        items=(await call(pack[0].row.vaultId,'sendenAlle',{ziel:pack[0].row.vertrag.ziel,briefe:pack.map(x=>({vertrag:x.row.vertrag,dataBase64:x.dataBase64}))}))?.items;
        if(!Array.isArray(items)||items.length!==pack.length)throw Error('PRO_SEND_UNCONFIRMED');
      }catch(error){for(const x of pack)failed(x.row,error);break;}
      let stop=false;
      for(let k=0;k<pack.length;k++){
        const {row}=pack[k],item=items[k];
        if(item?.stand!=='gesendet'&&item?.stand!=='schon-da'){if(item?.stand==='offen')stop=true;if(item?.stand!=='offen'||item.grund)failed(row,Error(item?.grund||'PRO_SEND_UNCONFIRMED'));continue;}
        try{
          checkSent(row,item.eintrag);
          const done=item.bestaetigt===true,next={...row,entryId:item.eintrag.id,stand:done?'im-eingang':'weitergegeben',...(done&&item.schonDa===true?{schonDa:true}:{})};
          await ctx.repo.put(next);state.set(row.id,next);confirmed||=done;
        }catch(error){failed(row,error);}
      }
      if(stop)break;
    }
    if(confirmed)await releaseConfirmed(ctx,await store.snapshotIn(ctx));
    return rows.map(r=>state.get(r.id));
  }
  async function send(files,target,vaultId,progress){
    if(!Array.isArray(files)||!files.length||files.some(file=>!C.accepts(target,file)))throw Error('PRO_FILE_TYPE_OR_SIZE');
    const z=await connected(vaultId);
    return store.run(async ctx=>{
      // Validate the whole selected batch before its first native send.
      for(const file of files)await sourceOf(file,ctx);
      if(files.length===1)return [await sendIn(ctx,await prepare(ctx,z.kennung,files[0],target))];
      // Erst alle in den Ausgang: Was nicht hinausgeht, lässt sich von dort wiederholen, auch nach einem Neustart.
      const rows=[];for(const file of files)try{rows.push(await prepare(ctx,z.kennung,file,target));}catch(error){rows.push({name:file.name,stand:'nicht-vorbereitet',fehler:codeOf(error)});}
      const ready=rows.filter(r=>r.id),sent=ready.length?await sendRows(ctx,ready,progress):[];let k=0;
      return rows.map(r=>r.id?sent[k++]:r);
    });
  }
  /** Alles, was im Ausgang noch nicht bereitgestellt ist, noch einmal; nach Ziel getrennt. */
  const retryAll=(vaultId,progress)=>store.run(async ctx=>{
    const rows=(await store.snapshotIn(ctx)).filter(r=>r.kind==='ausgang'&&r.stand==='vorbereitet'&&r.vaultId===vaultId),out=[];let go=true;
    for(const target of new Set(rows.map(r=>r.vertrag.ziel))){
      const part=rows.filter(r=>r.vertrag.ziel===target);
      out.push(...(go?await sendRows(ctx,part,progress&&((i)=>go=progress(out.length+i,rows.length)!==false)):part));
    }
    return out;
  });
  const outbox=()=>store.run(async ctx=>{
    const rows=await store.snapshotIn(ctx);
    // Resume a cleanup interrupted after the receipt committed. The completed
    // receipt survives; only its no-longer-needed temporary output is removed.
    await releaseConfirmed(ctx,rows);return rows.filter(r=>r.kind==='ausgang');
  });
  const retry=id=>store.run(async ctx=>{const row=await store.validate(await ctx.repo.get(id));if(row.kind!=='ausgang')throw Error('PRO_RECEIPT_INVALID');return sendIn(ctx,row);});
  const confirm=id=>store.run(async ctx=>{const row=await store.validate(await ctx.repo.get(id));if(row.kind!=='ausgang')throw Error('PRO_RECEIPT_INVALID');await connected(row.vaultId);return confirmIn(ctx,row);});
  window.WFPProTransfers=Object.freeze({capture,state,inbox,receive,receiveMany,send,outbox,retry,retryAll,confirm});
})();
