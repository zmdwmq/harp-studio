use flacenc::bitsink::ByteSink;
use flacenc::component::BitRepr;
use flacenc::config::Encoder;
use flacenc::error::Verify;
use flacenc::source::MemSource;

/// Encode multi-channel f32 audio (-1.0..1.0) into 16-bit lossless FLAC bytes.
pub fn encode_flac(channels: &[Vec<f32>], sample_rate: usize) -> Result<Vec<u8>, String> {
    if channels.is_empty() || channels[0].is_empty() || sample_rate == 0 {
        return Err("无有效音频数据可编码为 FLAC".to_string());
    }

    let num_channels = channels.len();
    let num_samples = channels[0].len();
    let mut interleaved = Vec::with_capacity(num_samples * num_channels);
    for i in 0..num_samples {
        for ch in channels {
            let s = ch.get(i).copied().unwrap_or(0.0).clamp(-1.0, 1.0);
            interleaved.push((s * 32767.0).round() as i32);
        }
    }

    let config = Encoder::default()
        .into_verified()
        .map_err(|(_, e)| format!("FLAC 编码器配置校验失败: {e:?}"))?;
    let source = MemSource::from_samples(&interleaved, num_channels, 16, sample_rate);
    let flac_stream = flacenc::encode_with_fixed_block_size(&config, source, config.block_size)
        .map_err(|e| format!("FLAC 编码失败: {e:?}"))?;

    let mut sink = ByteSink::new();
    flac_stream
        .write(&mut sink)
        .map_err(|e| format!("FLAC 写入字节流失败: {e:?}"))?;
    Ok(sink.as_slice().to_vec())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::f32::consts::PI;

    #[test]
    fn encodes_sine_to_valid_flac_header() {
        let sr = 44100usize;
        let ch: Vec<f32> = (0..4096)
            .map(|i| 0.4 * (2.0 * PI * 440.0 * i as f32 / sr as f32).sin())
            .collect();
        let bytes = encode_flac(&[ch.clone(), ch], sr).expect("FLAC encode should succeed");
        assert!(bytes.len() > 42);
        assert_eq!(&bytes[0..4], b"fLaC");
    }
}
