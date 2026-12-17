import { TextDecoder as NodeTextDecoder, TextEncoder as NodeTextEncoder } from 'node:util';

// jsdom does not expose TextEncoder and TextDecoder, and `react-dom/server`
// needs them when a jsdom test renders a page to a string.
if (typeof globalThis.TextEncoder === 'undefined') globalThis.TextEncoder = NodeTextEncoder;
if (typeof globalThis.TextDecoder === 'undefined') globalThis.TextDecoder = NodeTextDecoder;
