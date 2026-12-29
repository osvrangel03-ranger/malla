// Arma un APK de prueba con la PWA adentro, sin Gradle ni dependencias.
// Uso: bun run apk    (necesita ANDROID_HOME con build-tools y una plataforma, y JAVA_HOME)
// Se firma con la llave de depuración de Android: sirve para probar, no para Google Play.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ANDROID = path.join(APP_DIR, 'android');
const OUT = path.join(APP_DIR, 'apk');
const WORK = path.join(OUT, 'build');
const { ANDROID_HOME, JAVA_HOME } = process.env;
if (!ANDROID_HOME || !JAVA_HOME) throw new Error('Define ANDROID_HOME y JAVA_HOME.');
if (!fs.existsSync(path.join(APP_DIR, 'dist/index.html'))) throw new Error('Falta dist/: corre bun run build.');

const newest = (folder) => {
  const dir = path.join(ANDROID_HOME, folder);
  const versions = fs.readdirSync(dir).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  return path.join(dir, versions[versions.length - 1]);
};
const tools = newest('build-tools');
const androidJar = path.join(newest('platforms'), 'android.jar');
const exe = process.platform === 'win32' ? '.exe' : '';
const java = path.join(JAVA_HOME, 'bin', `java${exe}`);
const run = (command, args) => execFileSync(command, args, { stdio: ['ignore', 'inherit', 'inherit'] });
const version = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'package.json'), 'utf8')).version;
// La página avisa a los teléfonos cuál es la última: debe decir lo mismo que la APK.
const published = JSON.parse(fs.readFileSync(path.join(APP_DIR, '../web/version.json'), 'utf8')).version;
if (published !== version) throw new Error(`web/version.json dice ${published} y la app es ${version}.`);

fs.rmSync(WORK, { recursive: true, force: true });
fs.mkdirSync(path.join(WORK, 'classes'), { recursive: true });
fs.cpSync(path.join(ANDROID, 'res'), path.join(WORK, 'res'), { recursive: true });
fs.copyFileSync(path.join(APP_DIR, 'public/maskable-512.png'), path.join(WORK, 'res/drawable/icon.png'));
fs.cpSync(path.join(APP_DIR, 'dist'), path.join(WORK, 'assets/www'), { recursive: true });

const aapt2 = path.join(tools, `aapt2${exe}`);
run(aapt2, ['compile', '--dir', path.join(WORK, 'res'), '-o', path.join(WORK, 'res.zip')]);
run(aapt2, [
  'link', '-I', androidJar, '--manifest', path.join(ANDROID, 'AndroidManifest.xml'),
  '--min-sdk-version', '26', '--target-sdk-version', '36',
  '--version-code', String(Math.floor(Date.now() / 60_000)), '--version-name', `${version}-beta`,
  '-o', path.join(WORK, 'base.apk'), path.join(WORK, 'res.zip'),
]);
run(path.join(JAVA_HOME, 'bin', `javac${exe}`), [
  '--release', '17', '-encoding', 'UTF-8', '-Xlint:-options', '-classpath', androidJar,
  '-d', path.join(WORK, 'classes'), 
  ...fs.readdirSync(path.join(ANDROID, 'src')).map((file) => path.join(ANDROID, 'src', file)),
]);
const classes = fs
  .readdirSync(path.join(WORK, 'classes'), { recursive: true })
  .filter((file) => file.endsWith('.class'))
  .map((file) => path.join(WORK, 'classes', file));
run(java, [
  '-cp', path.join(tools, 'lib/d8.jar'), 'com.android.tools.r8.D8', '--release',
  '--min-api', '26', '--lib', androidJar, '--output', WORK, ...classes,
]);
// Los archivos web entran con jar: en Windows, aapt2 -A guarda las subcarpetas con "\\"
// y Android no los encuentra.
const jar = path.join(JAVA_HOME, 'bin', `jar${exe}`);
run(jar, [
  '--update', '--no-manifest', '--file', path.join(WORK, 'base.apk'), '-C', WORK, 'classes.dex',
  '-C', WORK, 'assets',
]);
const entries = execFileSync(jar, ['--list', '--file', path.join(WORK, 'base.apk')], { encoding: 'utf8' }).split(/\r?\n/);
if (!entries.includes('assets/www/index.html')) throw new Error('La app web no quedó dentro del APK.');
run(path.join(tools, `zipalign${exe}`), ['-f', '-P', '16', '4', path.join(WORK, 'base.apk'), path.join(WORK, 'aligned.apk')]);

const result = path.join(OUT, `Malla-Beta-${version}.apk`);
run(java, [
  '-jar', path.join(tools, 'lib/apksigner.jar'), 'sign',
  '--ks', path.join(os.homedir(), '.android/debug.keystore'), '--ks-pass', 'pass:android',
  '--v4-signing-enabled', 'false', '--out', result, path.join(WORK, 'aligned.apk'),
]);
fs.rmSync(WORK, { recursive: true, force: true });
console.log(`${result} (${(fs.statSync(result).size / 1024 / 1024).toFixed(1)} MB)`);
