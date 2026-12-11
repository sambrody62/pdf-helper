// Runs `codex exec` once with a prompt on stdin and returns its last message.
// No shell is used: arguments go straight to the program.
//
// The form text in the prompt comes from whoever sent the PDF, so codex must
// not be able to do anything but answer: every tool is turned off, the user's
// codex config is ignored, and it runs in an empty folder that also stands in
// for the home folder. Only CODEX_HOME (where the sign-in lives) is real.
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'

// `-c features.X=false` rather than `--disable X`: codex quits on a feature
// name it doesn't know, but ignores an unknown -c key.
const TOOLS_OFF = [
  'shell_tool', 'unified_exec', 'shell_snapshot', 'apps', 'plugins', 'browser_use',
  'browser_use_external', 'in_app_browser', 'computer_use', 'view_image',
  'image_generation', 'multi_agent', 'multi_agent_v2', 'code_mode_host',
  'skill_search', 'tool_suggest', 'goals', 'hooks', 'memories',
]

const KEEP_ENV = ['PATH', 'LANG', 'LC_ALL', 'TZ', 'SSL_CERT_FILE', 'HTTPS_PROXY', 'NO_PROXY']

export function codexArgs({ model, outFile, dir }) {
  return [
    'exec',
    '-m', model,
    '-s', 'read-only',
    '--ignore-user-config',
    '--ignore-rules',
    '-c', 'web_search="disabled"',
    ...TOOLS_OFF.flatMap(name => ['-c', `features.${name}=false`]),
    '--skip-git-repo-check',
    '--ephemeral',
    '--color', 'never',
    '-C', dir,
    '-o', outFile,
    '-',
  ]
}

function codexEnv(dir, codexHome, extra) {
  const env = {}
  for (const k of KEEP_ENV) if (process.env[k]) env[k] = process.env[k]
  return { ...env, ...extra, HOME: dir, CODEX_HOME: codexHome }
}

// The npm `codex` is a launcher that starts the real program. SIGKILL can't be
// passed on, so kill the whole process group, not just the launcher.
function stopAll(child) {
  try { process.kill(-child.pid, 'SIGKILL') } catch { child.kill('SIGKILL') }
}

function waitForExit(child, prompt, timeoutMs, signal) {
  return new Promise((resolve, reject) => {
    let stderr = ''
    const giveUp = message => { stopAll(child); reject(new Error(message)) }
    const timer = setTimeout(() => giveUp('codex took too long'), timeoutMs)
    const onAbort = () => giveUp('codex was cancelled')
    const done = () => { clearTimeout(timer); signal?.removeEventListener('abort', onAbort) }
    if (signal?.aborted) return onAbort()
    signal?.addEventListener('abort', onAbort, { once: true })
    child.stderr.on('data', d => { stderr = (stderr + d).slice(-2000) })
    child.stdout.resume()
    child.on('error', err => { done(); reject(err) })
    child.on('close', code => {
      done()
      if (code === 0) resolve()
      else reject(new Error(`codex failed (${code}): ${stderr.trim()}`))
    })
    child.stdin.on('error', () => {})
    child.stdin.end(prompt)
  })
}

/** Run codex in an empty temp folder. Resolves with its final answer text. */
export async function runCodex(prompt, opts) {
  const { bin = 'codex', model, timeoutMs, signal, env } = opts
  const codexHome = opts.codexHome || join(homedir(), '.codex')
  const dir = await mkdtemp(join(tmpdir(), 'pdf-helper-'))
  const outFile = join(dir, 'answer.txt')
  try {
    const child = spawn(bin, codexArgs({ model, outFile, dir }), {
      cwd: dir,
      env: codexEnv(dir, codexHome, env),
      detached: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    await waitForExit(child, prompt, timeoutMs, signal)
    return await readFile(outFile, 'utf8')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
