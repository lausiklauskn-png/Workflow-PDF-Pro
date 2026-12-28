package de.familyprojekt.tresor;

import java.io.ByteArrayInputStream;
import java.io.Closeable;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * Der gemeinsame Tresorordner aller Pro-Apps (Format „familyprojekt-tresorordner“, Version 1).
 *
 * <pre>
 * &lt;gewählter Ordner&gt;/
 *   tresorordner.json                    Kopf: Kennung, Prüfwert des Hauptschlüssels (kein Schlüssel)
 *   Tresorordner/kennwort-&lt;uuid&gt;.json      Hauptschlüssel, mit dem Passwort verpackt (PBKDF2 600 000, AES-GCM)
 *   Tresorordner/ersatz-&lt;satz&gt;.json        Hauptschlüssel, mit dem Ersatzschlüssel (5 Teile, 3 genügen) verpackt
 *   Tresorordner/fach-&lt;fach&gt;.json          Fach-Schlüssel, mit dem Hauptschlüssel verpackt
 *   Tresorordner/verzeichnis/&lt;fach&gt;/&lt;app&gt;/v-&lt;rev&gt;-&lt;uuid&gt;.fpt   Inhaltsverzeichnis, PBV1 mit dem Fach-Schlüssel
 *   Tresorordner/marken/&lt;app&gt;/&lt;fach&gt;--&lt;eintrag&gt;.json             „übernommen“-Marken
 *   Private Brain/ · Workflow PDF Pro/ · BookLedgerPro/ · Eingang-BookLedgerPro/ · Eingang-WorkflowPDF/
 *   Private Brain V3/ · Familienakte/ · Eingang-Familienakte/ (seit 2026-10-31)
 * </pre>
 *
 * Vorhandene App-Tresore ziehen ein, indem nur ihr Datenschlüssel zusätzlich mit dem Hauptschlüssel
 * verpackt wird ({@link #fachEinziehen}); keine Datei im Fach wird angefasst. Ein falsches Passwort
 * ändert nichts. Gelöscht werden nur eigene Verwaltungsdateien unter {@code Tresorordner/} (alte
 * Passwort- und Ersatzplätze, ältere eigene Verzeichnis-Stände) und eine in dieser Sitzung selbst
 * angelegte, beim Prüfen durchgefallene Datei — nie etwas in einem Fach.
 */
public final class TresorOrdner implements Closeable {
    public static final String FORMAT = "familyprojekt-tresorordner", KOPF = "tresorordner.json", VERWALTUNG = "Tresorordner";
    public static final int VERSION = 1, MIN_PASSWORT = 10, BEHALTENE_STAENDE = 3;
    static final int KLEIN = 65536, VERZEICHNIS_MAX = 64 * 1024 * 1024;
    private static final String UUID_MUSTER = "[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}";

    private final Ablage ablage;
    private final String app, id;
    private byte[] haupt;
    private final Map<String, byte[]> fachSchluessel = new HashMap<>();
    private final Set<String> selbstAngelegt = new HashSet<>();
    private boolean heilen;
    private final Map<String, Map<String, Object>> hinweise = new LinkedHashMap<>();
    private final Set<String> gemeldet = new HashSet<>();

    private TresorOrdner(Ablage ablage, String app, String id, byte[] haupt) {
        this.ablage = ablage; this.app = app; this.id = id; this.haupt = haupt;
    }

    // ---------- Hilfen ----------
    static IOException fehler(String code) { return new IOException(code); }
    private static byte[] utf8(String s) { return s.getBytes(StandardCharsets.UTF_8); }
    static byte[] unhex(String hex) throws IOException {
        if (hex == null || hex.length() % 2 != 0 || !hex.matches("[a-f0-9]*")) throw fehler("TRESOR_BESCHAEDIGT");
        byte[] out = new byte[hex.length() / 2];
        for (int i = 0; i < out.length; i++) out[i] = (byte) Integer.parseInt(hex.substring(2 * i, 2 * i + 2), 16);
        return out;
    }
    private static String aad(String id, String art, String teil) { return FORMAT + "|" + id + "|" + art + "|" + teil; }
    private static Map<String, Object> grund(String id) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("format", FORMAT); m.put("v", (long) VERSION); m.put("id", id);
        return m;
    }
    private static void grundPruefen(Map<String, Object> m, String id) throws IOException {
        if (!FORMAT.equals(m.get("format")) || Json.zahlOder(m, "v", -1) != VERSION) throw fehler("TRESOR_BESCHAEDIGT");
        if (id != null && !id.equals(m.get("id"))) throw fehler("TRESOR_BESCHAEDIGT");
    }
    private static Map<String, Object> jsonLesen(Ablage a, String pfad) throws IOException {
        return Json.objekt(new String(a.lesen(pfad, KLEIN), StandardCharsets.UTF_8));
    }
    private static int passwortLaenge(CharSequence passwort) {
        String n = Normalizer.normalize(passwort, Normalizer.Form.NFC);
        return n.codePointCount(0, n.length());
    }
    private static byte[] pruefwert(byte[] haupt, String id) throws IOException {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(haupt, "HmacSHA256"));
            return mac.doFinal(utf8(aad(id, "pruefung", "1")));
        } catch (GeneralSecurityException e) { throw fehler("TRESOR_NICHT_VERFUEGBAR"); }
    }
    void ordnerImFach(String slug, String unterordner) throws IOException { ablage.ordner(Fach.nachSlug(slug).ordner + "/" + DateiAblage.pruefen(unterordner)); }
    /** Ein zusammenhängender Vorgang in der Ablage (siehe {@link Ablage#vorgang()}). */
    Ablage.Vorgang vorgang() { return ablage.vorgang(); }
    private void offen() throws IOException { if (haupt == null) throw fehler("TRESOR_GESPERRT"); }

    /**
     * Erlaubt, statt eines unlesbaren neuesten Verzeichnis-Stands den direkt davor zu nehmen. Nur einschalten, wenn die App
     * {@link #hinweise} nach jedem Vorgang anzeigt: es darf nie still geschehen. Aus (ab Werk) bleibt es bei TRESOR_BESCHAEDIGT.
     */
    public void heilenErlauben() { heilen = true; }

    /**
     * Was auf den Stand davor zurückfiel, je Stand einmal: {@code schluessel}, {@code fach}, {@code ordner}, {@code schreiber},
     * {@code art} („abgeschnitten“ oder „veraendert“), {@code revision} (unlesbar), {@code genommen}. Bleibt stehen, bis die App
     * mit {@link #hinweiseGezeigt} bestätigt, dass der Nutzer es gesehen hat: Eine verworfene Antwort verliert so nichts.
     */
    public List<Map<String, Object>> hinweise() { return new ArrayList<>(hinweise.values()); }
    public void hinweiseGezeigt(java.util.Collection<?> schluessel) { for (Object k : schluessel) hinweise.remove(k); }
    private boolean beiseiteGefragt;
    /**
     * {@link #hinweise}, beim ersten Mal je Öffnen zusammen mit {@link #beiseiteHinweise}. Für jede Antwort an die Oberfläche: So
     * braucht sie nie eine eigene Anfrage, die unter Windows mit einer Aktion des Nutzers zusammenstoßen könnte.
     */
    public List<Map<String, Object>> alleHinweise() {
        if (!beiseiteGefragt) try {
            for (Map<String, Object> h : beiseiteHinweise()) hinweise.putIfAbsent((String) h.get("schluessel"), h);
            beiseiteGefragt = true;
        } catch (IOException spaeter) { /* gesperrt oder Speicher weg: bei der nächsten Antwort */ }
        return hinweise();
    }
    private static String schluessel(Fach f, String schreiber, String stand) { return f.slug + "|" + schreiber + "|" + stand; }
    private static Map<String, Object> hinweis(Fach f, String schreiber, String stand, String art) {
        Map<String, Object> h = new LinkedHashMap<>();
        h.put("schluessel", schluessel(f, schreiber, stand)); h.put("fach", f.slug); h.put("ordner", f.ordner); h.put("schreiber", schreiber);
        h.put("art", art); h.put("revision", nummer(stand));
        return h;
    }

    /**
     * Eigene unlesbare Stände, die schon beiseite- oder unter einem neueren liegen, in derselben Form und mit demselben Schlüssel (dazu {@code beiseite}). Die
     * App fragt einmal je Öffnen: So geht der Hinweis auch dann nicht verloren, wenn sie zwischen Heilen und Zeigen endete.
     */
    public List<Map<String, Object>> beiseiteHinweise() throws IOException {
        try (Ablage.Vorgang v = vorgang()) {
            offen();
            List<Map<String, Object>> aus = new ArrayList<>();
            for (Fach f : Fach.ALLE) {
                if (!f.darfSchreiben(app)) continue;
                Set<String> schon = new HashSet<>();
                for (String n : ablage.liste(verzeichnisOrdner(f, app))) {
                    java.util.regex.Matcher m = java.util.regex.Pattern.compile("beiseite-(abgeschnitten|veraendert)-.*?(v-[0-9]{20}-" + UUID_MUSTER + "\\.fpt)").matcher(n);
                    if (!m.matches() || !schon.add(m.group(2))) continue;
                    Map<String, Object> h = hinweis(f, app, m.group(2), m.group(1)); h.put("beiseite", true); aus.add(h);
                }
                if (!fachBekannt(f.slug)) continue;
                for (String n : staende(f, app)) if (!schon.contains(n) && !lesbar(f, n)) { Map<String, Object> h = hinweis(f, app, n, befund(f, app, n)); h.put("beiseite", true); aus.add(h); }
            }
            return aus;
        }
    }

    /** Schließt erst, wenn die Bytes wirklich auf dem Datenträger sind, sonst fehlt nach einem Stromausfall das Ende. */
    private static OutputStream dauerhaft(OutputStream out) {
        return new java.io.FilterOutputStream(out) {
            private boolean zu;
            @Override public void write(byte[] b, int o, int n) throws IOException { out.write(b, o, n); }
            @Override public void close() throws IOException {
                if (zu) return;
                zu = true;
                try {
                    out.flush();
                    if (out instanceof java.io.FileOutputStream) try { ((java.io.FileOutputStream) out).getFD().sync(); } catch (java.io.SyncFailedException kannNicht) { /* z. B. Netzordner */ }
                } finally { out.close(); }
            }
        };
    }

    /**
     * Neue kleine Datei, die erst unter ihrem Namen auftaucht, wenn sie vollständig ist und nachgelesen wurde. Endet die App
     * vorher, bleibt nur {@code neu-…} liegen, das kein Leser beachtet. Kann der Speicher nicht umbenennen: direkt wie früher.
     */
    private void ganzSchreiben(String pfad, byte[] daten) throws IOException {
        int s = pfad.lastIndexOf('/');
        String zwischen = pfad.substring(0, s + 1) + "neu-" + pfad.substring(s + 1);
        neuSchreiben(zwischen, daten);
        if (ablage.umbenennen(zwischen, pfad.substring(s + 1))) { selbstAngelegt.remove(zwischen); selbstAngelegt.add(pfad); return; }
        eigeneNeueLoeschen(zwischen);
        neuSchreiben(pfad, daten);
    }

    /** Schreibt eine neue kleine Datei und liest sie zur Probe zurück. */
    private void neuSchreiben(String pfad, byte[] daten) throws IOException {
        OutputStream neu = ablage.neu(pfad); // liegt dort schon etwas, geht es hier hinaus, und nichts wird gelöscht
        selbstAngelegt.add(pfad);
        try (OutputStream out = dauerhaft(neu)) { out.write(daten); }
        catch (IOException e) { eigeneNeueLoeschen(pfad); throw e; }
        if (!Arrays.equals(daten, ablage.lesen(pfad, Math.max(KLEIN, daten.length + 1)))) { eigeneNeueLoeschen(pfad); throw fehler("TRESOR_BESCHAEDIGT"); }
    }
    /** Nur was diese Sitzung selbst neu angelegt hat (z. B. eine beim Prüfen durchgefallene Datei). */
    private void eigeneNeueLoeschen(String pfad) {
        if (!selbstAngelegt.remove(pfad)) return;
        try { ablage.loeschen(pfad); } catch (IOException ignoriert) { }
    }
    /** Nur eigene Verwaltungsdateien: alte Plätze und ältere eigene Verzeichnis-Stände. */
    private void verwaltungLoeschen(String pfad) throws IOException {
        boolean platz = pfad.matches(VERWALTUNG + "/(neu-)?(kennwort-" + UUID_MUSTER + "|ersatz-[a-f0-9]{8})\\.json");
        boolean eigenerStand = pfad.matches(VERWALTUNG + "/verzeichnis/[a-z-]+/" + java.util.regex.Pattern.quote(app) + "/(v|neu)-[0-9]{20}-" + UUID_MUSTER + "\\.fpt");
        if (!platz && !eigenerStand) throw fehler("TRESOR_LOESCHEN_VERBOTEN");
        ablage.loeschen(pfad);
    }

    // ---------- Anlegen und Öffnen ----------
    public static boolean vorhanden(Ablage a) throws IOException { return a.gibtEs(KOPF); }

    /** Kennung aus dem Kopf, ohne Passwort (zeigt nur, dass es ein Tresorordner ist). */
    public static String kennung(Ablage a) throws IOException {
        Map<String, Object> kopf = jsonLesen(a, KOPF);
        grundPruefen(kopf, null);
        String id = Json.text(kopf, "id");
        if (!id.matches(UUID_MUSTER)) throw fehler("TRESOR_BESCHAEDIGT");
        return id;
    }

    /** Neuer Tresorordner im gewählten Ordner. Vorhandene Fächer (z. B. „Private Brain/“) bleiben unberührt. */
    public static TresorOrdner anlegen(Ablage a, String app, CharSequence passwort) throws IOException {
        Fach.appPruefen(app);
        if (passwortLaenge(passwort) < MIN_PASSWORT) throw fehler("TRESOR_PASSWORT_KURZ");
        if (vorhanden(a)) throw fehler("TRESOR_DA");
        String id = UUID.randomUUID().toString();
        TresorOrdner t = new TresorOrdner(a, app, id, VaultCrypto.random(VaultCrypto.KEY));
        boolean fertig = false;
        try {
            a.ordner(VERWALTUNG);
            t.passwortPlatzSchreiben(passwort);
            Map<String, Object> kopf = grund(id);
            kopf.put("angelegt", System.currentTimeMillis());
            kopf.put("pruefung", VaultCrypto.hex(pruefwert(t.haupt, id)));
            // Der Kopf kommt zuletzt: erst mit ihm gilt der Ordner als Tresorordner.
            t.einmaligSchreiben(KOPF, utf8(Json.schreiben(kopf)));
            t.selbstAngelegt.remove(KOPF); // ab hier könnte dort auch der einer anderen App liegen: nie löschen
            if (!id.equals(kennung(a))) throw fehler("TRESOR_DA");
            fertig = true;
            return t;
        } finally {
            // Steht der eigene Kopf schon da (z. B. nur ein Lesefehler danach), bleibt der Passwort-Platz: Sonst ginge der neue Tresor nie mehr auf.
            if (!fertig) { if (t.keinEigenerKopf()) for (String p : new ArrayList<>(t.selbstAngelegt)) t.eigeneNeueLoeschen(p); t.close(); }
        }
    }
    /** Nur nachweislich: Kann nicht nachgesehen werden oder ist der Kopf unlesbar, gilt er als da. */
    private boolean keinEigenerKopf() {
        try { return !vorhanden(ablage) || !id.equals(kennung(ablage)); } catch (IOException unklar) { return false; }
    }

    /**
     * Code {@code TRESOR_PASSWORT_FALSCH}: neu versuchen lassen. {@link #halberPlatz}: Dazu liegt ein unlesbarer Kennwort-Platz im
     * Tresor; war das Passwort richtig, gehört es vielleicht zu ihm. Das sagt der Dialog zusätzlich.
     */
    public static final class PasswortFalsch extends IOException {
        public final boolean halberPlatz;
        PasswortFalsch(boolean halberPlatz) { super("TRESOR_PASSWORT_FALSCH"); this.halberPlatz = halberPlatz; }
        public static boolean mitHalbemPlatz(Throwable e) { return e instanceof PasswortFalsch && ((PasswortFalsch) e).halberPlatz; }
    }

    /** Mit dem Passwort öffnen. Ein falsches Passwort schreibt nichts. */
    public static TresorOrdner oeffnen(Ablage a, String app, CharSequence passwort) throws IOException {
        Fach.appPruefen(app);
        String id = kennung(a);
        byte[] erwartet = unhex(Json.text(jsonLesen(a, KOPF), "pruefung"));
        boolean unlesbar = false;
        for (String name : a.liste(VERWALTUNG)) {
            if (!name.matches("kennwort-" + UUID_MUSTER + "\\.json")) continue;
            byte[] haupt;
            // Ein halb geschriebener Platz (ältere App, hart beendet) sperrt nicht aus, wenn das Kennwort zu einem anderen passt.
            try { haupt = passwortAuspacken(jsonLesen(a, VERWALTUNG + "/" + name), id, passwort); }
            catch (IOException e) { if (!"TRESOR_BESCHAEDIGT".equals(e.getMessage())) throw e; unlesbar = true; continue; }
            if (haupt == null) continue;
            if (!MessageDigest.isEqual(pruefwert(haupt, id), erwartet)) { Arrays.fill(haupt, (byte) 0); throw fehler("TRESOR_BESCHAEDIGT"); }
            return new TresorOrdner(a, app, id, haupt);
        }
        throw new PasswortFalsch(unlesbar);
    }

    /** Mit einem auf dem Gerät gemerkten Hauptschlüssel öffnen (Keystore/DPAPI liegt in der App). */
    public static TresorOrdner mitHauptschluessel(Ablage a, String app, byte[] haupt) throws IOException {
        Fach.appPruefen(app);
        String id = kennung(a);
        if (haupt == null || haupt.length != VaultCrypto.KEY) throw fehler("TRESOR_GESPERRT");
        byte[] erwartet = unhex(Json.text(jsonLesen(a, KOPF), "pruefung"));
        if (!MessageDigest.isEqual(pruefwert(haupt, id), erwartet)) throw fehler("TRESOR_GESPERRT");
        return new TresorOrdner(a, app, id, haupt.clone());
    }

    private static byte[] passwortAuspacken(Map<String, Object> platz, String id, CharSequence passwort) throws IOException {
        grundPruefen(platz, id);
        long runden = Json.zahl(platz, "runden");
        String nr = Json.text(platz, "platz");
        if (runden < VaultCrypto.MIN_ITERATIONS || runden > VaultCrypto.MAX_ITERATIONS || !"PBKDF2-HMAC-SHA256".equals(platz.get("kdf"))) throw fehler("TRESOR_BESCHAEDIGT");
        byte[] salz = unhex(Json.text(platz, "salz")), verpackt = unhex(Json.text(platz, "schluessel"));
        if (salz.length != 16 || verpackt.length != VaultCrypto.NONCE + VaultCrypto.KEY + VaultCrypto.TAG) throw fehler("TRESOR_BESCHAEDIGT");
        byte[] pw = VaultCrypto.passwordBytes(passwort), kek = null;
        try {
            kek = VaultCrypto.pbkdf2(pw, salz, (int) runden);
            return VaultCrypto.open(kek, verpackt, utf8(aad(id, "kennwort", nr + "|" + runden)));
        } catch (GeneralSecurityException falsch) {
            return null;
        } finally { Arrays.fill(pw, (byte) 0); if (kek != null) Arrays.fill(kek, (byte) 0); }
    }

    private String passwortPlatzSchreiben(CharSequence passwort) throws IOException {
        String nr = UUID.randomUUID().toString(), pfad = VERWALTUNG + "/kennwort-" + nr + ".json";
        byte[] salz = VaultCrypto.random(16), pw = VaultCrypto.passwordBytes(passwort), kek = null;
        try {
            kek = VaultCrypto.pbkdf2(pw, salz, VaultCrypto.ITERATIONS);
            Map<String, Object> platz = grund(id);
            platz.put("platz", nr); platz.put("kdf", "PBKDF2-HMAC-SHA256"); platz.put("runden", (long) VaultCrypto.ITERATIONS);
            platz.put("salz", VaultCrypto.hex(salz));
            platz.put("schluessel", VaultCrypto.hex(VaultCrypto.seal(kek, haupt, utf8(aad(id, "kennwort", nr + "|" + VaultCrypto.ITERATIONS)))));
            platz.put("angelegt", System.currentTimeMillis());
            ganzSchreiben(pfad, utf8(Json.schreiben(platz)));
        } catch (GeneralSecurityException e) { throw fehler("TRESOR_NICHT_VERFUEGBAR"); }
        finally { Arrays.fill(pw, (byte) 0); if (kek != null) Arrays.fill(kek, (byte) 0); }
        // Zur Probe mit dem Passwort öffnen, bevor irgendetwas davon abhängt.
        byte[] zurueck = passwortAuspacken(jsonLesen(ablage, pfad), id, passwort);
        boolean gleich = zurueck != null && MessageDigest.isEqual(zurueck, haupt);
        if (zurueck != null) Arrays.fill(zurueck, (byte) 0);
        if (!gleich) { eigeneNeueLoeschen(pfad); throw fehler("TRESOR_BESCHAEDIGT"); }
        return pfad;
    }

    /** Neues Passwort: neuer Platz, geprüft; danach verschwinden die alten Passwort-Plätze. */
    public void passwortAendern(CharSequence neues) throws IOException {
        offen();
        if (passwortLaenge(neues) < MIN_PASSWORT) throw fehler("TRESOR_PASSWORT_KURZ");
        String behalten = passwortPlatzSchreiben(neues);
        for (String name : ablage.liste(VERWALTUNG)) {
            String pfad = VERWALTUNG + "/" + name;
            if (name.matches("(neu-)?kennwort-" + UUID_MUSTER + "\\.json") && !pfad.equals(behalten)) verwaltungLoeschen(pfad);
        }
    }

    // ---------- Ersatzschlüssel ----------
    /** Neuer Ersatzschlüssel (n Teile, k genügen). Ein neuer Satz ersetzt den alten erst, wenn er geprüft ist. */
    public List<String> ersatzErstellen(int n, int k) throws IOException {
        offen();
        byte[] geheim = VaultCrypto.random(Ersatzschluessel.SECRET), satz = VaultCrypto.random(4);
        String satzHex = VaultCrypto.hex(satz), pfad = VERWALTUNG + "/ersatz-" + satzHex + ".json";
        List<Ersatzschluessel.Share> teile = null;
        try {
            teile = Ersatzschluessel.split(geheim, satz, n, k);
            Map<String, Object> datei = grund(id);
            datei.put("satz", satzHex); datei.put("n", (long) n); datei.put("k", (long) k); datei.put("angelegt", System.currentTimeMillis());
            datei.put("schluessel", VaultCrypto.hex(VaultCrypto.seal(geheim, haupt, utf8(aad(id, "ersatz", satzHex)))));
            ganzSchreiben(pfad, utf8(Json.schreiben(datei)));
            byte[] wieder = Ersatzschluessel.combine(teile.subList(0, k));
            boolean gleich = MessageDigest.isEqual(wieder, geheim);
            Arrays.fill(wieder, (byte) 0);
            byte[] hs = ersatzAuspacken(jsonLesen(ablage, pfad), id, satzHex, geheim);
            gleich &= MessageDigest.isEqual(hs, haupt);
            Arrays.fill(hs, (byte) 0);
            if (!gleich) { eigeneNeueLoeschen(pfad); throw fehler("TRESOR_BESCHAEDIGT"); }
            for (String name : ablage.liste(VERWALTUNG))
                if (name.matches("(neu-)?ersatz-[a-f0-9]{8}\\.json") && !name.equals("ersatz-" + satzHex + ".json")) verwaltungLoeschen(VERWALTUNG + "/" + name);
            List<String> aus = new ArrayList<>();
            for (Ersatzschluessel.Share t : teile) aus.add(Ersatzschluessel.encode(t));
            return aus;
        } catch (GeneralSecurityException e) { throw fehler("TRESOR_NICHT_VERFUEGBAR"); }
        finally {
            Arrays.fill(geheim, (byte) 0);
            if (teile != null) for (Ersatzschluessel.Share t : teile) Arrays.fill(t.data, (byte) 0);
        }
    }

    private static byte[] ersatzAuspacken(Map<String, Object> datei, String id, String satzHex, byte[] geheim) throws IOException {
        grundPruefen(datei, id);
        if (!satzHex.equals(datei.get("satz"))) throw fehler("TRESOR_ERSATZ_UNBEKANNT");
        try { return VaultCrypto.open(geheim, unhex(Json.text(datei, "schluessel")), utf8(aad(id, "ersatz", satzHex))); }
        catch (GeneralSecurityException e) { throw fehler("TRESOR_ERSATZ_FALSCH"); }
    }

    /** Stand des Ersatzschlüssels (ohne Geheimnis). */
    public Map<String, Object> ersatzInfo() throws IOException {
        offen();
        Map<String, Object> info = new LinkedHashMap<>();
        info.put("vorhanden", false);
        for (String name : ablage.liste(VERWALTUNG)) {
            if (!name.matches("ersatz-[a-f0-9]{8}\\.json")) continue;
            Map<String, Object> d = jsonLesen(ablage, VERWALTUNG + "/" + name);
            if (!id.equals(d.get("id"))) continue;
            info.put("vorhanden", true); info.put("satz", d.get("satz")); info.put("n", d.get("n")); info.put("k", d.get("k")); info.put("angelegt", d.get("angelegt"));
        }
        return info;
    }

    /** Passwort vergessen: mit genug Teilen öffnen und ein neues Passwort setzen (alte Passwort-Plätze gehen). */
    public static TresorOrdner wiederherstellen(Ablage a, String app, List<String> texte, CharSequence neuesPasswort) throws IOException {
        Fach.appPruefen(app);
        if (passwortLaenge(neuesPasswort) < MIN_PASSWORT) throw fehler("TRESOR_PASSWORT_KURZ");
        String id = kennung(a);
        List<Ersatzschluessel.Share> teile = new ArrayList<>();
        for (String t : texte) if (t != null && !t.trim().isEmpty()) teile.add(Ersatzschluessel.decode(t));
        byte[] geheim = Ersatzschluessel.combine(teile);
        try {
            String satzHex = VaultCrypto.hex(teile.get(0).set), pfad = VERWALTUNG + "/ersatz-" + satzHex + ".json";
            if (!a.gibtEs(pfad)) throw fehler("TRESOR_ERSATZ_UNBEKANNT");
            byte[] haupt = ersatzAuspacken(jsonLesen(a, pfad), id, satzHex, geheim);
            if (!MessageDigest.isEqual(pruefwert(haupt, id), unhex(Json.text(jsonLesen(a, KOPF), "pruefung")))) { Arrays.fill(haupt, (byte) 0); throw fehler("TRESOR_BESCHAEDIGT"); }
            TresorOrdner t = new TresorOrdner(a, app, id, haupt);
            try { t.passwortAendern(neuesPasswort); }
            catch (IOException e) { t.close(); throw e; }
            return t;
        } finally {
            Arrays.fill(geheim, (byte) 0);
            for (Ersatzschluessel.Share s : teile) Arrays.fill(s.data, (byte) 0);
        }
    }

    // ---------- Fächer ----------
    private static String fachPfad(Fach f) { return VERWALTUNG + "/fach-" + f.slug + ".json"; }

    public boolean fachBekannt(String slug) throws IOException { return ablage.gibtEs(fachPfad(Fach.nachSlug(slug))); }

    /**
     * Vorhandenen App-Tresor einziehen: nur dessen Datenschlüssel wird zusätzlich mit dem
     * Hauptschlüssel verpackt. Keine Datei im Fach wird gelesen, geschrieben oder gelöscht.
     */
    public void fachEinziehen(String slug, byte[] vorhandenerSchluessel) throws IOException {
        offen();
        Fach f = Fach.nachSlug(slug);
        if (f.istUebergabe() || !f.besitzer.equals(app)) throw fehler("TRESOR_FACH_FREMD");
        if (vorhandenerSchluessel == null || vorhandenerSchluessel.length != VaultCrypto.KEY) throw fehler("TRESOR_SCHLUESSEL_UNGUELTIG");
        if (ablage.gibtEs(fachPfad(f))) {
            byte[] da = fachSchluessel(slug);
            boolean gleich = MessageDigest.isEqual(da, vorhandenerSchluessel);
            Arrays.fill(da, (byte) 0);
            if (!gleich) throw fehler("TRESOR_FACH_BELEGT");
            return;
        }
        fachSchluesselSchreiben(f, vorhandenerSchluessel);
        byte[] gilt = fachSchluessel(slug); // eine andere App war vielleicht schneller
        boolean gleich = MessageDigest.isEqual(gilt, vorhandenerSchluessel);
        Arrays.fill(gilt, (byte) 0);
        if (!gleich) throw fehler("TRESOR_FACH_BELEGT");
    }

    /** Fach mit neuem Schlüssel anlegen, falls es noch keinen hat (eigenes Fach oder Übergabefach). */
    public void fachAnlegen(String slug) throws IOException {
        offen();
        Fach f = Fach.nachSlug(slug);
        if (!f.darfSchreiben(app)) throw fehler("TRESOR_FACH_FREMD");
        boolean da = ablage.gibtEs(fachPfad(f));
        // Fehlt der Schlüssel zu einem Fach mit Inhalt, wäre ein neuer der zweite: nie still. Zweiter Blick, weil eine andere App gerade angelegt haben kann.
        if (!da && !fachLeer(f)) { da = ablage.gibtEs(fachPfad(f)); if (!da) throw fehler("TRESOR_FACH_SCHLUESSEL_FEHLT"); }
        ablage.ordner(f.ordner);
        if (da) return;
        byte[] neu = VaultCrypto.random(VaultCrypto.KEY);
        try { fachSchluesselSchreiben(f, neu); } finally { Arrays.fill(neu, (byte) 0); }
        // Benutzt wird immer nur der Schlüssel, der jetzt dort steht (vielleicht der einer anderen App), nie der eben erzeugte.
        Arrays.fill(fachSchluessel(slug), (byte) 0);
    }

    /** Legt die Schlüsseldatei eines Fachs an, falls dort noch keine ist. Welcher Schlüssel gilt, sagt danach nur {@link #fachSchluessel}. */
    private void fachSchluesselSchreiben(Fach f, byte[] schluessel) throws IOException {
        Map<String, Object> d = grund(id);
        d.put("fach", f.slug); d.put("ordner", f.ordner); d.put("eingezogenVon", app); d.put("angelegt", System.currentTimeMillis());
        try { d.put("schluessel", VaultCrypto.hex(VaultCrypto.seal(haupt, schluessel, utf8(aad(id, "fach", f.slug))))); }
        catch (GeneralSecurityException e) { throw fehler("TRESOR_NICHT_VERFUEGBAR"); }
        fachSchluessel.remove(f.slug);
        einmaligSchreiben(fachPfad(f), utf8(Json.schreiben(d)));
        fachSchluessel.remove(f.slug);
    }

    /**
     * Für Dateien, die es je Tresor nur einmal geben darf und die nie die einer anderen App ersetzen dürfen (Kopf, Fach-Schlüssel):
     * erst fertig unter einem Zwischennamen, dann umbenannt, nur wenn das Ziel frei ist. Kehrt zurück, wenn dort eine Datei liegt,
     * die sich nicht mehr ändert, die eigene oder die einer anderen App: Der Aufrufer liest nach, welche gilt.
     */
    private void einmaligSchreiben(String pfad, byte[] daten) throws IOException {
        int s = pfad.lastIndexOf('/');
        String ordner = pfad.substring(0, s + 1), name = pfad.substring(s + 1);
        String zwischen = ordner + "neu-" + UUID.randomUUID() + "-" + name;
        neuSchreiben(zwischen, daten);
        boolean steht;
        try { steht = ablage.gibtEs(pfad); if (!steht && ablage.umbenennen(zwischen, name)) { steht = true; selbstAngelegt.remove(zwischen); } }
        catch (IOException e) {
            try { steht = ablage.gibtEs(pfad); } catch (IOException unklar) { steht = false; }
            if (!steht) { eigeneNeueLoeschen(zwischen); throw e; }
        }
        eigeneNeueLoeschen(zwischen);
        if (!steht) direktSchreiben(pfad, daten);
        bisRuhig(pfad);
    }
    /** Der Speicher kann nicht umbenennen. Anlegen gelingt nur einer App; war es eine andere, gilt deren Datei. */
    private void direktSchreiben(String pfad, byte[] daten) throws IOException {
        OutputStream neu;
        try { neu = ablage.neu(pfad); }
        catch (IOException e) { if ("TRESOR_DATEI_DA".equals(e.getMessage())) return; throw e; }
        try (OutputStream out = dauerhaft(neu)) { out.write(daten); }
        catch (IOException e) { // z. B. Speicher voll: den eigenen Anfang wieder weg, nie etwas anderes
            try { byte[] da = ablage.lesen(pfad, KLEIN); if (da.length <= daten.length && Arrays.equals(da, Arrays.copyOf(daten, da.length))) ablage.loeschen(pfad); } catch (IOException bleibt) { /* wird später erkannt */ }
            throw e;
        }
    }
    /** Wartet, bis zwei Blicke im Abstand dasselbe zeigen: Eine andere App kann im selben Augenblick angelegt haben. */
    private void bisRuhig(String pfad) throws IOException {
        byte[] vorher = ablage.lesen(pfad, KLEIN);
        for (int i = 0; i < 10; i++) {
            warten();
            byte[] jetzt = ablage.lesen(pfad, KLEIN);
            if (Arrays.equals(vorher, jetzt)) return;
            vorher = jetzt;
        }
        throw fehler("TRESOR_NICHT_VERFUEGBAR");
    }

    /** Frisch nachgesehen: keine Datei des Tresors im Fach, kein Stand (auch kein halber), keine Quittung irgendeiner App. Nicht erreichbar ist nie leer. */
    private boolean fachLeer(Fach f) throws IOException {
        if (!id.equals(kennung(ablage))) return false;
        if (!ohneTresorDatei(f.ordner, 20) || !ohneTresorDatei(VERWALTUNG + "/verzeichnis/" + f.slug, 20)) return false;
        for (String x : ablage.liste(VERWALTUNG + "/marken"))
            for (String n : ablage.liste(VERWALTUNG + "/marken/" + x)) if (n.startsWith(f.slug + "--")) return false;
        return id.equals(kennung(ablage));
    }
    /**
     * Nur was mit einem Schlüssel des Fachs geschrieben sein kann, zählt, in allen Unterordnern: alles mit „.fpt“ im Namen, Stände und
     * Schlüsseldateien, auch halbe und beiseitegelegte. Fremdes (desktop.ini, eine von Hand abgelegte Rechnung.pdf) und leere Ordner nicht.
     */
    private boolean ohneTresorDatei(String ordner, int tiefe) throws IOException {
        for (String n : ablage.liste(ordner)) {
            String k = n.toLowerCase(Locale.ROOT);
            if (k.contains(".fpt") || k.matches("(v|neu|beiseite)-.*") || k.contains("fach-") && k.contains(".json")) return false;
            try { DateiAblage.pruefen(n); } catch (IOException fremd) { continue; } // solche Namen kann der Tresor weder anlegen noch lesen
            if (ablage.istOrdner(ordner + "/" + n) && (tiefe == 0 || !ohneTresorDatei(ordner + "/" + n, tiefe - 1))) return false;
        }
        return true;
    }

    /** Fach-Schlüssel (Kopie) — lesen dürfen alle Apps jedes Fach. */
    public byte[] fachSchluessel(String slug) throws IOException {
        offen();
        Fach f = Fach.nachSlug(slug);
        byte[] da = fachSchluessel.get(f.slug);
        if (da != null) return da.clone();
        byte[] k = schluesselLesen(f);
        fachSchluessel.put(f.slug, k);
        return k.clone();
    }
    /**
     * Vor jedem Schreiben ins Fach: der Schlüssel, der jetzt in der Datei steht. Fehlt sie oder ist es ein anderer als der in dieser
     * Sitzung benutzte, wird nichts geschrieben; sonst entstünden Dateien, die danach niemand lesen kann.
     */
    private byte[] schluesselZumSchreiben(Fach f) throws IOException {
        byte[] jetzt;
        try { jetzt = schluesselLesen(f); }
        catch (IOException e) { if ("TRESOR_FACH_FEHLT".equals(e.getMessage())) throw fehler("TRESOR_FACH_SCHLUESSEL_FEHLT"); throw e; }
        byte[] da = fachSchluessel.get(f.slug);
        if (da == null) { fachSchluessel.put(f.slug, jetzt); return jetzt.clone(); }
        if (MessageDigest.isEqual(da, jetzt)) return jetzt;
        Arrays.fill(jetzt, (byte) 0);
        throw fehler("TRESOR_FACH_SCHLUESSEL_ANDERS");
    }
    private byte[] schluesselLesen(Fach f) throws IOException {
        if (!ablage.gibtEs(fachPfad(f))) throw fehler("TRESOR_FACH_FEHLT");
        Map<String, Object> d;
        try { d = jsonLesen(ablage, fachPfad(f)); }
        catch (IOException e) { if (!"TRESOR_BESCHAEDIGT".equals(e.getMessage())) throw e; warten(); d = jsonLesen(ablage, fachPfad(f)); } // eine ältere App legt es vielleicht gerade an
        grundPruefen(d, id);
        if (!f.slug.equals(d.get("fach"))) throw fehler("TRESOR_BESCHAEDIGT");
        byte[] k;
        try { k = VaultCrypto.open(haupt, unhex(Json.text(d, "schluessel")), utf8(aad(id, "fach", f.slug))); }
        catch (GeneralSecurityException e) { throw fehler("TRESOR_BESCHAEDIGT"); }
        if (k.length != VaultCrypto.KEY) throw fehler("TRESOR_BESCHAEDIGT");
        return k;
    }

    // ---------- Dateien im gemeinsamen Format ----------
    private static String dateiLogisch(String id, Fach f, String nr) { return aad(id, "datei", f.slug + "|" + nr); }

    /**
     * Datei verschlüsselt ins Fach legen ({@code <Fach>/<unterordner>/<uuid>.fpt}) und ins eigene
     * Inhaltsverzeichnis eintragen. Die Datei wird vor dem Eintrag vollständig zurückgelesen.
     */
    public Eintrag ablegen(String slug, String unterordner, String name, String art, long datum, InputStream daten, String auszug) throws IOException {
        try (Ablage.Vorgang v = vorgang()) {
            offen();
            Fach f = Fach.nachSlug(slug);
            if (!f.darfSchreiben(app)) throw fehler("TRESOR_FACH_FREMD");
            fachAnlegen(slug);
            Eintrag e = dateiSchreiben(f, unterordner, name, art, datum, daten, auszug);
            eintragenAlle(f, java.util.Collections.singletonList(e), (eigene, neu) -> null);
            return e;
        }
    }
    /** Schreibt und prüft die Datei, ohne sie einzutragen; {@link #eintragenAlle} muss folgen. */
    Eintrag dateiSchreiben(Fach f, String unterordner, String name, String art, long datum, InputStream daten, String auszug) throws IOException {
        try (Ablage.Vorgang v = vorgang()) {
            offen();
            String ordner = f.ordner + (unterordner == null || unterordner.isEmpty() ? "" : "/" + DateiAblage.pruefen(unterordner));
            String nr = UUID.randomUUID().toString(), pfad = ordner + "/" + nr + ".fpt";
            ablage.ordner(ordner);
            byte[] k = schluesselZumSchreiben(f);
            VaultCrypto.Writer w;
            boolean gut = false;
            try {
                w = schreiber(pfad, k, dateiLogisch(id, f, nr), Long.MAX_VALUE);
                try (InputStream in = daten) {
                    byte[] puffer = new byte[64 * 1024]; int n;
                    while ((n = in.read(puffer)) != -1) if (n > 0) w.write(puffer, 0, n);
                } finally { w.close(); }
                try (InputStream probe = leserOeffnen(pfad, k, dateiLogisch(id, f, nr))) {
                    if (!w.digestHex().equals(sha256(probe))) throw fehler("TRESOR_BESCHAEDIGT");
                }
                Eintrag e = new Eintrag();
                e.id = nr; e.name = name == null || name.isEmpty() ? nr : (name.length() > Eintrag.NAME_MAX ? name.substring(0, Eintrag.NAME_MAX) : name);
                e.art = art == null ? "application/octet-stream" : art; e.datum = datum; e.groesse = w.size();
                e.auszug = Eintrag.kuerzen(auszug); e.verweis = pfad.substring(f.ordner.length() + 1); e.schreiber = app;
                e.verschluesselung = "fpt1"; e.sha256 = w.digestHex();
                e.pruefen();
                gut = true;
                return e;
            } finally {
                Arrays.fill(k, (byte) 0);
                if (!gut) eigeneNeueLoeschen(pfad);
            }
        }
    }
    /** Steht für eine neue Datei schon ein anderer Eintrag da, der dasselbe meint? Sonst null. */
    interface Vorhanden { Eintrag suchen(List<Eintrag> eigene, Eintrag neu); }
    /**
     * Trägt mehrere geschriebene Dateien mit EINEM neuen Stand ein: alle oder keine. Geprüft wird am frischen Stand, denn dieselbe App
     * kann in einem zweiten Fenster oder auf einem zweiten Gerät dasselbe senden. Antwort je Datei: sie selbst (eingetragen), der
     * Eintrag, der schon dastand, oder null (die Datei ist inzwischen weg).
     */
    Map<Eintrag, Eintrag> eintragenAlle(Fach f, List<Eintrag> neue, Vorhanden vorhanden) throws IOException {
        Map<Eintrag, Eintrag> gilt = new java.util.IdentityHashMap<>();
        boolean gut = false;
        try { gilt = eintragenVersuchen(f, neue, vorhanden); gut = true; return gilt; }
        finally { if (!gut) nichtEingetrageneLoeschen(f, neue, gilt); }
    }
    /** Wie {@link #eintragenAlle}, aber nach einem Fehler bleiben die Dateien für einen zweiten Versuch; danach {@link #nichtEingetrageneLoeschen}. */
    Map<Eintrag, Eintrag> eintragenVersuchen(Fach f, List<Eintrag> neue, Vorhanden vorhanden) throws IOException {
        Map<Eintrag, Eintrag> gilt = new java.util.IdentityHashMap<>();
        verzeichnisAendern(f.slug, eigene -> {
            gilt.clear();
            boolean geaendert = false;
            for (Eintrag e : neue) {
                Eintrag da = null;
                for (Eintrag x : eigene) if (x.verweis.equals(e.verweis)) da = x;
                if (da == null) da = vorhanden.suchen(eigene, e);
                if (da == null && ablage.gibtEs(f.ordner + "/" + e.verweis)) { eigene.add(e); da = e; geaendert = true; }
                gilt.put(e, da);
            }
            return geaendert ? eigene : null;
        });
        nichtEingetrageneLoeschen(f, neue, gilt);
        return gilt;
    }
    /**
     * Eigene Dateien, die nicht eingetragen wurden, wieder weg. Der neue Stand kann eine Datei trotz Fehler schon nennen, und ein zweites
     * Fenster derselben App kann sie eingetragen haben: Gelöscht wird nur, was nachweislich in keinem Stand steht. Im Zweifel bleibt sie
     * liegen, und erneutes Senden nimmt sie wieder.
     */
    void nichtEingetrageneLoeschen(Fach f, List<Eintrag> neue, Map<Eintrag, Eintrag> gilt) {
        for (Eintrag e : neue) {
            String pfad = f.ordner + "/" + e.verweis;
            if (gilt.get(e) == e || !selbstAngelegt.contains(pfad)) continue;
            // Vor jedem einzelnen Löschen frisch nachsehen: Ein zweites Fenster trägt vielleicht gerade diese Datei ein.
            try { if (!genannte(f).contains(e.verweis)) eigeneNeueLoeschen(pfad); } catch (IOException | RuntimeException unklar) { /* bleibt liegen */ }
        }
        for (Eintrag e : neue) selbstAngelegt.remove(f.ordner + "/" + e.verweis);
    }
    private Set<String> genannte(Fach f) throws IOException {
        Set<String> aus = new HashSet<>();
        for (String n : staende(f, app)) for (Eintrag e : standOeffnen(f, app, n).eintraege) aus.add(e.verweis);
        if (!id.equals(kennung(ablage))) throw fehler("TRESOR_ORDNER_NICHT_ERREICHBAR");
        return aus;
    }
    /** Reicht der Platz nachweislich nicht für so viele Bytes? Kann der Speicher es nicht sagen: false. */
    boolean platzFehlt(long bytes) { long frei = ablage.freierPlatz(); return frei >= 0 && frei < bytes; }
    /** Geht der Tresor noch (offen, erreichbar, Schlüssel des Fachs heil)? Dann lag ein Fehler an der einen Datei. */
    boolean geht(Fach f) {
        try { offen(); if (!id.equals(kennung(ablage))) return false; Arrays.fill(schluesselZumSchreiben(f), (byte) 0); return true; }
        catch (IOException | RuntimeException e) { return false; }
    }

    /** Datei eines Eintrags im gemeinsamen Format lesen (jedes Fach, nur lesend). */
    public InputStream oeffnen(String slug, Eintrag e) throws IOException {
        try (Ablage.Vorgang v = vorgang()) {
            offen();
            Fach f = Fach.nachSlug(slug);
            if (!"fpt1".equals(e.verschluesselung)) throw fehler("TRESOR_NUR_IN_DER_APP");
            e.pruefen();
            String datei = e.verweis.substring(e.verweis.lastIndexOf('/') + 1);
            if (!datei.matches(UUID_MUSTER + "\\.fpt") || !datei.equals(e.id + ".fpt")) throw fehler("TRESOR_EINTRAG_UNGUELTIG");
            byte[] k = fachSchluessel(slug);
            try { return leserOeffnen(f.ordner + "/" + e.verweis, k, dateiLogisch(id, f, e.id)); }
            finally { Arrays.fill(k, (byte) 0); }
        }
    }

    private VaultCrypto.Writer schreiber(String pfad, byte[] schluessel, String logisch, long grenze) throws IOException {
        OutputStream out = dauerhaft(ablage.neu(pfad));
        selbstAngelegt.add(pfad);
        try { return new VaultCrypto.Writer(out, schluessel, logisch, grenze); }
        catch (IOException e) { out.close(); throw e; }
    }

    private InputStream leserOeffnen(String pfad, byte[] schluessel, String logisch) throws IOException {
        Ablage.Kanal kanal = ablage.kanal(pfad);
        final VaultCrypto.Reader r;
        try { r = new VaultCrypto.Reader(kanal.kanal, kanal.besitzer, schluessel, logisch); }
        catch (IOException e) { try { kanal.kanal.close(); } finally { if (kanal.besitzer != null) kanal.besitzer.close(); } throw e.getMessage() != null && e.getMessage().startsWith("VAULT_") ? fehler("TRESOR_BESCHAEDIGT") : e; }
        return new FilterInputStream(r.stream()) {
            @Override public int read() throws IOException { try { return super.read(); } catch (VaultCrypto.Failure x) { throw fehler("TRESOR_BESCHAEDIGT"); } }
            @Override public int read(byte[] b, int o, int l) throws IOException { try { return super.read(b, o, l); } catch (VaultCrypto.Failure x) { throw fehler("TRESOR_BESCHAEDIGT"); } }
            @Override public void close() throws IOException { r.close(); }
        };
    }

    static String sha256(InputStream in) throws IOException {
        try {
            MessageDigest d = MessageDigest.getInstance("SHA-256");
            byte[] puffer = new byte[64 * 1024]; int n;
            while ((n = in.read(puffer)) != -1) d.update(puffer, 0, n);
            return VaultCrypto.hex(d.digest());
        } catch (GeneralSecurityException e) { throw fehler("TRESOR_NICHT_VERFUEGBAR"); }
    }

    // ---------- Inhaltsverzeichnis ----------
    private static String verzeichnisOrdner(Fach f, String schreiber) { return VERWALTUNG + "/verzeichnis/" + f.slug + "/" + schreiber; }
    private static String verzeichnisLogisch(String id, Fach f, String schreiber, long rev) { return aad(id, "verzeichnis", f.slug + "|" + schreiber + "|" + rev); }

    private List<String> staende(Fach f, String schreiber) throws IOException {
        List<String> namen = new ArrayList<>();
        for (String n : ablage.liste(verzeichnisOrdner(f, schreiber))) if (n.matches("v-[0-9]{20}-" + UUID_MUSTER + "\\.fpt")) namen.add(n);
        Collections.sort(namen, Collections.reverseOrder());
        return namen;
    }

    /**
     * Neuester Stand eines Schreibers. Lässt er sich nicht öffnen, wird kurz danach noch einmal nachgesehen (eine ältere App
     * schreibt ihn vielleicht gerade). Danach gilt TRESOR_BESCHAEDIGT, außer die App hat {@link #heilenErlauben} und genau dieser
     * eine Stand ist unlesbar, der direkt davor aber vollständig und echt: dann der, und immer mit Hinweis.
     * Ist der Speicher nicht erreichbar, heißt es so und nie „beschädigt“.
     */
    private Stand standLesen(Fach f, String schreiber) throws IOException {
        for (int versuch = 0; ; versuch++) {
            List<String> namen = staende(f, schreiber);
            if (namen.isEmpty()) return new Stand();
            String neuester = namen.get(0);
            try {
                Stand s = standOeffnen(f, schreiber, neuester);
                s.hoechste = s.revision; s.neuester = neuester;
                // Eine andere App hat wieder einen guten Stand geschrieben: ihr Hinweis ist erledigt. Eigene bleiben, da kann etwas fehlen.
                if (!schreiber.equals(app)) hinweise.keySet().removeIf(k -> k.startsWith(f.slug + "|" + schreiber + "|"));
                if (!schreiber.equals(app)) gemeldet.removeIf(k -> k.startsWith(f.slug + "|" + schreiber + "|")); // wird derselbe wieder unlesbar, wird er wieder gemeldet
                return s;
            } catch (IOException e) {
                boolean fehlt = "TRESOR_DATEI_FEHLT".equals(e.getMessage()), unlesbar = "TRESOR_BESCHAEDIGT".equals(e.getMessage()) || e instanceof java.io.EOFException;
                if (!fehlt && !unlesbar) throw e;
                if (versuch == 0) { if (unlesbar) warten(); continue; }
                if (!ablage.gibtEs(KOPF)) throw fehler("TRESOR_ORDNER_NICHT_ERREICHBAR");
                if (fehlt) throw e;
                if (!heilen) throw fehler("TRESOR_BESCHAEDIGT");
                Stand s = null; List<String> kopiert = new ArrayList<>();
                for (int i = 1; s == null; i++) {
                    if (i >= namen.size()) throw fehler("TRESOR_BESCHAEDIGT");
                    try { s = standOeffnen(f, schreiber, namen.get(i)); }
                    catch (IOException auchDer) {
                        if (!"TRESOR_BESCHAEDIGT".equals(auchDer.getMessage()) && !(auchDer instanceof java.io.EOFException)) throw auchDer;
                        // Ein zweiter unlesbarer Stand bleibt ein Fehler, außer der Schreiber hat ihn schon erkannt und eine Kopie beiseitegelegt
                        // (er endete beim Schreiben des nächsten auf einem Speicher, der nicht umbenennen kann).
                        if (beiseiteKopie(verzeichnisOrdner(f, schreiber), namen.get(i)) == null) throw fehler("TRESOR_BESCHAEDIGT");
                        kopiert.add(namen.get(i));
                    }
                }
                s.hoechste = nummer(neuester); s.neuester = neuester; s.unlesbar = neuester; s.schonKopiert.addAll(kopiert);
                if (gemeldet.add(schluessel(f, schreiber, neuester))) {
                    Map<String, Object> h = hinweis(f, schreiber, neuester, befund(f, schreiber, neuester)); h.put("genommen", s.revision);
                    hinweise.put((String) h.get("schluessel"), h);
                }
                return s;
            }
        }
    }
    private static final class Stand { long revision, hoechste; String neuester, unlesbar; final List<String> schonKopiert = new ArrayList<>(); final List<Eintrag> eintraege = new ArrayList<>(); }
    private static long nummer(String name) { return Long.parseLong(name.substring(2, 22)); }
    static long wartenMs = 400; // nur Proben stellen es kürzer
    private static void warten() throws IOException {
        try { Thread.sleep(wartenMs); } catch (InterruptedException e) { Thread.currentThread().interrupt(); throw fehler("TRESOR_NICHT_VERFUEGBAR"); }
    }

    private Stand standOeffnen(Fach f, String schreiber, String name) throws IOException {
        Stand s = new Stand();
        long rev = nummer(name);
        byte[] k = fachSchluessel(f.slug);
        byte[] roh;
        try (InputStream in = leserOeffnen(verzeichnisOrdner(f, schreiber) + "/" + name, k, verzeichnisLogisch(id, f, schreiber, rev))) {
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            byte[] puffer = new byte[8192]; int n;
            while ((n = in.read(puffer)) != -1) { if (out.size() + n > VERZEICHNIS_MAX) throw fehler("TRESOR_BESCHAEDIGT"); out.write(puffer, 0, n); }
            roh = out.toByteArray();
        } finally { Arrays.fill(k, (byte) 0); }
        Map<String, Object> d = Json.objekt(new String(roh, StandardCharsets.UTF_8));
        grundPruefen(d, id);
        if (!f.slug.equals(d.get("fach")) || !schreiber.equals(d.get("schreiber")) || Json.zahl(d, "revision") != rev) throw fehler("TRESOR_BESCHAEDIGT");
        Object liste = d.get("eintraege");
        if (!(liste instanceof List)) throw fehler("TRESOR_BESCHAEDIGT");
        for (Object o : (List<?>) liste) {
            if (!(o instanceof Map)) throw fehler("TRESOR_BESCHAEDIGT");
            @SuppressWarnings("unchecked") Eintrag e = Eintrag.ausMap((Map<String, Object>) o);
            if (!schreiber.equals(e.schreiber)) throw fehler("TRESOR_BESCHAEDIGT");
            s.eintraege.add(e);
        }
        s.revision = rev;
        return s;
    }

    private String befund(Fach f, String schreiber, String name) throws IOException {
        byte[] datei = ablage.lesen(verzeichnisOrdner(f, schreiber) + "/" + name, VERZEICHNIS_MAX + 1024 * 1024), k = fachSchluessel(f.slug);
        try { return StandBefund.art(datei, k, verzeichnisLogisch(id, f, schreiber, nummer(name))); }
        finally { Arrays.fill(k, (byte) 0); }
    }

    private static final int ROH_MAX = VERZEICHNIS_MAX + 1024 * 1024;
    /** Name einer vollständigen, byte-gleichen Kopie eines unlesbaren Stands, oder null. */
    private String beiseiteKopie(String ordner, String stand) throws IOException {
        for (String n : ablage.liste(ordner)) if (n.startsWith("beiseite-") && n.endsWith("-" + stand))
            if (Arrays.equals(ablage.lesen(ordner + "/" + stand, ROH_MAX), ablage.lesen(ordner + "/" + n, ROH_MAX))) return n;
        return null;
    }
    private String beiseiteName(Fach f, String ordner, String stand) throws IOException {
        String art = befund(f, app, stand), ziel = "beiseite-" + art + "-" + stand;
        return ablage.gibtEs(ordner + "/" + ziel) ? "beiseite-" + art + "-" + UUID.randomUUID() + "-" + stand : ziel;
    }
    private void beiseiteKopieren(Fach f, String ordner, String stand) throws IOException {
        if (beiseiteKopie(ordner, stand) != null) return;
        byte[] roh = ablage.lesen(ordner + "/" + stand, ROH_MAX);
        String ziel = ordner + "/" + beiseiteName(f, ordner, stand);
        OutputStream neu = ablage.neu(ziel); // ab hier ist es die eigene Datei dieses Versuchs
        boolean gut = false;
        try {
            try (OutputStream out = dauerhaft(neu)) { out.write(roh); }
            if (!Arrays.equals(roh, ablage.lesen(ziel, ROH_MAX))) throw fehler("TRESOR_NICHT_VERFUEGBAR");
            gut = true;
        } finally {
            // Speicher voll: die halbe Kopie wieder weg, sonst wächst der Ordner mit jedem Versuch. Das Original bleibt unberührt.
            if (!gut) try { ablage.loeschen(ziel); } catch (IOException bleibt) { /* stört niemanden */ }
        }
    }
    /**
     * Legt einen eigenen unlesbaren Stand unter einem Namen ab, den kein Leser als Stand ansieht. Er bleibt byte-gleich erhalten:
     * umbenannt, oder (kann der Speicher das nicht) kopiert, nachgelesen und erst dann am alten Platz entfernt. Erst aufrufen, wenn
     * ein neuer, geprüfter Stand darüber liegt: Vorher fiele jeder Leser ohne Fehler und ohne Hinweis auf den alten zurück.
     */
    private void beiseitelegen(Fach f, String ordner, String stand) throws IOException {
        if (beiseiteKopie(ordner, stand) == null) {
            if (ablage.umbenennen(ordner + "/" + stand, beiseiteName(f, ordner, stand))) return;
            beiseiteKopieren(f, ordner, stand);
        }
        verwaltungLoeschen(ordner + "/" + stand);
    }

    /** Hat diese App in diesem Fach einen unlesbaren Stand (noch da oder schon beiseitegelegt)? Dann können Einträge fehlen. */
    public boolean hatBeiseite(String slug) throws IOException {
        offen();
        Fach f = Fach.nachSlug(slug);
        for (String n : ablage.liste(verzeichnisOrdner(f, app))) if (n.startsWith("beiseite-")) return true;
        for (String n : staende(f, app)) if (!lesbar(f, n)) return true;
        return false;
    }
    /** Eigener Stand echt und vollständig? Andere Fehler (Speicher weg) werden geworfen. */
    private boolean lesbar(Fach f, String stand) throws IOException {
        try { standOeffnen(f, app, stand); return true; }
        catch (java.io.EOFException e) { return false; }
        catch (IOException e) { if ("TRESOR_BESCHAEDIGT".equals(e.getMessage())) return false; throw e; }
    }

    /** Was diese App selbst in das Fach eingetragen hat. */
    public List<Eintrag> eigenesVerzeichnis(String slug) throws IOException {
        offen();
        Fach f = Fach.nachSlug(slug);
        if (!fachBekannt(slug)) return new ArrayList<>();
        return standLesen(f, app).eintraege;
    }

    /** Ganzes Inhaltsverzeichnis eines Fachs: die Stände aller Schreiber zusammen (lesen dürfen alle). */
    public List<Eintrag> verzeichnis(String slug) throws IOException {
        try (Ablage.Vorgang v = vorgang()) {
            offen();
            Fach f = Fach.nachSlug(slug);
            List<Eintrag> alle = new ArrayList<>();
            if (!fachBekannt(slug)) return alle;
            for (String schreiber : Fach.APPS) if (ablage.istOrdner(verzeichnisOrdner(f, schreiber))) alle.addAll(standLesen(f, schreiber).eintraege);
            return alle;
        }
    }

    /** Aus dem gelesenen eigenen Verzeichnis das neue; kann mehrmals gerufen werden. */
    interface Aenderung { /** null: nichts zu ändern, kein neuer Stand. */ List<Eintrag> neu(List<Eintrag> eigene) throws IOException; }

    /**
     * Eigenes Inhaltsverzeichnis für ein Fach ersetzen (z. B. Private Brain aus seinem Katalog).
     * Neuer Stand wird geschrieben und zurückgelesen; die ältesten eigenen Stände über drei verschwinden.
     */
    public void verzeichnisSchreiben(String slug, List<Eintrag> eintraege) throws IOException { verzeichnisAendern(slug, alt -> eintraege); }

    /** Lesen, ändern, schreiben auf genau dem gelesenen Stand. Ist beim Schreiben ein anderer der neueste, wird neu gelesen. */
    void verzeichnisAendern(String slug, Aenderung aenderung) throws IOException {
        try (Ablage.Vorgang v = vorgang()) {
            offen();
            Fach f = Fach.nachSlug(slug);
            if (!f.darfSchreiben(app)) throw fehler("TRESOR_FACH_FREMD");
            if (!fachBekannt(slug)) throw fehler("TRESOR_FACH_SCHLUESSEL_FEHLT");
            for (int versuch = 0; versuch < 5; versuch++) {
                Stand alt = standLesen(f, app);
                List<Eintrag> neu = aenderung.neu(new ArrayList<>(alt.eintraege));
                if (neu == null || aufStandSchreiben(f, alt, neu)) return;
            }
            throw fehler("TRESOR_NICHT_VERFUEGBAR");
        }
    }

    /** Ist der gelesene Stand noch der neueste, und ein unlesbarer noch immer unlesbar (nicht nur gerade halb geschrieben)? */
    private boolean nochAktuell(Fach f, Stand alt) throws IOException {
        List<String> namen = staende(f, app);
        if (alt.neuester == null ? !namen.isEmpty() : namen.isEmpty() || !namen.get(0).equals(alt.neuester)) return false;
        return alt.unlesbar == null || !lesbar(f, alt.unlesbar);
    }

    /** {@code false}: inzwischen ist ein anderer Stand der neueste, nichts geschrieben. */
    private boolean aufStandSchreiben(Fach f, Stand alt, List<Eintrag> eintraege) throws IOException {
        List<Object> liste = new ArrayList<>();
        Set<String> ids = new HashSet<>();
        for (Eintrag e : eintraege) {
            if (!app.equals(e.schreiber)) throw fehler("TRESOR_EINTRAG_UNGUELTIG");
            e.pruefen();
            if (!ids.add(e.id)) throw fehler("TRESOR_EINTRAG_DOPPELT");
            liste.add(e.alsMap());
        }
        long rev = Math.addExact(alt.hoechste, 1);
        Map<String, Object> d = grund(id);
        d.put("fach", f.slug); d.put("schreiber", app); d.put("revision", rev); d.put("geschrieben", System.currentTimeMillis()); d.put("eintraege", liste);
        byte[] roh = utf8(Json.schreiben(d));
        String ordner = verzeichnisOrdner(f, app), nr = String.format(Locale.ROOT, "%020d", rev) + "-", neu = "v-" + nr + UUID.randomUUID() + ".fpt";
        ablage.ordner(ordner);
        // Erst unter einem Namen schreiben, den kein Leser (auch keine ältere App) als Stand ansieht, nachlesen, dann umbenennen:
        // Endet die App mittendrin, bleibt der alte Stand der neueste.
        String zwischen = ordner + "/neu-" + neu.substring(2);
        standSchreiben(zwischen, f, rev, roh);
        boolean umbenannt;
        try {
            if (!nochAktuell(f, alt)) { eigeneNeueLoeschen(zwischen); return false; }
            umbenannt = ablage.umbenennen(zwischen, neu);
        } catch (IOException unklar) { // vielleicht ist er trotzdem schon da
            if (!istStand(f, neu, rev, roh)) { eigeneNeueLoeschen(zwischen); throw unklar; }
            umbenannt = true;
        }
        if (umbenannt) {
            selbstAngelegt.remove(zwischen);
            if (!istStand(f, neu, rev, roh)) throw fehler("TRESOR_NICHT_VERFUEGBAR");
        } else {
            // Der Speicher kann nicht umbenennen: direkt wie früher. Ein unlesbarer Stand wird vorher kopiert, bleibt aber stehen, damit
            // ein Abbruch jetzt nicht als zweiter unlesbarer Stand gilt und trotzdem niemand still auf den alten zurückfällt.
            eigeneNeueLoeschen(zwischen);
            if (alt.unlesbar != null) beiseiteKopieren(f, ordner, alt.unlesbar);
            neu = "v-" + nr + UUID.randomUUID() + ".fpt";
            standSchreiben(ordner + "/" + neu, f, rev, roh);
            selbstAngelegt.remove(ordner + "/" + neu);
        }
        // Ab hier gilt der neue Stand. Was beim Aufräumen scheitert, bleibt liegen und stört niemanden; es darf nie wie ein Fehler aussehen.
        try { aufraeumen(f, ordner, alt, rev); } catch (IOException bleibt) { /* beim nächsten Schreiben wieder */ }
        return true;
    }
    private boolean istStand(Fach f, String name, long rev, byte[] roh) {
        try {
            byte[] k = fachSchluessel(f.slug);
            try (InputStream in = leserOeffnen(verzeichnisOrdner(f, app) + "/" + name, k, verzeichnisLogisch(id, f, app, rev))) { return VaultCrypto.hex(sha(roh)).equals(sha256(in)); }
            finally { Arrays.fill(k, (byte) 0); }
        } catch (IOException e) { return false; }
    }
    private void aufraeumen(Fach f, String ordner, Stand alt, long rev) throws IOException {
        List<String> unlesbar = new ArrayList<>(alt.schonKopiert);
        if (alt.unlesbar != null) unlesbar.add(alt.unlesbar);
        for (String n : unlesbar) try { beiseitelegen(f, ordner, n); } catch (IOException bleibt) { /* der neue Stand liegt darüber */ }
        // Eigene Zwischendateien früherer Abbrüche; eine mit gleicher Nummer könnte dieselbe App auf einem anderen Gerät gerade schreiben.
        for (String n : ablage.liste(ordner)) if (n.matches("neu-[0-9]{20}-" + UUID_MUSTER + "\\.fpt") && Long.parseLong(n.substring(4, 24)) < rev)
            try { verwaltungLoeschen(ordner + "/" + n); } catch (IOException bleibt) { /* stört niemanden */ }
        List<String> namen = staende(f, app);
        for (int i = BEHALTENE_STAENDE; i < namen.size(); i++) try {
            // Ein unlesbarer, der beim letzten Mal nicht beiseitekam, wird auch als alter Stand nie gelöscht.
            if (lesbar(f, namen.get(i))) verwaltungLoeschen(ordner + "/" + namen.get(i)); else beiseitelegen(f, ordner, namen.get(i));
        } catch (IOException bleibt) { /* ältere Stände bleiben dann liegen */ }
    }

    private void standSchreiben(String pfad, Fach f, long rev, byte[] roh) throws IOException {
        byte[] k = schluesselZumSchreiben(f);
        boolean gut = false;
        try {
            VaultCrypto.Writer w = schreiber(pfad, k, verzeichnisLogisch(id, f, app, rev), VERZEICHNIS_MAX);
            try { w.write(roh); } finally { w.close(); }
            try (InputStream probe = leserOeffnen(pfad, k, verzeichnisLogisch(id, f, app, rev))) {
                if (!VaultCrypto.hex(sha(roh)).equals(sha256(probe))) throw fehler("TRESOR_BESCHAEDIGT");
            }
            gut = true;
        } finally {
            Arrays.fill(k, (byte) 0);
            if (!gut) eigeneNeueLoeschen(pfad);
        }
    }

    // ---------- Dateien ohne Eintrag ----------
    /**
     * Dateien im gemeinsamen Format, die in keinem Inhaltsverzeichnis stehen (z. B. weil der Stand mit ihrem Eintrag abgeschnitten
     * ist). Gelöscht wird nie etwas. {@code verweis}, {@code id}, {@code groesse}, {@code lesbar}, {@code quittiert} (der Empfänger
     * hat sie schon übernommen). Nur für Übergabefächer (die eigenen Fächer der Apps haben ihr eigenes Format). Kostet je unbekanntem Unterordner eine Abfrage: nur auf Wunsch aufrufen. Höchstens 100.
     */
    public List<Map<String, Object>> ohneEintrag(String slug) throws IOException {
        try (Ablage.Vorgang v = vorgang()) {
            offen();
            Fach f = Fach.nachSlug(slug);
            List<Map<String, Object>> aus = new ArrayList<>();
            if (!f.istUebergabe() || !fachBekannt(slug)) return aus;
            Set<String> bekannt = new HashSet<>();
            for (Eintrag e : verzeichnis(slug)) { bekannt.add(e.verweis); int s = e.verweis.lastIndexOf('/'); if (s > 0) bekannt.add(e.verweis.substring(0, s)); }
            Set<String> quittiert = marken(slug, f.empfaenger);
            suchen(f, "", bekannt, quittiert, aus);
            return aus;
        }
    }
    private void suchen(Fach f, String unter, Set<String> bekannt, Set<String> quittiert, List<Map<String, Object>> aus) throws IOException {
        for (String n : ablage.liste(unter.isEmpty() ? f.ordner : f.ordner + "/" + unter)) {
            if (aus.size() >= 100) return;
            String verweis = unter.isEmpty() ? n : unter + "/" + n;
            if (bekannt.contains(verweis) && unter.equals("Uebergaben")) continue; // diese Übergabe steht im Verzeichnis
            if (!n.matches(UUID_MUSTER + "\\.fpt")) { if (n.indexOf('.') < 0 || unter.equals("Uebergaben")) if (ablage.istOrdner(f.ordner + "/" + verweis)) suchen(f, verweis, bekannt, quittiert, aus); continue; }
            if (bekannt.contains(verweis)) continue;
            Map<String, Object> m = new LinkedHashMap<>();
            String nr = n.substring(0, n.length() - 4);
            m.put("verweis", verweis); m.put("id", nr); m.put("quittiert", quittiert.contains(nr));
            try { m.put("groesse", (long) pruefen(f, verweis, nr).groesse); m.put("lesbar", true); }
            catch (IOException e) { if (!"TRESOR_BESCHAEDIGT".equals(e.getMessage())) throw e; m.put("groesse", 0L); m.put("lesbar", false); }
            aus.add(m);
        }
    }
    private static final class Inhalt { long groesse; String sha256; }
    private Inhalt pruefen(Fach f, String verweis, String nr) throws IOException {
        byte[] k = fachSchluessel(f.slug);
        try (InputStream in = leserOeffnen(f.ordner + "/" + verweis, k, dateiLogisch(id, f, nr))) {
            MessageDigest d = MessageDigest.getInstance("SHA-256");
            Inhalt i = new Inhalt(); byte[] puffer = new byte[64 * 1024]; int n;
            while ((n = in.read(puffer)) != -1) { d.update(puffer, 0, n); i.groesse += n; }
            i.sha256 = VaultCrypto.hex(d.digest());
            return i;
        } catch (java.io.EOFException e) { throw fehler("TRESOR_BESCHAEDIGT"); }
        catch (GeneralSecurityException e) { throw fehler("TRESOR_NICHT_VERFUEGBAR"); }
        finally { Arrays.fill(k, (byte) 0); }
    }

    /**
     * Der Eintrag für eine vorhandene Datei ohne Eintrag, unter ihrer alten Kennung (eine Marke „übernommen“ gilt damit weiter), noch nicht
     * eingetragen. Nur für den Absender selbst, der denselben Brief noch einmal sendet ({@link Uebergaben}): Er kennt Name, Bezug und
     * Dokument. Von wem eine Datei ohne Eintrag stammt, ist ihr nicht anzusehen; darum trägt sie sonst niemand ein.
     */
    Eintrag vorhandeneDatei(Fach f, String verweis, String name, String art, String auszug) throws IOException {
        try (Ablage.Vorgang v = vorgang()) {
            offen();
            String n = verweis.substring(verweis.lastIndexOf('/') + 1);
            if (!n.matches(UUID_MUSTER + "\\.fpt")) throw fehler("TRESOR_EINTRAG_UNGUELTIG");
            Eintrag e = new Eintrag();
            e.id = n.substring(0, n.length() - 4);
            Inhalt i = pruefen(f, verweis, e.id);
            e.name = name; e.art = art; e.groesse = i.groesse; e.sha256 = i.sha256; e.auszug = Eintrag.kuerzen(auszug); e.verweis = verweis; e.schreiber = app; e.verschluesselung = "fpt1";
            return e;
        }
    }

    /**
     * Liegt in diesem Ordner schon eine Datei ohne Eintrag mit genau diesem Inhalt (die App endete zwischen Datei und Verzeichnis,
     * oder der Stand mit dem Eintrag ging verloren)? Dann deren Verweis, bevorzugt eine, die der Empfänger schon quittiert hat.
     */
    String ohneEintragMitInhalt(String slug, String unterordner, long groesse, String sha256) throws IOException {
        Fach f = Fach.nachSlug(slug);
        String gefunden = null; Set<String> bekannt = null, quittiert = null;
        for (String n : ablage.liste(f.ordner + "/" + unterordner)) {
            if (!n.matches(UUID_MUSTER + "\\.fpt")) continue;
            if (bekannt == null) {
                bekannt = new HashSet<>(); for (Eintrag e : verzeichnis(slug)) bekannt.add(e.verweis);
                quittiert = f.istUebergabe() ? marken(slug, f.empfaenger) : new HashSet<>();
            }
            String verweis = unterordner + "/" + n, nr = n.substring(0, n.length() - 4);
            if (bekannt.contains(verweis)) continue;
            Inhalt i;
            try { i = pruefen(f, verweis, nr); } catch (IOException e) { if ("TRESOR_BESCHAEDIGT".equals(e.getMessage())) continue; throw e; }
            boolean gleich = i.groesse == groesse && i.sha256.equals(sha256);
            if (quittiert.contains(nr)) { if (!gleich) throw fehler("TRESOR_UEBERGABE_KONFLIKT"); return verweis; }
            if (gleich) gefunden = verweis;
        }
        return gefunden;
    }

    private static byte[] sha(byte[] daten) throws IOException {
        try { return MessageDigest.getInstance("SHA-256").digest(daten); }
        catch (GeneralSecurityException e) { throw fehler("TRESOR_NICHT_VERFUEGBAR"); }
    }

    // ---------- „übernommen“-Marken ----------
    private String markenOrdner() { return VERWALTUNG + "/marken/" + app; }

    /** Marke „übernommen“ für einen Eintrag eines Fachs — die Datei im Fach bleibt, wie sie ist. */
    public void markeSetzen(String slug, String eintragId) throws IOException { markeSetzen(slug, eintragId, null); }
    /**
     * {@code schonDa}: Der Empfänger hatte denselben Inhalt schon und hat nichts Neues angelegt; {@code null}: nicht gesagt. Ältere Apps
     * lesen nur den Dateinamen, für sie heißt beides „übernommen“. Die erste Quittung gilt, eine spätere ändert sie nie.
     */
    void markeSetzen(String slug, String eintragId, Boolean schonDa) throws IOException {
        try (Ablage.Vorgang v = vorgang()) {
            offen();
            Fach f = Fach.nachSlug(slug);
            if (eintragId == null || !eintragId.matches("[A-Za-z0-9._-]{1,80}")) throw fehler("TRESOR_EINTRAG_UNGUELTIG");
            String pfad = markenOrdner() + "/" + f.slug + "--" + eintragId + ".json";
            ablage.ordner(markenOrdner());
            Map<String, Object> m = grund(id);
            m.put("fach", f.slug); m.put("eintrag", eintragId); m.put("app", app); m.put("am", System.currentTimeMillis());
            if (schonDa != null) m.put("schonDa", schonDa);
            // Direkt, ohne Zwischennamen: Schon der Name heißt „übernommen“, und Umbenennen kostete je Quittung zwei weitere Listen aller Marken.
            try { neuSchreiben(pfad, utf8(Json.schreiben(m))); }
            catch (IOException e) { if (!"TRESOR_DATEI_DA".equals(e.getMessage())) throw e; } // schon übernommen: die vorhandene Marke bleibt
            finally { selbstAngelegt.remove(pfad); } // auch wenn nur das Nachlesen scheiterte: sie kann gelten
        }
    }
    /** Inhalt einer Quittung, oder null, wenn es keine gibt. Unlesbar (halb, ältere App): leer, denn schon der Name heißt „übernommen“. */
    Map<String, Object> marke(Fach f, String lesendeApp, String eintragId) throws IOException {
        if (!marken(f.slug, lesendeApp).contains(eintragId)) return null;
        try { return jsonLesen(ablage, VERWALTUNG + "/marken/" + lesendeApp + "/" + f.slug + "--" + eintragId + ".json"); }
        catch (IOException e) { if ("TRESOR_BESCHAEDIGT".equals(e.getMessage())) return new LinkedHashMap<>(); throw e; }
    }

    /** Eintrags-Kennungen, die diese App in einem Fach als übernommen markiert hat. */
    public Set<String> marken(String slug) throws IOException { return marken(slug, app); }

    /** Rückkanal: Marken einer bestimmten App nur lesen. Schreiben bleibt unter der eigenen App-Kennung. */
    public Set<String> marken(String slug, String lesendeApp) throws IOException {
        offen();
        Fach.appPruefen(lesendeApp);
        Fach f = Fach.nachSlug(slug);
        Set<String> aus = new HashSet<>();
        String vorsilbe = f.slug + "--";
        for (String n : ablage.liste(VERWALTUNG + "/marken/" + lesendeApp))
            if (n.startsWith(vorsilbe) && n.endsWith(".json")) aus.add(n.substring(vorsilbe.length(), n.length() - 5));
        return aus;
    }

    // ---------- Überblick ----------
    /** Alle Fächer mit Ordner, ob bekannt, ob diese App schreiben darf, und die Zahl der Einträge. */
    public List<Map<String, Object>> faecher() throws IOException {
        offen();
        List<Map<String, Object>> aus = new ArrayList<>();
        for (Fach f : Fach.ALLE) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("fach", f.slug); m.put("ordner", f.ordner); m.put("uebergabe", f.istUebergabe());
            m.put("bekannt", fachBekannt(f.slug)); m.put("schreiben", f.darfSchreiben(app));
            m.put("ordnerDa", ablage.istOrdner(f.ordner));
            aus.add(m);
        }
        return aus;
    }

    public String id() { return id; }
    public String app() { return app; }

    /** Kopie des Hauptschlüssels, damit die App ihn im Keystore merken kann. Nie speichern, nie senden. */
    public byte[] hauptschluesselKopie() throws IOException { offen(); return haupt.clone(); }

    @Override public void close() {
        if (haupt != null) Arrays.fill(haupt, (byte) 0);
        haupt = null;
        for (byte[] k : fachSchluessel.values()) Arrays.fill(k, (byte) 0);
        fachSchluessel.clear();
    }
}
