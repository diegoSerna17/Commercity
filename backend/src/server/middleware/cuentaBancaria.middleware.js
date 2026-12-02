import {
  buscarCuentaBancaria,
  recifrarCuentaBancariaSiEsLegado,
  validarCuentaBancaria,
} from "../utils/cuentaBancaria.js";

/**
 * RF131/RF136/RF139: no se publica ni se reactiva un producto sin cuenta
 * bancaria completa. Se valida antes de multer para no dejar imagenes
 * huerfanas en uploads/ cuando la peticion se rechaza.
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
export async function exigirCuentaBancariaCompleta(req, res, next) {
  try {
    const fila = await recifrarCuentaBancariaSiEsLegado(
      await buscarCuentaBancaria(req.userId)
    );
    if (validarCuentaBancaria(fila).completa) return next();

    return res.status(409).json({
      success: false,
      error: {
        code: "CUENTA_BANCARIA_REQUERIDA",
        message:
          "Registra tu cuenta bancaria en Mi Tienda antes de publicar productos",
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Solo bloquea cuando el vendedor reactiva (estado = "activo"); pausar o dar
 * de baja una publicacion existente no exige cuenta bancaria.
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
export const exigirCuentaSiReactiva = (req, res, next) =>
  req.body?.estado === "activo"
    ? exigirCuentaBancariaCompleta(req, res, next)
    : next();
