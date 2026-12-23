//! Lesbare Reste im Cache (WPP-B5, 23.12.2026): Übergaben fürs Teilen, Drucken und Speichern nach einem Tag, abgebrochene Schreibdateien beim Start.
use base64::Engine;
use std::fs;
use std::time::{Duration, SystemTime};
use wfp_core::transfers::{Transfers, TAG};

fn uebergabe(t: &mut Transfers, name: &str, fertig: bool) -> String {
    let id = t.begin(Some(name), Some("application/pdf")).unwrap();
    t.append(Some(&id), Some(&serde_json::json!(0)), &base64::engine::general_purpose::STANDARD.encode(b"%PDF")).unwrap();
    if fertig {
        t.finish(Some(&id), Some(&serde_json::json!(4))).unwrap();
    }
    id
}

#[test]
fn uebergaben_gehen_nach_einem_tag_laufende_bleiben() {
    let root = std::env::temp_dir().join(format!("wfp-reste-{}", uuid::Uuid::new_v4()));
    let mut t = Transfers::new(&root);
    let fertig = uebergabe(&mut t, "Brief.pdf", true);
    let laeuft = uebergabe(&mut t, "Halb.pdf", false);
    let datei = t.finished(Some(&fertig)).unwrap().file.clone();
    assert_eq!(t.aufraeumen(SystemTime::now()), 0, "frisch geteilt: die andere App liest vielleicht noch");
    assert_eq!(t.aufraeumen(SystemTime::now() + TAG - Duration::from_secs(60)), 0);
    assert!(datei.exists());
    assert_eq!(t.aufraeumen(SystemTime::now() + TAG + Duration::from_secs(60)), 1);
    assert!(!datei.exists() && !datei.parent().unwrap().exists());
    assert!(t.finished(Some(&fertig)).is_err());
    t.append(Some(&laeuft), Some(&serde_json::json!(4)), "").expect("laufende Übergabe geht weiter");
    // Neustart: alles weg
    Transfers::new(&root);
    assert!(!root.join("workflow-exports").exists());
}

#[test]
fn abgebrochene_schreibdateien_gehen_beim_start() {
    let root = std::env::temp_dir().join(format!("wfp-reste-{}", uuid::Uuid::new_v4()));
    let ordner = root.join("workflow-vault-pending");
    fs::create_dir_all(&ordner).unwrap();
    fs::write(ordner.join("record-alt.tmp"), b"lesbar").unwrap();
    fs::write(root.join("anderes.txt"), b"bleibt").unwrap();
    wfp_core::vault::schreib_reste_entfernen(&root);
    assert!(!ordner.exists());
    assert!(root.join("anderes.txt").exists());
    wfp_core::vault::schreib_reste_entfernen(&root);
}
