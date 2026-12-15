use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use ed25519_dalek::{Signature, Verifier, VerifyingKey};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fs;
use std::path::PathBuf;
use tauri::Manager;

/// Ed25519 verifying key (32 bytes, URL-safe base64 without padding).
/// Generated via `cargo run --bin hs_keygen -- init`.
pub const EMBEDDED_PUBLIC_KEY_B64: &str = "hPnQ-BI3z535QInwZKzk_efTBee8DxIfOWTFUNOK9h0";

pub const LICENSE_PREFIX: &str = "HSPRO1";
pub const PRODUCT_ID: &str = "harpstudio-pro";
const LICENSE_FILE_NAME: &str = "license.hslic";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct LicensePayload {
    pub v: u8,
    pub product: String,
    pub req: String,
    pub issued_at: u64,
    #[serde(default)]
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LicenseStatus {
    pub is_pro: bool,
    pub request_code: String,
    pub note: Option<String>,
    pub issued_at: Option<u64>,
    pub error: Option<String>,
}

#[derive(Debug, Deserialize)]
struct LicenseFileWrapper {
    license: String,
}

/// Normalize a request code into `HSREQ-XXXX-XXXX-XXXX` (12 uppercase hex chars).
pub fn normalize_request_code(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim().to_ascii_uppercase();
    let body = trimmed.strip_prefix("HSREQ").unwrap_or(&trimmed);
    let hex_only: String = body.chars().filter(|c| c.is_ascii_hexdigit()).collect();
    if hex_only.len() != 12 {
        return Err("Invalid request code format (expected HSREQ-XXXX-XXXX-XXXX)".to_string());
    }
    Ok(format!(
        "HSREQ-{}-{}-{}",
        &hex_only[0..4],
        &hex_only[4..8],
        &hex_only[8..12]
    ))
}

/// Extract raw `HSPRO1.<payload>.<sig>` token from pasted text or `.hslic` JSON/text file.
pub fn extract_license_token(input: &str) -> Result<String, String> {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return Err("License content is empty".to_string());
    }
    if trimmed.starts_with('{') {
        let parsed: LicenseFileWrapper = serde_json::from_str(trimmed)
            .map_err(|_| "Invalid .hslic JSON format".to_string())?;
        return extract_license_token(&parsed.license);
    }
    for line in trimmed.lines() {
        let candidate = line.trim();
        if candidate.starts_with("HSPRO1.") {
            return Ok(candidate.to_string());
        }
    }
    if trimmed.starts_with("HSPRO1.") {
        return Ok(trimmed.to_string());
    }
    Err("Invalid license token format (expected HSPRO1...)".to_string())
}

pub fn decode_verifying_key(b64: &str) -> Result<VerifyingKey, String> {
    let bytes = URL_SAFE_NO_PAD
        .decode(b64.trim())
        .map_err(|_| "Embedded public key is invalid base64".to_string())?;
    let arr: [u8; 32] = bytes
        .try_into()
        .map_err(|_| "Embedded public key must be 32 bytes".to_string())?;
    VerifyingKey::from_bytes(&arr).map_err(|_| "Invalid Ed25519 verifying key".to_string())
}

pub fn verify_license_with_pubkey(
    input: &str,
    expected_request_code: &str,
    verifying_key: &VerifyingKey,
) -> Result<LicensePayload, String> {
    let token = extract_license_token(input)?;
    let mut parts = token.split('.');
    let prefix = parts.next().unwrap_or("");
    let payload_b64 = parts.next().unwrap_or("");
    let sig_b64 = parts.next().unwrap_or("");
    if parts.next().is_some()
        || prefix != LICENSE_PREFIX
        || payload_b64.is_empty()
        || sig_b64.is_empty()
    {
        return Err("Malformed license token structure".to_string());
    }

    let sig_bytes = URL_SAFE_NO_PAD
        .decode(sig_b64)
        .map_err(|_| "Invalid license signature encoding".to_string())?;
    let sig_arr: [u8; 64] = sig_bytes
        .try_into()
        .map_err(|_| "Invalid license signature length".to_string())?;
    let signature = Signature::from_bytes(&sig_arr);

    verifying_key
        .verify(payload_b64.as_bytes(), &signature)
        .map_err(|_| "License signature verification failed".to_string())?;

    let payload_bytes = URL_SAFE_NO_PAD
        .decode(payload_b64)
        .map_err(|_| "Invalid license payload encoding".to_string())?;
    let payload: LicensePayload = serde_json::from_slice(&payload_bytes)
        .map_err(|_| "Invalid license payload JSON".to_string())?;

    if payload.v != 1 || payload.product != PRODUCT_ID {
        return Err("License does not match HarpStudio Pro".to_string());
    }

    let expected_norm = normalize_request_code(expected_request_code)?;
    let payload_norm = normalize_request_code(&payload.req)?;
    if payload_norm != expected_norm {
        return Err("License is bound to a different machine request code".to_string());
    }

    Ok(payload)
}

pub fn encode_license_token_parts(
    payload: &LicensePayload,
    sig_bytes: &[u8; 64],
) -> Result<(String, String), String> {
    let json_bytes =
        serde_json::to_vec(payload).map_err(|e| format!("Failed to serialize payload: {e}"))?;
    let payload_b64 = URL_SAFE_NO_PAD.encode(&json_bytes);
    let sig_b64 = URL_SAFE_NO_PAD.encode(sig_bytes);
    Ok((payload_b64, sig_b64))
}

#[cfg(target_os = "windows")]
fn read_windows_machine_guid() -> Option<String> {
    use windows::core::PCWSTR;
    use windows::Win32::Foundation::ERROR_SUCCESS;
    use windows::Win32::System::Registry::{
        RegCloseKey, RegOpenKeyExW, RegQueryValueExW, HKEY, HKEY_LOCAL_MACHINE, KEY_READ,
        KEY_WOW64_64KEY, REG_SZ, REG_VALUE_TYPE,
    };

    let subkey: Vec<u16> = "SOFTWARE\\Microsoft\\Cryptography\0"
        .encode_utf16()
        .collect();
    let value_name: Vec<u16> = "MachineGuid\0".encode_utf16().collect();
    let mut hkey = HKEY::default();

    let open_err = unsafe {
        RegOpenKeyExW(
            HKEY_LOCAL_MACHINE,
            PCWSTR(subkey.as_ptr()),
            0,
            KEY_READ | KEY_WOW64_64KEY,
            &mut hkey,
        )
    };
    if open_err != ERROR_SUCCESS {
        return None;
    }

    let mut reg_type = REG_VALUE_TYPE::default();
    let mut buf = [0u16; 128];
    let mut byte_len = (buf.len() * std::mem::size_of::<u16>()) as u32;
    let query_err = unsafe {
        RegQueryValueExW(
            hkey,
            PCWSTR(value_name.as_ptr()),
            None,
            Some(&mut reg_type),
            Some(buf.as_mut_ptr() as *mut u8),
            Some(&mut byte_len),
        )
    };
    unsafe {
        let _ = RegCloseKey(hkey);
    }

    if query_err != ERROR_SUCCESS || reg_type != REG_SZ {
        return None;
    }
    let u16_len = (byte_len as usize) / 2;
    let slice = &buf[..u16_len.min(buf.len())];
    let end = slice.iter().position(|&c| c == 0).unwrap_or(slice.len());
    let val = String::from_utf16_lossy(&slice[..end]).trim().to_string();
    if val.is_empty() {
        None
    } else {
        Some(val)
    }
}

#[cfg(target_os = "windows")]
fn read_windows_system_volume_serial() -> Option<u32> {
    use windows::core::PCWSTR;
    use windows::Win32::Storage::FileSystem::GetVolumeInformationW;

    let drive = std::env::var("SystemDrive").unwrap_or_else(|_| "C:".to_string());
    let root_str = if drive.ends_with('\\') {
        drive
    } else {
        format!("{drive}\\")
    };
    let root: Vec<u16> = format!("{root_str}\0").encode_utf16().collect();
    let mut serial: u32 = 0;
    let ok = unsafe {
        GetVolumeInformationW(
            PCWSTR(root.as_ptr()),
            None,
            Some(&mut serial),
            None,
            None,
            None,
        )
    };
    if ok.is_ok() && serial != 0 {
        Some(serial)
    } else {
        None
    }
}

pub fn get_machine_request_code() -> String {
    #[cfg(target_os = "windows")]
    let (guid, serial) = (
        read_windows_machine_guid().unwrap_or_default(),
        read_windows_system_volume_serial().unwrap_or(0),
    );
    #[cfg(not(target_os = "windows"))]
    let (guid, serial) = (String::new(), 0u32);

    let host = std::env::var("COMPUTERNAME")
        .or_else(|_| std::env::var("HOSTNAME"))
        .unwrap_or_else(|_| "unknown-host".to_string());

    let mut hasher = Sha256::new();
    hasher.update(b"HarpStudio-Machine-v1:");
    if !guid.is_empty() {
        hasher.update(guid.as_bytes());
    } else {
        hasher.update(host.as_bytes());
    }
    hasher.update(b":");
    hasher.update(serial.to_le_bytes());

    let digest = hasher.finalize();
    let hex: String = digest[..6].iter().map(|b| format!("{b:02X}")).collect();
    format!("HSREQ-{}-{}-{}", &hex[0..4], &hex[4..8], &hex[8..12])
}

fn license_file_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))?;
    Ok(dir.join(LICENSE_FILE_NAME))
}

fn verify_with_embedded_key(input: &str, request_code: &str) -> Result<LicensePayload, String> {
    let key = decode_verifying_key(EMBEDDED_PUBLIC_KEY_B64)?;
    verify_license_with_pubkey(input, request_code, &key)
}

pub fn read_license_status(app: &tauri::AppHandle) -> LicenseStatus {
    let request_code = get_machine_request_code();
    let path = match license_file_path(app) {
        Ok(p) => p,
        Err(err) => {
            return LicenseStatus {
                is_pro: false,
                request_code,
                note: None,
                issued_at: None,
                error: Some(err),
            };
        }
    };

    if !path.exists() {
        return LicenseStatus {
            is_pro: false,
            request_code,
            note: None,
            issued_at: None,
            error: None,
        };
    }

    let content = match fs::read_to_string(&path) {
        Ok(c) => c,
        Err(err) => {
            return LicenseStatus {
                is_pro: false,
                request_code,
                note: None,
                issued_at: None,
                error: Some(format!("Failed to read stored license: {err}")),
            };
        }
    };

    match verify_with_embedded_key(&content, &request_code) {
        Ok(payload) => LicenseStatus {
            is_pro: true,
            request_code,
            note: if payload.note.is_empty() {
                None
            } else {
                Some(payload.note)
            },
            issued_at: Some(payload.issued_at),
            error: None,
        },
        Err(err) => LicenseStatus {
            is_pro: false,
            request_code,
            note: None,
            issued_at: None,
            error: Some(err),
        },
    }
}

pub fn is_pro_active(app: &tauri::AppHandle) -> bool {
    read_license_status(app).is_pro
}

pub fn require_pro(app: &tauri::AppHandle) -> Result<(), String> {
    if is_pro_active(app) {
        Ok(())
    } else {
        Err("PRO_REQUIRED: This feature requires an active HarpStudio Pro license".to_string())
    }
}

#[tauri::command]
pub fn license_get_status(app: tauri::AppHandle) -> LicenseStatus {
    read_license_status(&app)
}

#[tauri::command]
pub fn license_activate(app: tauri::AppHandle, input: String) -> Result<LicenseStatus, String> {
    let request_code = get_machine_request_code();
    let payload = verify_with_embedded_key(&input, &request_code)?;
    let token = extract_license_token(&input)?;

    let path = license_file_path(&app)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create app data directory: {e}"))?;
    }
    fs::write(&path, format!("{token}\n"))
        .map_err(|e| format!("Failed to persist license file: {e}"))?;

    Ok(LicenseStatus {
        is_pro: true,
        request_code,
        note: if payload.note.is_empty() {
            None
        } else {
            Some(payload.note)
        },
        issued_at: Some(payload.issued_at),
        error: None,
    })
}

#[tauri::command]
pub fn license_deactivate_local(app: tauri::AppHandle) -> Result<LicenseStatus, String> {
    let path = license_file_path(&app)?;
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("Failed to remove license file: {e}"))?;
    }
    Ok(LicenseStatus {
        is_pro: false,
        request_code: get_machine_request_code(),
        note: None,
        issued_at: None,
        error: None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use ed25519_dalek::{Signer, SigningKey};

    fn test_keypair() -> (SigningKey, VerifyingKey) {
        let secret = [42u8; 32];
        let signing = SigningKey::from_bytes(&secret);
        let verifying = signing.verifying_key();
        (signing, verifying)
    }

    fn sign_test_token(signing: &SigningKey, req: &str, note: &str) -> String {
        let payload = LicensePayload {
            v: 1,
            product: PRODUCT_ID.to_string(),
            req: normalize_request_code(req).expect("valid req"),
            issued_at: 1765760000,
            note: note.to_string(),
        };
        let payload_b64 = URL_SAFE_NO_PAD
            .encode(serde_json::to_vec(&payload).expect("serialize"))
            .to_string();
        let sig: Signature = signing.sign(payload_b64.as_bytes());
        let sig_b64 = URL_SAFE_NO_PAD.encode(sig.to_bytes());
        format!("{LICENSE_PREFIX}.{payload_b64}.{sig_b64}")
    }

    #[test]
    fn embedded_public_key_is_valid() {
        assert!(decode_verifying_key(EMBEDDED_PUBLIC_KEY_B64).is_ok());
    }

    #[test]
    fn machine_request_code_is_stable_and_valid() {
        let code1 = get_machine_request_code();
        let code2 = get_machine_request_code();
        assert_eq!(code1, code2);
        assert!(code1.starts_with("HSREQ-"));
        assert!(normalize_request_code(&code1).is_ok());
    }

    #[test]
    fn sign_and_verify_roundtrip() {
        let (signing, verifying) = test_keypair();
        let req = "HSREQ-A1B2-C3D4-E5F6";
        let token = sign_test_token(&signing, req, "order-1001");
        let verified = verify_license_with_pubkey(&token, req, &verifying).expect("should verify");
        assert_eq!(verified.req, req);
        assert_eq!(verified.note, "order-1001");
        assert_eq!(verified.product, PRODUCT_ID);
    }

    #[test]
    fn rejects_tampered_signature() {
        let (signing, verifying) = test_keypair();
        let req = "HSREQ-A1B2-C3D4-E5F6";
        let token = sign_test_token(&signing, req, "order-1001");
        let mut chars: Vec<char> = token.chars().collect();
        let last = chars.len() - 1;
        chars[last] = if chars[last] == 'A' { 'B' } else { 'A' };
        let tampered: String = chars.into_iter().collect();
        assert!(verify_license_with_pubkey(&tampered, req, &verifying).is_err());
    }

    #[test]
    fn rejects_wrong_machine_request_code() {
        let (signing, verifying) = test_keypair();
        let token = sign_test_token(&signing, "HSREQ-1111-2222-3333", "buyer-a");
        let res = verify_license_with_pubkey(&token, "HSREQ-4444-5555-6666", &verifying);
        assert!(res.is_err());
    }

    #[test]
    fn handles_corrupted_license_inputs_gracefully() {
        let (_, verifying) = test_keypair();
        assert!(verify_license_with_pubkey("", "HSREQ-1111-2222-3333", &verifying).is_err());
        assert!(
            verify_license_with_pubkey("not-a-license", "HSREQ-1111-2222-3333", &verifying)
                .is_err()
        );
        assert!(verify_license_with_pubkey(
            "{\"license\": \"bad\"}",
            "HSREQ-1111-2222-3333",
            &verifying
        )
        .is_err());
    }
}
