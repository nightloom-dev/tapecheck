const LENGTH = Math.round(sampleRate / 10);

/** Mixes the sound to mono and posts it as 16-bit pieces of a tenth of a second. Runs on the browser's audio thread. */
class Pieces extends AudioWorkletProcessor {
  piece = new Int16Array(LENGTH);
  filled = 0;

  process([channels]) {
    const length = channels[0]?.length ?? 0;
    for (let i = 0; i < length; i += 1) {
      let sum = 0;
      for (const channel of channels) sum += channel[i];
      this.piece[this.filled] = Math.max(-1, Math.min(1, sum / channels.length)) * 0x7fff;
      this.filled += 1;
      if (this.filled === LENGTH) {
        this.port.postMessage(this.piece.buffer, [this.piece.buffer]);
        this.piece = new Int16Array(LENGTH);
        this.filled = 0;
      }
    }
    return true;
  }
}

registerProcessor("pieces", Pieces);
