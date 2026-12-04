import { useState } from "react";
import { useParams, useLocation, useNavigate } from "react-router-dom";
import Header from "../../components/globales/Header";
import FichaProducto from "../../components/inicio/FichaProducto";
import Reportar from "../../components/inicio/Reportar";
import ReportarUsuario from "../../components/perfil/ReportarUsuario.jsx";
import { agregarProducto } from "../../services/carrito.service.js";
import { getCurrentUser } from "../../api/client.js";
import { usePerfilPublico } from "./usePerfilPublico.js";
import PerfilPublicoHeader from "./PerfilPublicoHeader.jsx";
import PerfilPublicoProductos from "./PerfilPublicoProductos.jsx";
import PerfilCalificaciones from "./PerfilCalificaciones.jsx";

/**
 * Perfil publico de un vendedor (accesible desde el producto).
 * Misma estructura visual que PerfilVendedor, pero sin edicion: en lugar del
 * boton "Agregar Producto" muestra "Enviar mensaje" y lista los productos en
 * venta del vendedor con el mismo diseño/animaciones de la pagina principal.
 */
export default function PerfilPublico() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state || {};
  const {
    vendedor,
    productos,
    contadores,
    cargando,
    error,
    siguiendo,
    cargandoSeguimiento,
    reportarAbierto,
    setReportarAbierto,
    esPerfilPropio,
    enviarMensaje,
    alternarSeguimiento,
  } = usePerfilPublico(id, state);

  const [productoDetalle, setProductoDetalle] = useState(null);
  const [productoReportado, setProductoReportado] = useState(null);

  /** RF104: agrega al carrito real; sin sesion redirige al login. */
  async function manejarAgregarCarrito(product, cantidad) {
    const compradorId = getCurrentUser()?.id;
    if (!compradorId) {
      navigate("/login");
      throw new Error("Inicia sesión para agregar productos al carrito");
    }
    await agregarProducto(product.id, cantidad);
  }

  /** RF62/RF63: abre el reporte del producto desde la ficha. */
  function manejarReportarProducto(product) {
    setProductoDetalle(null);
    setProductoReportado(product);
  }

  return (
    <div
      className="flex-1 flex flex-col min-w-0 overflow-y-auto"
      style={{ backgroundColor: "var(--color-surface-container-lowest)" }}
    >
      <Header title="Vendedor" showSearch={false} />

      <main
        className="flex-1 px-4 sm:px-6 lg:px-10 py-6 md:py-10 mx-auto w-full overflow-y-auto"
        style={{ maxWidth: "1200px" }}
      >
        <PerfilPublicoHeader
          vendedor={vendedor}
          contadores={contadores}
          productos={productos}
          siguiendo={siguiendo}
          cargandoSeguimiento={cargandoSeguimiento}
          esPerfilPropio={esPerfilPropio}
          onAlternarSeguimiento={alternarSeguimiento}
          onEnviarMensaje={enviarMensaje}
          onReportar={() => setReportarAbierto(true)}
        />

        <PerfilCalificaciones vendedorId={vendedor.id} />

        <PerfilPublicoProductos
          cargando={cargando}
          error={error}
          productos={productos}
          onVerDetalle={setProductoDetalle}
        />
      </main>

      {productoDetalle && (
        <FichaProducto
          product={productoDetalle}
          onClose={() => setProductoDetalle(null)}
          onReportar={manejarReportarProducto}
          onAgregarCarrito={manejarAgregarCarrito}
        />
      )}

      {productoReportado && (
        <Reportar
          producto={productoReportado}
          onClose={() => setProductoReportado(null)}
        />
      )}

      {reportarAbierto && (
        <ReportarUsuario
          usuario={{ id: vendedor.id, nombre: vendedor.nombre }}
          onClose={() => setReportarAbierto(false)}
        />
      )}
    </div>
  );
}
