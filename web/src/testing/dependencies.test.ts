// The layout of src (web/CLAUDE.md): shared -> features -> app, and a feature never imports another.
const sources = import.meta.glob<string>('../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })

const stylesheets = Object.keys(import.meta.glob('../**/*.css')).map((key) => key.slice('../'.length))
const LIST = 'app/styles.css'

const IMPORT = /(?:\bfrom\s+|\bimport\s*\(\s*|^import\s+)'(\.{1,2}\/[^']*)'/gm

/** 'app', 'shared', 'testing' or 'features/<name>', from a path relative to src. */
const layerOf = (path: string) => /^(app|shared|testing|features\/[^/]+)\//.exec(path)?.[1]

const resolve = (from: string, spec: string) => new URL(spec, `file:///src/${from}`).pathname.replace('/src/', '')

function allowed(from: string, to: string): boolean {
  const source = layerOf(from)
  if (source === 'app') return layerOf(to) !== 'testing'
  return layerOf(to) === 'shared' || layerOf(to) === source
}

// Glob keys are relative to this folder.
const files = Object.entries(sources).map(([key, source]) => [resolve('testing/x', key), source] as const)
// Tests may render the whole app, so only the shipped code is held to the direction of the imports.
const shipped = files.filter(([path]) => !/\.test\.tsx?$|^testing\/|\.d\.ts$/.test(path))

describe('layout of src', () => {
  it('keeps every file in app, features, shared or testing', () => {
    expect(files.length).toBeGreaterThan(100)
    expect(files.map(([path]) => path).filter((path) => !layerOf(path))).toEqual([])
  })

  it('lets shared be used by features, and features only by app', () => {
    const broken = shipped.flatMap(([path, source]) =>
      [...source.matchAll(IMPORT)]
        .map(([, spec]) => resolve(path, spec!))
        // main imports the one list of stylesheets; styles/ belongs to no layer.
        .filter((to) => !to.endsWith('.css') && !allowed(path, to))
        .map((to) => `${path} imports ${to}`),
    )
    expect(broken).toEqual([])
  })

  it('imports every stylesheet once, in the one list of app', async () => {
    // Vitest empties stylesheets (css: false), so the list is read from the file.
    const fs = await vi.importActual<{ readFileSync: (path: string, encoding: 'utf8') => string }>('node:fs')
    const listed = [...fs.readFileSync(`src/${LIST}`, 'utf8').matchAll(/@import "([^"]+)"/g)].map((m) =>
      resolve(LIST, m[1]!),
    )
    expect(listed.toSorted()).toEqual(stylesheets.filter((path) => path !== LIST).toSorted())
  })

  it('has no index file re-exporting a folder', () => {
    expect(files.map(([path]) => path).filter((path) => /(^|\/)index\.tsx?$/.test(path))).toEqual([])
  })
})
