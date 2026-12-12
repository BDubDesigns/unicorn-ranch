/** Every file shipped under public/ but the voice's, and its size (vite.config.ts's public-bytes plugin). */
declare module 'virtual:public-bytes' {
  /** Bytes, by path inside public/ (with `/`). */
  const bytes: Readonly<Record<string, number>>;
  export default bytes;
}
