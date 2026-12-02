import { Router } from "express";
import {
  getProductos,
  getCategorias,
  getVendedores,
  getProductoDetalle,
  validarStockProducto,
  crearProductoVendedor,
  editarProductoVendedor,
  getMisProductos,
  cambiarEstadoProductoVendedor,
  eliminarProductoVendedor,
} from "../controllers/productos.controllers.js";
import { authRequired } from "../middleware/auth.middleware.js";
import { requireRoles } from "../middleware/role.middleware.js";
import { subirImagen } from "../config/multer.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  exigirCuentaBancariaCompleta,
  exigirCuentaSiReactiva,
} from "../middleware/cuentaBancaria.middleware.js";
import {
  catalogoQuerySchema,
  productoIdParamsSchema,
  validarStockQuerySchema,
  crearProductoSchema,
  editarProductoSchema,
  misProductosQuerySchema,
  estadoProductoVendedorSchema,
} from "../schemas/productos.schema.js";

const router = Router();

// Panel Principal (RF91-RF98): catalogo publico con busqueda, filtros y paginacion
router.get("/productos", validate(catalogoQuerySchema, "query"), getProductos);
router.get("/categorias", getCategorias);
router.get("/vendedores", validate(misProductosQuerySchema, "query"), getVendedores);

// Gestion de productos del vendedor (RF45-RF49, RF54)
// Integrado desde Jose Yepes (2026-08-12). Fix 4.1: usa el JWT del vendedor
// (authRequired + requireRoles), no un ID fijo. mis-productos va ANTES de /:id
// para evitar que Express lo tome como id.
router.get(
  "/productos/mis-productos",
  authRequired,
  requireRoles(["vendedor"]),
  validate(misProductosQuerySchema, "query"),
  getMisProductos
);

// Detalle de producto (RF81/RF82) y validacion de stock (RF83/RF88)
// Integrado desde Carlos Perea (2026-08-09). El listado /productos NO se
// duplica: sigue siendo del Panel Principal.
router.get(
  "/productos/:id/validar-stock",
  validate(productoIdParamsSchema, "params"),
  validate(validarStockQuerySchema, "query"),
  validarStockProducto
);
router.get(
  "/productos/:id",
  validate(productoIdParamsSchema, "params"),
  getProductoDetalle
);

router.post(
  "/productos",
  authRequired,
  requireRoles(["vendedor"]),
  // RF131/RF139: la cuenta bancaria se valida antes de multer para no dejar
  // la imagen huerfana en uploads/ cuando la publicacion se rechaza (409).
  exigirCuentaBancariaCompleta,
  subirImagen("imagen"),
  validate(crearProductoSchema),
  crearProductoVendedor
);
router.put(
  "/productos/:id",
  authRequired,
  requireRoles(["vendedor"]),
  validate(productoIdParamsSchema, "params"),
  subirImagen("imagen"),
  validate(editarProductoSchema),
  editarProductoVendedor
);

// RF55: pausar/reactivar y baja logica propia del vendedor.
router.patch(
  "/productos/:id/estado",
  authRequired,
  requireRoles(["vendedor"]),
  validate(productoIdParamsSchema, "params"),
  validate(estadoProductoVendedorSchema),
  // RF131/RF139: reactivar una publicacion exige cuenta bancaria completa.
  exigirCuentaSiReactiva,
  cambiarEstadoProductoVendedor
);
router.delete(
  "/productos/:id",
  authRequired,
  requireRoles(["vendedor"]),
  validate(productoIdParamsSchema, "params"),
  eliminarProductoVendedor
);

export default router;
