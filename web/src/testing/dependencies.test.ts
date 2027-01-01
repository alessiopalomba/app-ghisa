// The layout of src (web/CLAUDE.md): shared -> features -> app, and a feature never imports another.
const sources = import.meta.glob<string>('../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })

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
        // Stylesheets sit at the root of src and belong to no layer.
        .filter((to) => !to.endsWith('.css') && !allowed(path, to))
        .map((to) => `${path} imports ${to}`),
    )
    expect(broken).toEqual([])
  })

  it('has no index file re-exporting a folder', () => {
    expect(files.map(([path]) => path).filter((path) => /(^|\/)index\.tsx?$/.test(path))).toEqual([])
  })
})
