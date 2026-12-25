// docker compose for ops/local/compose.yaml.
import {join} from 'node:path'
import {readEnv, redact} from './files.mjs'

export const GRAPH_UP = [400, 406]
export const GATEWAY_UP = [400, 401, 406]

export function docker(ctx) {
  const {world, options} = ctx
  // Compose prefers the shell's variables over the settings file, so ours are taken out of the shell's.
  const env = Object.fromEntries(Object.entries(world.env).filter(([key]) =>
    !/^(COMPOSE_|HOROLOGY_|GATEWAY_|POSTGRES_|GRAPH_DB_|CRON_SWEEP_|OPENROUTER_|TAVILY_|FIRECRAWL_|SUPABASE_)/.test(key)))
  const run = (args, extra) => world.run('docker', args, {cwd: world.root, env, ...extra})
  const compose = (args, extra) => run(['compose', '-p', options.project, '--env-file', ctx.envFile,
    '-f', join(world.root, 'ops/local/compose.yaml'), ...(ctx.gateway ? ['--profile', 'gateway'] : []), ...args], extra)

  return {
    run, compose,
    // Who publishes this port: our own project, another container, or no container at all.
    async portOwner(port) {
      const result = await run(['ps', '--filter', 'publish=' + port, '--format', '{{.Names}}\t{{.Label "com.docker.compose.project"}}'])
      if (result.code !== 0) throw Error('Docker could not list its containers.')
      const rows = result.out.trim().split('\n').filter(Boolean).map(line => line.split('\t'))
      if (rows.some(([, project]) => project === options.project)) return {ours: true}
      return {ours: false, container: rows[0]?.[0] || ''}
    },
    async volumeExists() {
      const result = await run(['volume', 'inspect', options.project + '_postgres-data'])
      if (result.code === 0) return true
      if (/no such volume/i.test(result.err + result.out)) return false
      throw Error('Docker could not say whether a Horology database already exists. Check that Docker is running, then run this again.')
    },
    async logs(services) {
      const result = await compose(['logs', '--no-color', '--tail', '15', ...services])
      return redact((result.out + result.err).trim(), readEnv(ctx.envFile) || {})
    },
    async waitFor(port, statuses, seconds = 120) {
      for (let i = 0; i < seconds; i += 2) {
        if (statuses.includes(await world.httpStatus(port))) return true
        await world.sleep(2000)
      }
      return false
    }
  }
}
