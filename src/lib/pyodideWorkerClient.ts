'use client';

// Singleton client for the Pyodide Web Worker (/pyodide-worker.js).
// Offloads WASM initialization, package loading, and Python execution off the main thread.

interface PendingRequest {
  resolve: (data: any) => void;
  reject: (err: Error) => void;
}

let workerInstance: Worker | null = null;
let requestCounter = 0;
const pendingMap = new Map<number, PendingRequest>();

function getWorker(): Worker {
  if (typeof window === 'undefined') {
    throw new Error('Python worker can only run in the browser.');
  }
  if (!workerInstance) {
    workerInstance = new Worker('/pyodide-worker.js');
    workerInstance.onmessage = (event) => {
      const data = event.data || {};
      const pending = pendingMap.get(data.id);
      if (!pending) return;
      pendingMap.delete(data.id);
      if (data.ok) {
        pending.resolve(data);
      } else {
        pending.reject(new Error(data.error || 'Python execution failed.'));
      }
    };
    workerInstance.onerror = (err) => {
      const msg = err?.message || 'Python worker error.';
      pendingMap.forEach((p) => p.reject(new Error(msg)));
      pendingMap.clear();
      workerInstance?.terminate();
      workerInstance = null;
    };
  }
  return workerInstance;
}

function sendWorkerRequest<T>(payload: Record<string, unknown>): Promise<T> {
  const worker = getWorker();
  const id = ++requestCounter;
  return new Promise<T>((resolve, reject) => {
    pendingMap.set(id, { resolve, reject });
    worker.postMessage({ id, ...payload });
  });
}

export async function warmupPyodideWorker(): Promise<void> {
  await sendWorkerRequest({ type: 'warmup' });
}

export async function runPythonInWorker(
  code: string
): Promise<{ stdout: string; stderr: string }> {
  return sendWorkerRequest<{ stdout: string; stderr: string }>({
    type: 'run',
    code,
  });
}

export interface ArenaWorkerTestCase {
  label: string;
  call: string;
  expected: string;
  hidden?: boolean;
}

export interface ArenaWorkerResult {
  label: string;
  hidden?: boolean;
  passed: boolean;
  expected: string;
  actual: string;
}

export async function evaluateArenaInWorker(
  code: string,
  testCases: ArenaWorkerTestCase[]
): Promise<{ testResults: ArenaWorkerResult[]; execMs: number }> {
  return sendWorkerRequest<{ testResults: ArenaWorkerResult[]; execMs: number }>({
    type: 'arena',
    code,
    testCases,
  });
}
