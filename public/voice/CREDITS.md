# Voice credits

Every line here was made on Brandon's laptop with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M)
(the 82M-parameter text-to-speech model by hexgrad, Apache License 2.0), run through
[kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (MIT), with `npm run voice:ai`
(`tools/voice/ai.mjs`). Kokoro's licence puts no limits on what it says; these clips are given to
the public domain under CC0 1.0 by Brandon, who made them for the game.

Which Kokoro voice says each character's lines (and at what speed and pitch) is in
`src/data/recorder.ts`, `recorder.ai.cast`.

A family recording, when one lands, replaces its line's file through the recorder
(`npm run voice:record`) and is credited here as the family's own work.
