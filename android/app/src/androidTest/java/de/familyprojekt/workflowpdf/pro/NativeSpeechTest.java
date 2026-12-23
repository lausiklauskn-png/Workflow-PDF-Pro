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
    @Test public void realRecognitionBinderFeedsOriginalBarAndEndsWithoutDuplicatingFinalWords()throws Exception{
        Context context=InstrumentationRegistry.getInstrumentation().getTargetContext();String previous=Settings.Secure.getString(context.getContentResolver(),"voice_recognition_service");
        try{
            provider(context,new ComponentName(context,FixtureSpeechService.class).flattenToString());
            try(ParcelFileDescriptor fd=InstrumentationRegistry.getInstrumentation().getUiAutomation().executeShellCommand("pm grant "+context.getPackageName()+" android.permission.RECORD_AUDIO")){new FileInputStream(fd.getFileDescriptor()).read(new byte[128]);}
            try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(MainActivity.class)){
                until(scenario,"Boolean(window.__wfpdf&&window.WFSprechen&&window.SpeechRecognition)");
                eval(scenario,"window.__speechTest={texts:[],errors:[]};const box=document.createElement('div'),field=document.createElement('textarea'),button=document.createElement('button');box.append(field,button);document.body.append(box);window.__voiceTest=WFSprechen.anhaengen({knopf:button,nach:box,feld:field,sprache:()=> 'de-DE',text:(text,final)=>__speechTest.texts.push({text,final}),meldung:error=>__speechTest.errors.push(error)});button.click();true");
                until(scenario,"__speechTest.texts.some(t=>t.final)||__speechTest.errors.length>0");
                assertEquals("Speech proof: "+eval(scenario,"JSON.stringify(__speechTest)"),"true",eval(scenario,"__speechTest.errors.length===0 && __speechTest.texts.at(-1).text==='kopieren' && __speechTest.texts.at(-1).final===true && !__voiceTest.laeuft() && __voiceTest.balken.hidden"));
            }
        }finally{provider(context,previous);}
    }
    /** Ohne eigene Wahl entscheidet die App selbst: „Android“, wenn es die Erkennung auf dem Gerät gibt, sonst Google. Text muss in jedem Fall kommen, auch wenn
     *  das System eine Erkennung nur nennt (Android 12) oder ihr Sprachpaket fehlt: dann über den Standarddienst, ohne dass eine Wahl gespeichert wird. */
    @Test public void ohneEigeneWahlKommtTextAuchWennAndroidsErkennungNichtAntwortet()throws Exception{
        Context context=InstrumentationRegistry.getInstrumentation().getTargetContext();String previous=Settings.Secure.getString(context.getContentResolver(),"voice_recognition_service");
        try{
            provider(context,new ComponentName(context,FixtureSpeechService.class).flattenToString());
            try(ParcelFileDescriptor fd=InstrumentationRegistry.getInstrumentation().getUiAutomation().executeShellCommand("pm grant "+context.getPackageName()+" android.permission.RECORD_AUDIO")){new FileInputStream(fd.getFileDescriptor()).read(new byte[128]);}
            try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(MainActivity.class)){
                until(scenario,"Boolean(window.__wfpdf&&window.WFSprechen&&window.SpeechRecognition&&window.WPPSprache)");
                eval(scenario,"localStorage.removeItem('wpp_spracherkennung_v1');window.__geraet=null;Capacitor.Plugins.WorkflowSpeech.available({}).then(r=>{window.__geraet=Boolean(r.geraet);});true");
                until(scenario,"window.__geraet!==null&&window.WFPSprachArt('de-DE')===(window.__geraet?'android':'google')");
                android.util.Log.i("NativeSpeechTest","Erkennung auf dem Gerät: "+eval(scenario,"String(window.__geraet)"));
                eval(scenario,"window.__speechTest={texts:[],errors:[]};const box=document.createElement('div'),field=document.createElement('textarea'),button=document.createElement('button');box.append(field,button);document.body.append(box);window.__voiceTest=WFSprechen.anhaengen({knopf:button,nach:box,feld:field,sprache:()=> 'de-DE',text:(text,final)=>__speechTest.texts.push({text,final}),meldung:error=>__speechTest.errors.push(error)});button.click();true");
                until(scenario,"__speechTest.texts.some(t=>t.final)||__speechTest.errors.length>0");
                assertEquals("Gerät "+eval(scenario,"String(window.__geraet)")+", "+eval(scenario,"JSON.stringify(__speechTest)"),"true",eval(scenario,"__speechTest.errors.length===0 && __speechTest.texts.at(-1).text==='kopieren' && window.WFPSprachArt('de-DE')==='google' && JSON.parse(localStorage.getItem('wpp_spracherkennung_v1')||'{}').weg===undefined"));
            }
        }finally{provider(context,previous);}
    }
    /** „Android“ ausdrücklich gewählt: der gestellte Standarddienst (meist Google) bekommt nichts zu hören, sein Text kommt nie an, und die App sagt es. Auf API 31
     *  fehlt der Dienst auf dem Gerät, auf neueren Emulatoren sein Sprachpaket. Dass die Attrappe Text liefert, sobald sie gefragt wird, zeigen die Fälle oben. */
    @Test public void ausdruecklichAndroidGehtNieAnDenStandarddienst()throws Exception{
        Context context=InstrumentationRegistry.getInstrumentation().getTargetContext();String previous=Settings.Secure.getString(context.getContentResolver(),"voice_recognition_service");
        try{
            provider(context,new ComponentName(context,FixtureSpeechService.class).flattenToString());
            try(ParcelFileDescriptor fd=InstrumentationRegistry.getInstrumentation().getUiAutomation().executeShellCommand("pm grant "+context.getPackageName()+" android.permission.RECORD_AUDIO")){new FileInputStream(fd.getFileDescriptor()).read(new byte[128]);}
            try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(MainActivity.class)){
                until(scenario,"Boolean(window.__wfpdf&&window.WFSprechen&&window.SpeechRecognition&&window.WPPSprache)");
                eval(scenario,"localStorage.setItem('wpp_spracherkennung_v1',JSON.stringify({weg:'android'}));window.__speechTest={texts:[],errors:[],hinweise:[]};new MutationObserver(()=>{for(const e of document.querySelectorAll('.toast'))if(!__speechTest.hinweise.includes(e.textContent))__speechTest.hinweise.push(e.textContent);}).observe(document.body,{childList:true,subtree:true,characterData:true});true");
                try{
                    eval(scenario,"const box=document.createElement('div'),field=document.createElement('textarea'),button=document.createElement('button');box.append(field,button);document.body.append(box);window.__voiceTest=WFSprechen.anhaengen({knopf:button,nach:box,feld:field,sprache:()=> 'de-DE',text:(text,final)=>__speechTest.texts.push({text,final}),meldung:error=>__speechTest.errors.push(error)});button.click();true");
                    until(scenario,"__speechTest.hinweise.some(t=>/geht nichts an Google|nothing goes to Google/.test(t))");
                    Thread.sleep(2000);   // die Attrappe antwortet nach 0,4 s; hier darf auch danach nichts kommen
                    assertEquals("Meldung ohne Text: "+eval(scenario,"JSON.stringify(__speechTest)"),"true",eval(scenario,"__speechTest.texts.length===0 && __speechTest.errors.length===0 && !__voiceTest.laeuft() && __voiceTest.balken.hidden && JSON.parse(localStorage.getItem('wpp_spracherkennung_v1')).weg==='android'"));
                }finally{eval(scenario,"localStorage.removeItem('wpp_spracherkennung_v1');true");}
            }
        }finally{provider(context,previous);}
    }
}
