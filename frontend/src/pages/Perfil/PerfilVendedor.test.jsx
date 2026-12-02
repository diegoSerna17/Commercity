import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PerfilVendedor from "./PerfilVendedor.jsx";
import {
  actualizarProducto,
  cambiarEstadoProducto,
  crearProducto,
  eliminarProductoPropio,
  listarMisProductos,
  listarProductos,
} from "../../services/productos.service.js";
import {
  listarSeguidores,
  listarSiguiendo,
} from "../../services/seguidores.service.js";
import { listarCalificacionesVendedor } from "../../services/calificaciones.service.js";
import {
  actualizarPerfil,
  obtenerMiUsuario,
} from "../../services/usuarios.service.js";
import { obtenerMiCuentaBancaria } from "../../services/tienda.service.js";
import { getCurrentUser, setCurrentUser } from "../../api/client.js";
import {
  crearArchivoImagen,
  mockFileReader,
  usuarioFalso,
} from "../../test/utils.jsx";

vi.mock("../../components/globales/Header", () => ({
  default: ({ title }) => <h1>{title}</h1>,
}));

vi.mock("../../components/perfil/AgregarProducto", () => ({
  default: ({ producto, onCancel, onSubmit }) => (
    <div>
      <p>{producto ? `Editar ${producto.nombre}` : "Nuevo producto"}</p>
      <button
        type="button"
        onClick={() => onSubmit({ nombre: "Producto nuevo" }, "imagen.png")}
      >
        Enviar formulario
      </button>
      <button type="button" onClick={onCancel}>
        Cancelar formulario
      </button>
    </div>
  ),
}));

vi.mock("../../components/perfil/SeguidoresModal", () => ({
  default: ({ datos, initialTab, onClose, onChanged }) => (
    <div>
      <p>{`Modal ${initialTab}: ${datos.usuario} ${datos.seguidores.length}/${datos.siguiendo.length}`}</p>
      <button type="button" onClick={onChanged}>
        Recargar sociales
      </button>
      <button type="button" onClick={onClose}>
        Cerrar modal
      </button>
    </div>
  ),
}));

vi.mock("../../services/productos.service.js", () => ({
  listarMisProductos: vi.fn(),
  listarProductos: vi.fn(),
  crearProducto: vi.fn(),
  actualizarProducto: vi.fn(),
  cambiarEstadoProducto: vi.fn(),
  eliminarProductoPropio: vi.fn(),
}));

vi.mock("../../services/usuarios.service.js", () => ({
  actualizarPerfil: vi.fn(),
  obtenerMiUsuario: vi.fn(),
}));

vi.mock("../../services/tienda.service.js", () => ({
  obtenerMiCuentaBancaria: vi.fn(),
}));

vi.mock("../../services/seguidores.service.js", () => ({
  listarSeguidores: vi.fn(),
  listarSiguiendo: vi.fn(),
}));

vi.mock("../../services/calificaciones.service.js", () => ({
  listarCalificacionesVendedor: vi.fn(),
}));

vi.mock("../../api/client.js", () => ({
  getCurrentUser: vi.fn(),
  setCurrentUser: vi.fn(),
}));

function productoApi(sobreescribir = {}) {
  return {
    id: 1,
    nombre: "Teclado mecanico",
    precio: 100000,
    descuento_porcentaje: 10,
    stock: 5,
    imagen_url: "/uploads/teclado.png",
    categoria_nombre: "Tecnologia",
    ...sobreescribir,
  };
}

function usuarioSocial(sobreescribir = {}) {
  return {
    id: 3,
    nombre_completo: "Carla Ruiz",
    foto_perfil: null,
    ...sobreescribir,
  };
}

function prepararCarga({
  productos = [productoApi()],
  siguiendo = [usuarioSocial()],
  seguidores = [usuarioSocial({ id: 4, nombre_completo: "Beto Diaz" })],
} = {}) {
  listarMisProductos.mockResolvedValue({ data: { productos } });
  listarSiguiendo.mockResolvedValue({ data: siguiendo });
  listarSeguidores.mockResolvedValue({ data: seguidores });
}

function renderPerfil() {
  return render(
    <MemoryRouter>
      <PerfilVendedor />
    </MemoryRouter>
  );
}

describe("PerfilVendedor", () => {
  beforeEach(() => {
    listarMisProductos.mockReset();
    listarProductos.mockReset();
    crearProducto.mockReset();
    actualizarProducto.mockReset();
    cambiarEstadoProducto.mockReset();
    eliminarProductoPropio.mockReset();
    listarSiguiendo.mockReset();
    listarSeguidores.mockReset();
    listarSiguiendo.mockResolvedValue({ data: [] });
    listarSeguidores.mockResolvedValue({ data: [] });
    listarMisProductos.mockResolvedValue({ data: { productos: [] } });
    listarCalificacionesVendedor.mockReset();
    listarCalificacionesVendedor.mockResolvedValue({
      data: { resumen: { promedio: null, total: 0 }, calificaciones: [] },
      paginacion: { pagina: 1, por_pagina: 5, total: 0, total_paginas: 1 },
    });
    listarProductos.mockResolvedValue({ data: { productos: [] } });
    actualizarPerfil.mockReset();
    actualizarPerfil.mockResolvedValue({
      success: true,
      data: { foto_perfil: "/uploads/ana-nueva.png" },
    });
    obtenerMiUsuario.mockReset();
    obtenerMiUsuario.mockResolvedValue({
      success: true,
      data: {
        id: 10,
        nombre_completo: "Ana Perez",
        foto_perfil: "/uploads/ana.png",
        descripcion_personal: "Me gusta encontrar productos de buena calidad.",
      },
    });
    obtenerMiCuentaBancaria.mockReset();
    obtenerMiCuentaBancaria.mockResolvedValue({
      data: { registrado: true, datos: { tiene_datos_registrados: true } },
    });
    setCurrentUser.mockReset();
    getCurrentUser.mockReset();
    getCurrentUser.mockReturnValue(
      usuarioFalso("vendedor", { foto_perfil: "/uploads/ana.png" })
    );
  });

  it("carga productos y relaciones sociales y pinta el perfil", async () => {
    // Arrange
    prepararCarga();

    // Act
    renderPerfil();

    // Assert
    expect(await screen.findByText("Teclado mecanico")).toBeInTheDocument();
    expect(screen.getByText("Perfil")).toBeInTheDocument();
    expect(screen.getAllByText("Ana Perez")).toHaveLength(2);
    expect(screen.getByAltText("Avatar de Ana Perez")).toHaveAttribute(
      "src",
      expect.stringContaining("/uploads/ana.png")
    );
    expect(screen.getByText("$100.000")).toBeInTheDocument();
    expect(screen.getByText("$90.000")).toBeInTheDocument();
    expect(screen.getByText("-10%")).toBeInTheDocument();

    const seguidores = screen.getByRole("button", { name: /Seguidores/ });
    const seguidos = screen.getByRole("button", { name: /Seguidos/ });
    expect(seguidores).toHaveTextContent("1");
    expect(seguidos).toHaveTextContent("1");
    expect(screen.getByText("Productos")).toBeInTheDocument();
  });

  it("alterna entre Mi Feed y Mis Productos", async () => {
    // Arrange
    const usuario = userEvent.setup();
    prepararCarga();
    renderPerfil();
    await screen.findByText("Teclado mecanico");
    expect(
      screen.getByRole("button", { name: "Agregar Producto" })
    ).toBeInTheDocument();
    expect(screen.getByTitle("Editar producto")).toBeInTheDocument();

    // Act
    await usuario.click(screen.getByRole("button", { name: "Mi Feed" }));

    // Assert
    expect(
      screen.queryByRole("button", { name: "Agregar Producto" })
    ).not.toBeInTheDocument();
    expect(screen.queryByTitle("Editar producto")).not.toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: "Mis Productos" }));
    expect(
      screen.getByRole("button", { name: "Agregar Producto" })
    ).toBeInTheDocument();
    expect(screen.getByTitle("Editar producto")).toBeInTheDocument();
  });

  it("tolera fallos parciales y mantiene el perfil visible", async () => {
    // Arrange
    const usuario = userEvent.setup();
    listarMisProductos.mockRejectedValue(new Error("productos caidos"));
    listarSiguiendo.mockResolvedValue({ data: [usuarioSocial()] });
    listarSeguidores.mockRejectedValue(new Error("seguidores caidos"));

    // Act
    renderPerfil();
    await usuario.click(screen.getByRole("button", { name: /Seguidores/ }));

    // Assert: las listas caidas quedan vacias y el perfil sigue visible.
    expect(
      await screen.findByText("Modal seguidores: Ana Perez 0/1")
    ).toBeInTheDocument();
    expect(screen.getAllByText("Ana Perez")).toHaveLength(2);
  });

  it("deja las listas vacias cuando fallan todas las peticiones", async () => {
    // Arrange
    const usuario = userEvent.setup();
    listarMisProductos.mockRejectedValue(new Error("a"));
    listarSiguiendo.mockRejectedValue(new Error("b"));
    listarSeguidores.mockRejectedValue(new Error("c"));

    // Act
    renderPerfil();
    await usuario.click(screen.getByRole("button", { name: /Seguidos/ }));

    // Assert
    expect(
      await screen.findByText("Modal siguiendo: Ana Perez 0/0")
    ).toBeInTheDocument();
  });

  it("no actualiza el estado cuando el componente ya se desmonto", async () => {
    // Arrange
    let resolverProductos;
    listarMisProductos.mockReturnValue(
      new Promise((resolve) => {
        resolverProductos = resolve;
      })
    );
    listarSiguiendo.mockResolvedValue({ data: [] });
    listarSeguidores.mockResolvedValue({ data: [] });
    const { unmount } = renderPerfil();

    // Act
    unmount();
    await act(async () => {
      resolverProductos({ data: { productos: [productoApi()] } });
    });

    // Assert
    expect(screen.queryByText("Teclado mecanico")).not.toBeInTheDocument();
  });

  it("avisa en linea cuando el avatar no es imagen o no se eligio archivo", async () => {
    // Arrange
    const alerta = vi.spyOn(window, "alert").mockImplementation(() => {});
    prepararCarga();
    const { container } = renderPerfil();
    await screen.findByText("Teclado mecanico");
    const input = container.querySelector('input[type="file"]');

    // Act
    fireEvent.change(input, {
      target: { files: [new File(["texto"], "nota.txt", { type: "text/plain" })] },
    });
    fireEvent.change(input, { target: { files: [] } });

    // Assert
    expect(
      screen.getByText("Por favor selecciona un archivo de imagen.")
    ).toBeInTheDocument();
    expect(alerta).not.toHaveBeenCalled();
    alerta.mockRestore();
  });

  it("guarda la foto de perfil y refleja la URL del backend (RF14/RF15)", async () => {
    // Arrange
    const restaurar = mockFileReader("data:image/png;base64,QUJD");
    prepararCarga();
    const archivo = crearArchivoImagen();
    const { container } = renderPerfil();
    await screen.findByText("Teclado mecanico");
    const input = container.querySelector('input[type="file"]');

    // Act
    fireEvent.change(input, {
      target: { files: [archivo] },
    });

    // Assert
    await waitFor(() =>
      expect(actualizarPerfil).toHaveBeenCalledWith({}, archivo)
    );
    await waitFor(() =>
      expect(screen.getByAltText("Avatar de Ana Perez")).toHaveAttribute(
        "src",
        expect.stringContaining("/uploads/ana-nueva.png")
      )
    );
    expect(actualizarPerfil).toHaveBeenCalledTimes(1);
    expect(setCurrentUser).toHaveBeenCalledWith(
      expect.objectContaining({ foto_perfil: "/uploads/ana-nueva.png" })
    );
    expect(screen.getByText("Foto de perfil actualizada.")).toBeInTheDocument();
    restaurar();
  });

  it("restaura la foto anterior si el backend rechaza el avatar", async () => {
    // Arrange
    const restaurar = mockFileReader("data:image/png;base64,QUJD");
    prepararCarga();
    actualizarPerfil.mockRejectedValueOnce(new Error("No se pudo subir la foto"));
    const { container } = renderPerfil();
    await screen.findByText("Teclado mecanico");
    const input = container.querySelector('input[type="file"]');

    // Act
    fireEvent.change(input, {
      target: { files: [crearArchivoImagen()] },
    });

    // Assert
    expect(
      await screen.findByText("No se pudo subir la foto")
    ).toBeInTheDocument();
    expect(screen.getByAltText("Avatar de Ana Perez")).toHaveAttribute(
      "src",
      expect.stringContaining("/uploads/ana.png")
    );
    restaurar();
  });

  it("muestra el avatar generico cuando la imagen falla", async () => {
    // Arrange
    prepararCarga();
    renderPerfil();
    await screen.findByText("Teclado mecanico");

    // Act
    fireEvent.error(screen.getByAltText("Avatar de Ana Perez"));

    // Assert
    expect(
      screen.queryByAltText("Avatar de Ana Perez")
    ).not.toBeInTheDocument();
    expect(screen.getAllByText("Ana Perez")).toHaveLength(2);
  });

  it("oculta la imagen del producto cuando no carga", async () => {
    // Arrange
    prepararCarga();
    renderPerfil();
    const imagen = await screen.findByAltText("Teclado mecanico");

    // Act
    fireEvent.error(imagen);

    // Assert
    expect(screen.queryByAltText("Teclado mecanico")).not.toBeInTheDocument();
    expect(screen.getByText("Teclado mecanico")).toBeInTheDocument();
  });

  it("edita la biografia y la guarda en la cuenta (RF16/RF17)", async () => {
    // Arrange
    const usuario = userEvent.setup();
    prepararCarga();
    renderPerfil();
    await screen.findByText("Teclado mecanico");

    // Act
    await usuario.click(screen.getByTitle("Editar descripción"));
    const caja = screen.getByRole("textbox");
    await usuario.clear(caja);
    await usuario.type(caja, "  Nueva biografia  ");
    await usuario.click(screen.getByRole("button", { name: "Guardar" }));

    // Assert
    await waitFor(() =>
      expect(actualizarPerfil).toHaveBeenCalledWith({
        descripcion_personal: "Nueva biografia",
      })
    );
    expect(screen.getByText("Nueva biografia")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("conserva la biografia anterior si el backend falla", async () => {
    // Arrange
    const usuario = userEvent.setup();
    prepararCarga();
    actualizarPerfil.mockRejectedValueOnce(new Error("Descripcion rechazada"));
    renderPerfil();
    await screen.findByText("Teclado mecanico");

    // Act
    await usuario.click(screen.getByTitle("Editar descripción"));
    const caja = screen.getByRole("textbox");
    await usuario.clear(caja);
    await usuario.type(caja, "Texto que no se guarda");
    await usuario.click(screen.getByRole("button", { name: "Guardar" }));

    // Assert
    expect(await screen.findByText("Descripcion rechazada")).toBeInTheDocument();
    expect(
      screen.getByText("Me gusta encontrar productos de buena calidad.")
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Texto que no se guarda")
    ).not.toBeInTheDocument();
  });

  it("cancela la edicion de la biografia sin cambiar el texto", async () => {
    // Arrange
    const usuario = userEvent.setup();
    prepararCarga();
    renderPerfil();
    await screen.findByText("Teclado mecanico");
    const bioOriginal = screen.getByText(/Me gusta encontrar productos/)
      .textContent;

    // Act
    await usuario.click(screen.getByTitle("Editar descripción"));
    await usuario.type(screen.getByRole("textbox"), " cambiada");
    await usuario.click(screen.getByRole("button", { name: "Cancelar" }));

    // Assert
    expect(screen.getByText(bioOriginal)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("recorta la biografia al maximo de 180 caracteres", async () => {
    // Arrange
    const usuario = userEvent.setup();
    prepararCarga();
    renderPerfil();
    await screen.findByText("Teclado mecanico");
    const larga = "a".repeat(200);

    // Act
    await usuario.click(screen.getByTitle("Editar descripción"));
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: larga },
    });

    // Assert
    expect(screen.getByText("200/180")).toBeInTheDocument();

    // Act
    await usuario.click(screen.getByRole("button", { name: "Guardar" }));

    // Assert
    await waitFor(() =>
      expect(actualizarPerfil).toHaveBeenCalledWith({
        descripcion_personal: "a".repeat(180),
      })
    );
    expect(screen.getByText("a".repeat(180))).toBeInTheDocument();
    expect(screen.queryByText(larga)).not.toBeInTheDocument();
  });

  it("abre el modal de seguidores en la pestaña pulsada y lo cierra", async () => {
    // Arrange
    const usuario = userEvent.setup();
    prepararCarga();
    renderPerfil();
    await screen.findByText("Teclado mecanico");

    // Act
    await usuario.click(screen.getByRole("button", { name: /Seguidores/ }));

    // Assert
    expect(
      screen.getByText("Modal seguidores: Ana Perez 1/1")
    ).toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: "Cerrar modal" }));
    expect(screen.queryByText(/^Modal seguidores/)).not.toBeInTheDocument();

    // Act
    await usuario.click(screen.getByRole("button", { name: /Seguidos/ }));

    // Assert
    expect(
      screen.getByText("Modal siguiendo: Ana Perez 1/1")
    ).toBeInTheDocument();
  });

  it("recarga seguidores y seguidos cuando el modal notifica un cambio", async () => {
    // Arrange
    const usuario = userEvent.setup();
    listarMisProductos.mockResolvedValue({
      data: { productos: [productoApi()] },
    });
    listarSiguiendo
      .mockResolvedValueOnce({ data: [usuarioSocial()] })
      .mockResolvedValueOnce({ data: [] });
    listarSeguidores
      .mockResolvedValueOnce({ data: [usuarioSocial()] })
      .mockResolvedValueOnce({
        data: [
          usuarioSocial(),
          usuarioSocial({ id: 9, nombre_completo: "Dora Luz" }),
        ],
      });
    renderPerfil();
    await screen.findByText("Teclado mecanico");
    await usuario.click(screen.getByRole("button", { name: /Seguidores/ }));
    expect(
      screen.getByText("Modal seguidores: Ana Perez 1/1")
    ).toBeInTheDocument();

    // Act
    await usuario.click(screen.getByRole("button", { name: "Recargar sociales" }));

    // Assert
    expect(
      await screen.findByText("Modal seguidores: Ana Perez 2/0")
    ).toBeInTheDocument();
    expect(listarSeguidores).toHaveBeenCalledTimes(2);
    expect(listarSiguiendo).toHaveBeenCalledTimes(2);
  });

  it("crea un producto y recarga la lista", async () => {
    // Arrange
    const usuario = userEvent.setup();
    listarMisProductos
      .mockResolvedValueOnce({ data: { productos: [productoApi()] } })
      .mockResolvedValueOnce({
        data: {
          productos: [
            productoApi(),
            productoApi({ id: 2, nombre: "Producto nuevo" }),
          ],
        },
      });
    listarSiguiendo.mockResolvedValue({ data: [] });
    listarSeguidores.mockResolvedValue({ data: [] });
    crearProducto.mockResolvedValue({ success: true });
    renderPerfil();
    await screen.findByText("Teclado mecanico");

    // Act
    await usuario.click(
      screen.getByRole("button", { name: "Agregar Producto" })
    );
    expect(screen.getByText("Nuevo producto")).toBeInTheDocument();
    await usuario.click(screen.getByRole("button", { name: "Enviar formulario" }));

    // Assert
    expect(crearProducto).toHaveBeenCalledWith(
      { nombre: "Producto nuevo" },
      "imagen.png"
    );
    expect(await screen.findByText("Producto nuevo")).toBeInTheDocument();
    expect(listarMisProductos).toHaveBeenCalledTimes(2);

    // Act
    await usuario.click(
      screen.getByRole("button", { name: "Cancelar formulario" })
    );

    // Assert
    expect(screen.queryByText("Nuevo producto")).not.toBeInTheDocument();
  });

  it("actualiza un producto y recarga la lista", async () => {
    // Arrange
    const usuario = userEvent.setup();
    listarMisProductos
      .mockResolvedValueOnce({ data: [productoApi()] })
      .mockResolvedValueOnce({
        data: [productoApi({ nombre: "Teclado editado" })],
      });
    listarSiguiendo.mockResolvedValue({ data: [] });
    listarSeguidores.mockResolvedValue({ data: [] });
    actualizarProducto.mockResolvedValue({ success: true });
    renderPerfil();
    await screen.findByText("Teclado mecanico");

    // Act
    await usuario.click(screen.getByTitle("Editar producto"));

    // Assert
    expect(screen.getByText("Editar Teclado mecanico")).toBeInTheDocument();

    // Act
    await usuario.click(screen.getByRole("button", { name: "Enviar formulario" }));

    // Assert
    expect(actualizarProducto).toHaveBeenCalledWith(
      1,
      { nombre: "Producto nuevo" },
      "imagen.png"
    );
    expect(await screen.findByText("Teclado editado")).toBeInTheDocument();
    expect(listarMisProductos).toHaveBeenCalledTimes(2);

    // Act
    await usuario.click(
      screen.getByRole("button", { name: "Cancelar formulario" })
    );

    // Assert
    expect(screen.queryByText(/^Editar /)).not.toBeInTheDocument();
  });

  it("usa el nombre y el avatar por defecto sin usuario en sesion", async () => {
    // Arrange
    getCurrentUser.mockReturnValue(null);
    obtenerMiUsuario.mockResolvedValue({ data: null });
    prepararCarga({ productos: [], siguiendo: [], seguidores: [] });

    // Act
    renderPerfil();

    // Assert
    expect(screen.getByAltText("Avatar de Usuario").getAttribute("src")).toContain(
      "avatar-placeholder.svg"
    );
    expect(screen.getAllByText("Usuario")).toHaveLength(2);
  });

  it("pausa una publicacion propia y recarga la lista (RF55)", async () => {
    // Arrange
    const usuario = userEvent.setup();
    prepararCarga({ productos: [productoApi({ pausado: 0 })] });
    cambiarEstadoProducto.mockResolvedValue({ success: true });
    renderPerfil();
    await screen.findByText("Teclado mecanico");

    // Act
    await usuario.click(screen.getByRole("button", { name: "Pausar" }));

    // Assert
    await waitFor(() =>
      expect(cambiarEstadoProducto).toHaveBeenCalledWith(1, "pausado")
    );
    expect(listarMisProductos).toHaveBeenCalledTimes(2);
  });

  it("ofrece reactivar una publicacion pausada (RF55)", async () => {
    // Arrange
    const usuario = userEvent.setup();
    prepararCarga({ productos: [productoApi({ pausado: 1 })] });
    cambiarEstadoProducto.mockResolvedValue({ success: true });
    renderPerfil();
    await screen.findByText("Teclado mecanico");

    // Act
    await usuario.click(screen.getByRole("button", { name: "Reactivar" }));

    // Assert
    await waitFor(() =>
      expect(cambiarEstadoProducto).toHaveBeenCalledWith(1, "activo")
    );
  });

  it("elimina una publicacion solo tras confirmar el modal (RF55)", async () => {
    // Arrange
    const usuario = userEvent.setup();
    prepararCarga();
    eliminarProductoPropio.mockResolvedValue({ success: true });
    renderPerfil();
    await screen.findByText("Teclado mecanico");

    // Act
    await usuario.click(screen.getByRole("button", { name: "Eliminar" }));

    // Assert: la confirmacion es un modal accesible, no window.confirm
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "¿Eliminar la publicacion?" })
    ).toBeInTheDocument();
    expect(eliminarProductoPropio).not.toHaveBeenCalled();

    // Act
    await usuario.click(screen.getByRole("button", { name: "Si, dar de baja" }));

    // Assert
    await waitFor(() => expect(eliminarProductoPropio).toHaveBeenCalledWith(1));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(listarMisProductos).toHaveBeenCalledTimes(2);
  });

  it("no elimina la publicacion si el modal se cancela (RF55)", async () => {
    // Arrange
    const usuario = userEvent.setup();
    prepararCarga();
    renderPerfil();
    await screen.findByText("Teclado mecanico");

    // Act
    await usuario.click(screen.getByRole("button", { name: "Eliminar" }));
    await usuario.click(screen.getByRole("button", { name: "Cancelar" }));

    // Assert
    expect(eliminarProductoPropio).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("carga Mi Feed con productos ajenos en orden aleatorio (RF22/RF23)", async () => {
    // Arrange
    const usuario = userEvent.setup();
    prepararCarga();
    listarProductos.mockResolvedValue({
      data: {
        productos: [
          {
            id: 90,
            nombre: "Producto ajeno",
            precio: 50000,
            vendedor_id: 99,
            vendedor: "Otra Tienda",
            categoria: "Tecnologia",
            stock: 3,
          },
          productoApi({ id: 1, vendedor_id: 10 }),
        ],
      },
    });
    renderPerfil();
    await screen.findByText("Teclado mecanico");

    // Act
    await usuario.click(screen.getByRole("button", { name: "Mi Feed" }));

    // Assert
    expect(await screen.findByText("Producto ajeno")).toBeInTheDocument();
    expect(screen.queryByText("Teclado mecanico")).not.toBeInTheDocument();
    expect(listarProductos).toHaveBeenCalledWith({ page: 1, limit: 24 });
  });

  it("abre la ficha del producto al pulsar una tarjeta del perfil (RF54/RF98)", async () => {
    // Arrange
    const usuario = userEvent.setup();
    prepararCarga();
    renderPerfil();
    await screen.findByText("Teclado mecanico");

    // Act
    await usuario.click(
      screen.getByRole("button", { name: /Teclado mecanico/ })
    );

    // Assert
    const dialogo = await screen.findByRole("dialog");
    expect(
      within(dialogo).getByRole("heading", { name: "Teclado mecanico" })
    ).toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText("Comentario (opcional)")
    ).not.toBeInTheDocument();
  });

  it("trata al comprador como perfil sin gestion de productos (RF11)", async () => {
    // Arrange
    getCurrentUser.mockReturnValue(usuarioFalso("comprador"));
    obtenerMiUsuario.mockResolvedValue({
      data: {
        id: 7,
        nombre_completo: "Ana Perez",
        foto_perfil: null,
        descripcion_personal: "Biografia del comprador.",
      },
    });
    listarProductos.mockResolvedValue({
      data: {
        productos: [
          {
            id: 90,
            nombre: "Producto ajeno",
            precio: 50000,
            vendedor_id: 99,
            vendedor: "Otra Tienda",
            categoria: "Tecnologia",
            stock: 3,
          },
        ],
      },
    });

    // Act
    renderPerfil();

    // Assert
    expect(await screen.findByText("Producto ajeno")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Mis Productos" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Agregar Producto" })
    ).not.toBeInTheDocument();
    expect(listarMisProductos).not.toHaveBeenCalled();
    expect(obtenerMiCuentaBancaria).not.toHaveBeenCalled();
  });

  it("avisa y deshabilita publicar sin cuenta bancaria (RF131/RF139)", async () => {
    // Arrange
    prepararCarga();
    obtenerMiCuentaBancaria.mockResolvedValue({
      data: { registrado: false, datos: null },
    });

    // Act
    renderPerfil();

    // Assert
    expect(await screen.findByText("Teclado mecanico")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Agregar Producto" })
    ).toBeDisabled();
    expect(
      screen.getByText(/Registra tu cuenta bancaria en Mi Tienda/)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Ir a Mi Tienda" })
    ).toBeInTheDocument();
  });
});
