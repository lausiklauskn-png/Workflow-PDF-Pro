package de.familyprojekt.tresor;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * Warum lässt sich ein Stand des Inhaltsverzeichnisses nicht öffnen? „abgeschnitten“: das Ende fehlt, z. B. weil die App beim
 * Schreiben endete. „veraendert“: die Datei ist vollständig, ihr Inhalt stimmt aber nicht mehr (oder sie gehört nicht hierher).
 * Nur eine Auskunft für die Meldung; gelesen wird so eine Datei nie. Sind nur die letzten Zeichen oder der
 * Anfang des letzten Stücks verändert, sieht das wie abgeschnitten aus.
 */
final class StandBefund {
    static final String ABGESCHNITTEN = "abgeschnitten", VERAENDERT = "veraendert";
    private StandBefund() { }

    static String art(byte[] datei, byte[] schluessel, String logisch) {
        int voll = VaultCrypto.CHUNK + VaultCrypto.OVERHEAD, ende = datei.length;
        while (ende > 0 && datei[ende - 1] == 0) ende--; // nach Stromausfall steht der nicht geschriebene Rest oft als Nullen da
        if (ende <= VaultCrypto.HEADER) return ABGESCHNITTEN;
        byte[] kopf = Arrays.copyOf(datei, VaultCrypto.HEADER), k;
        try { k = VaultCrypto.open(schluessel, kopf, 9, VaultCrypto.HEADER - 9, ("pbv1-key|" + logisch).getBytes(StandardCharsets.UTF_8)); }
        catch (GeneralSecurityException e) { return VERAENDERT; }
        try {
            if (datei.length - ende >= VaultCrypto.TAG) return ABGESCHNITTEN;
            int stelle = VaultCrypto.HEADER;
            for (long i = 0; datei.length - stelle > voll; i++, stelle += voll) {
                try { VaultCrypto.open(k, datei, stelle, voll, aad(kopf, logisch, i)); }
                catch (GeneralSecurityException e) { return ende < stelle + voll ? ABGESCHNITTEN : VERAENDERT; }
            }
            int rest = datei.length - stelle;
            if (rest <= VaultCrypto.OVERHEAD) return ABGESCHNITTEN;
            // Das letzte Stück ohne Prüfung entschlüsseln: Ein vollständiges Verzeichnis endet vor dem Siegel auf „]}“.
            Cipher c = Cipher.getInstance("AES/CTR/NoPadding");
            byte[] iv = ByteBuffer.allocate(16).put(datei, stelle, VaultCrypto.NONCE).putInt(2).array();
            c.init(Cipher.DECRYPT_MODE, new SecretKeySpec(k, "AES"), new IvParameterSpec(iv));
            byte[] klar = c.doFinal(datei, stelle + VaultCrypto.NONCE, rest - VaultCrypto.OVERHEAD);
            boolean fertig = klar.length >= 2 && klar[klar.length - 2] == ']' && klar[klar.length - 1] == '}';
            Arrays.fill(klar, (byte) 0);
            return fertig ? VERAENDERT : ABGESCHNITTEN;
        } catch (GeneralSecurityException e) { return VERAENDERT; }
        finally { Arrays.fill(k, (byte) 0); }
    }

    private static byte[] aad(byte[] kopf, String logisch, long nr) {
        byte[] name = logisch.getBytes(StandardCharsets.UTF_8);
        return ByteBuffer.allocate(kopf.length + name.length + 10).put(kopf).put(name).put((byte) 0).putLong(nr).put((byte) 0).array();
    }
}
