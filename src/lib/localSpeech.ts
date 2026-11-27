type LocalTranscriber = (
  audio: Float32Array,
  options?: Record<string, unknown>,
) => Promise<{ text?: string }>

let transcriberPromise: Promise<LocalTranscriber> | null = null

/** Load the small English Whisper model once. Model inference stays in-browser. */
async function getTranscriber(): Promise<LocalTranscriber> {
  if (!transcriberPromise) {
    transcriberPromise = import('@huggingface/transformers')
      .then(({ pipeline }) =>
        pipeline('automatic-speech-recognition', 'onnx-community/whisper-tiny.en', {
          dtype: 'q8',
        }) as unknown as LocalTranscriber,
      )
      .catch((error) => {
        transcriberPromise = null
        throw error
      })
  }
  return transcriberPromise
}

/** Decode a recorded browser blob and resample it to Whisper's 16 kHz input. */
async function waveform16k(blob: Blob): Promise<Float32Array> {
  const decodedCtx = new AudioContext()
  try {
    const decoded = await decodedCtx.decodeAudioData(await blob.arrayBuffer())
    const frames = Math.max(1, Math.ceil(decoded.duration * 16000))
    const offline = new OfflineAudioContext(1, frames, 16000)
    const source = offline.createBufferSource()
    source.buffer = decoded
    source.connect(offline.destination)
    source.start()
    const resampled = await offline.startRendering()
    return resampled.getChannelData(0)
  } finally {
    await decodedCtx.close()
  }
}

export async function warmLocalSpeech(): Promise<void> {
  await getTranscriber()
}

export async function transcribeLocally(blob: Blob): Promise<string> {
  const [transcriber, audio] = await Promise.all([getTranscriber(), waveform16k(blob)])
  const result = await transcriber(audio, { language: 'english', task: 'transcribe' })
  return (result.text ?? '').trim()
}
