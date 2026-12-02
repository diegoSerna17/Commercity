#!/usr/bin/env node
// setup.mjs - Instalador unico de CommerCity (backend, frontend, movil, escritorio y BD local)
//
// Uso (desde la raiz del repo, en Windows, Linux o Mac):
//   npm run setup                         instala todo y pregunta por la BD
//   npm run setup -- --sin-bd             no toca MySQL
//   npm run setup -- --omitir=escritorio  salta modulos (backend,frontend,movil,escritorio)
//   npm run setup -- --ayuda
//
// Sin dependencias externas: solo modulos nativos de Node.
// Seguridad: solo crea y carga la BD LOCAL commercity_dev. Nunca toca las bases
// compartidas del equipo ni copia credenciales reales.

import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const ES_WINDOWS = process.platform === "win32";
const NODE_MINIMO = 22;
const BD_LOCAL = "commercity_dev";
const BD_COMPARTIDAS = ["commercity_v2", "commercycity_v2", "commercy_v2"];

const MODULOS = [
  { id: "backend", carpeta: "backend" },
  { id: "frontend", carpeta: "frontend" },
  { id: "movil", carpeta: "apps/movil" },
  { id: "escritorio", carpeta: "apps/escritorio" },
];

// JS Lectura de argumentos
const args = process.argv.slice(2);
const sinBd = args.includes("--sin-bd");
const omitir = (args.find((a) => a.startsWith("--omitir=")) || "")
  .replace("--omitir=", "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

if (args.includes("--ayuda") || args.includes("-h")) {
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 9).join("\n"));
  process.exit(0);
}

// JS Utilidades de consola
const color = (c, t) => (process.stdout.isTTY ? `\x1b[${c}m${t}\x1b[0m` : t);
const ok = (t) => console.log(color(32, "  [OK] ") + t);
const aviso = (t) => console.log(color(33, "  [!]  ") + t);
const fallo = (t) => console.log(color(31, "  [X]  ") + t);
const paso = (n, t) => console.log("\n" + color(36, `${n}. ${t}`));

function ejecutar(cmd, cmdArgs, opciones = {}) {
  return spawnSync(cmd, cmdArgs, {
    stdio: "inherit",
    shell: ES_WINDOWS, // npm es npm.cmd en Windows
    ...opciones,
  });
}

function existeComando(cmd) {
  const r = spawnSync(cmd, ["--version"], { stdio: "pipe", shell: ES_WINDOWS });
  return r.status === 0 ? String(r.stdout).trim() : null;
}

// JS Preguntas interactivas (la contrasena no se muestra en pantalla)
function preguntar(texto, { oculto = false, defecto = "" } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (oculto) {
      rl._writeToOutput = (s) => {
        if (s.includes(texto)) rl.output.write(s);
      };
    }
    const sufijo = defecto ? ` (${defecto})` : "";
    rl.question(`  ${texto}${sufijo}: `, (r) => {
      rl.close();
      if (oculto) process.stdout.write("\n");
      resolve(r.trim() || defecto);
    });
  });
}

// JS Paso 1: requisitos
function verificarRequisitos() {
  paso(1, "Verificando requisitos");
  const mayor = Number(process.versions.node.split(".")[0]);
  if (mayor < NODE_MINIMO) {
    fallo(`Node ${process.versions.node} detectado; se necesita ${NODE_MINIMO}+ (ver frontend/.nvmrc).`);
    process.exit(1);
  }
  ok(`Node ${process.versions.node}`);

  const npm = existeComando("npm");
  if (!npm) {
    fallo("npm no esta disponible en el PATH.");
    process.exit(1);
  }
  ok(`npm ${npm}`);

  const mysql = existeComando("mysql");
  if (mysql) ok(`Cliente MySQL: ${mysql}`);
  else aviso("No se encontro el cliente 'mysql' en el PATH; se saltara la base de datos.");
  return Boolean(mysql);
}

// JS Paso 2: dependencias de cada modulo
function instalarDependencias() {
  paso(2, "Instalando dependencias");
  const resultados = [];
  for (const m of MODULOS) {
    const dir = path.join(RAIZ, m.carpeta);
    if (omitir.includes(m.id)) {
      aviso(`${m.id}: omitido por --omitir`);
      continue;
    }
    if (!fs.existsSync(path.join(dir, "package.json"))) {
      aviso(`${m.id}: no existe ${m.carpeta}/package.json, se salta`);
      continue;
    }
    const usaCi = fs.existsSync(path.join(dir, "package-lock.json"));
    console.log(`\n  -> ${m.id} (${usaCi ? "npm ci" : "npm install"})`);
    const r = ejecutar("npm", [usaCi ? "ci" : "install", "--no-audit", "--no-fund"], { cwd: dir });
    if (r.status === 0) ok(`${m.id} listo`);
    else fallo(`${m.id} fallo (codigo ${r.status}); revisa el error de arriba`);
    resultados.push({ id: m.id, ok: r.status === 0 });
  }
  return resultados;
}

// JS Paso 3: backend/.env con secretos aleatorios y BD local
function leerEnv(archivo) {
  const env = {};
  for (const linea of fs.readFileSync(archivo, "utf8").split(/\r?\n/)) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (m) env[m[1]] = m[2];
  }
  return env;
}

function fijarVariable(texto, clave, valor) {
  const re = new RegExp(`^${clave}=.*$`, "m");
  return re.test(texto) ? texto.replace(re, `${clave}=${valor}`) : `${texto.trimEnd()}\n${clave}=${valor}\n`;
}

function prepararEnv() {
  paso(3, "Configurando backend/.env");
  const ejemplo = path.join(RAIZ, "backend", ".env.example");
  const destino = path.join(RAIZ, "backend", ".env");

  if (fs.existsSync(destino)) {
    const env = leerEnv(destino);
    ok("backend/.env ya existe; no se modifica");
    if (BD_COMPARTIDAS.includes(env.DB_NAME)) {
      aviso(`Tu .env apunta a la BD compartida (${env.DB_NAME}). La carga local se hara igual sobre ${BD_LOCAL}.`);
    }
    return { creado: false, env };
  }
  if (!fs.existsSync(ejemplo)) {
    fallo("No existe backend/.env.example");
    return { creado: false, env: {} };
  }

  let texto = fs.readFileSync(ejemplo, "utf8");
  texto = fijarVariable(texto, "DB_NAME", BD_LOCAL);
  texto = fijarVariable(texto, "JWT_SECRET", crypto.randomBytes(48).toString("hex"));
  texto = fijarVariable(texto, "CRYPTO_SECRET_KEY", crypto.randomBytes(48).toString("hex"));
  fs.writeFileSync(destino, texto);
  ok(`backend/.env creado (DB_NAME=${BD_LOCAL}, JWT_SECRET y CRYPTO_SECRET_KEY aleatorios)`);
  return { creado: true, env: leerEnv(destino) };
}

// JS Paso 4: base de datos local
function cargarSql(archivo, conexion) {
  const sql = fs.readFileSync(path.join(RAIZ, archivo), "utf8");
  const r = spawnSync(
    "mysql",
    ["-h", conexion.host, "-P", conexion.port, "-u", conexion.user, "--default-character-set=utf8mb4"],
    {
      input: sql,
      stdio: ["pipe", "inherit", "inherit"],
      shell: ES_WINDOWS,
      env: { ...process.env, MYSQL_PWD: conexion.password }, // la clave no viaja en argumentos
      maxBuffer: 64 * 1024 * 1024,
    }
  );
  return r.status === 0;
}

async function configurarBd(hayMysql, { creado, env }) {
  paso(4, `Base de datos local (${BD_LOCAL})`);
  if (sinBd) return aviso("Omitida por --sin-bd"), false;
  if (!hayMysql) return aviso("Omitida: instala MySQL 8 y vuelve a correr 'npm run setup'"), false;
  if (!process.stdin.isTTY) return aviso("Omitida: la terminal no es interactiva"), false;

  const r = await preguntar(`Crear/recrear la BD ${BD_LOCAL}? Borra sus datos locales (s/N)`);
  if (!/^s/i.test(r)) return aviso("Omitida por el usuario"), false;

  const conexion = {
    host: await preguntar("Host MySQL", { defecto: env.DB_HOST || "localhost" }),
    port: await preguntar("Puerto", { defecto: env.DB_PORT || "3306" }),
    user: await preguntar("Usuario MySQL", { defecto: "root" }),
    password: await preguntar("Contrasena MySQL", { oculto: true }),
  };

  console.log("\n  -> Aplicando schema_commercity.sql");
  if (!cargarSql("schema_commercity.sql", conexion)) return fallo("El esquema fallo; revisa usuario/contrasena"), false;
  ok("Esquema creado");

  const seed = await preguntar("Cargar datos de prueba (seed)? (S/n)");
  if (!/^n/i.test(seed)) {
    console.log("\n  -> Aplicando seed_commercity.sql");
    if (cargarSql("seed_commercity.sql", conexion)) ok("Datos de prueba cargados");
    else aviso("El seed fallo; el esquema quedo creado");
  }

  console.log("\n  -> Aplicando migraciones pendientes");
  const mig = ejecutar("npm", ["run", "db:migrate"], {
    cwd: path.join(RAIZ, "backend"),
    env: {
      ...process.env,
      DB_HOST: conexion.host,
      DB_PORT: conexion.port,
      DB_USER: conexion.user,
      DB_PASSWORD: conexion.password,
      DB_NAME: BD_LOCAL,
    },
  });
  if (mig.status === 0) ok("Migraciones al dia");
  else aviso("Las migraciones fallaron; revisa el mensaje de arriba");

  // JS Guardar la conexion en .env solo si este instalador lo creo
  if (creado) {
    const destino = path.join(RAIZ, "backend", ".env");
    let texto = fs.readFileSync(destino, "utf8");
    texto = fijarVariable(texto, "DB_HOST", conexion.host);
    texto = fijarVariable(texto, "DB_PORT", conexion.port);
    texto = fijarVariable(texto, "DB_USER", conexion.user);
    texto = fijarVariable(texto, "DB_PASSWORD", conexion.password);
    fs.writeFileSync(destino, texto);
    ok("Conexion guardada en backend/.env (archivo ignorado por git)");
  } else {
    aviso(`Revisa que backend/.env use DB_NAME=${BD_LOCAL} y estas credenciales`);
  }
  return true;
}

// JS Resumen final
function resumen(deps, bdLista) {
  paso(5, "Resumen");
  for (const d of deps) (d.ok ? ok : fallo)(d.id);
  (bdLista ? ok : aviso)(bdLista ? `BD ${BD_LOCAL} lista` : "BD sin configurar");
  console.log(`
  Para arrancar (cada uno en su terminal):
    cd backend          && npm run dev     -> API en http://localhost:3000
    cd frontend         && npm run dev     -> Web en http://localhost:5173
    cd apps/movil       && npm start       -> Movil en http://localhost:8080
    cd apps/escritorio  && npm start       -> Escritorio (Electron)

  Notas:
    - MySQL necesita event_scheduler=ON para los eventos del esquema.
    - La contrasena de las cuentas de prueba la entrega el lider por canal privado.
`);
  if (deps.some((d) => !d.ok)) process.exitCode = 1;
}

// RE Flujo principal
console.log(color(36, "\n=== Instalador CommerCity ==="));
const hayMysql = verificarRequisitos();
const deps = instalarDependencias();
const infoEnv = prepararEnv();
const bdLista = await configurarBd(hayMysql, infoEnv);
resumen(deps, bdLista);
