/** The voice recordings shipped with the game (vite.config.ts's voice-files plugin). */
declare module 'virtual:voice-files' {
  /** Each file's path inside public/<voice.recordings.dir>, with `/`, sorted. */
  const files: readonly string[];
  export default files;
}
