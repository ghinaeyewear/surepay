const { getDefaultConfig } = require('expo/metro-config')
const { withUniwindConfig } = require('uniwind/metro') // make sure this import exists
const path = require('path')

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname)

// Node built-in polyfills for RN (react-native-quick-crypto installed in polyfill.js)
config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  crypto: require.resolve('react-native-quick-crypto'),
  stream: require.resolve('stream-browserify'),
  buffer: require.resolve('@craftzdog/react-native-buffer'),
  zlib: require.resolve('browserify-zlib'),
  events: require.resolve('events'),
  util: require.resolve('util'),
  process: require.resolve('process/browser'),
  path: require.resolve('path-browserify'),
  url: require.resolve('url'),
  querystring: require.resolve('querystring'),
  assert: require.resolve('assert'),
  fs: require.resolve('./stubs/empty.js'),
  net: require.resolve('./stubs/empty.js'),
  tls: require.resolve('./stubs/empty.js'),
  http: require.resolve('./stubs/empty.js'),
  https: require.resolve('./stubs/empty.js'),
  dns: require.resolve('./stubs/empty.js'),
  os: require.resolve('./stubs/empty.js'),
  worker_threads: require.resolve('./stubs/empty.js'),
  http2: require.resolve('./stubs/empty.js'),
}

// jose ships separate Node/browser builds; Metro picks the Node ESM build,
// whose runtime/flags.js reads process.versions.node and crashes on launch.
// Force the browser build.
const JOSE_BROWSER = path.join(__dirname, 'node_modules/jose/dist/browser/index.js')
const baseResolveRequest = config.resolver.resolveRequest
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'jose') {
    return { type: 'sourceFile', filePath: JOSE_BROWSER }
  }
  if (baseResolveRequest) return baseResolveRequest(context, moduleName, platform)
  return context.resolveRequest(context, moduleName, platform)
}
// Apply uniwind modifications before exporting
const uniwindConfig = withUniwindConfig(config, {
  // relative path to your global.css file
  cssEntryFile: './src/global.css',
  // optional: path to typings
  dtsFile: './src/uniwind-types.d.ts',
})

// Cache transforms per project; the machine-wide Metro cache can serve stale transforms from other projects.
uniwindConfig.cacheStores = ({ FileStore }) => [
  new FileStore({ root: path.join(__dirname, 'node_modules', '.cache', 'metro') }),
]

module.exports = uniwindConfig
