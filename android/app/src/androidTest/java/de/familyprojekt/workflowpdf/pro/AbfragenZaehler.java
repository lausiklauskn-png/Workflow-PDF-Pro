package de.familyprojekt.workflowpdf.pro;

import android.content.*;
import android.content.res.AssetFileDescriptor;
import android.database.Cursor;
import android.net.Uri;
import android.os.*;
import java.io.FileNotFoundException;

/** Reicht alles an den echten Anbieter weiter und zählt mit. */
final class AbfragenZaehler extends ContentProvider {
    final ContentResolver echt; int listen, einzeln, zeilen, sonst;
    AbfragenZaehler(ContentResolver echt) { this.echt = echt; }
    void leer() { listen = einzeln = zeilen = sonst = 0; }
    @Override public boolean onCreate() { return true; }
    @Override public Cursor query(Uri u, String[] p, Bundle b, CancellationSignal s) {
        Cursor c = echt.query(u, p, b, s);
        if (u.getPath().endsWith("/children")) { listen++; if (c != null) zeilen += c.getCount(); } else einzeln++;
        return c;
    }
    @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) { return query(u, p, (Bundle) null, null); }
    @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o, CancellationSignal c) { return query(u, p, (Bundle) null, c); }
    @Override public Bundle call(String authority, String method, String arg, Bundle extras) { sonst++; return echt.call(authority, method, arg, extras); }
    @Override public ParcelFileDescriptor openFile(Uri u, String m, CancellationSignal s) throws FileNotFoundException { sonst++; return echt.openFileDescriptor(u, m, s); }
    @Override public AssetFileDescriptor openAssetFile(Uri u, String m, CancellationSignal s) throws FileNotFoundException { sonst++; return echt.openAssetFileDescriptor(u, m, s); }
    @Override public AssetFileDescriptor openTypedAssetFile(Uri u, String t, Bundle o, CancellationSignal s) throws FileNotFoundException { sonst++; return echt.openTypedAssetFileDescriptor(u, t, o, s); }
    @Override public String getType(Uri u) { return echt.getType(u); }
    @Override public Uri insert(Uri u, ContentValues v) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri u, String s, String[] a) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { throw new UnsupportedOperationException(); }
}
