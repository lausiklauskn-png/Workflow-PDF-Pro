package de.familyprojekt.workflowpdf.pro;

import de.familyprojekt.tresor.*;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.security.MessageDigest;
import java.util.*;

/** Identischer Geräteadapter auf Android und Windows; das FPT1-Paket ist auf beiden dasselbe.
 * Lesen ist keine Empfangsbestätigung. Erst der dauerhaft gespeicherte App-Eingang quittiert. */
public final class ProVerbund {
    private ProVerbund() { }
    public static Map<String,Object> call(TresorOrdner vault, Map<String,Object> args) throws IOException {
        if(vault==null)throw new IOException("TRESOR_GESPERRT");
        if(!Fach.WORKFLOW_PDF_APP.equals(vault.app())||!vault.id().equals(Json.text(args,"vaultId")))
            throw new IOException("TRESOR_UEBERGABE_FREMD");
        return mitHinweisen(vault,ausfuehren(vault,args));
    }
    /** Fiel beim Lesen ein Inhaltsverzeichnis auf den Stand davor zurück, geht das mit JEDER Antwort an die Oberfläche;
     * sie zeigt es je Öffnen einmal. Nie still, auch wenn eine Antwort verworfen wird. */
    public static Map<String,Object> mitHinweisen(TresorOrdner vault,Map<String,Object> antwort) {
        List<Map<String,Object>> neu=vault.alleHinweise();
        if(neu.isEmpty())return antwort;
        Map<String,Object> out=new LinkedHashMap<>(antwort);out.put("tresorHinweise",neu);return out;
    }
    /** Dateien ohne Eintrag in den Übergabefächern, in denen von dieser App schon ein unlesbarer Stand beiseiteliegt. */
    private static List<Map<String,Object>> ohneEintrag(TresorOrdner vault)throws IOException {
        List<Map<String,Object>> out=new ArrayList<>();
        for(String ziel:ZIELE) {
            Fach fach=Uebergaben.eingang(ziel);
            if(!vault.fachBekannt(fach.slug)||!vault.hatBeiseite(fach.slug))continue;
            for(Map<String,Object> m:vault.ohneEintrag(fach.slug)){Map<String,Object> n=new LinkedHashMap<>(m);n.put("ziel",ziel);n.put("ordner",fach.ordner);out.add(n);}
        }
        return out;
    }
    private static final List<String> ZIELE=Arrays.asList(Fach.FAMILIENAKTE_APP,Fach.PRIVATE_BRAIN_APP,Fach.BOOKLEDGER_APP);
    private static Map<String,Object> ausfuehren(TresorOrdner vault,Map<String,Object> args) throws IOException {
        Uebergaben transfers=new Uebergaben(vault);
        switch(Json.text(args,"aktion")) {
            case "eingang": return result("items",transfers.offen());
            case "lesen": {
                String entry=Json.text(args,"entryId");
                Map<String,Object> contract=transfers.beschreibung(entry);
                byte[] bytes=transfers.lesen(entry);
                try {
                    if(bytes.length==0)throw new IOException("TRESOR_UEBERGABE_VERTRAG");
                    return result("entryId",entry,"vertrag",contract,"dataBase64",Base64.getEncoder().encodeToString(bytes));
                } finally {Arrays.fill(bytes,(byte)0);}
            }
            case "quittieren":
                transfers.quittieren(Json.text(args,"entryId"),Json.text(args,"sha256"),ja(args.get("schonDa")));
                return result("stand","im-eingang");
            case "quittierenAlle": return quittierenAlle(transfers,args);
            case "stand": return empfang(new LinkedHashMap<>(),transfers.quittung(Json.text(args,"ziel"),Json.text(args,"entryId")));
            case "ohneEintrag": return result("items",ohneEintrag(vault));
            case "senden": return senden(vault,transfers,args);
            case "sendenAlle": return sendenAlle(vault,transfers,args);
            default: throw new IOException("TRESOR_UEBERGABE_VERTRAG");
        }
    }
    private static Map<String,Object> result(Object... values) {
        Map<String,Object> out=new LinkedHashMap<>();
        for(int i=0;i<values.length;i+=2)out.put((String)values[i],values[i+1]);
        return out;
    }
    private static Boolean ja(Object wert){return wert instanceof Boolean?(Boolean)wert:null;}
    /** {@code quittung} null: noch nicht übernommen. */
    private static Map<String,Object> empfang(Map<String,Object> out,Map<String,Object> quittung) {
        out.put("bestaetigt",quittung!=null);
        if(quittung!=null&&quittung.get("schonDa") instanceof Boolean)out.put("schonDa",quittung.get("schonDa"));
        return out;
    }
    /** Prüft die Angaben eines Briefs; die Bytes erst, wenn er beim Schreiben dran ist. */
    private static Uebergaben.Brief brief(TresorOrdner vault,Map<String,Object> args,String ziel)throws IOException {
        Object raw=args.get("vertrag");
        if(!(raw instanceof Map))throw new IOException("TRESOR_UEBERGABE_VERTRAG");
        Map<String,Object> m=Json.objekt(Json.schreiben(raw));
        String target=Json.text(m,"ziel"),hash=Json.text(m,"sha256"),data=Json.text(args,"dataBase64");
        long size=Json.zahl(m,"groesse");
        if(!Uebergaben.VERTRAG.equals(Json.text(m,"vertrag"))||!vault.app().equals(Json.text(m,"quelle"))||
            !ZIELE.contains(target)||ziel!=null&&!ziel.equals(target))
            throw new IOException("TRESOR_UEBERGABE_VERTRAG");
        if(size<=0||size>Uebergaben.MAX_BYTES||data.length()>((Uebergaben.MAX_BYTES+2L)/3)*4)
            throw new IOException("TRESOR_UEBERGABE_ZU_GROSS");
        String name=Json.text(m,"name"),mime=Json.text(m,"mime");
        boolean pdf=mime.equals("application/pdf")||name.toLowerCase(Locale.ROOT).endsWith(".pdf");
        if(target.equals(Fach.BOOKLEDGER_APP)&&!pdf&&!mime.startsWith("image/")&&!name.toLowerCase(Locale.ROOT).endsWith(".eml"))
            throw new IOException("TRESOR_UEBERGABE_TYP");
        return new Uebergaben.Brief(Json.text(m,"id"),Json.text(m,"dokumentId"),Json.textOder(m,"bezug",""),name,mime,()->{
            byte[] bytes;
            try {bytes=Base64.getDecoder().decode(data);}catch(IllegalArgumentException invalid){throw new IOException("TRESOR_UEBERGABE_VERTRAG");}
            if(bytes.length!=size||!sha(bytes).equals(hash)){Arrays.fill(bytes,(byte)0);throw new IOException("TRESOR_UEBERGABE_PRUEFSUMME");}
            return new ByteArrayInputStream(bytes){@Override public void close(){Arrays.fill(buf,(byte)0);}};
        });
    }
    private static Map<String,Object> senden(TresorOrdner vault,Uebergaben transfers,Map<String,Object> args)throws IOException {
        Uebergaben.Brief b=brief(vault,args,null);
        Map<String,Object> m=Json.objekt(Json.schreiben(args.get("vertrag")));
        Eintrag result=transfers.senden(Json.text(m,"ziel"),b);
        if(result.groesse!=Json.zahl(m,"groesse")||!result.sha256.equals(Json.text(m,"sha256")))throw new IOException("TRESOR_UEBERGABE_PRUEFSUMME");
        return result.alsMap();
    }
    /** Ein Päckchen der Oberfläche (höchstens so viel, wie durch die Windows-Leitung passt). Antwort je Brief, in derselben Reihenfolge. */
    private static Map<String,Object> sendenAlle(TresorOrdner vault,Uebergaben transfers,Map<String,Object> args)throws IOException {
        String ziel=Json.text(args,"ziel");Object raw=args.get("briefe");
        if(!ZIELE.contains(ziel)||!(raw instanceof List)||((List<?>)raw).isEmpty()||((List<?>)raw).size()>500)throw new IOException("TRESOR_UEBERGABE_VERTRAG");
        List<Map<String,Object>> out=new ArrayList<>(),wer=new ArrayList<>();List<Uebergaben.Brief> briefe=new ArrayList<>();
        for(Object x:(List<?>)raw) {
            Map<String,Object> item=new LinkedHashMap<>();out.add(item);
            try {
                if(!(x instanceof Map))throw new IOException("TRESOR_UEBERGABE_VERTRAG");
                Map<String,Object> einer=new LinkedHashMap<>();for(Map.Entry<?,?> e:((Map<?,?>)x).entrySet())einer.put(String.valueOf(e.getKey()),e.getValue());
                briefe.add(brief(vault,einer,ziel));wer.add(item);
            } catch(IOException falsch){item.put("stand",Uebergaben.FEHLER);item.put("grund",falsch.getMessage());}
        }
        List<Map<String,Object>> antwort=transfers.sendenAlle(ziel,briefe,null);
        Map<String,Eintrag> eintraege=new HashMap<>();
        // Was eingetragen ist, wird aus dem Verzeichnis gelesen, nicht aus der Anfrage. Geht das nicht, fehlt es in der Antwort: dann gilt nichts als gesendet.
        try {for(Eintrag e:vault.verzeichnis(Uebergaben.eingang(ziel).slug))if(vault.app().equals(e.schreiber))eintraege.put(e.id,e);}catch(IOException unlesbar){eintraege.clear();}
        for(int i=0;i<antwort.size();i++) {
            Map<String,Object> a=antwort.get(i),item=wer.get(i);item.put("stand",a.get("stand"));if(a.containsKey("grund"))item.put("grund",a.get("grund"));
            Eintrag e=eintraege.get(a.get("entryId"));if(e==null)continue;
            item.put("eintrag",e.alsMap());
            if(Uebergaben.SCHON_DA.equals(a.get("stand")))try {empfang(item,transfers.quittung(ziel,e.id));}catch(IOException spaeter){/* „Empfang prüfen“ holt es nach */}
        }
        return result("items",out);
    }
    private static Map<String,Object> quittierenAlle(Uebergaben transfers,Map<String,Object> args)throws IOException {
        Object raw=args.get("quittungen");
        if(!(raw instanceof List)||((List<?>)raw).isEmpty()||((List<?>)raw).size()>500)throw new IOException("TRESOR_UEBERGABE_VERTRAG");
        List<Uebergaben.Quittung> liste=new ArrayList<>();
        for(Object x:(List<?>)raw) {
            if(!(x instanceof Map))throw new IOException("TRESOR_UEBERGABE_VERTRAG");
            Map<?,?> m=(Map<?,?>)x;Object id=m.get("entryId"),summe=m.get("sha256");
            if(!(id instanceof String)||!(summe instanceof String))throw new IOException("TRESOR_UEBERGABE_VERTRAG");
            liste.add(new Uebergaben.Quittung((String)id,(String)summe,ja(m.get("schonDa"))));
        }
        List<Map<String,Object>> out=new ArrayList<>();
        for(Map<String,Object> a:transfers.quittierenAlle(liste,null)) {
            Map<String,Object> item=result("entryId",a.get("id"),"stand",a.get("stand"));if(a.containsKey("grund"))item.put("grund",a.get("grund"));out.add(item);
        }
        return result("items",out);
    }
    public static String sha(byte[] bytes)throws IOException {
        try {
            byte[] hash=MessageDigest.getInstance("SHA-256").digest(bytes);char[] hex=new char[hash.length*2];
            for(int i=0;i<hash.length;i++){int b=hash[i]&255;hex[2*i]="0123456789abcdef".charAt(b>>>4);hex[2*i+1]="0123456789abcdef".charAt(b&15);}
            return new String(hex);
        }
        catch(java.security.NoSuchAlgorithmException impossible){throw new IOException(impossible);}
    }
}
