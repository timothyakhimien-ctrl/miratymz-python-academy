/* eslint-disable no-undef */
// Dedicated Web Worker for Pyodide WASM loading & Python execution.
// Keeps the browser main thread completely free for UI interactions, animations, and audio.

const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
let pyodideInstance = null;
let pyodideLoadingPromise = null;

async function getPyodide() {
  if (pyodideInstance) return pyodideInstance;
  if (pyodideLoadingPromise) return pyodideLoadingPromise;

  pyodideLoadingPromise = (async () => {
    if (typeof self.loadPyodide !== 'function') {
      self.importScripts(PYODIDE_INDEX_URL + 'pyodide.js');
    }
    pyodideInstance = await self.loadPyodide({ indexURL: PYODIDE_INDEX_URL });
    return pyodideInstance;
  })();

  try {
    return await pyodideLoadingPromise;
  } catch (err) {
    pyodideLoadingPromise = null;
    throw err;
  }
}

self.onmessage = async (event) => {
  const { id, type, code, testCases } = event.data || {};
  if (!id) return;

  try {
    if (type === 'warmup') {
      await getPyodide();
      self.postMessage({ id, ok: true });
      return;
    }

    const py = await getPyodide();

    if (type === 'run') {
      try {
        await py.loadPackagesFromImports(code);
      } catch {
        // Ignore pre-load warnings; exec will report genuine import issues
      }
      py.globals.set('__worker_code__', code);
      const resJson = await py.runPythonAsync(`
import sys, io, traceback, json
_out = io.StringIO()
_err = io.StringIO()
_o, _e = sys.stdout, sys.stderr
sys.stdout, sys.stderr = _out, _err
_tb = ""
try:
    exec(__worker_code__, {})
except Exception:
    _tb = traceback.format_exc()
finally:
    sys.stdout, sys.stderr = _o, _e
json.dumps({"stdout": _out.getvalue(), "stderr": _err.getvalue() + _tb})
`);
      const parsed = JSON.parse(resJson);
      self.postMessage({
        id,
        ok: true,
        stdout: parsed.stdout || '',
        stderr: parsed.stderr || '',
      });
      return;
    }

    if (type === 'arena') {
      const t0 = performance.now();
      await py.runPythonAsync(code);
      const testResults = [];
      for (const tc of testCases || []) {
        try {
          const raw = await py.runPythonAsync(`repr(${tc.call})`);
          const actual = String(raw);
          testResults.push({
            label: tc.label,
            hidden: tc.hidden,
            passed: actual === tc.expected,
            expected: tc.hidden ? 'Hidden' : tc.expected,
            actual: tc.hidden && actual !== tc.expected ? 'Mismatch' : actual,
          });
        } catch (err) {
          testResults.push({
            label: tc.label,
            hidden: tc.hidden,
            passed: false,
            expected: tc.hidden ? 'Hidden' : tc.expected,
            actual: err && err.message ? String(err.message).split('\n').slice(-1)[0] : 'Runtime error',
          });
        }
      }
      const execMs = Math.round(performance.now() - t0);
      self.postMessage({ id, ok: true, testResults, execMs });
      return;
    }

    self.postMessage({ id, ok: false, error: 'Unknown worker command' });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: (err && err.message) || 'Python execution failed in worker.',
    });
  }
};
