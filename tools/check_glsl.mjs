// Void Ace studio tool: compiles every shader in the built game with the Khronos reference compiler,
// the same way the browser will (GLSL ES 3.00 under three.js r170's WebGL2 wrapper).
// Why: a phone, an iPad and a desktop card all refuse a shader that uses a reserved word or a wrong type,
// and the object then draws blank. Nothing else in the release checks compiles shaders.
//
// Run after `bash src/build.sh`:   node tools/check_glsl.mjs .        (needs glslangValidator and acorn)
// Prints one line per shader and "No problems found" at the end, or the compiler's errors.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(process.argv[2] || '.');
const modPath = process.argv[3] || '/tmp/nl_mod.mjs';
const require = createRequire(import.meta.url);
let acorn, walk;
for (const base of ['', '/opt/node-tools/node_modules/']) {
  try { acorn = require(base + 'acorn'); walk = require(base + 'acorn-walk'); break } catch (e) { /* try the next place */ }
}
if (!acorn) { console.error('acorn not found (npm i acorn acorn-walk)'); process.exit(2) }
const THREE = await import(pathToFileURL(path.join(root, 'lib/three.module.min.js')).href);

const src = readFileSync(modPath, 'utf8');
const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const text = n => src.slice(n.start, n.end);

// every const whose value is plain text (shared shader pieces such as PL_NOISE or BEAM_VS)
const consts = new Map();
const isTexty = n => n && (n.type === 'TemplateLiteral' || (n.type === 'Literal' && typeof n.value === 'string') || (n.type === 'BinaryExpression' && n.operator === '+' && (isTexty(n.left) || isTexty(n.right))));
walk.full(ast, n => { if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && isTexty(n.init)) consts.set(n.id.name, text(n.init)) });

// evaluate a shader expression; names that only exist at run time (numbers worked into the text) become 1
const cache = new Map();
const scope = new Proxy({}, {
  has: (_, k) => typeof k === 'string',
  get: (_, k) => {
    if (typeof k !== 'string') return undefined;
    if (k === 'THREE') return THREE;
    if (k in globalThis) return globalThis[k];
    if (consts.has(k)) { if (!cache.has(k)) { cache.set(k, ''); cache.set(k, evalText(consts.get(k))) } return cache.get(k) }
    return 1;
  }
});
function evalText(code) { return String(new Function('S', 'with(S){return (' + code + ')}')(scope)) }

// shader pairs: an object literal that holds vertexShader and/or fragmentShader
const shaders = [];
walk.full(ast, n => {
  if (n.type !== 'ObjectExpression') return;
  const get = k => n.properties.find(p => p.type === 'Property' && !p.computed && (p.key.name || p.key.value) === k);
  const v = get('vertexShader'), f = get('fragmentShader');
  if (!v && !f) return;
  shaders.push({ line: n.loc.start.line, v: v && text(v.value), f: f && text(f.value) });
});

const PREC = 'precision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp samplerCube;\nprecision highp sampler3D;\nprecision highp sampler2DArray;\nprecision highp sampler2DShadow;\n#define HIGH_PRECISION\n';
const VPRE = '#version 300 es\n#define attribute in\n#define varying out\n#define texture2D texture\n' + PREC +
  'uniform mat4 modelMatrix;uniform mat4 modelViewMatrix;uniform mat4 projectionMatrix;uniform mat4 viewMatrix;uniform mat3 normalMatrix;uniform vec3 cameraPosition;uniform bool isOrthographic;\n' +
  'in vec3 position;in vec3 normal;in vec2 uv;\n';
const FPRE = '#version 300 es\n#define varying in\nlayout(location = 0) out highp vec4 pc_fragColor;\n#define gl_FragColor pc_fragColor\n#define gl_FragDepthEXT gl_FragDepth\n#define texture2D texture\n#define textureCube texture\n#define texture2DProj textureProj\n#define texture2DLodEXT textureLod\n#define textureCubeLodEXT textureLod\n' + PREC +
  'uniform mat4 viewMatrix;uniform vec3 cameraPosition;uniform bool isOrthographic;\n' +
  'vec4 linearToOutputTexel(vec4 value){return value;}\n';
const include = s => s.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, (m, k) => { if (!(k in THREE.ShaderChunk)) throw new Error('unknown include ' + k); return include(THREE.ShaderChunk[k]) });
// attributes three.js adds only when the mesh uses them
const optional = (s, name, decl) => (new RegExp('\\b' + name + '\\b').test(s) && !new RegExp('(attribute|in)\\s+\\w+\\s+' + name + '\\b').test(s)) ? decl + '\n' : '';

const dir = mkdtempSync(path.join(tmpdir(), 'glsl-'));
let bad = 0, n = 0;
function compile(kind, code, where) {
  n++;
  let body;
  try { body = include(evalText(code)) } catch (e) { bad++; console.log('FAIL ' + where + ' ' + kind + ': could not read the shader text: ' + e.message); return }
  const pre = kind === 'vert' ? VPRE + optional(body, 'instanceMatrix', 'in mat4 instanceMatrix;') + optional(body, 'instanceColor', 'in vec3 instanceColor;') + optional(body, 'color', 'in vec3 color;') : FPRE;
  const file = path.join(dir, 's' + n + '.' + kind);
  writeFileSync(file, pre + '#line 1\n' + body + '\n');
  try { execFileSync('glslangValidator', ['-S', kind, file], { stdio: 'pipe' }); console.log('ok   ' + where + ' ' + kind) }
  catch (e) {
    bad++;
    const out = String(e.stdout || '') + String(e.stderr || '');
    console.log('FAIL ' + where + ' ' + kind + '\n' + out.split('\n').filter(l => /ERROR|WARNING/.test(l) && !/compilation errors|compilation terminated/.test(l)).map(l => '     ' + l).join('\n'));
  }
}
for (const s of shaders) {
  const where = 'built line ' + s.line;
  if (s.v) compile('vert', s.v, where);
  if (s.f) compile('frag', s.f, where);
}

// Shader text added to three.js's own materials (onBeforeCompile) cannot be compiled alone,
// so scan all shader-like text for words GLSL ES 3.00 reserves. Using one as a name is a compile error.
const RESERVED = ('attribute varying coherent volatile restrict readonly writeonly resource atomic_uint noperspective patch sample subroutine common partition active asm class union enum typedef template this ' +
  'goto inline noinline public static extern external interface long short double half fixed unsigned superp input output hvec2 hvec3 hvec4 fvec2 fvec3 fvec4 dvec2 dvec3 dvec4 ' +
  'filter sizeof cast namespace using packed sampler1D sampler1DShadow sampler2DRect sampler3DRect image1D image2D image3D imageCube').split(' ');
const okWords = new Set(['attribute', 'varying']); // three.js maps these for WebGL2
let scanned = 0;
walk.full(ast, nd => {
  let t = null;
  if (nd.type === 'TemplateLiteral') t = nd.quasis.map(q => q.value.cooked).join(' 1 ');
  else if (nd.type === 'Literal' && typeof nd.value === 'string') t = nd.value;
  if (!t || !/\b(gl_FragColor|gl_Position|vec[234]\s*\(|uniform\s+\w+\s+\w+)/.test(t) || /<\w+[ >]/.test(t.replace(/#include\s*<\w+>/g, ''))) return;
  scanned++;
  const code = t.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/.*$/gm, ' ');
  for (const w of RESERVED) if (!okWords.has(w) && new RegExp('(^|[^\\w.#])' + w + '\\b(?!\\s*<)').test(code)) { bad++; console.log('FAIL built line ' + nd.loc.start.line + ': the reserved word "' + w + '" is used as a name') }
});

console.log(n + ' shaders compiled, ' + scanned + ' pieces of shader text scanned for reserved words');
console.log(bad ? bad + ' problem(s) found' : 'No problems found');
process.exit(bad ? 1 : 0);
