package de.familyprojekt.tresor;

import android.content.ContentResolver;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import android.provider.DocumentsContract;
import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * Ablage über Androids Speicherzugriff (SAF) auf einem gewählten Ordner (Baum-URI mit dauerhafter
 * Freigabe). Gespeichert werden immer relative Namen, nie Android-Dokumentkennungen — derselbe
 * Ordner öffnet so auch auf einem anderen Gerät, einer anderen SD-Karte oder unter Windows.
 * Hier steht nur der Weg zu Android; wie gesucht, gemerkt und angelegt wird, steht in {@link DokumentAblage}.
 * Nicht thread-sicher: die App ruft alles aus einem Arbeits-Thread.
 */
public final class SafAblage implements Ablage {
    private final DokumentAblage ablage;

    public SafAblage(ContentResolver resolver, Uri baum) {
        this(resolver, baum, DocumentsContract.getTreeDocumentId(baum));
    }

    public SafAblage(ContentResolver resolver, Uri baum, String wurzelKennung) {
        ablage = new DokumentAblage(new Saf(resolver, baum), wurzelKennung);
    }

    /** Dokumentkennung eines Ordners oder einer Datei unter der Wurzel (null, wenn es ihn nicht gibt); "" = die Wurzel. */
    public String kennung(String pfad) throws IOException { return ablage.kennung(pfad); }

    @Override public List<String> liste(String ordner) throws IOException { return ablage.liste(ordner); }
    @Override public boolean gibtEs(String pfad) throws IOException { return ablage.gibtEs(pfad); }
    @Override public boolean istOrdner(String pfad) throws IOException { return ablage.istOrdner(pfad); }
    @Override public void ordner(String pfad) throws IOException { ablage.ordner(pfad); }
    @Override public byte[] lesen(String pfad, int grenze) throws IOException { return ablage.lesen(pfad, grenze); }
    @Override public OutputStream neu(String pfad) throws IOException { return ablage.neu(pfad); }
    @Override public Kanal kanal(String pfad) throws IOException { return ablage.kanal(pfad); }
    @Override public long groesse(String pfad) throws IOException { return ablage.groesse(pfad); }
    @Override public void loeschen(String pfad) throws IOException { ablage.loeschen(pfad); }
    @Override public boolean umbenennen(String pfad, String neuerName) throws IOException { return ablage.umbenennen(pfad, neuerName); }
    @Override public Vorgang vorgang() { return ablage.vorgang(); }

    private static final class Saf implements DokumentAblage.Speicher {
        private static final String DIR = DocumentsContract.Document.MIME_TYPE_DIR;
        private static final String[] SPALTEN = { DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME, DocumentsContract.Document.COLUMN_MIME_TYPE };
        private final ContentResolver resolver;
        private final Uri baum;

        Saf(ContentResolver resolver, Uri baum) { this.resolver = resolver; this.baum = baum; }

        private static IOException fehler(String code) { return new IOException(code); }
        private Uri dok(String kennung) { return DocumentsContract.buildDocumentUriUsingTree(baum, kennung); }
        private static DokumentAblage.Kind kind(Cursor c) { return new DokumentAblage.Kind(c.getString(0), c.getString(1), DIR.equals(c.getString(2))); }

        @Override public List<DokumentAblage.Kind> kinder(String ordner) throws IOException {
            List<DokumentAblage.Kind> aus = new ArrayList<>();
            try (Cursor c = resolver.query(DocumentsContract.buildChildDocumentsUriUsingTree(baum, ordner), SPALTEN, null, null, null)) {
                if (c == null) throw fehler("TRESOR_ORDNER_NICHT_ERREICHBAR");
                while (c.moveToNext()) aus.add(kind(c));
            } catch (SecurityException | IllegalArgumentException e) { throw fehler("TRESOR_ORDNER_NICHT_ERREICHBAR"); }
            return aus;
        }

        @Override public DokumentAblage.Kind eines(String kennung) {
            // Gelöscht: je nach Anbieter kein Cursor, ein leerer, oder „kein Nachfahre des Ordners“. Fehlt die Freigabe ganz, meldet es das Auflisten danach.
            try (Cursor c = resolver.query(dok(kennung), SPALTEN, null, null, null)) { return c != null && c.moveToFirst() ? kind(c) : null; }
            catch (SecurityException | IllegalArgumentException | IllegalStateException e) { return null; }
        }

        @Override public String elternVon(String kennung) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return null; // findDocumentPath gibt es erst ab Android 8: dann gilt nichts Gemerktes, gelesen wird wie früher
            try {
                DocumentsContract.Path weg = DocumentsContract.findDocumentPath(resolver, dok(kennung));
                List<String> teile = weg == null ? null : weg.getPath();
                int n = teile == null ? 0 : teile.size();
                return n >= 2 && kennung.equals(teile.get(n - 1)) ? teile.get(n - 2) : null;
            } catch (FileNotFoundException | RuntimeException e) { return null; } // manche Anbieter können das nicht: dann gilt nichts Gemerktes
        }

        @Override public String anlegen(String ordner, boolean alsOrdner, String name) throws IOException {
            String art = alsOrdner ? DIR : name.endsWith(".json") ? "application/json" : "application/octet-stream";
            try {
                Uri uri = DocumentsContract.createDocument(resolver, dok(ordner), art, name);
                if (uri == null) throw fehler("TRESOR_ORDNER_NICHT_ERREICHBAR");
                return DocumentsContract.getDocumentId(uri);
            } catch (SecurityException e) { throw fehler("TRESOR_ORDNER_NICHT_ERREICHBAR"); }
        }

        @Override public void loeschen(String kennung) throws IOException {
            try { DocumentsContract.deleteDocument(resolver, dok(kennung)); }
            catch (Exception e) { throw fehler("TRESOR_ORDNER_NICHT_ERREICHBAR"); }
        }

        @Override public String umbenennen(String kennung, String name) {
            try {
                Uri uri = DocumentsContract.renameDocument(resolver, dok(kennung), name);
                return uri == null ? null : DocumentsContract.getDocumentId(uri);
            } catch (FileNotFoundException | RuntimeException e) { return null; } // z. B. UnsupportedOperationException: Anbieter kann es nicht
        }

        @Override public byte[] lesen(String kennung, int grenze) throws IOException {
            try (InputStream in = resolver.openInputStream(dok(kennung)); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                if (in == null) throw new DokumentAblage.Weg();
                byte[] puffer = new byte[8192]; int n;
                while ((n = in.read(puffer)) != -1) { if (out.size() + n > grenze) throw fehler("TRESOR_BESCHAEDIGT"); out.write(puffer, 0, n); }
                return out.toByteArray();
            } catch (FileNotFoundException | SecurityException | IllegalArgumentException e) { throw new DokumentAblage.Weg(); }
        }

        @Override public OutputStream schreiben(String kennung) throws IOException {
            try {
                OutputStream out = resolver.openOutputStream(dok(kennung), "w");
                if (out == null) throw fehler("TRESOR_ORDNER_NICHT_ERREICHBAR");
                return out;
            } catch (SecurityException e) { throw fehler("TRESOR_ORDNER_NICHT_ERREICHBAR"); }
        }

        @Override public Kanal kanal(String kennung) throws IOException {
            try {
                ParcelFileDescriptor pfd = resolver.openFileDescriptor(dok(kennung), "r");
                if (pfd == null) throw new DokumentAblage.Weg();
                return new Kanal(new FileInputStream(pfd.getFileDescriptor()).getChannel(), pfd);
            } catch (FileNotFoundException | SecurityException | IllegalArgumentException e) { throw new DokumentAblage.Weg(); }
        }

        @Override public long groesse(String kennung) throws IOException {
            try (Cursor c = resolver.query(dok(kennung), new String[] {DocumentsContract.Document.COLUMN_SIZE}, null, null, null)) {
                if (c == null || !c.moveToFirst()) throw new DokumentAblage.Weg();
                return c.getLong(0);
            } catch (SecurityException | IllegalArgumentException e) { throw new DokumentAblage.Weg(); }
        }
    }
}
