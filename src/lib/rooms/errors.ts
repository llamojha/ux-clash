export const ROOM_ERRORS = {
  rooms_disabled: [404, "Las clases no están disponibles."],
  bad_origin: [403, "Petición no permitida."],
  bad_content_type: [415, "Formato no válido."],
  too_large: [413, "El contenido es demasiado grande."],
  bad_json: [400, "JSON no válido."],
  invalid_input: [400, "Datos no válidos."],
  nickname_invalid: [400, "Elige un apodo de 1 a 32 caracteres."],
  room_not_found: [404, "No existe una clase con ese código."],
  room_expired: [410, "Esta clase ha caducado."],
  not_host: [403, "Solo el profesor puede hacer esto."],
  no_seat: [401, "Únete a la clase primero."],
  room_full: [409, "La clase está llena (40)."],
  room_locked: [409, "El profesor ha cerrado la entrada a la clase."],
  nickname_taken: [409, "Ese apodo ya está en uso."],
  bad_phase: [409, "Esa acción no está disponible en esta fase."],
  time_up: [409, "Se acabó el tiempo para enviar."],
  own_submission: [403, "No puedes votar tu propio diseño."],
  no_submission: [404, "No se encontró ese diseño."],
  rate_limited: [429, "Hay demasiadas peticiones, espera un momento."],
  server_error: [500, "Ha ocurrido un error. Inténtalo de nuevo."],
} as const

export type RoomErrorCode = keyof typeof ROOM_ERRORS

export class RoomError extends Error {
  constructor(
    readonly code: RoomErrorCode,
    readonly field?: string,
  ) {
    super(code)
  }
  get status(): number {
    return ROOM_ERRORS[this.code][0]
  }
  get text(): string {
    return ROOM_ERRORS[this.code][1]
  }
}

export function isRoomErrorCode(v: unknown): v is RoomErrorCode {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(ROOM_ERRORS, v)
}
