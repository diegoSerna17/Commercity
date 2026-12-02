import { useEffect, useRef, useState } from "react";
import { getCurrentUser, setCurrentUser } from "../../api/client.js";
import { AVATAR_COLOR, BIO_MAX_LENGTH } from "./perfilConstantes.js";
import {
  AVATAR_POR_DEFECTO,
  mapearProducto,
  resolverUrlArchivo,
} from "../../utils/mapearProducto.js";
import {
  actualizarPerfil,
  obtenerMiUsuario,
} from "../../services/usuarios.service.js";
import {
  actualizarProducto,
  cambiarEstadoProducto,
  crearProducto,
  eliminarProductoPropio,
  listarMisProductos,
  listarProductos,
} from "../../services/productos.service.js";
import { listarSeguidores, listarSiguiendo } from "../../services/seguidores.service.js";

/**
 * Extrae la lista de productos de la respuesta de /api/productos/mis-productos,
 * que puede venir como array directo o envuelta en la propiedad productos.
 * @param {object|null|undefined} respuesta
 * @returns {Array<object>}
 */
function extraerListaProductos(respuesta) {
  if (Array.isArray(respuesta?.data)) return respuesta.data;
  return respuesta?.data?.productos ?? [];
}

/**
 * Extrae la lista de productos de la respuesta publica de /api/productos.
 * @param {object|null|undefined} respuesta
 * @returns {Array<object>}
 */
function extraerCatalogo(respuesta) {
  if (Array.isArray(respuesta?.data)) return respuesta.data;
  return respuesta?.data?.productos ?? [];
}

/**
 * Mezcla aleatoria Fisher-Yates (Mi Feed, RF22/RF23). No modifica el arreglo
 * original.
 * @template T
 * @param {Array<T>} lista
 * @returns {Array<T>}
 */
function barajar(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/**
 * Traduce un usuario de la API de seguidores al shape del SeguidoresModal.
 * @param {{id: number, nombre_completo: string, foto_perfil: string|null}} usuario
 */
function mapearUsuarioSocial(usuario) {
  const nombreCompleto = (usuario.nombre_completo || "").trim();
  const primerNombre = nombreCompleto.split(/\s+/)[0] || "";

  return {
    id: usuario.id,
    nombre: nombreCompleto || "Usuario",
    usuario: "@" + primerNombre.toLowerCase(),
    avatar: resolverUrlArchivo(usuario.foto_perfil),
    inicial: (nombreCompleto.charAt(0) || "U").toUpperCase(),
    color: AVATAR_COLOR,
  };
}

/**
 * Estado y acciones del perfil del usuario autenticado: catalogo propio,
 * Mi Feed, relaciones sociales, edicion de avatar y biografia contra la API.
 * @param {{esVendedor?: boolean}} [opciones] Un comprador no gestiona productos.
 */
export function usePerfilVendedor({ esVendedor = true } = {}) {
  const currentUser = getCurrentUser();
  const nombrePerfil = currentUser?.nombre_completo || "Usuario";
  const [productos, setProductos] = useState([]);
  const [feed, setFeed] = useState([]);
  const [feedCargado, setFeedCargado] = useState(false);
  const [seguidores, setSeguidores] = useState([]);
  const [siguiendo, setSiguiendo] = useState([]);
  const [activeTab, setActiveTab] = useState(
    esVendedor ? "mis-productos" : "mi-feed"
  );
  const [bioText, setBioText] = useState("");
  const [isEditingBio, setIsEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState("");
  const [avatarSrc, setAvatarSrc] = useState(
    () => resolverUrlArchivo(currentUser?.foto_perfil) ?? AVATAR_POR_DEFECTO
  );
  const [avatarError, setAvatarError] = useState(false);
  const [avisoAvatar, setAvisoAvatar] = useState("");
  const [avisoBio, setAvisoBio] = useState("");
  const [brokenImages, setBrokenImages] = useState({});
  const [mostrarAgregarProducto, setMostrarAgregarProducto] = useState(false);
  const [productoEnEdicion, setProductoEnEdicion] = useState(null);
  const [mostrarSeguidores, setMostrarSeguidores] = useState(false);
  // Pestana con la que se abre el modal de seguidores: "seguidores" (quienes me
  // siguen) o "siguiendo" (a quienes sigo). Sin esto, los dos contadores abrian
  // siempre la misma pestana.
  const [tabInicialSeguidores, setTabInicialSeguidores] = useState("seguidores");

  const avatarInputRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    let activo = true;

    /**
     * Carga en paralelo los productos propios (solo vendedor), las relaciones
     * sociales y el perfil real del usuario autenticado. Si una peticion falla
     * se registra el error y esa lista queda vacia, de modo que el perfil siga
     * visible.
     */
    const cargarDatosPerfil = async () => {
      const [resProductos, resSiguiendo, resSeguidores, resUsuario] =
        await Promise.all([
          esVendedor
            ? listarMisProductos().catch(() => {
                // La lista queda vacia; el perfil sigue visible con el resto.
                return null;
              })
            : Promise.resolve(null),
          listarSiguiendo().catch(() => {
            // La lista queda vacia; no se bloquea el perfil por una relacion social.
            return null;
          }),
          listarSeguidores().catch(() => {
            // La lista queda vacia; no se bloquea el perfil por una relacion social.
            return null;
          }),
          obtenerMiUsuario().catch(() => {
            // Sin perfil remoto se conservan los datos de la sesion local.
            return null;
          }),
        ]);

      if (!activo) return;

      const listaProductos = extraerListaProductos(resProductos);
      const listaSiguiendo = Array.isArray(resSiguiendo?.data)
        ? resSiguiendo.data
        : [];
      const listaSeguidores = Array.isArray(resSeguidores?.data)
        ? resSeguidores.data
        : [];

      setProductos(listaProductos.map(mapearProducto));
      setSiguiendo(listaSiguiendo.map(mapearUsuarioSocial));
      setSeguidores(listaSeguidores.map(mapearUsuarioSocial));

      // RF16/RF17: la descripcion y la foto se leen del backend, no de un mock.
      const usuario = resUsuario?.data;
      if (usuario) {
        setBioText(usuario.descripcion_personal ?? "");
        const foto = resolverUrlArchivo(usuario.foto_perfil);
        if (foto) {
          setAvatarSrc(foto);
          setAvatarError(false);
        }
      }
    };

    cargarDatosPerfil();

    return () => {
      activo = false;
    };
  }, [esVendedor]);

  // RF22/RF23: Mi Feed muestra productos ajenos en orden aleatorio. Se carga
  // una sola vez, la primera vez que se abre la pestana.
  useEffect(() => {
    if (activeTab !== "mi-feed" || feedCargado) return undefined;

    let activo = true;

    const cargarFeed = async () => {
      try {
        const respuesta = await listarProductos({ page: 1, limit: 24 });
        const catalogo = extraerCatalogo(respuesta).filter(
          (producto) =>
            String(producto.vendedor_id) !== String(currentUser?.id)
        );
        if (activo) setFeed(barajar(catalogo.map(mapearProducto)));
      } catch {
        // Sin feed el perfil sigue visible; la grilla queda vacia.
        if (activo) setFeed([]);
      } finally {
        if (activo) setFeedCargado(true);
      }
    };

    cargarFeed();

    return () => {
      activo = false;
    };
  }, [activeTab, feedCargado, currentUser?.id]);

  const isMisProductos = activeTab === "mis-productos";

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) {
      setAvisoAvatar("Por favor selecciona un archivo de imagen.");
      return;
    }

    const avatarAnterior = avatarSrc;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      // Vista previa inmediata; luego se persiste en PATCH /api/usuarios/me.
      setAvatarError(false);
      setAvatarSrc(ev.target.result);
      setAvisoAvatar("");
      try {
        const res = await actualizarPerfil({}, file);
        const fotoGuardada = resolverUrlArchivo(res?.data?.foto_perfil);
        if (fotoGuardada) setAvatarSrc(fotoGuardada);
        // El Navbar lee la foto del usuario guardado: se refresca la sesion local.
        setCurrentUser({
          ...getCurrentUser(),
          foto_perfil: res?.data?.foto_perfil,
        });
        setAvisoAvatar("Foto de perfil actualizada.");
      } catch (err) {
        setAvatarSrc(avatarAnterior);
        setAvisoAvatar(err?.message || "No se pudo guardar la foto de perfil.");
      }
    };
    reader.readAsDataURL(file);
  };

  const editBio = () => {
    setBioDraft(bioText);
    setIsEditingBio(true);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });
  };

  const cancelEditBio = () => setIsEditingBio(false);

  const saveBio = async () => {
    const texto = bioDraft.trim().slice(0, BIO_MAX_LENGTH);
    try {
      // RF16/RF17: la descripcion se guarda en la cuenta, no solo en pantalla.
      await actualizarPerfil({ descripcion_personal: texto });
      setBioText(texto);
      setIsEditingBio(false);
      setAvisoBio("");
    } catch (err) {
      // Se conserva la descripcion anterior si el backend rechaza el cambio.
      setIsEditingBio(false);
      setAvisoBio(err?.message || "No se pudo guardar la descripción.");
    }
  };

  /**
   * Abre el modal de seguidores en la pestana que corresponde al contador
   * pulsado: "seguidores" para quienes me siguen y "siguiendo" para los que sigo.
   * @param {"seguidores"|"siguiendo"} tab
   */
  const abrirSeguidores = (tab) => {
    setTabInicialSeguidores(tab);
    setMostrarSeguidores(true);
  };

  const recargarSeguidores = async () => {
    const [resSiguiendo, resSeguidores] = await Promise.all([
      listarSiguiendo(),
      listarSeguidores(),
    ]);

    setSiguiendo(
      (Array.isArray(resSiguiendo?.data) ? resSiguiendo.data : []).map(mapearUsuarioSocial)
    );
    setSeguidores(
      (Array.isArray(resSeguidores?.data) ? resSeguidores.data : []).map(mapearUsuarioSocial)
    );
  };

  /**
   * Recarga los productos propios del vendedor desde la API (RF54)
   * y actualiza la grilla con los datos reales del backend.
   */
  const recargarProductos = async () => {
    const respuesta = await listarMisProductos();
    setProductos(extraerListaProductos(respuesta).map(mapearProducto));
  };

  /**
   * Crea el producto en la API (POST /api/productos, RF45/RF46/RF48) y
   * recarga la lista real de productos propios.
   * @param {object} datos Campos del producto
   * @param {File} imagen Imagen seleccionada
   */
  const handleAgregarProducto = async (datos, imagen) => {
    const respuesta = await crearProducto(datos, imagen);
    await recargarProductos();
    return respuesta;
  };

  /**
   * Actualiza el producto en edicion (PUT /api/productos/:id, RF49) y
   * recarga la lista real de productos propios.
   * @param {object} datos Campos modificados
   * @param {File|null} imagen Nueva imagen (opcional)
   */
  const handleActualizarProducto = async (datos, imagen) => {
    const respuesta = await actualizarProducto(productoEnEdicion.id, datos, imagen);
    await recargarProductos();
    return respuesta;
  };

  /** RF55: pausa o reactiva una publicacion propia. */
  const handleCambiarEstadoProducto = async (id, estado) => {
    await cambiarEstadoProducto(id, estado);
    await recargarProductos();
  };

  /** RF55: da de baja una publicacion propia (borrado logico). */
  const handleEliminarProducto = async (id) => {
    await eliminarProductoPropio(id);
    await recargarProductos();
  };

  return {
    nombrePerfil,
    productos,
    feed,
    seguidores,
    siguiendo,
    activeTab,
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
  };
}
