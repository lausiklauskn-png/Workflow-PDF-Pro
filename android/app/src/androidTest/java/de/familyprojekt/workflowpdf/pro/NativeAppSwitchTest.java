package de.familyprojekt.workflowpdf.pro;

import android.app.ActivityManager;
import android.content.Context;
import android.graphics.Paint;
import android.graphics.pdf.PdfDocument;
import android.util.Base64;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.*;
import com.getcapacitor.*;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.*;
import org.json.JSONArray;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/** Real OS chooser and the published, separately installed Family APK. No recipient fixture. */
@RunWith(AndroidJUnit4.class)
public final class NativeAppSwitchTest {
    private static final String FAMILY="de.familyprojekt.familienakte";
    private final android.app.Instrumentation instrumentation=InstrumentationRegistry.getInstrumentation();
    private final UiDevice device=UiDevice.getInstance(instrumentation);
    private static final class Reply extends PluginCall {
        final CountDownLatch done=new CountDownLatch(1); JSObject value; String error;
        Reply(String method,JSObject data){super(null,"WorkflowFiles","task-test-"+System.nanoTime(),method,data);}
        @Override public void resolve(JSObject data){value=data;done.countDown();}
        @Override public void resolve(){resolve(new JSObject());}
        @Override public void reject(String message,String code,Exception cause,JSObject data){error=message;done.countDown();}
        JSObject await()throws Exception{assertTrue("Native reply: "+getMethodName(),done.await(10,TimeUnit.SECONDS));assertNull(error);assertNotNull(value);return value;}
    }
    private String eval(MainActivity activity,String js)throws Exception{
        CountDownLatch done=new CountDownLatch(1);AtomicReference<String> value=new AtomicReference<>();
        instrumentation.runOnMainSync(()->activity.getBridge().getWebView().evaluateJavascript(js,r->{value.set(r);done.countDown();}));
        assertTrue(done.await(10,TimeUnit.SECONDS));return value.get();
    }
    private int familyTask()throws Exception{
        String dump=device.executeShellCommand("dumpsys activity activities");
        Matcher match=Pattern.compile("ActivityRecord\\{[^\\n}]* "+FAMILY+"/[^\\n}]* t(\\d+)").matcher(dump);
        assertTrue("Family activity missing from real Android tasks",match.find());return Integer.parseInt(match.group(1));
    }
    private void closeBlockedSdkLauncher()throws Exception{
        // The API35 SDK may raise this system-launcher dialog after its boot
        // key injection, before our test starts. Never dismiss an app-under-test
        // ANR: the exact Pixel Launcher title is an essential boundary here.
        UiObject2 title=device.findObject(By.res("android:id/alertTitle").text("Pixel Launcher isn't responding"));
        if(title==null)return;
        android.util.Log.w("WFP-Appwechsel","Pre-existing SDK Pixel Launcher ANR: close that launcher through its system dialog");
        UiObject2 close=device.findObject(By.res("android:id/aerr_close"));assertNotNull(close);close.click();
        assertTrue(device.wait(Until.gone(By.res("android:id/alertTitle").text("Pixel Launcher isn't responding")),10000));
    }
    /** Erst tippen, wenn das Ziel in Androids Auswahl eine Sekunde lang an derselben Stelle steht, wie ein Mensch es sieht. Vorher ging der Tipp auf API 31
     *  gelegentlich ins Leere: Auswahl zu sehen, aber kein Start der Familienakte (3 von 35, Lauf 52346993304); damit 0 von 35 (Lauf 52351456108). */
    private UiObject2 ruhigesZiel()throws Exception{
        android.graphics.Rect zuletzt=null;long seit=0,ende=System.nanoTime()+TimeUnit.SECONDS.toNanos(15);
        while(System.nanoTime()<ende){
            UiObject2 z=device.findObject(By.textContains("Familienakte"));android.graphics.Rect jetzt=null;
            if(z!=null)try{jetzt=z.getVisibleBounds();}catch(StaleObjectException neu){z=null;}
            if(z==null||!jetzt.equals(zuletzt)){if(zuletzt!=null)android.util.Log.i("WFP-Appwechsel","Ziel bewegt von "+zuletzt+" nach "+jetzt);zuletzt=jetzt;seit=System.nanoTime();}
            else if(System.nanoTime()-seit>TimeUnit.SECONDS.toNanos(1)){android.util.Log.i("WFP-Appwechsel","Tipp auf "+jetzt);return z;}
            Thread.sleep(100);
        }
        return null;
    }
    @Test public void coldAndWarmFamilyShareUseSeparateReusableTaskAndPreserveSender()throws Exception{
        device.executeShellCommand("am force-stop "+FAMILY);
        try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(MainActivity.class)){
            AtomicReference<MainActivity> reference=new AtomicReference<>();scenario.onActivity(reference::set);
            MainActivity activity=reference.get();int senderTask=activity.getTaskId();
            long end=System.nanoTime()+TimeUnit.SECONDS.toNanos(90);
            while(!"true".equals(eval(activity,"Boolean(window.__wfpdf&&window.WFPNativeFiles)"))){assertTrue(System.nanoTime()<end);Thread.sleep(150);}
            assertEquals("true",eval(activity,"window.__appSwitchMarker={selection:'KUNDE-ERFUNDEN-013',page:1};true"));
            String senderUrl=eval(activity,"location.href");
            ProFilesPlugin files=(ProFilesPlugin)activity.getBridge().getPlugin("WorkflowFiles").getInstance();
            byte[] pdf;
            try(ByteArrayOutputStream output=new ByteArrayOutputStream()){
                PdfDocument doc=new PdfDocument();PdfDocument.Page p=doc.startPage(new PdfDocument.PageInfo.Builder(300,400,1).create());
                Paint paint=new Paint();paint.setTextSize(14);p.getCanvas().drawText("ERFUNDEN: KUNDE-013 / 12,34 EUR",12,50,paint);doc.finishPage(p);doc.writeTo(output);doc.close();pdf=output.toByteArray();
            }
            Reply begin=new Reply("begin",new JSObject().put("name","Appwechsel-Probe.pdf").put("mime","application/pdf"));files.begin(begin);String id=begin.await().getString("id");
            Reply append=new Reply("append",new JSObject().put("id",id).put("offset",0).put("data",Base64.encodeToString(pdf,Base64.NO_WRAP)));files.append(append);append.await();
            Reply finish=new Reply("finish",new JSObject().put("id",id).put("size",pdf.length));files.finish(finish);finish.await();
            int previousFamilyTask=-1;boolean everyLaunchReplied=true;
            for(int attempt=0;attempt<2;attempt++){
                closeBlockedSdkLauncher();
                Reply share=new Reply("share",new JSObject().put("ids",new JSONArray().put(id)).put("title","Appwechsel-Probe"));files.share(share);
                UiObject2 target=device.wait(Until.findObject(By.textContains("Familienakte")),8000);
                // Android initially shows only part of its share sheet. Expand
                // and scroll it as a user would instead of assuming a grid row.
                for(int scroll=0;target==null&&scroll<3;scroll++){
                    device.swipe(device.getDisplayWidth()/2,device.getDisplayHeight()*4/5,device.getDisplayWidth()/2,device.getDisplayHeight()/5,25);
                    target=device.wait(Until.findObject(By.textContains("Familienakte")),5000);
                }
                if(target==null){
                    device.dumpWindowHierarchy(new File(activity.getFilesDir(),"chooser.xml"));
                    device.takeScreenshot(new File(activity.getFilesDir(),"chooser.png"));
                }
                assertNotNull("Real chooser must offer the installed Family APK; native error="+share.error,target);
                boolean repliedBeforeSelection=share.done.await(4,TimeUnit.SECONDS);everyLaunchReplied &= repliedBeforeSelection;
                target=ruhigesZiel();assertNotNull("Ziel der Auswahl kommt nicht zur Ruhe",target);
                target.click();assertTrue("Recipient must be foreground",device.wait(Until.hasObject(By.pkg(FAMILY)),20000));
                int recipientTask=familyTask();
                android.util.Log.i("WFP-Appwechsel","attempt="+attempt+" senderTask="+senderTask+" recipientTask="+recipientTask+" launchReply="+repliedBeforeSelection);
                assertNotEquals("Recipient must have its own task",senderTask,recipientTask);
                if(attempt>0)assertEquals("Warm share reuses recipient task",previousFamilyTask,recipientTask);
                previousFamilyTask=recipientTask;
                // Taskbar selection, not a new launcher intent: the latter can hide a broken stack.
                ActivityManager manager=(ActivityManager)activity.getSystemService(Context.ACTIVITY_SERVICE);
                ActivityManager.AppTask sender=manager.getAppTasks().stream().filter(t->t.getTaskInfo().taskId==senderTask).findFirst().orElseThrow();
                instrumentation.runOnMainSync(sender::moveToFront);
                assertTrue("Original sender task must remain usable",device.wait(Until.hasObject(By.pkg(activity.getPackageName())),15000));
                assertEquals(senderUrl,eval(activity,"location.href"));
                assertEquals("true",eval(activity,"__appSwitchMarker.selection==='KUNDE-ERFUNDEN-013'&&__appSwitchMarker.page===1"));
                assertFalse(activity.isFinishing());assertFalse(activity.isDestroyed());
                JSObject reply=share.await();assertTrue(reply.getBoolean("opened"));assertFalse(reply.getBoolean("deliveryConfirmed"));
            }
            assertTrue("Share launch must release sender before choosing a recipient",everyLaunchReplied);
        }finally{
            // A failed selection must not leave the system sheet covering later
            // independent product tests and stealing their input focus.
            closeBlockedSdkLauncher();
            String foreground=device.getCurrentPackageName();
            if("com.android.intentresolver".equals(foreground)||"android".equals(foreground))device.pressBack();
            device.executeShellCommand("am force-stop "+FAMILY);
        }
    }
}
