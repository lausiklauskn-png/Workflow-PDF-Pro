package de.familyprojekt.workflowpdf.pro;

import android.content.*;
import android.os.*;
import android.provider.Settings;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public final class NativeSpeechTest {
    private static final String MERK="wpp_spracherkennung_v1";
    private String eval(ActivityScenario<MainActivity> scenario,String script)throws Exception{
        CountDownLatch latch=new CountDownLatch(1);AtomicReference<String> result=new AtomicReference<>();scenario.onActivity(a->a.getBridge().getWebView().evaluateJavascript(script,value->{result.set(value);latch.countDown();}));assertTrue(latch.await(10,TimeUnit.SECONDS));return result.get();
    }
    private void until(ActivityScenario<MainActivity> scenario,String script)throws Exception{
        long end=System.nanoTime()+TimeUnit.SECONDS.toNanos(45);while(System.nanoTime()<end){if("true".equals(eval(scenario,script)))return;Thread.sleep(100);}fail("Timed out: "+script+" "+eval(scenario,"JSON.stringify(window.__speechTest)"));
    }
    private void provider(Context context,String component){
        android.app.UiAutomation automation=InstrumentationRegistry.getInstrumentation().getUiAutomation();automation.adoptShellPermissionIdentity("android.permission.WRITE_SECURE_SETTINGS");
        try{assertTrue(Settings.Secure.putString(context.getContentResolver(),"voice_recognition_service",component));}finally{automation.dropShellPermissionIdentity();}
    }
    private interface Probe{void run(ActivityScenario<MainActivity> scenario)throws Exception;}
    /** Gestellter Standarddienst, Mikrofon erlaubt, App bereit; die gemerkte Wahl der Erkennung steht danach wie vorher. */
    private void mitDienst(Probe probe)throws Exception{
        Context context=InstrumentationRegistry.getInstrumentation().getTargetContext();String previous=Settings.Secure.getString(context.getContentResolver(),"voice_recognition_service");
        try{
            provider(context,new ComponentName(context,FixtureSpeechService.class).flattenToString());
            try(ParcelFileDescriptor fd=InstrumentationRegistry.getInstrumentation().getUiAutomation().executeShellCommand("pm grant "+context.getPackageName()+" android.permission.RECORD_AUDIO")){new FileInputStream(fd.getFileDescriptor()).read(new byte[128]);}
            try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(MainActivity.class)){
                until(scenario,"Boolean(window.__wfpdf&&window.WFSprechen&&window.SpeechRecognition&&window.WPPSprache)");
                eval(scenario,"window.__speechMerk=localStorage.getItem('"+MERK+"');true");
                try{probe.run(scenario);}
                finally{eval(scenario,"__speechMerk===null?localStorage.removeItem('"+MERK+"'):localStorage.setItem('"+MERK+"',__speechMerk);true");}
            }
        }finally{provider(context,previous);}
    }
    private void diktieren(ActivityScenario<MainActivity> scenario)throws Exception{
        eval(scenario,"window.__speechTest={texts:[],errors:[]};const box=document.createElement('div'),field=document.createElement('textarea'),button=document.createElement('button');box.append(field,button);document.body.append(box);window.__voiceTest=WFSprechen.anhaengen({knopf:button,nach:box,feld:field,sprache:()=> 'de-DE',text:(text,final)=>__speechTest.texts.push({text,final}),meldung:error=>__speechTest.errors.push(error)});button.click();true");
        until(scenario,"__speechTest.texts.some(t=>t.final)||__speechTest.errors.length>0");
        assertEquals("Speech proof: "+eval(scenario,"JSON.stringify(__speechTest)"),"true",eval(scenario,"__speechTest.errors.length===0 && __speechTest.texts.at(-1).text==='kopieren' && __speechTest.texts.at(-1).final===true && !__voiceTest.laeuft() && __voiceTest.balken.hidden"));
    }
    /** Der gestellte Dienst ersetzt nur den Standarddienst, also den Weg „Google“; darum ist „Google“ hier ausdrücklich gewählt. */
    @Test public void realRecognitionBinderFeedsOriginalBarAndEndsWithoutDuplicatingFinalWords()throws Exception{
        mitDienst(scenario->{
            eval(scenario,"localStorage.setItem('"+MERK+"',JSON.stringify({weg:'google'}));true");
            assertEquals("true",eval(scenario,"window.WFPSprachArt('de-DE')==='google'"));
            diktieren(scenario);
        });
    }
    /** Ohne eigene Wahl nimmt die App ab Android 12 die Erkennung auf dem Gerät, wenn das System eine nennt. Der Emulator nennt sie, ihr Dienst lässt sich aber
     *  nicht verbinden (kein Rückruf). Der Text muss trotzdem kommen: einmal weiter über den Standarddienst, für dieses Gerät gemerkt. */
    @Test public void androidOhneDienstLiefertTextUeberDenStandarddienst()throws Exception{
        mitDienst(scenario->{
            eval(scenario,"localStorage.removeItem('"+MERK+"');window.__geraet=null;Capacitor.Plugins.WorkflowSpeech.available({}).then(r=>{window.__geraet=Boolean(r.geraet);});true");
            until(scenario,"window.__geraet!==null&&(!window.__geraet||window.WFPSprachArt('de-DE')==='android')");
            diktieren(scenario);
            assertEquals("Gerät nennt eigene Erkennung: "+eval(scenario,"String(window.__geraet)"),"true",eval(scenario,"window.WFPSprachArt('de-DE')==='google'&&JSON.parse(localStorage.getItem('"+MERK+"')||'{}').weg===undefined"));
        });
    }
}
