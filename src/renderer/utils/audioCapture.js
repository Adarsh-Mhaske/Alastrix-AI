import { computeRms, mergeAndDownsampleTo16k, encodeWav16kMono } from './wavEncoder.js';

const SPEECH_RMS_THRESHOLD = 0.012;
const MIN_UTTERANCE_SECONDS = 0.35;
const LIVE_CHUNK_INTERVAL_MS = 2200;

/**
 * Capture microphone and/or system loopback audio, segment utterances by silence timeout,
 * and emit WAV audio chunks for live and finalized Groq Whisper transcription.
 */
export class AudioCaptureController {
    constructor({
        audioMode = 'both',
        silenceTimeoutMs = 1500,
        onLiveAudio,
        onFinalAudio,
        onLevel,
        onError,
        onStateChange,
    } = {}) {
        this.audioMode = audioMode;
        this.silenceTimeoutMs = silenceTimeoutMs;
        this.onLiveAudio = onLiveAudio;
        this.onFinalAudio = onFinalAudio;
        this.onLevel = onLevel;
        this.onError = onError;
        this.onStateChange = onStateChange;

        this.recording = false;
        this._streams = [];
        this._audioCtx = null;
        this._processor = null;
        this._muteGain = null;
        this._chunks = [];
        this._speaking = false;
        this._lastSpeechAt = 0;
        this._lastLiveSentAt = 0;
    }

    updateSettings({ audioMode, silenceTimeoutMs }) {
        if (audioMode) this.audioMode = audioMode;
        if (Number.isFinite(Number(silenceTimeoutMs))) {
            this.silenceTimeoutMs = Number(silenceTimeoutMs);
        }
    }

    async _acquireStreams() {
        const streams = [];
        const errors = [];

        if (this.audioMode === 'both') {
            try {
                const micStream = await navigator.mediaDevices.getUserMedia({
                    audio: {
                        echoCancellation: true,
                        noiseSuppression: true,
                        autoGainControl: true,
                    },
                    video: false,
                });
                streams.push(micStream);
            } catch (err) {
                const msg = err?.message || String(err);
                if (/permission denied by system|notallowederror/i.test(msg)) {
                    errors.push(
                        'Microphone blocked by OS privacy settings (Permission denied by system). Enable Microphone access in Windows/macOS Privacy Settings, or switch Audio Mode to "speaker-only" in Settings.',
                    );
                } else {
                    errors.push(`Microphone unavailable: ${msg}`);
                }
            }
        }

        // System audio loopback (Windows WASAPI via desktopCapturer / macOS ScreenCaptureKit).
        try {
            const displayStream = await navigator.mediaDevices.getDisplayMedia({
                audio: true,
                video: true,
            });
            // Drop screen video track immediately; only system audio is needed.
            for (const videoTrack of displayStream.getVideoTracks()) {
                videoTrack.stop();
                displayStream.removeTrack(videoTrack);
            }
            if (displayStream.getAudioTracks().length > 0) {
                streams.push(displayStream);
            } else {
                errors.push('System loopback stream returned no audio track.');
            }
        } catch (err) {
            errors.push(`System audio unavailable: ${err?.message || err}`);
        }

        if (streams.length === 0) {
            throw new Error(errors.join(' | ') || 'No audio capture source could be opened.');
        }

        if (errors.length > 0 && this.onError) {
            // Non-fatal warning when one of the two sources in 'both' mode could not open.
            this.onError(errors.join(' | '), { fatal: false });
        }

        return streams;
    }

    async start() {
        if (this.recording) return;

        this._streams = await this._acquireStreams();
        this._audioCtx = new AudioContext({ sampleRate: 16000 });
        if (this._audioCtx.state === 'suspended') {
            await this._audioCtx.resume();
        }

        const mixer = this._audioCtx.createGain();
        mixer.gain.value = 1.0;

        for (const stream of this._streams) {
            const source = this._audioCtx.createMediaStreamSource(stream);
            source.connect(mixer);
        }

        // Keep graph alive with muted destination so speakers never echo captured audio.
        this._processor = this._audioCtx.createScriptProcessor(4096, 1, 1);
        this._muteGain = this._audioCtx.createGain();
        this._muteGain.gain.value = 0;

        mixer.connect(this._processor);
        this._processor.connect(this._muteGain);
        this._muteGain.connect(this._audioCtx.destination);

        this._chunks = [];
        this._speaking = false;
        this._lastSpeechAt = 0;
        this._lastLiveSentAt = 0;

        this._processor.onaudioprocess = (event) => {
            if (!this.recording) return;
            const input = event.inputBuffer.getChannelData(0);
            const copy = new Float32Array(input.length);
            copy.set(input);
            this._handlePcmFrame(copy);
        };

        this.recording = true;
        this.onStateChange?.({ recording: true, audioMode: this.audioMode });
    }

    _handlePcmFrame(frame) {
        const rms = computeRms(frame);
        this.onLevel?.(rms);
        const now = Date.now();

        if (rms >= SPEECH_RMS_THRESHOLD) {
            if (!this._speaking) {
                this._speaking = true;
                this._lastLiveSentAt = now;
            }
            this._lastSpeechAt = now;
            this._chunks.push(frame);

            if (now - this._lastLiveSentAt >= LIVE_CHUNK_INTERVAL_MS) {
                this._lastLiveSentAt = now;
                this._emitLiveSnapshot();
            }
            return;
        }

        if (this._speaking) {
            // Include short silence tail so word endings are not clipped.
            this._chunks.push(frame);
            if (now - this._lastSpeechAt >= this.silenceTimeoutMs) {
                this._flushUtterance();
            }
        }
    }

    _buildWavFromChunks() {
        const sampleRate = this._audioCtx?.sampleRate || 16000;
        const pcm16k = mergeAndDownsampleTo16k(this._chunks, sampleRate);
        const durationSec = pcm16k.length / 16000;
        if (durationSec < MIN_UTTERANCE_SECONDS) {
            return null;
        }
        return encodeWav16kMono(pcm16k);
    }

    _emitLiveSnapshot() {
        const wav = this._buildWavFromChunks();
        if (wav) {
            this.onLiveAudio?.(wav);
        }
    }

    _flushUtterance() {
        this._speaking = false;
        const wav = this._buildWavFromChunks();
        this._chunks = [];
        if (wav) {
            this.onFinalAudio?.(wav);
        }
    }

    stop({ flushPending = true } = {}) {
        if (!this.recording) return;
        this.recording = false;

        if (flushPending && this._chunks.length > 0 && this._speaking) {
            this._flushUtterance();
        } else {
            this._chunks = [];
            this._speaking = false;
        }

        try {
            if (this._processor) {
                this._processor.onaudioprocess = null;
                this._processor.disconnect();
            }
            if (this._muteGain) this._muteGain.disconnect();
            if (this._audioCtx) this._audioCtx.close();
        } catch {
            // Ignore teardown errors during stop.
        }

        for (const stream of this._streams) {
            for (const track of stream.getTracks()) {
                track.stop();
            }
        }

        this._streams = [];
        this._audioCtx = null;
        this._processor = null;
        this._muteGain = null;

        this.onStateChange?.({ recording: false, audioMode: this.audioMode });
    }
}
