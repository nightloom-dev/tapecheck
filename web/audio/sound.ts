import worklet from "./pieces.worklet.js?url&no-inline";

export type Source = "tab" | "microphone" | "file";

export type SoundProblem = "silent-tab" | "refused" | "no-device" | "unreadable";

export class SoundError extends Error {
  constructor(readonly problem: SoundProblem) {
    super(problem);
  }
}

/** Sound that is already running. `rate` is the number of samples a second in every piece. */
export type Sound = {
  source: Source;
  title: string;
  rate: number;
  /** What was heard before somebody listened to `onPiece`. */
  early: ArrayBuffer[];
  onPiece: (piece: ArrayBuffer) => void;
  onEnd: () => void;
  stop: () => void;
};

const RAW = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };

async function captureTab(): Promise<MediaStream> {
  // Chrome would jump to the shared tab. The words appear here, so the visitor stays. Other browsers have no such choice.
  const controller = "CaptureController" in window ? new CaptureController() : undefined;
  controller?.setFocusBehavior("no-focus-change");
  // Chrome shares a tab's sound only together with its picture, so the picture is asked for and dropped at once.
  // "browser" opens the list with the tabs. Windows and screens stay one click away.
  const options = { controller, video: { displaySurface: "browser" }, audio: RAW, selfBrowserSurface: "exclude", systemAudio: "include" };
  const stream = await navigator.mediaDevices.getDisplayMedia(options as DisplayMediaStreamOptions);
  if (!stream.getAudioTracks().length) {
    for (const track of stream.getTracks()) track.stop();
    throw new SoundError("silent-tab");
  }
  for (const track of stream.getVideoTracks()) track.stop();
  return new MediaStream(stream.getAudioTracks());
}

const asProblem = (error: unknown) => {
  if (error instanceof SoundError) return error;
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError") return new SoundError("refused");
  return new SoundError(name === "NotFoundError" || name === "NotReadableError" ? "no-device" : "unreadable");
};

/** Opens a source. Call it straight from a click: browsers show the permission prompt only then. */
export async function openSound(source: Source, file?: File): Promise<Sound> {
  const context = new AudioContext();
  const release: (() => void)[] = [() => void context.close()];
  const stop = () => {
    for (const undo of release.splice(0)) undo();
  };
  try {
    const early: ArrayBuffer[] = [];
    const sound: Sound = { source, title: "", rate: context.sampleRate, early, onPiece: (piece) => void early.push(piece), onEnd: () => {}, stop };
    let input: AudioNode;
    let play = async () => {};
    if (source === "file") {
      if (!file) throw new SoundError("unreadable");
      const address = URL.createObjectURL(file);
      const player = new Audio(address);
      release.push(() => player.pause(), () => URL.revokeObjectURL(address));
      player.onended = () => sound.onEnd();
      input = context.createMediaElementSource(player);
      input.connect(context.destination);
      play = () => player.play();
      sound.title = file.name.replace(/\.[^.]+$/, "");
    } else {
      const stream = source === "tab" ? await captureTab() : await navigator.mediaDevices.getUserMedia({ audio: true });
      const [track] = stream.getAudioTracks();
      release.push(() => track?.stop());
      track?.addEventListener("ended", () => sound.onEnd());
      input = context.createMediaStreamSource(stream);
      sound.title = source === "tab" ? "Browser tab" : "Microphone";
    }
    await context.audioWorklet.addModule(worklet);
    const pieces = new AudioWorkletNode(context, "pieces");
    pieces.port.onmessage = ({ data }) => sound.onPiece(data);
    // It adds only silence, but browsers run nothing that does not lead to the speakers.
    input.connect(pieces).connect(context.destination);
    await context.resume();
    await play();
    return sound;
  } catch (error) {
    stop();
    throw asProblem(error);
  }
}
