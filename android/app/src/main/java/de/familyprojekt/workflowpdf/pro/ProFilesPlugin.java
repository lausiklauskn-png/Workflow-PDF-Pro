package de.familyprojekt.workflowpdf.pro;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import android.util.Base64;
import org.json.JSONArray;

/** App-created export tickets only. JavaScript never supplies a filesystem path or content URI. */
@CapacitorPlugin(name = "WorkflowFiles")
public final class ProFilesPlugin extends Plugin {
    private final PluginWorker worker = new PluginWorker("exports");
    private final Map<String, Transfer> transfers = new HashMap<>();
    private String saving;
    private static final int CHUNK = 262144;
    private static final class Transfer {
        File file; String name, mime; long size; boolean finished;
    }
    /** Geteilte, gedruckte und gespeicherte Dateien liegen lesbar im Cache: beim Start und bei jeder Rückkehr in die App geht, was älter als ein Tag ist. */
    private void reste() {
        worker.execute(() -> {
            Set<String> laufend = new HashSet<>(); for (Map.Entry<String, Transfer> t : transfers.entrySet()) if (!t.getValue().finished) laufend.add(t.getKey());
            CacheReste.uebergaben(new File(getContext().getCacheDir(), "workflow-exports"), System.currentTimeMillis(), laufend);
            transfers.values().removeIf(t -> t.finished && !t.file.exists());
        });
    }
    @Override public void load() { reste(); }
    @Override protected void handleOnResume() { super.handleOnResume(); reste(); }
    private interface Work { JSObject run() throws Exception; }
    private void work(PluginCall call, Work fn) {
        worker.submit(call, () -> {
            try { call.resolve(fn.run()); }
            catch (Exception error) { call.reject(error instanceof SecurityException ? "FILE_PERMISSION" : "FILE_OPERATION_FAILED"); }
        });
    }
    static String filename(String value) {
        String name = value == null ? "Dokument" : value.replaceAll("[\\p{Cntrl}/\\\\]", "_").trim();
        if (name.isEmpty() || name.equals(".") || name.equals("..")) return "Dokument";
        return name;
    }
    static long integer(Object value) throws IOException {
        if (!(value instanceof Number)) throw new IOException("INVALID_NUMBER");
        double number = ((Number) value).doubleValue();
        if (!Double.isFinite(number) || number < 0 || number != Math.rint(number) || number > 9007199254740991d) throw new IOException("INVALID_NUMBER");
        return ((Number) value).longValue();
    }
    private Transfer transfer(String id, boolean finished) throws IOException {
        Transfer t = transfers.get(id);
        if (t == null || t.finished != finished) throw new IOException("INVALID_TICKET");
        return t;
    }
    @PluginMethod public void begin(PluginCall call) {
        work(call, () -> {
            File directory = new File(getContext().getCacheDir(), "workflow-exports");
            if (!directory.isDirectory() && !directory.mkdirs()) throw new IOException();
            String id = UUID.randomUUID().toString();
            File place = new File(directory, id);
            if (!place.mkdir()) throw new IOException();
            Transfer t = new Transfer(); t.name = filename(call.getString("name"));
            t.mime = call.getString("mime", "application/octet-stream");
            if (!t.mime.matches("[a-zA-Z0-9.+-]+/[a-zA-Z0-9.+-]+")) t.mime = "application/octet-stream";
            t.file = new File(place, t.name);
            if (!t.file.createNewFile()) throw new IOException();
            transfers.put(id, t); return new JSObject().put("id", id);
        });
    }
    @PluginMethod public void append(PluginCall call) {
        work(call, () -> {
            Transfer t = transfer(call.getString("id"), false);
            long offset = integer(call.getData().opt("offset")); String data = call.getString("data", "");
            if (offset != t.size || data.length() > (CHUNK + 2) / 3 * 4) throw new IOException();
            byte[] bytes = Base64.decode(data, Base64.NO_WRAP);
            if (bytes.length > CHUNK || t.file.getUsableSpace() < bytes.length) throw new IOException();
            try (FileOutputStream out = new FileOutputStream(t.file, true)) { out.write(bytes); out.getFD().sync(); }
            t.size += bytes.length; return new JSObject().put("size", t.size);
        });
    }
    static byte[] hash(InputStream input) throws Exception {
        try (InputStream in = input) {
            MessageDigest digest = MessageDigest.getInstance("SHA-256"); byte[] buffer = new byte[CHUNK]; int n;
            while ((n = in.read(buffer)) != -1) if (n > 0) digest.update(buffer, 0, n);
            return digest.digest();
        }
    }
    @PluginMethod public void finish(PluginCall call) {
        work(call, () -> {
            Transfer t = transfer(call.getString("id"), false);
            long size = integer(call.getData().opt("size"));
            if (size != t.size || t.file.length() != size) throw new IOException();
            t.finished = true; return new JSObject().put("size", t.size);
        });
    }
    @PluginMethod public void abort(PluginCall call) {
        work(call, () -> {
            Transfer t = transfers.remove(call.getString("id"));
            if (t != null) { t.file.delete(); t.file.getParentFile().delete(); }
            return new JSObject();
        });
    }
    @PluginMethod public void save(PluginCall call) {
        worker.submit(call, () -> {
            try {
                Transfer t = transfer(call.getString("id"), true);
                if (saving != null) { call.reject("FILE_BUSY"); return; }
                saving = call.getString("id");
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(t.mime).putExtra(Intent.EXTRA_TITLE, t.name);
                getActivity().runOnUiThread(() -> {
                    try { startActivityForResult(call, intent, "saved"); }
                    catch (Exception error) { worker.execute(() -> saving = null); call.reject("FILE_PICKER_UNAVAILABLE"); }
                });
            } catch (Exception error) { call.reject("FILE_OPERATION_FAILED"); }
        });
    }
    @ActivityCallback private void saved(PluginCall call, ActivityResult result) {
        if (call == null) { worker.execute(() -> saving = null); return; }
        worker.submit(call, () -> {
            boolean frage = false;
            try {
                transfer(saving, true);
                if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
                    call.resolve(new JSObject().put("cancelled", true)); return;
                }
                Uri uri = result.getData().getData();
                if (!"content".equals(uri.getScheme())) throw new SecurityException();
                if (TresorSchutz.imTresor(getContext(), uri)) {
                    // Gesperrt statt gefragt (Klaus 2026-11-04): leeres Ziel entfernen, Hinweis zeigen, nichts schreiben.
                    TresorSchutz.leeresZielEntfernen(getContext(), uri);
                    TresorSchutz.gesperrt(getActivity(), call.getString("language", "de"), () -> {});
                    call.resolve(new JSObject().put("cancelled", true).put("imTresor", true).put("gesperrt", true));
                    return;
                }
                schreiben(saving, uri);
                call.resolve(new JSObject().put("saved", true));
            } catch (Exception error) { frage = false; call.reject("FILE_SAVE_FAILED"); }
            finally { if (!frage) saving = null; }
        });
    }
    private void schreiben(String id, Uri uri) throws Exception {
                Transfer t = transfer(id, true);
                try (InputStream in = new FileInputStream(t.file); OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                    if (out == null) throw new IOException();
                    byte[] bytes = new byte[CHUNK]; int n;
                    while ((n = in.read(bytes)) != -1) if (n > 0) out.write(bytes, 0, n);
                    out.flush();
                }
                if (!MessageDigest.isEqual(hash(new FileInputStream(t.file)), hash(getContext().getContentResolver().openInputStream(uri)))) throw new IOException();
    }
    /* ---------- „Wohin sicherst du?“ (Klaus 2026-12-03): nur den Speicher wählen, fester Backup-Ordner ---------- */
    private android.content.SharedPreferences sicherungPrefs() { return getContext().getSharedPreferences(SicherungsOrt.PREFS, android.content.Context.MODE_PRIVATE); }
    private static String sicherungFehler(Exception error) {
        String m = error.getMessage();
        if (m != null && m.matches("(SICHERUNG|TRESOR)_[A-Z_]+")) return m;
        return error instanceof SecurityException || error instanceof FileNotFoundException ? "SICHERUNG_ORT_NICHT_ERREICHBAR" : "FILE_OPERATION_FAILED";
    }
    private interface Arbeit { JSObject run() throws Exception; }
    private void sicherungArbeit(PluginCall call, Arbeit fn) {
        worker.submit(call, () -> { try { call.resolve(fn.run()); } catch (Exception error) { String c = sicherungFehler(error); call.reject(c, c); } });
    }
    /** Dokumentkennungen der Arbeitsplätze dieser App (Tresor, Ablagen) – nur um den Datenträger zu vergleichen. */
    private List<String> arbeitsplaetze() {
        List<String> aus = new ArrayList<>();
        android.content.Context c = getContext();
        String t = c.getSharedPreferences("workflow-tresorordner-v1", 0).getString("baum", null);
        if (t != null) aus.add(t);
        android.content.SharedPreferences orte = c.getSharedPreferences(Freigaben.ORTE, 0);
        String primaer = orte.getString("primary", null);
        if (primaer != null) { String a = c.getSharedPreferences(Freigaben.ORTE + "-" + primaer, 0).getString("tree", null); if (a != null) aus.add(a); }
        return aus;
    }
    private static String baumKennung(String uri) {
        try { return android.provider.DocumentsContract.getTreeDocumentId(Uri.parse(uri)); } catch (Exception keine) { return ""; }
    }
    /** Lesbarer Name eines Datenträgers („Interner Speicher“, „USB-Speicher von …“), sonst null. */
    private String datentraegerName(String dt) {
        if (dt == null || dt.isEmpty()) return null;
        try {
            android.os.storage.StorageManager storage = (android.os.storage.StorageManager) getContext().getSystemService(android.content.Context.STORAGE_SERVICE);
            if (storage == null) return null;
            for (android.os.storage.StorageVolume v : storage.getStorageVolumes()) if ("primary".equals(dt) ? v.isPrimary() : dt.equalsIgnoreCase(String.valueOf(v.getUuid()))) return v.getDescription(getContext());
            android.os.storage.StorageVolume v = "primary".equals(dt) ? null : storage.getStorageVolume(new java.io.File("/storage", dt));
            return v == null ? null : v.getDescription(getContext());
        } catch (RuntimeException keine) { return null; }
    }
    private JSObject sicherungZustand() {
        android.content.SharedPreferences p = sicherungPrefs();
        String baum = p.getString("baum", null);
        JSObject o = new JSObject().put("gewaehlt", baum != null).put("ordnerName", SicherungsOrt.ORDNER);
        if (baum == null) return o;
        String kennung = baumKennung(baum), ordner = p.getString("ordner", SicherungsOrt.ORDNER), ort = p.getString("ort", "");
        boolean gleich = false;
        for (String a : arbeitsplaetze()) gleich |= SicherungsOrt.gleicherDatentraeger(kennung, baumKennung(a));
        boolean frei = false;
        for (android.content.UriPermission u : getContext().getContentResolver().getPersistedUriPermissions()) frei |= u.getUri().toString().equals(baum) && u.isWritePermission();
        String dt = SicherungsOrt.datentraeger(kennung);
        o.put("speicher", "primary".equals(dt) ? "geraet" : "extern").put("datentraeger", dt).put("datentraegerName", datentraegerName(dt));
        // Abgezogen? Die Freigabe bleibt gemerkt, aber der Ordner ist nicht lesbar – dann nicht erreichbar (Knopf weg, ruhiger Hinweis).
        boolean da = false;
        if (frei) try (android.database.Cursor c = getContext().getContentResolver().query(android.provider.DocumentsContract.buildDocumentUriUsingTree(Uri.parse(baum), kennung),
                new String[] {android.provider.DocumentsContract.Document.COLUMN_DOCUMENT_ID}, null, null, null)) { da = c != null && c.moveToFirst(); } catch (Exception weg) { da = false; }
        o.put("pfad", ort + (ordner.isEmpty() ? "" : "/" + ordner)).put("gleicherDatentraeger", gleich).put("erreichbar", frei && da);
        return o;
    }
    @PluginMethod public void sicherungsOrt(PluginCall call) { sicherungArbeit(call, this::sicherungZustand); }
    @PluginMethod public void sicherungsOrtWaehlen(PluginCall call) {
        Intent intent = null; String selected = call.getString("volume", "");
        if (android.os.Build.VERSION.SDK_INT >= 29 && !selected.isEmpty()) {
            android.os.storage.StorageManager storage = (android.os.storage.StorageManager) getContext().getSystemService(android.content.Context.STORAGE_SERVICE);
            if (storage != null) for (android.os.storage.StorageVolume v : storage.getStorageVolumes()) if (selected.equals(v.isPrimary() ? "primary" : String.valueOf(v.getUuid()))) intent = v.createOpenDocumentTreeIntent();
        }
        if (intent == null) {
            intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
            // USB-Speicher ohne StorageVolume (Klaus 09.12.2026): die Auswahl von Android gleich auf diesem Datenträger öffnen.
            if (selected.matches("[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}")) intent.putExtra(android.provider.DocumentsContract.EXTRA_INITIAL_URI,
                android.provider.DocumentsContract.buildDocumentUri("com.android.externalstorage.documents", selected + ":"));
        }
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
        try { startActivityForResult(call, intent, "sicherungsOrtGewaehlt"); }
        catch (Exception error) { call.reject("FILE_PICKER_UNAVAILABLE", "FILE_PICKER_UNAVAILABLE"); }
    }
    @ActivityCallback private void sicherungsOrtGewaehlt(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) { call.resolve(new JSObject().put("abgebrochen", true)); return; }
        Uri tree = data.getData(); int flags = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
        sicherungArbeit(call, () -> {
            if (!"content".equals(tree.getScheme()) || (data.getFlags() & flags) != flags) throw new SecurityException();
            getContext().getContentResolver().takePersistableUriPermission(tree, flags);
            de.familyprojekt.tresor.SafAblage s = new de.familyprojekt.tresor.SafAblage(getContext().getContentResolver(), tree);
            // Der Tresor selbst ist kein Sicherungsort. Die eben genommene Freigabe geht nur zurück, wenn sie niemand sonst braucht.
            if (SicherungsOrt.istTresor(s)) { Freigaben.zurueckgeben(getContext(), tree); throw new IOException("SICHERUNG_IM_TRESOR"); }
            String name = "";
            try (android.database.Cursor c = getContext().getContentResolver().query(android.provider.DocumentsContract.buildDocumentUriUsingTree(tree, android.provider.DocumentsContract.getTreeDocumentId(tree)),
                    new String[] {android.provider.DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null)) { if (c != null && c.moveToFirst() && c.getString(0) != null) name = c.getString(0); }
            String ordner = SicherungsOrt.ordnerPfad(name);
            s.ordner(ordner);
            String alt = sicherungPrefs().getString("baum", null);
            if (!sicherungPrefs().edit().putString("baum", tree.toString()).putString("ordner", ordner).putString("ort", name).commit()) throw new IOException("SICHERUNG_ORT_NICHT_ERREICHBAR");
            // Befund Private Brain Pro 1.0.67: die alte Freigabe nur zurückgeben, wenn kein anderer Teil der App sie benutzt.
            if (alt != null && !alt.equals(tree.toString())) Freigaben.zurueckgeben(getContext(), Uri.parse(alt));
            return sicherungZustand();
        });
    }
    @PluginMethod public void sicherungSpeichern(PluginCall call) {
        sicherungArbeit(call, () -> {
            Transfer t = transfer(call.getString("id"), true);
            String baum = sicherungPrefs().getString("baum", null);
            if (baum == null) throw new IOException("SICHERUNG_KEIN_ORT");
            de.familyprojekt.tresor.SafAblage s = new de.familyprojekt.tresor.SafAblage(getContext().getContentResolver(), Uri.parse(baum));
            String name = SicherungsOrt.speichern(s, sicherungPrefs().getString("ordner", SicherungsOrt.ORDNER), t.name, t.file);
            return sicherungZustand().put("saved", true).put("name", name);
        });
    }
    @PluginMethod public void share(PluginCall call) {
        worker.submit(call, () -> {
            try {
                JSONArray ids = call.getArray("ids", new com.getcapacitor.JSArray());
                ArrayList<Uri> uris = new ArrayList<>(); String mime = null;
                for (int i = 0; i < ids.length(); i++) {
                    Transfer t = transfer(ids.getString(i), true);
                    uris.add(FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", t.file));
                    mime = mime == null ? t.mime : mime.equals(t.mime) ? mime : "*/*";
                }
                Intent intent = new Intent(uris.size() > 1 ? Intent.ACTION_SEND_MULTIPLE : Intent.ACTION_SEND);
                intent.setType(mime == null ? "text/plain" : mime);
                String text = call.getString("text", ""), url = call.getString("url", "");
                if (!url.isEmpty()) {
                    Uri link = Uri.parse(url);
                    if (!Arrays.asList("https", "http").contains(link.getScheme())) throw new SecurityException();
                    text += (text.isEmpty() ? "" : "\n") + url;
                }
                intent.putExtra(Intent.EXTRA_TEXT, text).putExtra(Intent.EXTRA_SUBJECT, call.getString("title", ""));
                if (uris.size() == 1) intent.putExtra(Intent.EXTRA_STREAM, uris.get(0));
                if (uris.size() > 1) intent.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
                if (!uris.isEmpty()) {
                    ClipData clips = ClipData.newUri(getContext().getContentResolver(), "Workflow PDF Pro", uris.get(0));
                    for (int i = 1; i < uris.size(); i++) clips.addItem(new ClipData.Item(uris.get(i)));
                    intent.setClipData(clips);
                    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                }
                // The recipient owns its task/window. Never attach it as an
                // activity-for-result inside the standalone PDF editor's task.
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                Intent chooser = Intent.createChooser(intent, call.getString("title", "Workflow PDF Pro"));
                chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                getActivity().runOnUiThread(() -> {
                    try {
                        getActivity().startActivity(chooser);
                        call.resolve(new JSObject().put("opened", true).put("deliveryConfirmed", false));
                    }
                    catch (Exception error) { call.reject("SHARE_UNAVAILABLE"); }
                });
            } catch (Exception error) { call.reject("FILE_OPERATION_FAILED"); }
        });
    }
    /** App-Version für die Anzeige im Fuß und in den Einstellungen (Klaus 2026-10-22). */
    /** Freier Platz des Gerätespeichers, in dem die App-Daten liegen (Einstellungen › Tresor & Ablage). */
    @PluginMethod public void speicher(PluginCall call){call.resolve(new JSObject().put("frei",getContext().getFilesDir().getUsableSpace()));}
    @PluginMethod public void appInfo(PluginCall call) {
        try {
            android.content.pm.PackageInfo info = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            long code = android.os.Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
            call.resolve(new JSObject().put("version", info.versionName).put("build", code));
        } catch (Exception error) { call.reject("APP_INFO_UNAVAILABLE"); }
    }
    @PluginMethod public void openLink(PluginCall call) {
        String url = call.getString("url", ""); Uri uri = Uri.parse(url);
        if (!Arrays.asList("https", "http", "mailto", "tel").contains(uri.getScheme())) { call.reject("LINK_NOT_ALLOWED"); return; }
        getActivity().runOnUiThread(() -> {
            try { getActivity().startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE)); call.resolve(); }
            catch (Exception error) { call.reject("LINK_UNAVAILABLE"); }
        });
    }
    @PluginMethod public void print(PluginCall call) {
        worker.submit(call, () -> {
            try {
                Transfer t = transfer(call.getString("id"), true);
                if (!"application/pdf".equals(t.mime)) throw new IOException();
                getActivity().runOnUiThread(() -> {
                    try {
                        android.print.PrintManager manager = (android.print.PrintManager) getActivity().getSystemService(android.content.Context.PRINT_SERVICE);
                        manager.print(t.name, new PdfPrintAdapter(t.file, t.name), null);
                        call.resolve(new JSObject().put("opened", true).put("printed", false));
                    } catch (Exception error) { call.reject("PRINT_UNAVAILABLE"); }
                });
            } catch (Exception error) { call.reject("PRINT_UNAVAILABLE"); }
        });
    }
    @Override protected void handleOnDestroy(){worker.close(()->{
        // Finished shared files may still be read by the receiving application.
        for(Transfer transfer:transfers.values())if(!transfer.finished){transfer.file.delete();transfer.file.getParentFile().delete();}
        transfers.clear();
    });}
}
