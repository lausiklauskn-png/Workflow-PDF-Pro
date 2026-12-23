package de.familyprojekt.workflowpdf.pro;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.speech.*;
import androidx.lifecycle.Lifecycle;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import java.util.*;

/** User-initiated Android recognition only. No audio file or background microphone. */
@CapacitorPlugin(name="WorkflowSpeech",permissions={@Permission(alias="microphone",strings={Manifest.permission.RECORD_AUDIO})})
public final class ProSpeechPlugin extends Plugin {
    private SpeechRecognizer recognizer;
    private String active;
    private final Set<String> cancelled=new LinkedHashSet<>();
    /** So lange darf die Erkennung auf dem Gerät ganz ohne Rückruf bleiben. Am Emulator kam der erste Rückruf spätestens nach 1,2 s (API 33–35, 23.12.2026). */
    static final long ANLAUF=3000;
    /** Hat sie einmal geschwiegen, nennt available() sie bis zum Neustart nicht mehr. Ein ausdrücklich gewähltes „Android“ versucht sie trotzdem wieder. */
    private static volatile boolean geraetStumm;
    private void event(String id,String kind,String text,String error,boolean finalResult){
        JSObject data=new JSObject().put("id",id).put("kind",kind);
        if(text!=null)data.put("text",text).put("final",finalResult);if(error!=null)data.put("error",error);
        notifyListeners("speech",data);
    }
    private void finish(String id){
        if(!Objects.equals(active,id))return;
        SpeechRecognizer old=recognizer;recognizer=null;active=null;
        if(old!=null){old.cancel();old.destroy();}event(id,"end",null,null,false);
    }
    @PluginMethod public void available(PluginCall call){call.resolve(new JSObject().put("available",SpeechRecognizer.isRecognitionAvailable(getContext())).put("geraet",!geraetStumm&&aufDemGeraet()));}
    @PluginMethod public void start(PluginCall call){getActivity().runOnUiThread(()->{
        String id=call.getString("id");
        try{UUID.fromString(id);}catch(Exception bad){call.reject("SPEECH_INVALID_SESSION");return;}
        if(!cancelled.contains(id)&&ohneDienst(call,id))return;   // vor der Frage nach dem Mikrofon
        if(getPermissionState("microphone")!=PermissionState.GRANTED){requestPermissionForAlias("microphone",call,"permissionResult");return;}startReady(call);
    });}
    @PermissionCallback private void permissionResult(PluginCall call){getActivity().runOnUiThread(()->{
        if(getPermissionState("microphone")!=PermissionState.GRANTED){call.reject("not-allowed");return;}
        if(getActivity().getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.RESUMED)){startReady(call);return;}
        getActivity().getLifecycle().addObserver(new androidx.lifecycle.LifecycleEventObserver(){
            @Override public void onStateChanged(androidx.lifecycle.LifecycleOwner owner,Lifecycle.Event event){
                if(event==Lifecycle.Event.ON_RESUME){owner.getLifecycle().removeObserver(this);startReady(call);}
                else if(event==Lifecycle.Event.ON_DESTROY){owner.getLifecycle().removeObserver(this);call.reject("aborted");}
            }
        });
    });}
    private void startReady(PluginCall call){
        String id=call.getString("id");
        if(cancelled.remove(id)){call.reject("aborted");return;}
        if(!getActivity().getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.RESUMED)){call.reject("aborted");return;}
        if(ohneDienst(call,id))return;
        if(active!=null){call.reject("audio-capture");return;}
        if(!SpeechRecognizer.isRecognitionAvailable(getContext())){call.reject("service-not-allowed");return;}
        try{
            // Wahl „Android“ (Klaus 09.12.2026, wie in den anderen Pro-Apps): die Spracherkennung des Systems, wo möglich auf dem Gerät.
            boolean android="android".equals(call.getString("art","google"));
            boolean geraet=android&&aufDemGeraet();boolean[] antwortet={false};
            active=id;recognizer=geraet?SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext()):SpeechRecognizer.createSpeechRecognizer(getContext());
            recognizer.setRecognitionListener(new RecognitionListener(){
                private boolean current(){antwortet[0]=true;return Objects.equals(active,id);}
                private void simple(String kind){if(current())event(id,kind,null,null,false);}
                @Override public void onReadyForSpeech(Bundle params){simple("start");}
                @Override public void onBeginningOfSpeech(){simple("speechstart");}
                @Override public void onRmsChanged(float rmsDb){antwortet[0]=true;}
                @Override public void onBufferReceived(byte[] buffer){}
                @Override public void onEndOfSpeech(){simple("speechend");}
                private void text(Bundle results,boolean end){
                    if(!current())return;ArrayList<String> values=results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if(values!=null&&!values.isEmpty())event(id,"result",values.get(0),null,end);
                    if(end)finish(id);
                }
                @Override public void onPartialResults(Bundle results){text(results,false);}
                @Override public void onResults(Bundle results){text(results,true);}
                @Override public void onError(int code){
                    boolean stumm=geraet&&keineVerbindung(antwortet[0],code);
                    if(!current())return;if(stumm)schweigt(id);else{event(id,"error",null,error(code),false);finish(id);}
                }
                @Override public void onEvent(int type,Bundle params){}
            });
            Intent intent=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE,call.getString("language","de-DE")).putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS,true).putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,1);
            if(android)intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,true);
            recognizer.startListening(intent);
            if(geraet)getActivity().getWindow().getDecorView().postDelayed(()->{
                if(Objects.equals(active,id)&&!antwortet[0])schweigt(id);
            },ANLAUF);
            call.resolve(new JSObject().put("started",true));
        }catch(Exception failed){finish(id);call.reject("audio-capture");}
    }
    /** Aufnahme beenden und nur melden. Ob es mit Google weitergeht, entscheidet die Seite (native-speech.js), nie das Plugin: dann ginge Ton hinaus. */
    private void schweigt(String id){geraetStumm=true;stumm(id,"antwortet-nicht");finish(id);}
    private void stumm(String id,String grund){notifyListeners("speech",new JSObject().put("id",id).put("kind","error").put("error","service-silent").put("grund",grund));}
    /** Schalter nurGeraet (ausdrücklich „Android“ gewählt): Gibt es den Dienst auf dem Gerät nicht, entsteht gar keine Erkennung, sonst ginge der Ton an den
     *  Standarddienst, meist Google (Entscheidung HS-WPP, 23.12.2026). Gemeldet wird error, dann end; der Aufruf selbst schlägt nicht fehl. */
    private boolean ohneDienst(PluginCall call,String id){
        if(erlaubt(Boolean.TRUE.equals(call.getBoolean("nurGeraet",false)),"android".equals(call.getString("art","google"))&&aufDemGeraet()))return false;
        stumm(id,"kein-dienst");event(id,"end",null,null,false);call.resolve(new JSObject().put("started",false));return true;
    }
    static boolean erlaubt(boolean nurGeraet,boolean geraet){return geraet||!nurGeraet;}
    /** Fehler der Verbindung, bevor sich die Erkennung überhaupt gemeldet hat: dasselbe wie Schweigen. Sonst sind es Fehler einer laufenden Aufnahme. */
    static boolean keineVerbindung(boolean schonGemeldet,int code){
        return !schonGemeldet&&(code==SpeechRecognizer.ERROR_CLIENT||code==SpeechRecognizer.ERROR_TOO_MANY_REQUESTS||code==SpeechRecognizer.ERROR_SERVER_DISCONNECTED);
    }
    /** Hat das System eine Erkennung, die auf dem Gerät rechnet? Dann ist „Android“ die Vorgabe (native-sprache.mjs). */
    private boolean aufDemGeraet(){return android.os.Build.VERSION.SDK_INT>=31&&SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())&&dienstVorhanden();}
    /** isOnDeviceRecognitionAvailable sieht nur nach, ob im System ein Name eingetragen ist, nicht, ob es den Dienst gibt (Android 12, AOSP). Fehlt er, bleibt
     *  die Erkennung stumm: Android 12 meldet den Fehler, bevor der Zuhörer angeschlossen ist (Abnahme API 31, 23.12.2026: Fehler 10, kein Rückruf).
     *  Lässt sich der Name nicht lesen, gilt der Dienst als vorhanden; dann hilft ANLAUF. */
    private boolean dienstVorhanden(){
        try{
            int name=getContext().getResources().getIdentifier("config_defaultOnDeviceSpeechRecognitionService","string","android");if(name==0)return true;
            android.content.ComponentName dienst=android.content.ComponentName.unflattenFromString(getContext().getString(name));if(dienst==null)return true;
            for(android.content.pm.ResolveInfo r:getContext().getPackageManager().queryIntentServices(new Intent(RecognitionService.SERVICE_INTERFACE),0))
                if(r.serviceInfo!=null&&dienst.equals(new android.content.ComponentName(r.serviceInfo.packageName,r.serviceInfo.name)))return true;
            return false;
        }catch(RuntimeException unlesbar){return true;}
    }
    static String error(int code){
        switch(code){
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:return "not-allowed";
            case SpeechRecognizer.ERROR_NO_MATCH:case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:return "no-speech";
            case SpeechRecognizer.ERROR_NETWORK:case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:case SpeechRecognizer.ERROR_SERVER:return "network";
            case SpeechRecognizer.ERROR_AUDIO:case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:return "audio-capture";
            // Android 12+: Sprache auf dem Gerät nicht unterstützt (12) oder Sprachpaket nicht geladen (13) → native-speech.js meldet es und nimmt Google
            case 12:case 13:return "language-unavailable";
            default:return "service-not-allowed";
        }
    }
    @PluginMethod public void stop(PluginCall call){getActivity().runOnUiThread(()->{
        String id=call.getString("id");
        if(Objects.equals(id,active)&&recognizer!=null){
            if(Boolean.TRUE.equals(call.getBoolean("abort",false)))finish(id);
            else{recognizer.stopListening();getActivity().getWindow().getDecorView().postDelayed(()->finish(id),2500);}
        }else if(id!=null){cancelled.add(id);if(cancelled.size()>32)cancelled.remove(cancelled.iterator().next());}
        call.resolve();
    });}
    /** App verlassen: die Aufnahme endet, und das wird gesagt – sonst sähe es wie eine Erkennung aus, die nichts tut (native-speech.js). */
    @Override protected void handleOnPause(){getActivity().runOnUiThread(()->{if(active!=null){event(active,"error",null,"aborted",false);finish(active);}});}
    @Override protected void handleOnDestroy(){getActivity().runOnUiThread(()->{if(active!=null)finish(active);cancelled.clear();});}
}
