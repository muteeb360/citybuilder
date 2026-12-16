// npm run build: bundles src/ into dist/game.js. Never edit dist/game.js by hand.
// The simulation (src/worker.js and what it imports) is bundled first, as a function, and then carried inside
// game.js: the page starts a Web Worker from that function's text.
import { build } from "esbuild";

const sim = await build({ entryPoints: ["src/worker.js"], bundle: true, format: "iife", charset: "utf8", write: false, logLevel: "warning" });
const code = sim.outputFiles[0].text;
if (/\bTHREE\b|\bdocument\b/.test(code)) console.warn("The worker bundle mentions three.js or the page. Check the imports of src/worker.js.");
await build({
  entryPoints: ["src/main.js"], bundle: true, format: "iife", charset: "utf8", outfile: "dist/game.js", logLevel: "info",
  plugins: [{
    name: "sim-worker",
    setup(b) {
      b.onResolve({ filter: /^sim-worker$/ }, () => ({ path: "sim-worker", namespace: "sim" }));
      b.onLoad({ filter: /.*/, namespace: "sim" }, () => ({ contents: `export default function(self) {\n${code}\n}`, loader: "js" }));
    }
  }]
});
