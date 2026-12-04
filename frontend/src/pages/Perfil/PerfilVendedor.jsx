import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../../components/globales/Header";
import AgregarProducto from "../../components/perfil/AgregarProducto";
import SeguidoresModal from "../../components/perfil/SeguidoresModal";
import Modal from "../../components/globales/Modal";
import FichaProducto from "../../components/inicio/FichaProducto";
import GrillaMisProductos from "./GrillaMisProductos";
import PerfilCabecera from "./PerfilCabecera";
import PerfilPestanas from "./PerfilPestanas";
import PerfilCalificaciones from "./PerfilCalificaciones.jsx";
import { getCurrentUser } from "../../api/client.js";
import { usePerfilVendedor } from "./usePerfilVendedor.js";
import { agregarProducto } from "../../services/carrito.service.js";
import { obtenerMiCuentaBancaria } from "../../services/tienda.service.js";

export default function PerfilVendedor() {
  const navigate = useNavigate();
  const usuarioActual = getCurrentUser();
  const esVendedor = (usuarioActual?.roles ?? []).includes("vendedor");
  const [productoAEliminar, setProductoAEliminar] = useState(null);
  const [eliminandoProducto, setEliminandoProducto] = useState(false);
  const [productoDetalle, setProductoDetalle] = useState(null);
  const [cuentaBancaria, setCuentaBancaria] = useState(null);
  const {
    nombrePerfil,
    productos,
    feed,
    seguidores,
    siguiendo,
    setActiveTab,
    isMisProductos,
    bioText,
    isEditingBio,
    bioDraft,
    setBioDraft,
    editBio,
    cancelEditBio,
    saveBio,
    avisoBio,
    avatarSrc,
    avatarError,
    setAvatarError,
    avisoAvatar,
    handleAvatarChange,
    avatarInputRef,
    textareaRef,
    brokenImages,
    setBrokenImages,
    mostrarAgregarProducto,
    setMostrarAgregarProducto,
    productoEnEdicion,
    setProductoEnEdicion,
    mostrarSeguidores,
    setMostrarSeguidores,
    tabInicialSeguidores,
    abrirSeguidores,
    recargarSeguidores,
    handleAgregarProducto,
    handleActualizarProducto,
    handleCambiarEstadoProducto,
    handleEliminarProducto,
  } = usePerfilVendedor({ esVendedor });

  // RF131/RF136/RF139: sin cuenta bancaria registrada no se puede publicar.
  useEffect(() => {
    if (!esVendedor) return undefined;

    let activo = true;
    obtenerMiCuentaBancaria()
      .then((res) => {
        if (activo) setCuentaBancaria(res?.data ?? null);
      })
      .catch(() => {
        // Si la consulta falla no se bloquea el perfil: el backend sigue
        // validando la cuenta al publicar (409).
        if (activo) setCuentaBancaria(null);
      });

    return () => {
      activo = false;
    };
  }, [esVendedor]);

  const cuentaPendiente = esVendedor && cuentaBancaria?.registrado === false;

  /** RF104: un vendedor no compra su propio producto; el backend lo rechaza. */
  async function manejarAgregarCarrito(product, cantidad) {
    if (!usuarioActual) {
      navigate("/login");
      throw new Error("Inicia sesión para agregar productos al carrito");
    }
    await agregarProducto(product.id, cantidad);
  }

  /** RF55: la baja se confirma en un modal accesible, no en window.confirm. */
  async function confirmarEliminarProducto() {
    if (!productoAEliminar) return;
    setEliminandoProducto(true);
    try {
      await handleEliminarProducto(productoAEliminar.id);
      setProductoAEliminar(null);
    } catch {
      // Si la baja falla, la publicacion sigue visible en la grilla.
    } finally {
      setEliminandoProducto(false);
    }
  }

  return (
    <div
      className="flex-1 flex flex-col min-w-0 overflow-y-auto"
      style={{ backgroundColor: "var(--color-surface-container-lowest)" }}
    >
      <Header title="Perfil" showSearch={false} />

      <main
        className="flex-1 px-4 sm:px-6 lg:px-10 py-6 md:py-10 mx-auto w-full overflow-y-auto"
        style={{ maxWidth: "1200px" }}
      >
        {cuentaPendiente && (
          <div
            role="status"
            className="mb-6 flex flex-col gap-3 rounded-card border border-brand-orange/40 bg-brand-orange/10 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-body-sm font-semibold text-on-surface">
              Registra tu cuenta bancaria en Mi Tienda antes de publicar
              productos.
            </p>
            <button
              type="button"
              onClick={() => navigate("/store")}
              className="rounded-full bg-brand-orange px-4 py-2 text-body-sm font-bold text-brand-dark-text transition hover:opacity-90"
            >
              Ir a Mi Tienda
            </button>
          </div>
        )}

        <PerfilCabecera
          nombrePerfil={nombrePerfil}
          avatarSrc={avatarSrc}
          avatarError={avatarError}
          avisoAvatar={avisoAvatar}
          onAvatarError={() => setAvatarError(true)}
          avatarInputRef={avatarInputRef}
          onAvatarChange={handleAvatarChange}
          isMisProductos={isMisProductos}
          puedeAgregarProducto={!cuentaPendiente}
          seguidores={seguidores}
          siguiendo={siguiendo}
          productos={productos}
          onAbrirSeguidores={abrirSeguidores}
          onAgregarProducto={() => setMostrarAgregarProducto(true)}
          bioText={bioText}
          isEditingBio={isEditingBio}
          bioDraft={bioDraft}
          avisoBio={avisoBio}
          textareaRef={textareaRef}
          onEditBio={editBio}
          onCancelBio={cancelEditBio}
          onSaveBio={saveBio}
          onChangeBioDraft={setBioDraft}
        />

        <PerfilPestanas
          isMisProductos={isMisProductos}
          onCambiarTab={setActiveTab}
          mostrarMisProductos={esVendedor}
        />

        {esVendedor && <PerfilCalificaciones vendedorId={usuarioActual?.id} />}

        <GrillaMisProductos
          productos={isMisProductos ? productos : feed}
          brokenImages={brokenImages}
          onImagenRota={(id) =>
            setBrokenImages((prev) => ({ ...prev, [id]: true }))
          }
          isMisProductos={isMisProductos}
          onEditar={setProductoEnEdicion}
          onCambiarEstado={handleCambiarEstadoProducto}
          onVerDetalle={setProductoDetalle}
          onEliminar={(id) =>
            setProductoAEliminar(
              productos.find((producto) => String(producto.id) === String(id)) ??
                { id }
            )
          }
        />
      </main>

      {productoDetalle && (
        <FichaProducto
          product={productoDetalle}
          onClose={() => setProductoDetalle(null)}
          onAgregarCarrito={manejarAgregarCarrito}
        />
      )}

      {mostrarAgregarProducto && (
        <AgregarProducto
          onCancel={() => setMostrarAgregarProducto(false)}
          onSubmit={handleAgregarProducto}
        />
      )}

      {productoEnEdicion && (
        <AgregarProducto
          producto={productoEnEdicion}
          onCancel={() => setProductoEnEdicion(null)}
          onSubmit={handleActualizarProducto}
        />
      )}

      {mostrarSeguidores && (
        <SeguidoresModal
          key={tabInicialSeguidores}
          datos={{ usuario: nombrePerfil, seguidores, siguiendo }}
          initialTab={tabInicialSeguidores}
          onClose={() => setMostrarSeguidores(false)}
          onChanged={recargarSeguidores}
        />
      )}

      <Modal
        abierto={Boolean(productoAEliminar)}
        onClose={() => setProductoAEliminar(null)}
        tituloId="perfil-eliminar-producto-titulo"
        panelClassName="max-w-lg rounded-hero border border-figma-divider bg-auth-card-bg p-6 sm:p-10 shadow-2xl"
      >
        <h4
          id="perfil-eliminar-producto-titulo"
          className="text-headline-sm font-bold text-on-surface mb-4"
        >
          ¿Eliminar la publicacion?
        </h4>
        <p className="text-brand-muted-text text-body-sm leading-6 mb-8">
          Se dara de baja &quot;{productoAEliminar?.name}&quot;. Los pedidos y las
          calificaciones existentes se conservan.
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => setProductoAEliminar(null)}
            className="flex-1 rounded-card border border-figma-divider bg-transparent px-4 py-3 text-body-sm font-bold text-brand-muted-text transition hover:bg-input-bg"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={confirmarEliminarProducto}
            disabled={eliminandoProducto}
            className="flex-1 rounded-card bg-brand-orange px-4 py-3 text-body-sm font-bold text-brand-dark-text transition hover:opacity-90 disabled:opacity-60"
          >
            {eliminandoProducto ? "Eliminando..." : "Si, dar de baja"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
