import variant from '@jitl/quickjs-singlefile-browser-release-sync'
import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core'

// The interpreter, its bundled modules and all generated code run inside QuickJS.
// No host callbacks, filesystem, browser objects, or network APIs enter the guest.
const bootstrap = `
  const console = {log(){}, error(){}, warn(){}};
  let output = '';
`
const configure = `
  const allowed = new Set([
    'src/builtin/sys.js', 'src/lib/math.js', 'src/lib/collections.js',
    'src/lib/itertools.js', 'src/lib/operator.js', 'src/lib/array.js',
    'src/lib/random.js', 'src/lib/re.js', 'src/lib/string.js'
  ]);
  Sk.configure({
    __future__: Sk.python3,
    output: value => {
      if (output.length < 12000) output += String(value).slice(0, 12000 - output.length);
    },
    inputfun: () => { throw new Sk.builtin.EOFError('Interactive input unavailable'); },
    read: path => {
      if (!allowed.has(path)) throw new Error('Module unavailable');
      return Sk.builtinFiles.files[path];
    }
  });
`

export async function runPython(source: string, interpreter: string, library: string) {
  const module = await newQuickJSWASMModuleFromVariant(variant)
  const runtime = module.newRuntime()
  runtime.setMemoryLimit(16 * 1024 * 1024)
  runtime.setMaxStackSize(256 * 1024)
  const vm = runtime.newContext()
  const deadline = performance.now() + 1500
  runtime.setInterruptHandler(() => performance.now() > deadline)
  try {
    for (const program of [bootstrap, interpreter, library, configure]) {
      const init = vm.evalCode(program)
      if (init.error) {
        init.error.dispose()
        throw new Error('Python runtime could not start within the resource limits.')
      }
      init.value.dispose()
    }
    // Transfer the source as a string value, never as part of a JavaScript program.
    const input = vm.newString(source)
    vm.setProp(vm.global, 'pythonSource', input)
    input.dispose()
    const result = vm.evalCode(`
      try {
        Sk.importMainWithBody('<stdin>', false, pythonSource, false);
        String(output).slice(0, 12000);
      } catch (error) {
        throw String(error).slice(0, 12000);
      }
    `)
    if (result.error) {
      const message = vm.typeof(result.error) === 'string' ? vm.getString(result.error) : ''
      result.error.dispose()
      if (performance.now() >= deadline) throw new Error('Python time limit reached.')
      throw new Error(message || 'Python stopped within the sandbox. Check program size and recursion.')
    }
    try {
      if (vm.typeof(result.value) !== 'string') throw new Error('Invalid output.')
      return vm.getString(result.value).slice(0, 12000) || 'Completed. Use print() to display a value.'
    } finally {
      result.value.dispose()
    }
  } finally {
    vm.dispose()
    runtime.dispose()
  }
}
