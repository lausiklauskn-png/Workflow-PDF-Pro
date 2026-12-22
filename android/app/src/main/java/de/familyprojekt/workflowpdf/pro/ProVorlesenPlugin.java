package de.familyprojekt.workflowpdf.pro;

import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.*;

/**
 * Vorlesen mit Androids Sprachausgabe (TextToSpeech), nur auf Tipp. Gegenstück in der Oberfläche: native/native-vorlesen.js.
 * Genommen werden nur Stimmen, die auf dem Gerät liegen (VorleseText.erlaubt). Geht die App in den Hintergrund, ist Ruhe.
 */
@CapacitorPlugin(name="WorkflowTts")
public final class ProVorlesenPlugin extends Plugin {
    private TextToSpeech sprecher;
    private boolean bereit;
    private final List<PluginCall> warten=new ArrayList<>();
    private String aktiv,letztes;

    private void event(String id,String kind,String error){
        JSObject d=new JSObject().put("id",id).put("kind",kind);if(error!=null)d.put("error",error);notifyListeners("vorlesen",d);
    }
    private interface Tun{void mit(TextToSpeech t,PluginCall call)throws Exception;}
    private final Map<PluginCall,Tun> auftrag=new IdentityHashMap<>();
    /** Alles auf dem Haupt-Faden; der Sprecher wird beim ersten Mal geweckt und bleibt bis zum Ende der App. */
    private void mitSprecher(PluginCall call,Tun tun){getActivity().runOnUiThread(()->{
        if(bereit){ausfuehren(call,tun);return;}
        warten.add(call);auftrag.put(call,tun);
        if(sprecher!=null)return;
        // post statt runOnUiThread: fehlt die Sprachausgabe, meldet Android das noch im Konstruktor, also bevor sprecher gesetzt ist
        sprecher=new TextToSpeech(getContext(),status->new Handler(Looper.getMainLooper()).post(()->{
            List<PluginCall> alle=new ArrayList<>(warten);warten.clear();
            if(status!=TextToSpeech.SUCCESS||sprecher==null){
                TextToSpeech t=sprecher;sprecher=null;if(t!=null)t.shutdown();
                for(PluginCall c:alle){auftrag.remove(c);c.reject("TTS_FEHLT");}return;
            }
            bereit=true;sprecher.setOnUtteranceProgressListener(new Fortschritt());
            for(PluginCall c:alle)ausfuehren(c,auftrag.remove(c));
        }));
    });}
    private void ausfuehren(PluginCall call,Tun tun){try{tun.mit(sprecher,call);}catch(Exception f){call.reject("TTS_FEHLER");}}
    private static boolean nichtGeladen(Voice v){Set<String> f=v.getFeatures();return f!=null&&f.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED);}

    @PluginMethod public void stimmen(PluginCall call){mitSprecher(call,(t,c)->{
        JSArray liste=new JSArray();Set<Voice> alle=null;
        try{alle=t.getVoices();}catch(RuntimeException f){/* manche Sprachausgaben werfen hier statt null zu liefern */}
        if(alle!=null)for(Voice v:alle)if(v!=null&&v.getLocale()!=null)
            liste.put(new JSObject().put("id",v.getName()).put("lang",v.getLocale().toLanguageTag()).put("netz",v.isNetworkConnectionRequired()).put("fehlt",nichtGeladen(v)).put("qualitaet",v.getQuality()));
        c.resolve(new JSObject().put("stimmen",liste));
    });}
    @PluginMethod public void sprechen(PluginCall call){mitSprecher(call,(t,c)->{
        String id=c.getString("id",""),name=c.getString("stimme","");List<String> teile=VorleseText.stuecke(c.getString("text",""),TextToSpeech.getMaxSpeechInputLength()-1);
        if(id.isEmpty()||teile.isEmpty()){c.reject("TTS_LEER");return;}
        Voice stimme=null;Set<Voice> alle=t.getVoices();
        if(alle!=null)for(Voice v:alle)if(v!=null&&v.getName().equals(name)&&VorleseText.erlaubt(v.isNetworkConnectionRequired(),nichtGeladen(v)))stimme=v;
        if(stimme==null||t.setVoice(stimme)!=TextToSpeech.SUCCESS){c.reject("TTS_SPRACHE");return;}
        t.setSpeechRate(VorleseText.grenze(c.getDouble("tempo"),0.5,2,1));t.setPitch(VorleseText.grenze(c.getDouble("hoehe"),0.5,2,1));
        Bundle p=new Bundle();p.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME,VorleseText.grenze(c.getDouble("laut"),0,1,1));
        aktiv=id;letztes=id+"#"+(teile.size()-1);
        for(int i=0;i<teile.size();i++)if(t.speak(teile.get(i),i==0?TextToSpeech.QUEUE_FLUSH:TextToSpeech.QUEUE_ADD,p,id+"#"+i)!=TextToSpeech.SUCCESS){aktiv=null;t.stop();c.reject("TTS_FEHLER");return;}
        c.resolve();
    });}
    @PluginMethod public void stopp(PluginCall call){getActivity().runOnUiThread(()->{ruhe();call.resolve();});}
    private void ruhe(){String id=aktiv;aktiv=null;if(sprecher!=null&&bereit)sprecher.stop();if(id!=null)event(id,"end",null);}
    /** Androids Seite „Text-in-Sprache“, damit eine Stimme geladen werden kann. */
    @PluginMethod public void einrichten(PluginCall call){
        try{getActivity().startActivity(new Intent("com.android.settings.TTS_SETTINGS"));call.resolve();}
        catch(Exception f){try{getActivity().startActivity(new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA));call.resolve();}catch(Exception g){call.reject("TTS_EINSTELLUNGEN");}}
    }
    private final class Fortschritt extends UtteranceProgressListener{
        private String meins(String u){return aktiv!=null&&u!=null&&u.startsWith(aktiv+"#")?aktiv:null;}
        @Override public void onStart(String u){getActivity().runOnUiThread(()->{String id=meins(u);if(id!=null&&u.endsWith("#0"))event(id,"start",null);});}
        @Override public void onDone(String u){getActivity().runOnUiThread(()->{String id=meins(u);if(id!=null&&u.equals(letztes)){aktiv=null;event(id,"end",null);}});}
        @Override public void onError(String u){onError(u,TextToSpeech.ERROR);}
        @Override public void onError(String u,int code){getActivity().runOnUiThread(()->{String id=meins(u);if(id!=null){aktiv=null;sprecher.stop();event(id,"error","TTS_FEHLER");}});}
    }
    @Override protected void handleOnStop(){getActivity().runOnUiThread(this::ruhe);}
    @Override protected void handleOnDestroy(){if(sprecher!=null){sprecher.stop();sprecher.shutdown();}sprecher=null;bereit=false;aktiv=null;}
}
