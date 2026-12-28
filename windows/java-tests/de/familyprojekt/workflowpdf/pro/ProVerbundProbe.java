package de.familyprojekt.workflowpdf.pro;

import de.familyprojekt.tresor.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;

/** Wirkliche verschlüsselte Dateien und frische Engine-Instanzen. Host-Dialog/DPAPI hier
 * ausdrücklich gestellt; deren Windows-Nachweis folgt in der installierten WebView2-App. */
public final class ProVerbundProbe {
    public static final String PASSWORD="Erfundene Pro-Probe ä 2026";
    public static final byte[] BYTES="Erfundener Pro-Verbund-Brief 2026\n".getBytes(StandardCharsets.UTF_8);
    private static int checks;
    static void check(boolean ok,String title){if(!ok)throw new AssertionError(title);checks++;System.out.println("PASS "+title);}
    interface Work{void run()throws Exception;}
    static void rejects(String code,Work work)throws Exception {
        try{work.run();throw new AssertionError("accepted "+code);}catch(IOException expected){check(code.equals(expected.getMessage()),"reject "+code);}
    }
    static Map<String,Object> m(Object... values){Map<String,Object> out=new LinkedHashMap<>();for(int i=0;i<values.length;i+=2)out.put((String)values[i],values[i+1]);return out;}
    static class Fixture implements ProTresorEngine.Host {
        Path folder;boolean remember=true,cancel;int passwords,halbGemeldet;String firstPassword;
        final Map<String,String> protectedKeys=new HashMap<>();
        Fixture(Path folder){this.folder=folder;}
        public Map<String,Object> call(String method,Map<String,Object> args)throws IOException {
            switch(method){
                case "folder": return cancel?m("cancelled",true):m("path",folder.toString());
                case "password": passwords++;return m("password",passwords==1&&firstPassword!=null?firstPassword:PASSWORD,"remember",remember);
                case "passwordResult": if(Boolean.TRUE.equals(args.get("halberPlatz")))halbGemeldet++;return m();
                case "protect": {
                    String token=UUID.randomUUID().toString();protectedKeys.put(token,args.get("binding")+":"+args.get("data"));return m("data",token);
                }
                case "unprotect": {
                    String value=protectedKeys.get(args.get("data")),prefix=args.get("binding")+":";
                    if(value==null||!value.startsWith(prefix))throw new IOException("TRESOR_GESPERRT");return m("data",value.substring(prefix.length()));
                }
                default: throw new IOException("TRESOR_ENGINE_HOST");
            }
        }
    }
    static Map<String,Object> request(String id,String action,Object... extra) {
        Map<String,Object> out=m("aktion",action,"vaultId",id);out.putAll(m(extra));return out;
    }
    private static String staende(Map<String,Object> antwort) {
        StringBuilder out=new StringBuilder();for(Object x:(List<?>)antwort.get("items"))out.append(((String)((Map<?,?>)x).get("stand")).charAt(0));return out.toString();
    }
    private static Object feld(Map<String,Object> antwort,int i,String name){return ((Map<?,?>)((List<?>)antwort.get("items")).get(i)).get(name);}
    /** Mehrere Briefe in einem Aufruf: je Brief der richtige Stand, alles in einem Verzeichnis-Stand, Quittungen in beide Richtungen. */
    @SuppressWarnings("unchecked") private static void sammeln(ProTresorEngine engine,String id,Uebergaben family,Map<String,Object> vorlage)throws Exception {
        String daten=Base64.getEncoder().encodeToString(BYTES);List<Object> briefe=new ArrayList<>();
        for(int i=0;i<6;i++){Map<String,Object> v=new LinkedHashMap<>(vorlage);v.put("id","sammel-"+i);briefe.add(m("vertrag",v,"dataBase64",daten));}
        ((Map<String,Object>)((Map<?,?>)briefe.get(1)).get("vertrag")).put("sha256","0".repeat(64));
        ((Map<String,Object>)((Map<?,?>)briefe.get(2)).get("vertrag")).put("ziel",Fach.PRIVATE_BRAIN_APP);
        briefe.set(4,"kein Brief");
        Map<String,Object> send=request(id,"sendenAlle","ziel",Fach.FAMILIENAKTE_APP,"briefe",briefe),r=engine.call("tresorUebergabe",send);
        check("gffgfg".equals(staende(r)),"batch reports every letter on its own "+staende(r));
        check("TRESOR_UEBERGABE_PRUEFSUMME".equals(feld(r,1,"grund"))&&"TRESOR_UEBERGABE_VERTRAG".equals(feld(r,2,"grund"))&&"TRESOR_UEBERGABE_VERTRAG".equals(feld(r,4,"grund")),"batch names the reason per letter");
        Map<?,?> e0=(Map<?,?>)feld(r,0,"eintrag"),e3=(Map<?,?>)feld(r,3,"eintrag");String a=(String)e0.get("id"),b=(String)e3.get("id");
        check(feld(r,1,"eintrag")==null&&Arrays.equals(BYTES,family.lesen(a))&&((String)e3.get("verweis")).startsWith("Uebergaben/sammel-3/"),"batch entries come from the vault");
        family.quittieren(a,ProVerbund.sha(BYTES),true);family.quittieren(b,ProVerbund.sha(BYTES),false);
        r=engine.call("tresorUebergabe",send);
        check("sffsfs".equals(staende(r))&&Boolean.TRUE.equals(feld(r,0,"bestaetigt"))&&Boolean.TRUE.equals(feld(r,0,"schonDa"))&&Boolean.FALSE.equals(feld(r,3,"schonDa"))&&Boolean.FALSE.equals(feld(r,5,"bestaetigt")),"repeated batch sends nothing twice and carries receipts");
        Map<String,Object> stand=engine.call("tresorUebergabe",request(id,"stand","ziel",Fach.FAMILIENAKTE_APP,"entryId",a));
        check(Boolean.TRUE.equals(stand.get("bestaetigt"))&&Boolean.TRUE.equals(stand.get("schonDa")),"status carries already-there");
        Eintrag x=family.senden(Fach.WORKFLOW_PDF_APP,"sammel-x","doc-x","","x.txt","text/plain",new ByteArrayInputStream(BYTES)),y=family.senden(Fach.WORKFLOW_PDF_APP,"sammel-y","doc-y","","y.txt","text/plain",new ByteArrayInputStream(BYTES));
        r=engine.call("tresorUebergabe",request(id,"quittierenAlle","quittungen",List.of(m("entryId",x.id,"sha256",x.sha256,"schonDa",false),m("entryId","fehlt","sha256",x.sha256),m("entryId",y.id,"sha256","0".repeat(64)))));
        check("qff".equals(staende(r))&&x.id.equals(feld(r,0,"entryId"))&&"TRESOR_UEBERGABE_PRUEFSUMME".equals(feld(r,2,"grund")),"batch receipt per letter "+staende(r));
        check(Boolean.FALSE.equals(family.quittung(Fach.WORKFLOW_PDF_APP,x.id).get("schonDa"))&&family.quittung(Fach.WORKFLOW_PDF_APP,y.id)==null,"only valid receipts are written");
        engine.call("tresorUebergabe",request(id,"quittieren","entryId",y.id,"sha256",y.sha256,"schonDa",true));
        check(Boolean.TRUE.equals(family.quittung(Fach.WORKFLOW_PDF_APP,y.id).get("schonDa")),"single receipt carries already-there");
        rejects("TRESOR_UEBERGABE_VERTRAG",()->engine.call("tresorUebergabe",request(id,"sendenAlle","ziel","workflow-pdf-pro","briefe",briefe)));
        rejects("TRESOR_UEBERGABE_VERTRAG",()->engine.call("tresorUebergabe",request(id,"quittierenAlle","quittungen",List.of())));
    }
    public static void main(String[] args)throws Exception {
        if(args.length==3&&args[0].equals("ui-seed")){uiSeed(Path.of(args[1]),Path.of(args[2]));return;}
        if(args.length==3&&args[0].equals("ui-confirm")){uiConfirm(Path.of(args[1]),Path.of(args[2]));return;}
        if(args.length==2&&args[0].equals("seed")){seed(Path.of(args[1]));return;}
        if(args.length==2&&args[0].equals("confirm")){confirm(Path.of(args[1]));return;}
        Path root=Files.createTempDirectory("wfp-common-probe-");
        try {
            Path folder=Files.createDirectory(root.resolve("Gemeinsamer Tresor Ж")),config=root.resolve("state/connection.json");
            Fixture host=new Fixture(folder);host.firstPassword="falsches Kennwort";
            try(TresorOrdner family=TresorOrdner.anlegen(new DateiAblage(folder.toFile()),Fach.FAMILIENAKTE_APP,PASSWORD)) {
                String id=family.id();Uebergaben sender=new Uebergaben(family);
                Eintrag sent=sender.senden(Fach.WORKFLOW_PDF_APP,"family-17","doc-17","","Probe.txt","text/plain",new ByteArrayInputStream(BYTES));
                Map<String,Object> read=request(id,"lesen","entryId",sent.id);
                try(ProTresorEngine engine=new ProTresorEngine(config,host)) {
                    check(Boolean.FALSE.equals(engine.call("tresorZustand",m()).get("gewaehlt"))&&!Files.exists(config),"status creates no connection");
                    Map<String,Object> state=engine.call("tresorVerbinden",m());
                    check(host.halbGemeldet==0,"wrong password alone names no half slot");
                    check(Boolean.TRUE.equals(state.get("offen"))&&Boolean.FALSE.equals(state.get("eingezogen")),"connect without own document vault");
                    check(host.passwords==2,"wrong password can retry");
                    check(!Files.readString(config).contains(PASSWORD),"configuration contains no password");
                    check(((List<?>)engine.call("tresorUebergabe",request(id,"eingang")).get("items")).size()==1,"canonical sender visible");
                    Map<String,Object> result=engine.call("tresorUebergabe",read);
                    check(Arrays.equals(BYTES,Base64.getDecoder().decode((String)result.get("dataBase64"))),"native read verifies original bytes");
                    check(!sender.bestaetigt(Fach.WORKFLOW_PDF_APP,sent.id),"read is not acceptance");
                    rejects("TRESOR_UEBERGABE_FREMD",()->engine.call("tresorUebergabe",request("other-root","lesen","entryId",sent.id)));
                    rejects("TRESOR_UEBERGABE_PRUEFSUMME",()->engine.call("tresorUebergabe",request(id,"quittieren","entryId",sent.id,"sha256","0".repeat(64))));
                    check(!sender.bestaetigt(Fach.WORKFLOW_PDF_APP,sent.id),"invalid receipt never marks");
                    // Haken „Entsperrt lassen“ (Klaus 08.12.2026): aus vergisst nur, der Tresor bleibt offen; an merkt wieder ohne Passwort-Dialog.
                    Map<String,Object> kept=engine.call("tresorEntsperrtLassen",m("an",false));
                    check(Boolean.TRUE.equals(kept.get("offen"))&&Boolean.FALSE.equals(kept.get("gemerkt")),"untick keeps vault open and forgets device key");
                    kept=engine.call("tresorEntsperrtLassen",m("an",true));
                    check(Boolean.TRUE.equals(kept.get("offen"))&&Boolean.TRUE.equals(kept.get("gemerkt"))&&host.passwords==2,"tick remembers open vault without dialog");
                    engine.call("tresorSperren",m());check(Boolean.FALSE.equals(engine.call("tresorZustand",m()).get("offen")),"manual lock defeats remembered key");
                    rejects("TRESOR_GESPERRT",()->engine.call("tresorEntsperrtLassen",m("an",true)));
                    rejects("TRESOR_GESPERRT",()->engine.call("tresorUebergabe",read));
                }
                // Halb geschriebener Passwort-Platz einer anderen App: vertippt darf man neu versuchen, der Dialog nennt den Platz zusätzlich.
                Path half=folder.resolve("Tresorordner/kennwort-00000000-0000-0000-0000-000000000000.json");Files.writeString(half,"{\"format\":\"famil");
                Fixture second=new Fixture(folder);second.firstPassword="falsches Kennwort";
                try(ProTresorEngine other=new ProTresorEngine(root.resolve("state2/connection.json"),second)) {
                    boolean opened;try{opened=Boolean.TRUE.equals(other.call("tresorVerbinden",m()).get("offen"));}catch(IOException rejected){opened=false;}
                    check(opened&&second.passwords==2&&second.halbGemeldet==1,"half password slot allows retry and is named");
                }
                Files.delete(half);
                try(ProTresorEngine restarted=new ProTresorEngine(config,host)) {
                    check(Boolean.TRUE.equals(restarted.call("tresorZustand",m()).get("offen"))&&host.passwords==2,"fresh instance restores remembered key without dialog");
                    Map<String,Object> ack=request(id,"quittieren","entryId",sent.id,"sha256",sent.sha256);
                    restarted.call("tresorUebergabe",ack);restarted.call("tresorUebergabe",ack);
                    check(sender.bestaetigt(Fach.WORKFLOW_PDF_APP,sent.id),"explicit repeated receipt visible to sender");
                    check(family.verzeichnis(Fach.EINGANG_WORKFLOW_PDF.slug).size()==1,"receipt keeps source original");
                    Map<String,Object> contract=m("vertrag",Uebergaben.VERTRAG,"quelle",Fach.WORKFLOW_PDF_APP,"ziel",Fach.FAMILIENAKTE_APP,"id","workflow-back-17","dokumentId","workflow-doc-17","bezug","family-17","name","Antwort.txt","mime","text/plain","groesse",(long)BYTES.length,"sha256",sent.sha256);
                    Map<String,Object> send=request(id,"senden","vertrag",contract,"dataBase64",Base64.getEncoder().encodeToString(BYTES));
                    String back=(String)restarted.call("tresorUebergabe",send).get("id");
                    check(back.equals(restarted.call("tresorUebergabe",send).get("id")),"repeat sends stable entry");
                    check(Arrays.equals(BYTES,sender.lesen(back))&&"family-17".equals(sender.beschreibung(back).get("bezug")),"return preserves source reference and bytes");
                    Map<String,Object> status=request(id,"stand","ziel",Fach.FAMILIENAKTE_APP,"entryId",back);
                    check(Boolean.FALSE.equals(restarted.call("tresorUebergabe",status).get("bestaetigt")),"outbound delivery remains unconfirmed");
                    sender.quittieren(back,sent.sha256);check(Boolean.TRUE.equals(restarted.call("tresorUebergabe",status).get("bestaetigt")),"actual receiver mark confirms");
                    contract.put("sha256","0".repeat(64));rejects("TRESOR_UEBERGABE_PRUEFSUMME",()->restarted.call("tresorUebergabe",send));contract.put("sha256",sent.sha256);
                    contract.put("ziel",Fach.WORKFLOW_PDF_APP);rejects("TRESOR_UEBERGABE_VERTRAG",()->restarted.call("tresorUebergabe",send));contract.put("ziel",Fach.FAMILIENAKTE_APP);
                    contract.put("groesse",(long)Uebergaben.MAX_BYTES+1);rejects("TRESOR_UEBERGABE_ZU_GROSS",()->restarted.call("tresorUebergabe",send));contract.put("groesse",(long)BYTES.length);
                    contract.put("name","Andere Antwort.txt");rejects("TRESOR_UEBERGABE_KONFLIKT",()->restarted.call("tresorUebergabe",send));
                    contract.put("name","Antwort.txt");sammeln(restarted,id,sender,contract);
                    Path moved=root.resolve("removed");Files.move(folder,moved);
                    check(Boolean.FALSE.equals(restarted.call("tresorZustand",m()).get("erreichbar"))&&!Files.exists(folder),"removed storage is not replaced");
                    Files.createDirectory(folder);
                    try(TresorOrdner other=TresorOrdner.anlegen(new DateiAblage(folder.toFile()),Fach.FAMILIENAKTE_APP,PASSWORD)) {
                        rejects("TRESOR_FREMDE_KENNUNG",()->restarted.call("tresorUebergabe",read));
                        check(Boolean.FALSE.equals(restarted.call("tresorZustand",m()).get("offen")),"same path with foreign root stays locked");
                    }
                    delete(folder);Files.move(moved,folder);
                    restarted.call("tresorSperren",m("vergessen",true));
                }
                try(ProTresorEngine forgotten=new ProTresorEngine(config,host)) {
                    check(Boolean.FALSE.equals(forgotten.call("tresorZustand",m()).get("offen")),"forget persists across restart");
                    host.remember=false;forgotten.call("tresorVerbinden",m());
                    check(Boolean.FALSE.equals(forgotten.call("tresorZustand",m()).get("gemerkt")),"unchecked remember removes device key");
                }
                Files.writeString(config,"beschaedigte Konfiguration");
                try(ProTresorEngine corrupt=new ProTresorEngine(config,host)) {
                    check("TRESOR_ZUSTAND_BESCHAEDIGT".equals(corrupt.call("tresorZustand",m()).get("problem")),"corrupt config visible");
                    corrupt.call("tresorVerbinden",m());
                    try(var files=Files.list(config.getParent())){check(files.anyMatch(p->p.getFileName().toString().contains(".beschaedigt-")),"reconnect preserves corrupt config");}
                }
            }
            System.out.println("Pro-Verbund: "+checks+" checks passed");
        } finally {delete(root);}
    }
    public static void delete(Path p)throws IOException {if(!Files.exists(p))return;try(var files=Files.walk(p)){for(Path f:files.sorted(Comparator.reverseOrder()).toList())Files.delete(f);}}
    private static void seed(Path root)throws Exception {
        Files.createDirectories(root);
        try(TresorOrdner family=TresorOrdner.anlegen(new DateiAblage(root.toFile()),Fach.FAMILIENAKTE_APP,PASSWORD)) {
            Eintrag e=new Uebergaben(family).senden(Fach.WORKFLOW_PDF_APP,"windows-family-17","doc-17","","Probe.txt","text/plain",new ByteArrayInputStream(BYTES));
            System.out.println(Json.schreiben(m("vaultId",family.id(),"entryId",e.id,"sha256",e.sha256,"size",e.groesse)));
        }
    }
    private static void confirm(Path root)throws Exception {
        try(TresorOrdner family=TresorOrdner.oeffnen(new DateiAblage(root.toFile()),Fach.FAMILIENAKTE_APP,PASSWORD)) {
            Uebergaben inbox=new Uebergaben(family);List<Map<String,Object>> pending=inbox.offen();
            if(pending.size()!=1)throw new AssertionError("expected one returned document");
            String entry=(String)pending.get(0).get("entryId");
            if(!Arrays.equals(BYTES,inbox.lesen(entry)))throw new AssertionError("returned bytes changed");
            if(!"windows-family-17".equals(inbox.beschreibung(entry).get("bezug")))throw new AssertionError("source relation lost");
            inbox.quittieren(entry,ProVerbund.sha(BYTES));
            System.out.println(Json.schreiben(m("confirmed",true,"entryId",entry)));
        }
    }
    private static void uiSeed(Path root,Path file)throws Exception {
        try(TresorOrdner family=TresorOrdner.oeffnen(new DateiAblage(root.toFile()),Fach.FAMILIENAKTE_APP,PASSWORD)) {
            Eintrag e=new Uebergaben(family).senden(Fach.WORKFLOW_PDF_APP,"windows-family-ui","family-doc-ui","","Pro-Verbund UI.pdf","application/pdf",Files.newInputStream(file));
            System.out.println(Json.schreiben(m("vaultId",family.id(),"entryId",e.id,"sha256",e.sha256,"size",e.groesse)));
        }
    }
    private static void uiConfirm(Path root,Path output)throws Exception {
        try(TresorOrdner family=TresorOrdner.oeffnen(new DateiAblage(root.toFile()),Fach.FAMILIENAKTE_APP,PASSWORD)) {
            Uebergaben inbox=new Uebergaben(family);List<Map<String,Object>> pending=inbox.offen();
            if(pending.size()!=1)throw new AssertionError("expected one ordinary Workflow output");
            String entry=(String)pending.get(0).get("entryId");Map<String,Object> contract=inbox.beschreibung(entry);
            if(!"windows-family-ui".equals(contract.get("bezug"))||!"family-doc-ui".equals(contract.get("dokumentId")))throw new AssertionError("ordinary output source lost");
            byte[] bytes=inbox.lesen(entry);Files.write(output,bytes);
            if(!Arrays.equals(bytes,Files.readAllBytes(output)))throw new AssertionError("fixture output not persisted");
            inbox.quittieren(entry,ProVerbund.sha(bytes));
            boolean accepted=false;
            for(Eintrag e:family.eigenesVerzeichnis(Fach.EINGANG_WORKFLOW_PDF.slug))
                if(e.verweis.startsWith("Uebergaben/windows-family-ui/"))accepted=inbox.bestaetigt(Fach.WORKFLOW_PDF_APP,e.id);
            System.out.println(Json.schreiben(m("confirmed",true,"workflowAccepted",accepted,"entryId",entry,"sha256",ProVerbund.sha(bytes))));
        }
    }
}
