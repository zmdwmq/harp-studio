use aes_gcm::aead::{Aead, KeyInit};
use aes_gcm::{Aes256Gcm, Nonce};
use sha2::{Digest, Sha256};

use crate::license::{require_pro, EMBEDDED_PUBLIC_KEY_B64};

const VAULT_MAGIC: &[u8; 4] = b"HSV1";
const NONCE_LEN: usize = 12;

static ENCRYPTED_PRO_VAULT: &[u8] = include_bytes!("../assets/pro_vault.bin");

fn derive_vault_key() -> [u8; 32] {
    let mut hasher = Sha256::new();
    hasher.update(b"HarpStudio-Pro-Vault-v1:");
    hasher.update(EMBEDDED_PUBLIC_KEY_B64.as_bytes());
    let digest = hasher.finalize();
    let mut key = [0u8; 32];
    key.copy_from_slice(&digest[..32]);
    key
}

pub fn encrypt_vault_bytes(plaintext: &[u8], nonce_bytes: &[u8; NONCE_LEN]) -> Result<Vec<u8>, String> {
    let key_bytes = derive_vault_key();
    let cipher = Aes256Gcm::new_from_slice(&key_bytes)
        .map_err(|e| format!("Failed to initialize AES-256-GCM cipher: {e}"))?;
    let nonce = Nonce::from_slice(nonce_bytes);
    let ciphertext = cipher
        .encrypt(nonce, plaintext)
        .map_err(|e| format!("Failed to encrypt Pro vault: {e}"))?;

    let mut out = Vec::with_capacity(VAULT_MAGIC.len() + NONCE_LEN + ciphertext.len());
    out.extend_from_slice(VAULT_MAGIC);
    out.extend_from_slice(nonce_bytes);
    out.extend_from_slice(&ciphertext);
    Ok(out)
}

pub fn decrypt_vault_bytes(blob: &[u8]) -> Result<Vec<u8>, String> {
    if blob.len() < VAULT_MAGIC.len() + NONCE_LEN + 16 {
        return Err("Encrypted Pro vault is truncated".to_string());
    }
    if &blob[..VAULT_MAGIC.len()] != VAULT_MAGIC {
        return Err("Invalid Pro vault magic header".to_string());
    }
    let nonce_start = VAULT_MAGIC.len();
    let ct_start = nonce_start + NONCE_LEN;
    let nonce = Nonce::from_slice(&blob[nonce_start..ct_start]);
    let key_bytes = derive_vault_key();
    let cipher = Aes256Gcm::new_from_slice(&key_bytes)
        .map_err(|e| format!("Failed to initialize AES-256-GCM cipher: {e}"))?;
    cipher
        .decrypt(nonce, &blob[ct_start..])
        .map_err(|_| "Failed to decrypt Pro vault (integrity check failed)".to_string())
}

#[tauri::command]
pub fn pro_unlock_vault(app: tauri::AppHandle) -> Result<serde_json::Value, String> {
    require_pro(&app)?;
    let plaintext = decrypt_vault_bytes(ENCRYPTED_PRO_VAULT)?;
    serde_json::from_slice(&plaintext)
        .map_err(|e| format!("Corrupted Pro vault JSON payload: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn vault_encrypt_decrypt_roundtrip_and_tamper_rejection() {
        let sample = br#"{"version":1,"unlockedTiers":["intermediate","advanced","blues_cross_harp"]}"#;
        let nonce = [7u8; NONCE_LEN];
        let mut encrypted = encrypt_vault_bytes(sample, &nonce).expect("encrypt");
        let decrypted = decrypt_vault_bytes(&encrypted).expect("decrypt");
        assert_eq!(decrypted, sample);

        // Tamper with ciphertext
        let last = encrypted.len() - 1;
        encrypted[last] ^= 0xFF;
        assert!(decrypt_vault_bytes(&encrypted).is_err());
    }

    #[test]
    fn embedded_pro_vault_decrypts_cleanly() {
        let plaintext = decrypt_vault_bytes(ENCRYPTED_PRO_VAULT).expect("embedded vault decrypts");
        let parsed: serde_json::Value =
            serde_json::from_slice(&plaintext).expect("embedded vault is valid JSON");
        assert_eq!(parsed.get("version").and_then(|v| v.as_u64()), Some(1));
    }
}
