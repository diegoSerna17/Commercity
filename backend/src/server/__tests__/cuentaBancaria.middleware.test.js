import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

// Mock del pool MySQL (sin BD real). Las rutas de productos pasan por
// authRequired, requireRoles, el middleware de cuenta bancaria y el controller.
vi.mock("mysql2/promise", () => {
  const queryInterna = vi.fn();
  const query = vi.fn((sql, ...resto) => {
    if (typeof sql === "string" && sql.includes("AS revocado")) {
      return Promise.resolve([[{ activo: 1, token_version: 0, revocado: 0 }], undefined]);
    }
    return queryInterna(sql, ...resto);
  });
  query.mockImplementation = (fn) => { queryInterna.mockImplementation(fn); return query; };
  query.mockImplementationOnce = (fn) => { queryInterna.mockImplementationOnce(fn); return query; };
  query.mockResolvedValue = (valor) => { queryInterna.mockResolvedValue(valor); return query; };
  query.mockRejectedValue = (error) => { queryInterna.mockRejectedValue(error); return query; };
  const pool = { query, getConnection: vi.fn() };
  return {
    __esModule: true,
    default: { createPool: vi.fn(() => pool) },
    __pool: pool,
  };
});

const { encryptSensitive } = await import("../utils/crypto.js");
const { __pool: pool } = await import("mysql2/promise");
const { default: app } = await import("../app.js");

const IMAGEN_JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(24)]);

const tokenVendedor = jwt.sign(
  { id: 2, email: "juan.giraldo@commercity.com", token_version: 0 },
  process.env.JWT_SECRET,
  { issuer: "commercity-api", audience: "commercity-clients", expiresIn: "1h" }
);

const cuentaCompleta = () => ({
  id: 1,
  usuario_id: 2,
  titular_nombre: encryptSensitive("Vendedor de Prueba", { aad: "2" }),
  banco: "Bancolombia",
  tipo_cuenta: "ahorros",
  numero_cuenta: encryptSensitive("1234567890", { aad: "2" }),
  es_commercity: 0,
  updated_at: null,
});

const cuentaIncompleta = () => ({
  ...cuentaCompleta(),
  banco: null,
});

/** Auth OK + rol vendedor; el resto lo decide cada test. */
function mockVendedor(extra = () => [[], undefined]) {
  pool.query.mockImplementation((sql) => {
    if (sql.includes("tokens_invalidados") && !sql.includes("AS revocado")) {
      return [[], undefined];
    }
    if (sql.includes("FROM usuario_roles")) return [[{ nombre: "vendedor" }], undefined];
    return extra(sql);
  });
}

function publicarProducto() {
  return request(app)
    .post("/api/productos")
    .set("Authorization", `Bearer ${tokenVendedor}`)
    .field("nombre", "Producto de prueba")
    .field("descripcion", "Descripcion")
    .field("precio", "25000")
    .field("stock", "10")
    .field("categoria", "Tecnologia")
    .attach("imagen", IMAGEN_JPEG, "foto.jpg");
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Cuenta bancaria obligatoria para publicar (RF131/RF136/RF139)", () => {
  it("sin cuenta bancaria: 409 y no inserta el producto", async () => {
    // Arrange
    mockVendedor((sql) => {
      if (sql.includes("FROM datos_bancarios")) return [[], undefined];
      return [[], undefined];
    });

    // Act
    const res = await publicarProducto();

    // Assert
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CUENTA_BANCARIA_REQUERIDA");
    expect(
      pool.query.mock.calls.some(([sql]) =>
        String(sql).includes("INSERT INTO productos")
      )
    ).toBe(false);
  });

  it("cuenta bancaria incompleta: 409", async () => {
    // Arrange
    mockVendedor((sql) => {
      if (sql.includes("FROM datos_bancarios")) return [[cuentaIncompleta()], undefined];
      return [[], undefined];
    });

    // Act
    const res = await publicarProducto();

    // Assert
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CUENTA_BANCARIA_REQUERIDA");
  });

  it("cuenta bancaria completa: publica el producto (201)", async () => {
    // Arrange
    mockVendedor((sql) => {
      if (sql.includes("FROM datos_bancarios")) return [[cuentaCompleta()], undefined];
      if (sql.includes("INSERT INTO categorias")) return [{ insertId: 5 }, undefined];
      if (sql.includes("INSERT INTO productos")) return [{ insertId: 999 }, undefined];
      return [[], undefined];
    });

    // Act
    const res = await publicarProducto();

    // Assert
    expect(res.status).toBe(201);
    expect(res.body.data.id).toBe(999);
    expect(
      pool.query.mock.calls.some(([sql]) =>
        String(sql).includes("INSERT INTO productos")
      )
    ).toBe(true);
  });

  it("reactivar sin cuenta bancaria: 409 y no actualiza el producto", async () => {
    // Arrange
    mockVendedor((sql) => {
      if (sql.includes("FROM datos_bancarios")) return [[], undefined];
      return [[], undefined];
    });

    // Act
    const res = await request(app)
      .patch("/api/productos/5/estado")
      .set("Authorization", `Bearer ${tokenVendedor}`)
      .send({ estado: "activo" });

    // Assert
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CUENTA_BANCARIA_REQUERIDA");
    expect(
      pool.query.mock.calls.some(([sql]) =>
        String(sql).includes("UPDATE productos SET pausado")
      )
    ).toBe(false);
  });

  it("pausar sin cuenta bancaria: 200 (no se exige cuenta)", async () => {
    // Arrange
    mockVendedor((sql) => {
      if (sql.includes("SELECT id, pausado, eliminado_por_vendedor FROM productos")) {
        return [[{ id: 5, pausado: 0, eliminado_por_vendedor: 0 }], undefined];
      }
      if (sql.includes("UPDATE productos SET pausado = ?")) {
        return [{ affectedRows: 1 }, undefined];
      }
      return [[], undefined];
    });

    // Act
    const res = await request(app)
      .patch("/api/productos/5/estado")
      .set("Authorization", `Bearer ${tokenVendedor}`)
      .send({ estado: "pausado" });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ id: 5, estado: "pausado" });
    expect(
      pool.query.mock.calls.some(([sql]) =>
        String(sql).includes("FROM datos_bancarios")
      )
    ).toBe(false);
  });

  it("si falla la consulta de la cuenta: 500 (delega al manejador de errores)", async () => {
    // Arrange
    mockVendedor((sql) => {
      if (sql.includes("FROM datos_bancarios")) throw new Error("BD caida");
      return [[], undefined];
    });

    // Act
    const res = await publicarProducto();

    // Assert
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe("INTERNAL_ERROR");
  });
});
