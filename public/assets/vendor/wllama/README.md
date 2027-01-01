# Local chat runtime

The two runtime files in esm/ are the unmodified single-thread browser build from [@wllama/wllama 2.3.7](https://www.npmjs.com/package/@wllama/wllama/v/2.3.7), distributed under the included MIT licence. The WebAssembly binary runs llama.cpp in a worker. The site does not require cross-origin isolation or a remote inference server.

The browser retrieves [Qwen2.5-0.5B-Instruct GGUF Q4_K_M](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/tree/9217f5db79a29953eb74d5343926648285ec7e67) from the original publisher under Apache 2.0 on first use if the browser has no ready built-in text model. The weights (491,400,032 bytes) are cached by wllama in origin-private storage. They are not bundled in the site. Clearing site data or browser storage eviction may require another download. No user questions are sent to the model host.
