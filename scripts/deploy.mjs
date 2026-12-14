// 一键发布：构建 → 把 dist/ 推送到 gh-pages 分支（GitHub Pages）
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'

const root = path.resolve(process.cwd())
const repo = 'https://github.com/Grace111503/wordpop-pwa.git'

console.log('1/3 构建…')
execSync('npm run build', { cwd: root, stdio: 'inherit' })

console.log('2/3 整理发布目录…')
const tmp = path.join(os.tmpdir(), 'wordpop-pages')
fs.rmSync(tmp, { recursive: true, force: true })
fs.mkdirSync(tmp, { recursive: true })
fs.cpSync(path.join(root, 'dist'), tmp, { recursive: true })

console.log('3/3 推送 gh-pages…')
const run = (cmd) => execSync(cmd, { cwd: tmp, stdio: 'inherit' })
run('git init -b gh-pages')
run('git add -A')
run('git commit -m "deploy"')
run(`git remote add origin ${repo}`)
run('git push -f origin gh-pages')

console.log('✔ 已发布：https://grace111503.github.io/wordpop-pwa/')
