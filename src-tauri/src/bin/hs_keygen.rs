use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use ed25519_dalek::{Signature, Signer, SigningKey};
use harp_studio_lib::license::{
    decode_verifying_key, encode_license_token_parts, normalize_request_code,
    verify_license_with_pubkey, LicensePayload, LICENSE_PREFIX, PRODUCT_ID,
};
use harp_studio_lib::pro_vault::encrypt_vault_bytes;
use rand_core::{OsRng, RngCore};
use std::env;
use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

fn default_secrets_dir() -> PathBuf {
    if let Ok(exe) = env::current_exe() {
        if let Some(exe_dir) = exe.parent() {
            if exe_dir.join("ed25519_private.key").is_file() {
                return exe_dir.to_path_buf();
            }
            if exe_dir.join(".secrets").is_dir() {
                return exe_dir.join(".secrets");
            }
        }
    }
    let cwd = env::current_dir().unwrap_or_else(|_| PathBuf::from("."));
    if cwd.join("ed25519_private.key").is_file() {
        return cwd;
    }
    if cwd.join("src").is_dir() && cwd.join("Cargo.toml").is_file() {
        if let Some(parent) = cwd.parent() {
            return parent.join(".secrets");
        }
    }
    cwd.join(".secrets")
}

fn print_usage() {
    eprintln!(
        "HarpStudio Pro Offline Keygen CLI (developer local tool — NEVER distribute private key)\n\
         \n\
         Commands:\n\
           init [--dir <path>] [--force]\n\
               Generate Ed25519 keypair in .secrets/\n\
           sign --req <HSREQ-XXXX-XXXX-XXXX> [--note <text>] [--out <file.hslic>] [--key <priv_key>]\n\
               Sign a machine-bound HSPRO1 activation code and .hslic file\n\
           verify --req <HSREQ-XXXX-XXXX-XXXX> --token <HSPRO1...|file.hslic> [--pub <pub_key>]\n\
               Verify a license token against a public key and request code\n\
           pack-vault --in <vault.json> --out <pro_vault.bin>\n\
               Encrypt a Pro JSON asset payload into AES-256-GCM pro_vault.bin"
    );
}

fn cmd_init(args: &[String]) -> Result<(), String> {
    let mut dir = default_secrets_dir();
    let mut force = false;
    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--dir" => {
                i += 1;
                dir = PathBuf::from(args.get(i).ok_or("Missing value for --dir")?);
            }
            "--force" => force = true,
            other => return Err(format!("Unknown flag for init: {other}")),
        }
        i += 1;
    }

    let priv_path = dir.join("ed25519_private.key");
    let pub_path = dir.join("ed25519_public.key");
    if priv_path.exists() && !force {
        return Err(format!(
            "Private key already exists at {} (pass --force to overwrite)",
            priv_path.display()
        ));
    }

    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create {}: {e}", dir.display()))?;
    let signing = SigningKey::generate(&mut OsRng);
    let verifying = signing.verifying_key();

    let priv_b64 = URL_SAFE_NO_PAD.encode(signing.to_bytes());
    let pub_b64 = URL_SAFE_NO_PAD.encode(verifying.to_bytes());

    fs::write(&priv_path, format!("{priv_b64}\n"))
        .map_err(|e| format!("Failed to write private key: {e}"))?;
    fs::write(&pub_path, format!("{pub_b64}\n"))
        .map_err(|e| format!("Failed to write public key: {e}"))?;

    println!("Generated Ed25519 keypair:");
    println!("  Private key (KEEP SECRET): {}", priv_path.display());
    println!("  Public key:                {}", pub_path.display());
    println!("  EMBEDDED_PUBLIC_KEY_B64:   {pub_b64}");
    Ok(())
}

fn load_signing_key(path: &Path) -> Result<SigningKey, String> {
    let raw = fs::read_to_string(path)
        .map_err(|e| format!("Failed to read private key {}: {e}", path.display()))?;
    let bytes = URL_SAFE_NO_PAD
        .decode(raw.trim())
        .map_err(|_| "Invalid base64 in private key file".to_string())?;
    let arr: [u8; 32] = bytes
        .try_into()
        .map_err(|_| "Private key must be 32 bytes".to_string())?;
    Ok(SigningKey::from_bytes(&arr))
}

fn cmd_sign(args: &[String]) -> Result<(), String> {
    let secrets = default_secrets_dir();
    let mut key_path = secrets.join("ed25519_private.key");
    let mut req_raw: Option<String> = None;
    let mut note = String::new();
    let mut out_path: Option<PathBuf> = None;

    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--req" => {
                i += 1;
                req_raw = Some(args.get(i).ok_or("Missing value for --req")?.clone());
            }
            "--note" => {
                i += 1;
                note = args.get(i).ok_or("Missing value for --note")?.clone();
            }
            "--out" => {
                i += 1;
                out_path = Some(PathBuf::from(
                    args.get(i).ok_or("Missing value for --out")?,
                ));
            }
            "--key" => {
                i += 1;
                key_path = PathBuf::from(args.get(i).ok_or("Missing value for --key")?);
            }
            other => return Err(format!("Unknown flag for sign: {other}")),
        }
        i += 1;
    }

    let req = normalize_request_code(req_raw.as_deref().ok_or("--req is required")?)?;
    let signing = load_signing_key(&key_path)?;
    let issued_at = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|e| e.to_string())?
        .as_secs();

    let payload = LicensePayload {
        v: 1,
        product: PRODUCT_ID.to_string(),
        req: req.clone(),
        issued_at,
        note: note.clone(),
    };

    let (payload_b64, _) = encode_license_token_parts(&payload, &[0u8; 64])?;
    let sig: Signature = signing.sign(payload_b64.as_bytes());
    let (_, sig_b64) = encode_license_token_parts(&payload, &sig.to_bytes())?;
    let token = format!("{LICENSE_PREFIX}.{payload_b64}.{sig_b64}");

    let final_out = out_path.unwrap_or_else(|| secrets.join("issued").join(format!("{req}.hslic")));
    if let Some(parent) = final_out.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create output dir: {e}"))?;
    }
    fs::write(&final_out, format!("{token}\n"))
        .map_err(|e| format!("Failed to write .hslic file: {e}"))?;

    println!("Request Code: {req}");
    if !note.is_empty() {
        println!("Note:         {note}");
    }
    println!("License File: {}", final_out.display());
    println!("Activation Code:\n{token}");
    Ok(())
}

fn cmd_verify(args: &[String]) -> Result<(), String> {
    let secrets = default_secrets_dir();
    let mut pub_path = secrets.join("ed25519_public.key");
    let mut req_raw: Option<String> = None;
    let mut token_or_path: Option<String> = None;

    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--req" => {
                i += 1;
                req_raw = Some(args.get(i).ok_or("Missing value for --req")?.clone());
            }
            "--token" => {
                i += 1;
                token_or_path = Some(args.get(i).ok_or("Missing value for --token")?.clone());
            }
            "--pub" => {
                i += 1;
                pub_path = PathBuf::from(args.get(i).ok_or("Missing value for --pub")?);
            }
            other => return Err(format!("Unknown flag for verify: {other}")),
        }
        i += 1;
    }

    let req = normalize_request_code(req_raw.as_deref().ok_or("--req is required")?)?;
    let raw_input = token_or_path.ok_or("--token is required")?;
    let input = if Path::new(&raw_input).is_file() {
        fs::read_to_string(&raw_input)
            .map_err(|e| format!("Failed to read {raw_input}: {e}"))?
    } else {
        raw_input
    };
    let pub_b64 = fs::read_to_string(&pub_path)
        .map_err(|e| format!("Failed to read public key {}: {e}", pub_path.display()))?;
    let verifying = decode_verifying_key(&pub_b64)?;
    let payload = verify_license_with_pubkey(&input, &req, &verifying)?;
    println!(
        "VALID: product={} req={} issued_at={} note={:?}",
        payload.product, payload.req, payload.issued_at, payload.note
    );
    Ok(())
}

fn cmd_pack_vault(args: &[String]) -> Result<(), String> {
    let mut in_path: Option<PathBuf> = None;
    let mut out_path: Option<PathBuf> = None;
    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--in" => {
                i += 1;
                in_path = Some(PathBuf::from(args.get(i).ok_or("Missing value for --in")?));
            }
            "--out" => {
                i += 1;
                out_path = Some(PathBuf::from(args.get(i).ok_or("Missing value for --out")?));
            }
            other => return Err(format!("Unknown flag for pack-vault: {other}")),
        }
        i += 1;
    }

    let in_file = in_path.ok_or("--in is required")?;
    let out_file = out_path.ok_or("--out is required")?;
    let json_bytes =
        fs::read(&in_file).map_err(|e| format!("Failed to read {}: {e}", in_file.display()))?;
    let _: serde_json::Value = serde_json::from_slice(&json_bytes)
        .map_err(|e| format!("Input file is not valid JSON: {e}"))?;

    let mut nonce = [0u8; 12];
    OsRng.fill_bytes(&mut nonce);
    let encrypted = encrypt_vault_bytes(&json_bytes, &nonce)?;
    if let Some(parent) = out_file.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create output dir: {e}"))?;
    }
    fs::write(&out_file, &encrypted)
        .map_err(|e| format!("Failed to write {}: {e}", out_file.display()))?;
    println!(
        "Encrypted Pro vault ({} bytes -> {} bytes): {}",
        json_bytes.len(),
        encrypted.len(),
        out_file.display()
    );
    Ok(())
}

fn run_interactive() -> Result<(), String> {
    let secrets = default_secrets_dir();
    let key_path = secrets.join("ed25519_private.key");
    println!("============================================================");
    println!("  HarpStudio Pro 离线算号器 (仅限作者本地使用)");
    println!("============================================================");
    println!("私钥路径: {}", key_path.display());

    if !key_path.is_file() {
        return Err(format!(
            "未找到私钥文件 {}。\n请将 hs_keygen.exe 放在 .secrets 目录（与 ed25519_private.key 同级），或先执行 hs_keygen init。",
            key_path.display()
        ));
    }

    let stdin = io::stdin();
    loop {
        println!();
        print!("请输入买家请求码 (HSREQ-XXXX-XXXX-XXXX，直接回车退出): ");
        io::stdout().flush().map_err(|e| e.to_string())?;
        let mut req_line = String::new();
        stdin.read_line(&mut req_line).map_err(|e| e.to_string())?;
        let req_trimmed = req_line.trim();
        if req_trimmed.is_empty() || req_trimmed.eq_ignore_ascii_case("q") {
            break;
        }

        print!("请输入订单备注 (可选，如订单号/买家昵称，可回车跳过): ");
        io::stdout().flush().map_err(|e| e.to_string())?;
        let mut note_line = String::new();
        stdin.read_line(&mut note_line).map_err(|e| e.to_string())?;
        let note_trimmed = note_line.trim();

        let mut args = vec!["--req".to_string(), req_trimmed.to_string()];
        if !note_trimmed.is_empty() {
            args.push("--note".to_string());
            args.push(note_trimmed.to_string());
        }
        println!("------------------------------------------------------------");
        if let Err(err) = cmd_sign(&args) {
            eprintln!("签发失败: {err}");
        }
        println!("------------------------------------------------------------");
    }
    Ok(())
}

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    if args.is_empty() {
        if let Err(err) = run_interactive() {
            eprintln!("\n错误: {err}");
            eprintln!("按回车键退出...");
            let _ = io::stdin().read_line(&mut String::new());
            std::process::exit(1);
        }
        return;
    }
    if args[0] == "--help" || args[0] == "-h" {
        print_usage();
        return;
    }

    let res = match args[0].as_str() {
        "init" => cmd_init(&args[1..]),
        "sign" => cmd_sign(&args[1..]),
        "verify" => cmd_verify(&args[1..]),
        "pack-vault" => cmd_pack_vault(&args[1..]),
        other => Err(format!("Unknown command: {other}")),
    };

    if let Err(err) = res {
        eprintln!("Error: {err}");
        std::process::exit(1);
    }
}
