const TARGET_SAMPLE_RATE = 16000;

/**
 * Compute root-mean-square amplitude for a Float32 PCM frame.
 */
export function computeRms(samples) {
    if (!samples || samples.length === 0) return 0;
    let sumSq = 0;
    for (let i = 0; i < samples.length; i += 1) {
        const s = samples[i];
        sumSq += s * s;
    }
    return Math.sqrt(sumSq / samples.length);
}

/**
 * Concatenate an array of Float32Array chunks and downsample linearly to 16 kHz.
 */
export function mergeAndDownsampleTo16k(chunks, inputSampleRate = TARGET_SAMPLE_RATE) {
    let totalLength = 0;
    for (const c of chunks) totalLength += c.length;
    if (totalLength === 0) return new Float32Array(0);

    const merged = new Float32Array(totalLength);
    let offset = 0;
    for (const c of chunks) {
        merged.set(c, offset);
        offset += c.length;
    }

    if (!inputSampleRate || inputSampleRate === TARGET_SAMPLE_RATE) {
        return merged;
    }

    const ratio = inputSampleRate / TARGET_SAMPLE_RATE;
    const outLength = Math.max(1, Math.floor(merged.length / ratio));
    const result = new Float32Array(outLength);

    for (let i = 0; i < outLength; i += 1) {
        const srcPos = i * ratio;
        const left = Math.floor(srcPos);
        const right = Math.min(merged.length - 1, left + 1);
        const frac = srcPos - left;
        result[i] = merged[left] * (1 - frac) + merged[right] * frac;
    }

    return result;
}

/**
 * Encode 16 kHz mono Float32 samples into a standard 16-bit PCM WAV byte buffer.
 */
export function encodeWav16kMono(samples16k) {
    const numSamples = samples16k.length;
    const dataByteLength = numSamples * 2;
    const buffer = new ArrayBuffer(44 + dataByteLength);
    const view = new DataView(buffer);

    const writeAscii = (pos, text) => {
        for (let i = 0; i < text.length; i += 1) {
            view.setUint8(pos + i, text.charCodeAt(i));
        }
    };

    writeAscii(0, 'RIFF');
    view.setUint32(4, 36 + dataByteLength, true);
    writeAscii(8, 'WAVE');
    writeAscii(12, 'fmt ');
    view.setUint32(16, 16, true); // PCM subchunk size
    view.setUint16(20, 1, true); // Linear PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, TARGET_SAMPLE_RATE, true);
    view.setUint32(28, TARGET_SAMPLE_RATE * 2, true); // Byte rate
    view.setUint16(32, 2, true); // Block align
    view.setUint16(34, 16, true); // Bits per sample
    writeAscii(36, 'data');
    view.setUint32(40, dataByteLength, true);

    let byteOffset = 44;
    for (let i = 0; i < numSamples; i += 1) {
        const clamped = Math.max(-1, Math.min(1, samples16k[i]));
        view.setInt16(byteOffset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
        byteOffset += 2;
    }

    return new Uint8Array(buffer);
}
