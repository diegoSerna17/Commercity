import { request } from "../api/client.js";

// Funciones del módulo de Chat interno (RF101).

// Lista de conversaciones del usuario autenticado (B-9: pagina completa, max 100).
export const listarConversaciones = () => request("/api/chat/conversaciones?por_pagina=100");

// Historial de mensajes con otro usuario.
export const obtenerConversacion = (usuarioId) => request(`/api/chat/mensajes/${usuarioId}`);

// Marca un mensaje recibido como leído.
export const marcarMensajeLeido = (id) =>
  request(`/api/chat/mensajes/${id}/leido`, { method: "PATCH" });

// Envía un mensaje de texto.
export const enviarMensaje = (receptorId, mensaje) =>
  request("/api/chat", {
    method: "POST",
    body: { receptor_id: receptorId, mensaje },
  });
