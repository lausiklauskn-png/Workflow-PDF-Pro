/* Web Speech event shape for the unchanged WFSprechen input/bar/dedup logic. */
(() => {
  'use strict';
  if(!window.Capacitor?.isNativePlatform?.()||!Capacitor.Plugins.WorkflowSpeech)return;
  const api=Capacitor.Plugins.WorkflowSpeech,sessions=new Map();
  /* „Android“ antwortet nicht (HS-WPP 23.12.2026): Android 12 nennt eine Erkennung auf dem Gerät, kann ihren Dienst aber nicht verbinden – kein Text, kein
     Fehler, kein Rückruf. ProSpeechPlugin meldet das nach 3 s als „service-silent“. Zweite Sicherung hier, länger als die Frist dort: so lange ohne jedes Ereignis, gezählt
     erst, wenn der Start angenommen ist – die Erlaubnis-Abfrage zählt nicht. */
  const STUMM_MS=5000;
  class NativeRecognition {
    lang='de-DE';interimResults=true;continuous=true;maxAlternatives=1;
    start(){
      if(this.id)throw new DOMException('Already started','InvalidStateError');
      this.art=window.WFPSprachArt?.(this.lang)||'google';this.zweit=false;this.aus=false;this.los(this.kennung());
    }
    kennung(){sessions.delete(this.id);clearTimeout(this.uhr);const id=this.id=crypto.randomUUID();sessions.set(id,this);this.lebt=this.gehoert=this.fehler=false;return id;}
    los(id){
      Promise.resolve(api.start({id,language:this.lang,art:this.art,nurGeraet:this.art==='android'&&window.WFPSprachNurGeraet?.()===true})).then(()=>{
        if(this.id!==id||this.art!=='android'||this.lebt)return;
        this.uhr=setTimeout(()=>this.stumm(id,false),STUMM_MS);
      },error=>{
        if(this.id!==id)return;
        this.onerror?.({error:error?.message||'audio-capture'});this.end();
      });
    }
    /* Einmal mit Google weiter – nur wenn native-sprache.mjs es erlaubt (dort steht, wann: „Android“ war nur Vorgabe) und niemand „Fertig“ getippt hat.
       Zuerst bekommt die Aufnahme eine neue Kennung (Spätes von der alten zählt nicht mehr), dann geht die alte zu, erst danach hört Google zu. */
    stumm(id,zu){
      if(this.id!==id)return;
      const darf=window.dispatchEvent(new CustomEvent('wpp-sprache-stumm',{cancelable:true,detail:{lang:this.lang}}));
      const neu=this.kennung();this.zweit=true;
      const alteZu=zu?Promise.resolve():Promise.resolve(api.stop({id,abort:true}));
      if(!darf){alteZu.catch(()=>{});this.onerror?.({error:'aborted'});this.end();return;}
      this.art='google';
      alteZu.then(()=>{if(this.id!==neu)return;if(this.aus){this.end();return;}   // „Fertig“, vorher oder beim Wechsel: niemand hört mehr zu
        this.los(neu);},()=>{if(this.id!==neu)return;this.onerror?.({error:'audio-capture'});this.end();});
    }
    stop(){this.aus=true;if(this.id)void api.stop({id:this.id,abort:false}).catch(()=>this.end());}
    abort(){if(this.id)void api.stop({id:this.id,abort:true}).catch(()=>{});this.end();}
    end(){if(!this.id)return;clearTimeout(this.uhr);sessions.delete(this.id);this.id=null;this.onend?.();}
  }
  Promise.resolve(api.addListener('speech',event=>{
    const rec=sessions.get(event.id);if(!rec)return;
    if(event.kind==='end'){
      // Ende ohne Text und ohne Fehler, ohne dass jemand „Fertig“ getippt hat: „Android“ war stumm
      if(rec.art==='android'&&!rec.zweit&&!rec.gehoert&&!rec.fehler&&!rec.aus){rec.stumm(rec.id,true);return;}
      rec.end();return;
    }
    rec.lebt=true;clearTimeout(rec.uhr);
    if(event.kind==='result'){
      if(typeof event.text!=='string'||typeof event.final!=='boolean')return;
      const result=[{transcript:event.text,confidence:0}];result.isFinal=event.final;if(event.text.trim())rec.gehoert=true;
      rec.onresult?.({resultIndex:0,results:[result]});return;
    }
    if(event.kind==='error'){
      rec.fehler=true;
      if(event.error==='service-silent'&&rec.art==='android'&&!rec.zweit){rec.stumm(rec.id,true);return;}
      // Android „auf dem Gerät“ ohne Sprachpaket für diese Sprache: native-sprache.mjs sagt es und entscheidet (nur Vorgabe → einmal mit Google weiter; ausdrücklich gewählt → nicht)
      if(event.error==='language-unavailable'&&rec.art==='android'&&!rec.zweit){
        rec.zweit=true;
        // Schon auf „Fertig“ getippt: nie von selbst wieder zuhören (WPP-B7, 22.12.2026).
        // Testfeld „Android“ lehnt den Ersatz ab (preventDefault): dort darf kein Google-Text unter „Android“ stehen
        if(!window.dispatchEvent(new CustomEvent('wpp-sprachpaket-fehlt',{cancelable:true,detail:{lang:rec.lang}}))||rec.aus){rec.onerror?.({error:'aborted'});rec.end();return;}
        rec.art='google';rec.los(rec.kennung());return;
      }
      rec.onerror?.({error:event.error});return;
    }
    if(['start','speechstart','speechend'].includes(event.kind))rec['on'+event.kind]?.();
  })).catch(()=>{});
  window.SpeechRecognition=NativeRecognition;
  if(window.WFSprechen){
    const attach=WFSprechen.anhaengen;
    WFSprechen.anhaengen=options=>{
      const input=attach(options);
      if(options.knopf)options.knopf.title=[
        'Sprechen statt tippen – die Aufnahme verarbeitet die auf Android gewählte Spracherkennung; sie kann sie an ihren Anbieter senden.',
        'Speak instead of typing – your selected Android recognition service processes audio and may send it to its provider.',
        'Голосовой ввод: выбранная служба Android обрабатывает звук и может отправить его своему провайдеру.',
        'إدخال صوتي: تعالج خدمة التعرّف المحددة في Android الصوت وقد ترسله إلى مزوّدها.'
      ][Math.max(0,['de','en','ru','ar'].indexOf(document.documentElement.lang))];
      return input;
    };
  }
})();
