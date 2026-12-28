package de.familyprojekt.tresor;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.LinkedHashMap;

/** Ausgewählte Originaldateien im vorhandenen FPT1-Format. Keine eigene Verschlüsselung,
 * kein Löschen und keine automatische Übernahme ins app-eigene Archiv. */
public final class Uebergaben {
    public static final int MAX_BYTES = 20 * 1024 * 1024;
    public static final String VERTRAG = "familienakte-uebergabe/1";
    private final TresorOrdner tresor;
    public Uebergaben(TresorOrdner tresor) { this.tresor = tresor; }
    public static Fach eingang(String app) throws IOException {
        if (Fach.FAMILIENAKTE_APP.equals(app)) return Fach.EINGANG_FAMILIENAKTE;
        if (Fach.PRIVATE_BRAIN_APP.equals(app)) return Fach.EINGANG_PRIVATE_BRAIN;
        if (Fach.WORKFLOW_PDF_APP.equals(app)) return Fach.EINGANG_WORKFLOW_PDF;
        if (Fach.BOOKLEDGER_APP.equals(app)) return Fach.EINGANG_BOOKLEDGER;
        if (Fach.PRIVATE_AKTE_APP.equals(app)) return Fach.EINGANG_PRIVATE_AKTE;
        throw new IOException("TRESOR_UEBERGABE_ZIEL_UNBEKANNT");
    }
    private static void kennung(String id) throws IOException {
        if (id == null || !id.matches("[A-Za-z0-9_.-]{1,160}") || id.equals(".") || id.equals("..")) throw new IOException("TRESOR_UEBERGABE_KENNUNG");
    }
    private static void dokumentKennung(String id) throws IOException {
        // BookLedgerPro benutzt z. B. beleg:datum:kennung. Dies ist Metadatum, kein Dateipfad.
        if(id==null || !id.matches("[A-Za-z0-9_.:-]{1,200}")) throw new IOException("TRESOR_UEBERGABE_KENNUNG");
    }
    private static String sha(byte[] bytes) throws IOException {
        try { return VaultCrypto.hex(MessageDigest.getInstance("SHA-256").digest(bytes)); }
        catch (java.security.NoSuchAlgorithmException e) { throw new IOException(e); }
    }
    private static byte[] begrenzt(InputStream in) throws IOException {
        if(in==null) throw new IOException("TRESOR_UEBERGABE_FEHLT");
        try (InputStream quelle = in; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] puffer = new byte[65536]; int n;
            while ((n=quelle.read(puffer))!=-1) { if(n>MAX_BYTES-out.size()) throw new IOException("TRESOR_UEBERGABE_ZU_GROSS"); out.write(puffer,0,n); }
            return out.toByteArray();
        }
    }
    private Map<String,Object> metadaten(String ziel, String id, String dokumentId, String bezug) throws IOException {
        kennung(id); dokumentKennung(dokumentId); if(bezug!=null&&!bezug.isEmpty()) kennung(bezug);
        Map<String,Object> m=new LinkedHashMap<>(); m.put("vertrag",VERTRAG); m.put("id",id); m.put("quelle",tresor.app()); m.put("ziel",ziel); m.put("dokumentId",dokumentId);
        if(bezug!=null&&!bezug.isEmpty()) m.put("bezug",bezug);
        return m;
    }
    private Map<String,Object> vertrag(Fach fach, Eintrag e) throws IOException {
        Map<String,Object> m;
        try { m=Json.objekt(e.auszug); }
        catch(Exception kaputt) { throw new IOException("TRESOR_UEBERGABE_VERTRAG"); }
        kennung(Json.text(m,"id")); dokumentKennung(Json.text(m,"dokumentId"));
        if(!VERTRAG.equals(Json.text(m,"vertrag")) || !e.schreiber.equals(Json.text(m,"quelle")) || !fach.empfaenger.equals(Json.text(m,"ziel")) || !"fpt1".equals(e.verschluesselung)) throw new IOException("TRESOR_UEBERGABE_VERTRAG");
        Map<String,Object> aus=new LinkedHashMap<>(m);
        aus.put("name",e.name); aus.put("mime",e.art); aus.put("groesse",e.groesse); aus.put("sha256",e.sha256);
        return aus;
    }
    private String meta(String ziel, String id, String dokumentId, String bezug, String name, String mime) throws IOException {
        String meta=Json.schreiben(metadaten(ziel,id,dokumentId,bezug));
        if(meta.length()>Eintrag.AUSZUG_MAX || name==null || name.isEmpty() || name.length()>Eintrag.NAME_MAX || mime==null || mime.length()>200) throw new IOException("TRESOR_UEBERGABE_VERTRAG");
        return meta;
    }
    private void gleich(Fach fach, Eintrag e, String meta, String name, String mime, byte[] bytes, String summe) throws IOException {
        if(!meta.equals(e.auszug) || !name.equals(e.name) || !mime.equals(e.art) || bytes.length!=e.groesse || !summe.equals(e.sha256)) throw new IOException("TRESOR_UEBERGABE_KONFLIKT");
        pruefeBytes(fach,e);
    }
    /** Datei schreiben, noch nicht eintragen. Abgebrochen zwischen Datei und Verzeichnis, oder der Eintrag ging mit einem Stand verloren:
     * dieselbe Datei wieder nehmen, damit der Empfänger nichts ein zweites Mal übernimmt. */
    private Eintrag schreiben(Fach fach, String id, String name, String mime, String meta, byte[] bytes, String summe) throws IOException {
        String ordner="Uebergaben/"+id; tresor.ordnerImFach(fach.slug,ordner);
        String da=tresor.ohneEintragMitInhalt(fach.slug,ordner,bytes.length,summe);
        if(da!=null) return tresor.vorhandeneDatei(fach,da,name,mime,meta);
        return tresor.dateiSchreiben(fach,ordner,name,mime,0,new ByteArrayInputStream(bytes),meta);
    }
    public Eintrag senden(String ziel, Brief b) throws IOException { return senden(ziel,b.id,b.dokumentId,b.bezug,b.name,b.mime,b.quelle.oeffnen()); }
    /** Stabile ID bezeichnet genau eine Fassung. Bearbeitung braucht neue ID mit Bezug. */
    public synchronized Eintrag senden(String ziel, String id, String dokumentId, String bezug, String name, String mime, InputStream quelle) throws IOException {
        try (Ablage.Vorgang v = tresor.vorgang()) {
            Fach fach=eingang(ziel); String meta=meta(ziel,id,dokumentId,bezug,name,mime);
            byte[] bytes=begrenzt(quelle); String summe=sha(bytes);
            for(Eintrag e:tresor.eigenesVerzeichnis(fach.slug)) if(e.verweis.startsWith("Uebergaben/"+id+"/")) { gleich(fach,e,meta,name,mime,bytes,summe); return e; }
            tresor.fachAnlegen(fach.slug);
            Eintrag e=schreiben(fach,id,name,mime,meta,bytes,summe);
            Eintrag gilt=tresor.eintragenAlle(fach,java.util.Collections.singletonList(e),Uebergaben::gleicheKennung).get(e);
            String falsch=grundGegen(e,gilt); if(falsch!=null) throw new IOException(falsch);
            return gilt;
        }
    }
    /** Der Eintrag mit derselben Übergabe-Kennung, falls ein zweites Fenster derselben App schneller war. */
    private static Eintrag gleicheKennung(List<Eintrag> eigene,Eintrag neu) {
        String ordner=neu.verweis.substring(0,neu.verweis.lastIndexOf('/')+1);
        for(Eintrag e:eigene) if(e.verweis.startsWith(ordner)) return e;
        return null;
    }
    /** null: {@code gilt} ist derselbe Brief wie {@code neu}. */
    private static String grundGegen(Eintrag neu,Eintrag gilt) {
        if(gilt==null) return "TRESOR_DATEI_FEHLT";
        boolean gleich=gilt==neu || neu.auszug.equals(gilt.auszug) && neu.name.equals(gilt.name) && neu.art.equals(gilt.art) && neu.groesse==gilt.groesse && neu.sha256.equals(gilt.sha256);
        return gleich?null:"TRESOR_UEBERGABE_KONFLIKT";
    }
    /** Ein Brief für {@link #sendenAlle}. Die Datei wird erst geöffnet, wenn sie dran ist; im Speicher liegt immer nur eine. */
    public static final class Brief {
        public interface Quelle { InputStream oeffnen() throws IOException; }
        final String id, dokumentId, bezug, name, mime; final Quelle quelle;
        public Brief(String id, String dokumentId, String bezug, String name, String mime, Quelle quelle) { this.id=id; this.dokumentId=dokumentId; this.bezug=bezug; this.name=name; this.mime=mime; this.quelle=quelle; }
    }
    /** Eine Quittung für {@link #quittierenAlle}; {@code schonDa} darf null sein (nicht gesagt). */
    public static final class Quittung {
        final String eintragId, sha256; final Boolean schonDa;
        public Quittung(String eintragId, String sha256, Boolean schonDa) { this.eintragId=eintragId; this.sha256=sha256; this.schonDa=schonDa; }
    }
    /** Vor jedem Brief gerufen (und einmal am Ende): Anzeige und Standby-Schutz der App. {@code false}: nach dem letzten fertigen Brief aufhören. */
    public interface Fortschritt { boolean weiter(int fertig, int gesamt); }
    public static final String GESENDET="gesendet", QUITTIERT="quittiert", SCHON_DA="schon-da", FEHLER="fehler", OFFEN="offen";
    /** So viel braucht ein Verzeichnis-Stand oder ein Brief höchstens nebenher; darunter gilt der Speicher nach einem Schreibfehler als voll. */
    static final long PLATZ_RESERVE = 1024 * 1024;
    static final int PAKET_BRIEFE = 50;
    static long paketBytes = 100L * 1024 * 1024; // nur Proben stellen es kleiner

    /**
     * Viele Briefe in Päckchen, je Päckchen ein Verzeichnis-Stand. Antwort je Brief in derselben Reihenfolge: {@code id}, {@code stand}
     * (gesendet, schon-da = früher gesendet, fehler mit {@code grund}, offen = nicht mehr drangekommen), {@code entryId}. Ein ungültiger Brief hält
     * die anderen nicht auf, auch keiner, dessen Platz im Tresor gestört ist. Geht der Tresor selbst nicht mehr, ist Schluss: Was schon geschrieben
     * ist, wird wenn möglich noch eingetragen, der Rest bleibt offen (beim ersten steht dann der {@code grund}).
     * Endet die App hart, ist das laufende Päckchen ganz oder gar nicht eingetragen; erneutes Senden nimmt die Dateien wieder.
     */
    public List<Map<String,Object>> sendenAlle(String ziel, List<Brief> briefe, Fortschritt fortschritt) throws IOException {
        Fach fach=eingang(ziel); List<Map<String,Object>> aus=new ArrayList<>();
        for(Brief b:briefe) aus.add(ergebnis(b.id));
        int[] i={0};
        while(i[0]<briefe.size() && paket(fach,ziel,briefe,fortschritt,aus,i)) { }
        if(fortschritt!=null && i[0]==briefe.size()) fortschritt.weiter(i[0],briefe.size());
        return aus;
    }
    private static Map<String,Object> ergebnis(String id) { Map<String,Object> m=new LinkedHashMap<>(); m.put("id",id); m.put("stand",OFFEN); return m; }
    private static void setzen(Map<String,Object> m,String stand,String eintragId,String grund) { m.put("stand",stand); if(eintragId!=null) m.put("entryId",eintragId); if(grund!=null) m.put("grund",grund); }
    private static String grund(Exception e,String sonst) { String t=e.getMessage(); return t!=null&&t.startsWith("TRESOR_")?t:sonst; }
    /** Fehler beim Schreiben in den Tresor, nie die Schuld der Quelle. */
    private String tresorGrund(Exception e,long bytes) {
        String t=String.valueOf(e.getMessage());
        return grund(e,t.contains("ENOSPC")||t.contains("No space left")||tresor.platzFehlt(bytes+PLATZ_RESERVE)?"TRESOR_SPEICHER_VOLL":"TRESOR_NICHT_VERFUEGBAR");
    }
    /** {@code false}: aufhören (abgebrochen oder der Tresor geht nicht). */
    private synchronized boolean paket(Fach fach,String ziel,List<Brief> briefe,Fortschritt fortschritt,List<Map<String,Object>> aus,int[] i) {
        List<Eintrag> neue=new ArrayList<>(); Map<Integer,Eintrag> wer=new LinkedHashMap<>(); // wer: Briefe, die auf das Eintragen warten
        Map<String,Eintrag> da=new LinkedHashMap<>(); RuntimeException abbruch=null; boolean weiter=true; long summe=0;
        try (Ablage.Vorgang v = tresor.vorgang()) {
            try {
                tresor.fachAnlegen(fach.slug);
                for(Eintrag e:tresor.eigenesVerzeichnis(fach.slug)) { String[] t=e.verweis.split("/"); if(t.length==3 && t[0].equals("Uebergaben") && !da.containsKey(t[1])) da.put(t[1],e); }
            } catch(IOException | RuntimeException e) { aus.get(i[0]).put("grund",tresorGrund(e,0)); return false; } // nichts versucht: alles bleibt offen
            for(;i[0]<briefe.size() && neue.size()<PAKET_BRIEFE && summe<paketBytes;i[0]++) {
                try { if(fortschritt!=null && !fortschritt.weiter(i[0],briefe.size())) weiter=false; } catch(RuntimeException e) { abbruch=e; }
                if(!weiter || abbruch!=null) break;
                Brief b=briefe.get(i[0]); Map<String,Object> m=aus.get(i[0]); boolean gelesen=false; long groesse=0;
                try {
                    String meta=meta(ziel,b.id,b.dokumentId,b.bezug,b.name,b.mime); byte[] bytes=begrenzt(b.quelle.oeffnen()); String pruefsumme=sha(bytes); gelesen=true; groesse=bytes.length;
                    Eintrag e=da.get(b.id);
                    if(e!=null) { gleich(fach,e,meta,b.name,b.mime,bytes,pruefsumme); if(neue.contains(e)) wer.put(i[0],e); else setzen(m,SCHON_DA,e.id,null); continue; }
                    e=schreiben(fach,b.id,b.name,b.mime,meta,bytes,pruefsumme);
                    neue.add(e); da.put(b.id,e); wer.put(i[0],e); summe+=bytes.length;
                } catch(IOException | RuntimeException e) {
                    setzen(m,FEHLER,null,gelesen?tresorGrund(e,groesse):grund(e,"TRESOR_UEBERGABE_QUELLE"));
                    if(!tresor.geht(fach)) { weiter=false; break; }
                }
            }
            weiter=eintragen(fach,neue,wer,aus) && weiter;
        }
        if(abbruch!=null) throw abbruch;
        return weiter;
    }
    /** Trägt das Päckchen ein und meldet je wartendem Brief das Ergebnis. {@code false}: nicht alles ging, aufhören. */
    private boolean eintragen(Fach fach,List<Eintrag> neue,Map<Integer,Eintrag> wer,List<Map<String,Object>> aus) {
        Map<Eintrag,Eintrag> gilt=null; Map<Eintrag,String> weg=new java.util.IdentityHashMap<>(); List<Eintrag> teil=neue;
        while(!teil.isEmpty() && gilt==null) try { gilt=tresor.eintragenVersuchen(fach,teil,Uebergaben::gleicheKennung); }
        catch(IOException | RuntimeException e) {
            // Speicher voll: Der neue Stand braucht selbst Platz. Die hintere Hälfte der Dateien macht ihn, sonst käme auch der nächste Versuch nie weiter.
            String grund=tresorGrund(e,0); boolean voll="TRESOR_SPEICHER_VOLL".equals(grund); int behalten=voll?teil.size()/2:0;
            List<Eintrag> rest=new ArrayList<>(teil.subList(behalten,teil.size())); teil=new ArrayList<>(teil.subList(0,behalten));
            for(Eintrag x:rest) weg.put(x,grund);
            tresor.nichtEingetrageneLoeschen(fach,rest,new java.util.IdentityHashMap<>());
        }
        java.util.Set<String> gemeldet=new java.util.HashSet<>();
        for(Map.Entry<Integer,Eintrag> x:wer.entrySet()) {
            Eintrag e=x.getValue(), g=gilt==null?null:gilt.get(e); String falsch=weg.containsKey(e)?weg.get(e):grundGegen(e,g);
            if(falsch!=null) setzen(aus.get(x.getKey()),FEHLER,null,falsch); else setzen(aus.get(x.getKey()),g==e && gemeldet.add(e.id)?GESENDET:SCHON_DA,g.id,null);
        }
        return weg.isEmpty();
    }
    private Eintrag finden(Fach fach,String id) throws IOException {
        for(Eintrag e:tresor.verzeichnis(fach.slug)) if(e.id.equals(id)) return e;
        throw new IOException("TRESOR_UEBERGABE_FEHLT");
    }
    private byte[] pruefeBytes(Fach fach,Eintrag e) throws IOException {
        if(e.groesse>MAX_BYTES) throw new IOException("TRESOR_UEBERGABE_ZU_GROSS");
        byte[] bytes=begrenzt(tresor.oeffnen(fach.slug,e));
        if(bytes.length!=e.groesse || !sha(bytes).equals(e.sha256)) throw new IOException("TRESOR_UEBERGABE_PRUEFSUMME");
        return bytes;
    }
    /** Kleine Liste, keine Sammlung sämtlicher Originalbytes im Arbeitsspeicher. */
    public synchronized List<Map<String,Object>> offen() throws IOException {
        try (Ablage.Vorgang v = tresor.vorgang()) {
            Fach fach=eingang(tresor.app()); List<Map<String,Object>> aus=new ArrayList<>();
            java.util.Set<String> marken=tresor.marken(fach.slug);
            for(Eintrag e:tresor.verzeichnis(fach.slug)) {
                if(marken.contains(e.id)) continue;
                Map<String,Object> m=new LinkedHashMap<>(); m.put("entryId",e.id);
                try { m.put("vertrag",vertrag(fach,e)); if(e.groesse>MAX_BYTES) throw new IOException("TRESOR_UEBERGABE_ZU_GROSS"); }
                catch(IOException falsch) { m.put("fehler",falsch.getMessage()); }
                aus.add(m);
            }
            return aus;
        }
    }
    public synchronized Map<String,Object> beschreibung(String eintragId) throws IOException {
        try (Ablage.Vorgang v = tresor.vorgang()) {
            Fach fach=eingang(tresor.app()); return vertrag(fach,finden(fach,eintragId));
        }
    }
    public synchronized byte[] lesen(String eintragId) throws IOException {
        try (Ablage.Vorgang v = tresor.vorgang()) {
            Fach fach=eingang(tresor.app()); Eintrag e=finden(fach,eintragId); vertrag(fach,e); return pruefeBytes(fach,e);
        }
    }
    /** Erst aufrufen, nachdem die aufnehmende App Datei UND Eingangsdatensatz dauerhaft quittiert hat. */
    public void quittieren(String eintragId,String erwarteteSumme) throws IOException { quittieren(eintragId,erwarteteSumme,null); }
    /** {@code schonDa}: Derselbe Inhalt lag schon in dieser App, sie hat nichts Neues angelegt; null: nicht gesagt. */
    public synchronized void quittieren(String eintragId,String erwarteteSumme,Boolean schonDa) throws IOException {
        try (Ablage.Vorgang v = tresor.vorgang()) {
            Fach fach=eingang(tresor.app()); quittieren(fach,finden(fach,eintragId),erwarteteSumme,schonDa);
        }
    }
    private void quittieren(Fach fach,Eintrag e,String erwarteteSumme,Boolean schonDa) throws IOException {
        vertrag(fach,e);
        if(!e.sha256.equals(erwarteteSumme)) throw new IOException("TRESOR_UEBERGABE_PRUEFSUMME");
        pruefeBytes(fach,e); tresor.markeSetzen(fach.slug,e.id,schonDa);
    }
    /**
     * Viele Briefe quittieren; das Verzeichnis wird nur einmal gelesen. Jede Quittung ist eine eigene Datei und gilt für sich: Nach einem
     * Abbruch sind die ersten quittiert, der Rest ist offen, Wiederholen schadet nicht. Antwort je Brief: {@code id} = Eintrags-Kennung, {@code stand}
     * (quittiert, fehler mit {@code grund}, offen).
     */
    public synchronized List<Map<String,Object>> quittierenAlle(List<Quittung> liste,Fortschritt fortschritt) throws IOException {
        List<Map<String,Object>> aus=new ArrayList<>(); for(Quittung q:liste) aus.add(ergebnis(q.eintragId));
        if(liste.isEmpty()) return aus;
        try (Ablage.Vorgang v = tresor.vorgang()) {
            Fach fach=eingang(tresor.app()); Map<String,Eintrag> da=new LinkedHashMap<>(); for(Eintrag e:tresor.verzeichnis(fach.slug)) if(!da.containsKey(e.id)) da.put(e.id,e);
            for(int i=0;i<liste.size();i++) {
                if(fortschritt!=null && !fortschritt.weiter(i,liste.size())) return aus;
                Quittung q=liste.get(i);
                try {
                    Eintrag e=da.get(q.eintragId); if(e==null) throw new IOException("TRESOR_UEBERGABE_FEHLT");
                    quittieren(fach,e,q.sha256,q.schonDa); setzen(aus.get(i),QUITTIERT,null,null);
                } catch(IOException | RuntimeException e) {
                    setzen(aus.get(i),FEHLER,null,tresorGrund(e,0));
                    if(!tresor.geht(fach)) return aus;
                }
            }
            if(fortschritt!=null) fortschritt.weiter(liste.size(),liste.size());
            return aus;
        }
    }
    public synchronized boolean bestaetigt(String ziel,String eintragId) throws IOException {
        try (Ablage.Vorgang v = tresor.vorgang()) {
            Fach fach=eingang(ziel); Eintrag e=finden(fach,eintragId); vertrag(fach,e);
            if(!tresor.app().equals(e.schreiber)) throw new IOException("TRESOR_UEBERGABE_FREMD");
            return tresor.marken(fach.slug,ziel).contains(e.id);
        }
    }
    /**
     * Quittung des Empfängers für einen eigenen Brief: null = noch keine, sonst {@code am} (Zeit) und {@code schonDa} (true, false).
     * Beide fehlen, wenn eine ältere App quittiert hat oder die Quittung unlesbar ist: übernommen ist der Brief trotzdem.
     */
    public synchronized Map<String,Object> quittung(String ziel,String eintragId) throws IOException {
        try (Ablage.Vorgang v = tresor.vorgang()) {
            Fach fach=eingang(ziel); Eintrag e=finden(fach,eintragId); vertrag(fach,e);
            if(!tresor.app().equals(e.schreiber)) throw new IOException("TRESOR_UEBERGABE_FREMD");
            Map<String,Object> m=tresor.marke(fach,ziel,e.id); if(m==null) return null;
            Map<String,Object> aus=new LinkedHashMap<>();
            if(m.get("am") instanceof Number) aus.put("am",m.get("am"));
            if(m.get("schonDa") instanceof Boolean) aus.put("schonDa",m.get("schonDa"));
            return aus;
        }
    }
}
