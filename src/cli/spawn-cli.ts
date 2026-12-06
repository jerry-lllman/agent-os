import { ChildProcess, ChildProcessByStdio, spawn, SpawnOptions } from "node:child_process";
import { Readable, Writable } from "node:stream";

/** 在 Windows 上把子进程连同进程树一起杀掉，避免 cmd 被杀后 claude.exe/codex.exe 变孤儿继续跑。 */
export function killCli(child: ChildProcess, signal: NodeJS.Signals = 'SIGTERM'): void {
  if (!child.pid) return void child.kill(signal)
  if (process.platform !== 'win32') return void child.kill(signal)
  spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], {
    windowsHide: true,
    stdio: 'ignore'
  })
}

export function spawnCli(
  command: string,
  args: string[],
  options: SpawnOptions & { stdio: ['ignore', 'pipe', 'pipe']}
): ChildProcessByStdio<null, Readable, Readable>

export function spawnCli(
  command: string,
  args: string[],
  options: SpawnOptions & { stdio: ['pipe', 'pipe', 'pipe']}
): ChildProcessByStdio<Writable, Readable, Readable>

export function spawnCli(
  command: string,
  args: string[],
  options: SpawnOptions & { stdio: SpawnOptions['stdio']}
): ChildProcessByStdio<any, any, any> {
  if (process.platform !== 'win32') {
    return spawn(command, args, options)
  }

  return spawn(command, args, {
    ...options,
    shell: true,
    windowsHide: true
  })
}
