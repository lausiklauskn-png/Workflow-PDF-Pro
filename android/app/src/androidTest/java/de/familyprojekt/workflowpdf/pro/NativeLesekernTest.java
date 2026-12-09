package de.familyprojekt.workflowpdf.pro;

import android.content.Context;
import android.util.Log;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/** Gemeinsamer Lesekern in der echten App-WebView: Seiten putzen + „Schnell“ (Tesseract) und „Genau“ (PaddleOCR, onnxruntime-web).
 *  Erfundene Seiten (A4, 200 dpi, Papier, Muster, Schräglage). Seitenzahl über das Argument „lesekernSeiten“ (Vorgabe 3; die
 *  Messung .github/workflows/lesekern-messung.yml fährt 100). Ergebnis als JSON in files/lesekern-messung.json und im Log. */
@RunWith(AndroidJUnit4.class)
public final class NativeLesekernTest {
    private String eval(ActivityScenario<MainActivity> scenario,String js)throws Exception{
        CountDownLatch latch=new CountDownLatch(1);AtomicReference<String> result=new AtomicReference<>();scenario.onActivity(a->a.getBridge().getWebView().evaluateJavascript(js,value->{result.set(value);latch.countDown();}));assertTrue(latch.await(20,TimeUnit.SECONDS));return result.get();
    }
    private void until(ActivityScenario<MainActivity> scenario,String js,long seconds)throws Exception{
        long end=System.nanoTime()+TimeUnit.SECONDS.toNanos(seconds);while(System.nanoTime()<end){if("true".equals(eval(scenario,js)))return;Thread.sleep(500);}fail("Timed out: "+js+" "+eval(scenario,"JSON.stringify(window.__lesekern)"));
    }
    private static final String MESSEN="window.__lesekern=null;(async()=>{try{"
        +"const N=__N__;await new Promise((ok,nein)=>{const s=document.createElement('script');s.src='vendor/tesseract/tesseract.min.js';s.onload=ok;s.onerror=nein;document.head.appendChild(s);});"
        +"const abs=u=>new URL(u,location.href).href;const w=await window.Tesseract.createWorker('deu',1,{workerPath:abs('vendor/tesseract/worker.min.js'),corePath:abs('vendor/tesseract/'),langPath:abs('vendor/tesseract/lang'),gzip:false,cacheMethod:'none'});"
        +"const seite=i=>{const W=1654,H=2339,grad=((i*37)%41)/10-2,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,['#f4ecbc','#eeeeee','#e8f0e0','#f6e4d8'][i%4]);g.addColorStop(1,['#bdb07a','#a8a8a8','#a9b89a','#c4a690'][i%4]);x.fillStyle=g;x.fillRect(0,0,W,H);"
        +"x.save();x.translate(W/2,H/2);x.rotate(grad*Math.PI/180);x.translate(-W/2,-H/2);x.strokeStyle='rgba(40,170,60,0.35)';x.lineWidth=2;for(let k=-H;k<W+H;k+=26){x.beginPath();x.moveTo(k,0);x.lineTo(k-H,H);x.stroke();}"
        +"x.fillStyle='#1d1d1d';x.font='30px sans-serif';const z=[];for(let j=0;j<28;j++){const t='Seite '+(i+1)+' Zeile '+(j+1)+' Erfundene Unterlage Betrag '+((i*97+j*13)%9000)+' Euro';z.push(t);x.fillText(t,140,220+j*70);}x.restore();return {c,text:z.join(' ')};};"
        +"const lev=(s,t)=>{let p=Array.from({length:t.length+1},(_,j)=>j);for(let i=1;i<=s.length;i++){const q=[i];for(let j=1;j<=t.length;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(s[i-1]===t[j-1]?0:1));p=q;}return p[t.length];};"
        +"const t0=performance.now();const vor=await WFPPaddleLeser.vorbereiten();const laden=performance.now()-t0;let sabPost=false;try{new MessageChannel().port1.postMessage(new SharedArrayBuffer(1));sabPost=true;}catch(e){}const aus={sab:typeof SharedArrayBuffer!=='undefined',sabPost,mehrfaden:WFPPaddleLeser.mehrfaden(),vorgabe:WFPLesekern.vorgabe,isoliert:self.crossOriginIsolated,kerne:navigator.hardwareConcurrency,threads:vor.threads,ladenMs:laden,ua:navigator.userAgent,seiten:N,leser:{}};"
        +"for(const art of ['schnell','genau']){WFPLesekern.waehlen(art);const je=[];for(let i=0;i<N;i++){const s=seite(i);const a=performance.now();const r=await w.recognize(s.c,{},{blocks:true,text:true});const ms=performance.now()-a;s.c.width=s.c.height=0;"
        +"const ls=[];for(const b of r.data.blocks||[])for(const p of b.paragraphs||[])for(const l of p.lines||[])if(l.confidence>=30)ls.push(String(l.text).replace(/\\s+/g,' ').trim());const o=ls.join(' ');const L=WFPLesekern.stand.letzte;je.push({ms,putzen:L.ms,leser:L.leser,ersatz:L.ersatz||null,cer:lev(s.text,o)/s.text.length});}"
        +"const m=a=>{const b=[...a].sort((x,y)=>x-y);return b[b.length>>1];};aus.leser[art]={msMedian:m(je.map(x=>x.ms)),msGesamt:je.reduce((x,y)=>x+y.ms,0),cerMittel:je.reduce((x,y)=>x+y.cer,0)/N,paddle:je.filter(x=>x.leser==='paddle').length,ersatz:je.filter(x=>x.ersatz).map(x=>x.ersatz).slice(0,3)};}"
        +"aus.heapMb=performance.memory?performance.memory.usedJSHeapSize/1048576:null;await w.terminate();window.__lesekern=aus;}catch(e){window.__lesekern={error:String(e&&e.stack||e)};}})();true";

    @Test public void lesekernPutztUndLiestMitPaddleUndTesseractInDerAppWebView()throws Exception{
        int n=Integer.parseInt(InstrumentationRegistry.getArguments().getString("lesekernSeiten","3"));
        try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(MainActivity.class)){
            until(scenario,"Boolean(window.__wfpdf&&window.WFPLesekern&&window.WFPPaddleLeser)",60);
            eval(scenario,MESSEN.replace("__N__",String.valueOf(n)));
            until(scenario,"window.__lesekern!==null",120+n*120L);
            String raw=eval(scenario,"JSON.stringify(window.__lesekern)");
            JSONObject r=new JSONObject(new JSONObject("{\"v\":"+raw+"}").getString("v"));
            Log.i("WFPLesekern",r.toString());
            Context ctx=InstrumentationRegistry.getInstrumentation().getTargetContext();
            try(FileOutputStream out=new FileOutputStream(new File(ctx.getFilesDir(),"lesekern-messung.json"))){out.write(r.toString(2).getBytes(StandardCharsets.UTF_8));}
            assertFalse("Lesekern: "+raw,r.has("error"));
            JSONObject genau=r.getJSONObject("leser").getJSONObject("genau"),schnell=r.getJSONObject("leser").getJSONObject("schnell");
            assertEquals("PaddleOCR las jede Seite (kein Ersatz): "+raw,n,genau.getInt("paddle"));
            assertEquals("Schnell bleibt Tesseract: "+raw,0,schnell.getInt("paddle"));
            assertEquals("Android: „Schnell“ ab Werk (Klaus 09.12.2026): "+raw,"schnell",r.getString("vorgabe"));
            assertTrue("Genau liest gut: "+raw,genau.getDouble("cerMittel")<0.05);
            assertTrue("Schnell liest: "+raw,schnell.getDouble("cerMittel")<0.25);
        }
    }
}
